Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Get-BackupConfig {
    param([string]$Path = (Join-Path $PSScriptRoot 'backup.config.psd1'))

    if (-not (Test-Path -LiteralPath $Path)) {
        throw "Configuración no encontrada: $Path"
    }

    $config = Import-PowerShellDataFile -LiteralPath $Path
    $config.Root = [System.IO.Path]::GetFullPath($config.Root)
    $config.RepoRoot = [System.IO.Path]::GetFullPath($config.RepoRoot)
    $config.BackendRoot = [System.IO.Path]::GetFullPath($config.BackendRoot)
    return $config
}

function New-SecureTempDirectory {
    param(
        [Parameter(Mandatory)][string]$Root,
        [string]$Prefix = 'tmp'
    )

    $tmpRoot = Join-Path $Root 'tmp'
    New-Item -ItemType Directory -Force -Path $tmpRoot | Out-Null
    $dir = Join-Path $tmpRoot ($Prefix + '-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $dir | Out-Null

    # Restringe la ACL al usuario actual. El contenido temporal puede incluir
    # hashes de contraseña y sessionIds; no debe quedar legible por terceros.
    try {
        $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent()
        $acl = Get-Acl -LiteralPath $dir
        $acl.SetAccessRuleProtection($true, $false)
        $rule = [System.Security.AccessControl.FileSystemAccessRule]::new(
            $identity.Name,
            [System.Security.AccessControl.FileSystemRights]::FullControl,
            [System.Security.AccessControl.InheritanceFlags]'ContainerInherit, ObjectInherit',
            [System.Security.AccessControl.PropagationFlags]::None,
            [System.Security.AccessControl.AccessControlType]::Allow
        )
        $acl.AddAccessRule($rule)
        Set-Acl -LiteralPath $dir -AclObject $acl
    } catch {
        Write-Warning "No se pudo restringir la ACL de $dir`: $($_.Exception.Message)"
    }

    return $dir
}

function Remove-SecureTempDirectory {
    param([string]$Path)

    if ($Path -and (Test-Path -LiteralPath $Path)) {
        Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Assert-IsolatedTableName {
    param(
        [Parameter(Mandatory)][string]$Table,
        [string]$Label = 'tabla destino'
    )

    if ($Table -notmatch '(Restore|Test)$') {
        throw "$Label no aislada: '$Table' debe terminar en Restore o Test"
    }
}

function Assert-BackupDestination {
    param([Parameter(Mandatory)]$Config)

    $root = $Config.Root
    $qualifier = [System.IO.Path]::GetPathRoot($root)
    if (-not $qualifier) {
        throw "Ruta de respaldos inválida: $root"
    }

    try {
        $drive = [System.IO.DriveInfo]::new($qualifier)
    } catch {
        throw "Destino de respaldos inválido: $qualifier"
    }

    if (-not $drive.IsReady) {
        throw "Destino de respaldos no disponible: $qualifier (disco desconectado o unidad no lista)"
    }
    if (-not (Test-Path -LiteralPath $root)) {
        throw "Raíz de respaldos no disponible: $root"
    }
}

function Get-Sha256 {
    param([Parameter(Mandatory)][string]$Path)

    return (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash.ToLowerInvariant()
}

function Write-BackupLog {
    param(
        [Parameter(Mandatory)][string]$Root,
        [Parameter(Mandatory)][string]$Message,
        [ValidateSet('INFO', 'WARN', 'ERROR', 'PASS', 'FAIL')][string]$Level = 'INFO'
    )

    $logDir = Join-Path $Root 'logs'
    New-Item -ItemType Directory -Force -Path $logDir | Out-Null
    $logFile = Join-Path $logDir ((Get-Date).ToUniversalTime().ToString('yyyy-MM-dd') + '.log')
    $line = '{0} [{1}] {2}' -f (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ'), $Level, $Message

    Add-Content -LiteralPath $logFile -Value $line -Encoding utf8
    Write-Host $line
}

function New-BackupLock {
    param([Parameter(Mandatory)][string]$Root, [string]$Owner = 'backup-techstore')

    $lockDir = Join-Path $Root 'tmp'
    New-Item -ItemType Directory -Force -Path $lockDir | Out-Null
    $lockFile = Join-Path $lockDir 'backup.lock'

    if (Test-Path -LiteralPath $lockFile) {
        $existing = Get-Content -LiteralPath $lockFile -Raw
        throw "BLOQUEO ACTIVO: $existing"
    }

    @{
        owner = $Owner
        pid = $PID
        startedAt = (Get-Date).ToUniversalTime().ToString('o')
        host = $env:COMPUTERNAME
    } | ConvertTo-Json -Compress | Set-Content -LiteralPath $lockFile -Encoding utf8

    return $lockFile
}

function Remove-BackupLock {
    param([string]$LockFile)

    if ($LockFile -and (Test-Path -LiteralPath $LockFile)) {
        Remove-Item -LiteralPath $LockFile -Force
    }
}

function Assert-FreeSpace {
    param(
        [Parameter(Mandatory)][string]$Path,
        [int]$MinFreeGB = 2
    )

    $drive = (Get-Item -LiteralPath $Path).PSDrive
    if (-not $drive) {
        throw "No se pudo determinar la unidad de $Path"
    }

    $freeGB = [math]::Round($drive.Free / 1GB, 2)
    if ($freeGB -lt $MinFreeGB) {
        throw "Espacio insuficiente en $($drive.Name): ${freeGB} GB libres (mínimo $MinFreeGB GB)"
    }

    return $freeGB
}

function Invoke-NodeJson {
    param(
        [Parameter(Mandatory)][string]$Script,
        [string[]]$Arguments = @(),
        [string]$WorkingDirectory
    )

    if (-not $WorkingDirectory) { $WorkingDirectory = Split-Path -Parent (Split-Path -Parent $PSScriptRoot) }

    $output = & node $Script @Arguments 2>&1
    $exit = $LASTEXITCODE
    $text = ($output | Out-String).Trim()

    $json = $null
    try {
        $json = $text | ConvertFrom-Json
    } catch {
        $json = $null
    }

    if ($exit -ne 0) {
        throw "Fallo Node ($Script), exit=$exit`: $text"
    }
    if (-not $json) {
        throw "Salida no JSON de $Script`: $text"
    }

    return $json
}

function Invoke-AgeEncrypt {
    param(
        [Parameter(Mandatory)][string]$AgeExe,
        [Parameter(Mandatory)][string]$Recipient,
        [Parameter(Mandatory)][string]$InFile,
        [Parameter(Mandatory)][string]$OutFile,
        [switch]$Force
    )

    if ((Test-Path -LiteralPath $OutFile) -and -not $Force) {
        throw "El archivo cifrado ya existe: $OutFile"
    }

    & $AgeExe --encrypt --recipient $Recipient --output $OutFile $InFile
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $OutFile)) {
        throw "age --encrypt falló para $InFile (exit=$LASTEXITCODE)"
    }
}

function Invoke-AgeDecrypt {
    param(
        [Parameter(Mandatory)][string]$AgeExe,
        [Parameter(Mandatory)][string]$IdentityFile,
        [Parameter(Mandatory)][string]$InFile,
        [Parameter(Mandatory)][string]$OutFile
    )

    & $AgeExe --decrypt --identity $IdentityFile --output $OutFile $InFile
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $OutFile)) {
        throw "age --decrypt falló para $InFile (exit=$LASTEXITCODE)"
    }
}

function Copy-FileVerified {
    param(
        [Parameter(Mandatory)][string]$Source,
        [Parameter(Mandatory)][string]$Destination,
        [switch]$VerifyHash
    )

    $destDir = Split-Path -Parent $Destination
    New-Item -ItemType Directory -Force -Path $destDir | Out-Null
    Copy-Item -LiteralPath $Source -Destination $Destination -Force

    if ($VerifyHash) {
        $sourceHash = Get-Sha256 -Path $Source
        $destHash = Get-Sha256 -Path $Destination
        if ($sourceHash -ne $destHash) {
            throw "Copia corrupta: $Destination ($sourceHash != $destHash)"
        }
        return $destHash
    }

    return (Get-Sha256 -Path $Destination)
}

function Add-BackupIndex {
    param(
        [Parameter(Mandatory)][string]$Root,
        [Parameter(Mandatory)][hashtable]$Record
    )

    $indexDir = Join-Path $Root 'catalog'
    New-Item -ItemType Directory -Force -Path $indexDir | Out-Null
    $indexFile = Join-Path $indexDir 'index.ndjson'

    ($Record | ConvertTo-Json -Compress -Depth 12) | Add-Content -LiteralPath $indexFile -Encoding utf8
}

function Get-BackupClassName {
    param([string]$Requested = 'auto')

    if ($Requested -ne 'auto') { return $Requested }

    $now = Get-Date
    if ($now.Day -eq 1) { return 'monthly' }
    if ($now.DayOfWeek -eq [System.DayOfWeek]::Sunday) { return 'weekly' }
    return 'daily'
}

function Invoke-RetentionPolicy {
    param(
        [Parameter(Mandatory)]$Config,
        [Parameter(Mandatory)][ValidateSet('daily', 'weekly', 'monthly')][string]$Class,
        [int]$Keep = 0,
        [string]$BasePath,
        [switch]$DryRun
    )

    if ($Keep -le 0) {
        $Keep = [int]$Config.Retention[$Class.Substring(0, 1).ToUpperInvariant() + $Class.Substring(1)]
    }

    if (-not $BasePath) {
        $BasePath = Join-Path $Config.Root "logical\$Class"
    }

    if (-not (Test-Path -LiteralPath $BasePath)) {
        return [ordered]@{ class = $Class; basePath = $BasePath; kept = 0; deleted = 0; skipped = 0; dryRun = [bool]$DryRun; reason = 'sin directorio' }
    }

    $rootFull = [System.IO.Path]::GetFullPath($Config.Root)
    $baseFull = [System.IO.Path]::GetFullPath($BasePath)
    if (-not $baseFull.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Retención rechazada: $baseFull está fuera de $rootFull"
    }

    $pattern = '^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z$'
    $dirs = @(Get-ChildItem -LiteralPath $BasePath -Directory |
        Where-Object { $_.Name -match $pattern } |
        Sort-Object Name -Descending)

    $toKeep = @($dirs | Select-Object -First $Keep)
    $candidates = @($dirs | Select-Object -Skip $Keep)

    if ($candidates.Count -gt 0) {
        $verifiedKeep = @($toKeep | Where-Object {
            (Test-Path -LiteralPath (Join-Path $_.FullName 'manifest.json')) -and
            (Test-Path -LiteralPath (Join-Path $_.FullName 'backup.tar.age')) -and
            (Test-Path -LiteralPath (Join-Path $_.FullName 'encryption.json'))
        })

        if ($verifiedKeep.Count -eq 0) {
            throw 'Retención rechazada: no hay ninguna copia verificada dentro de la ventana de retención'
        }
    }

    $deleted = 0
    $skipped = 0

    foreach ($dir in $candidates) {
        $complete =
            (Test-Path -LiteralPath (Join-Path $dir.FullName 'manifest.json')) -and
            (Test-Path -LiteralPath (Join-Path $dir.FullName 'backup.tar.age')) -and
            (Test-Path -LiteralPath (Join-Path $dir.FullName 'encryption.json'))

        if (-not $complete) {
            $skipped += 1
            continue
        }

        if ($DryRun) {
            $deleted += 1
            continue
        }

        Remove-Item -LiteralPath $dir.FullName -Recurse -Force
        $deleted += 1
    }

    return [ordered]@{
        class = $Class
        basePath = $BasePath
        keep = $Keep
        total = $dirs.Count
        kept = $toKeep.Count
        deleted = $deleted
        skipped = $skipped
        dryRun = [bool]$DryRun
    }
}

function New-CodeSnapshot {
    param(
        [Parameter(Mandatory)]$Config,
        [Parameter(Mandatory)][string]$OutDir
    )

    $staging = Join-Path $Config.Root ('tmp\codesnap-' + [guid]::NewGuid().ToString('N'))
    $extractDir = Join-Path $Config.Root ('tmp\codecheck-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $staging | Out-Null

    try {
        $excludeDirs = @($Config.ExcludeDirs)
        $excludeFiles = @($Config.ExcludeFiles)
        $files = @()

        $stack = New-Object System.Collections.Stack
        $stack.Push($Config.RepoRoot)

        while ($stack.Count -gt 0) {
            $current = $stack.Pop()

            foreach ($dir in Get-ChildItem -LiteralPath $current -Directory -Force -ErrorAction SilentlyContinue) {
                if ($excludeDirs -contains $dir.Name) { continue }
                if ($dir.Name -like '*.bak') { continue }
                $stack.Push($dir.FullName)
            }

            foreach ($file in Get-ChildItem -LiteralPath $current -File -Force -ErrorAction SilentlyContinue) {
                if ($excludeFiles -contains $file.Name) { continue }
                if ($file.Name -like '*.key' -or $file.Name -like '*.age') { continue }
                $files += $file
            }
        }

        $manifest = @()

        foreach ($file in $files) {
            $relative = $file.FullName.Substring($Config.RepoRoot.Length + 1)
            $target = Join-Path $staging $relative
            $targetDir = Split-Path -Parent $target
            New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
            Copy-Item -LiteralPath $file.FullName -Destination $target -Force

            $manifest += [pscustomobject]@{
                path = $relative.Replace('\', '/')
                bytes = $file.Length
                sha256 = Get-Sha256 -Path $file.FullName
            }
        }

        $manifestPath = Join-Path $OutDir 'code-manifest.json'
        @{
            schemaVersion = 1
            createdAt = (Get-Date).ToUniversalTime().ToString('o')
            repoRoot = $Config.RepoRoot
            fileCount = $manifest.Count
            excludes = @{
                directories = $excludeDirs
                files = $excludeFiles
            }
            files = $manifest
        } | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $manifestPath -Encoding utf8

        $zipPath = Join-Path $OutDir 'code-snapshot.zip'
        if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
        Compress-Archive -Path (Join-Path $staging '*') -DestinationPath $zipPath -CompressionLevel Optimal

        # Verificación: expandir y recomputar hashes.
        New-Item -ItemType Directory -Force -Path $extractDir | Out-Null
        Expand-Archive -Path $zipPath -DestinationPath $extractDir -Force

        $mismatches = @()
        foreach ($entry in $manifest) {
            $extracted = Join-Path $extractDir ($entry.path.Replace('/', '\'))
            if (-not (Test-Path -LiteralPath $extracted)) {
                $mismatches += "ausente:$($entry.path)"
                continue
            }
            if ((Get-Sha256 -Path $extracted) -ne $entry.sha256) {
                $mismatches += "hash:$($entry.path)"
            }
        }

        $envLeak = Get-ChildItem -LiteralPath $extractDir -Recurse -File -Force |
            Where-Object { $_.Name -eq '.env' }

        if ($envLeak) {
            throw 'El snapshot de código contiene .env; abortado'
        }
        if ($mismatches.Count -gt 0) {
            throw "Snapshot de código inconsistente: $($mismatches -join '; ')"
        }

        return @{
            zip = $zipPath
            manifest = $manifestPath
            fileCount = $manifest.Count
            zipBytes = (Get-Item -LiteralPath $zipPath).Length
            zipSha256 = Get-Sha256 -Path $zipPath
            verified = $true
        }
    } finally {
        if (Test-Path -LiteralPath $staging) { Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue }
        if (Test-Path -LiteralPath $extractDir) { Remove-Item -LiteralPath $extractDir -Recurse -Force -ErrorAction SilentlyContinue }
    }
}

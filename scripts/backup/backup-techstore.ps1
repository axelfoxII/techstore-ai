#requires -Version 7.0
param(
    [ValidateSet('auto', 'daily', 'weekly', 'monthly')][string]$Class = 'auto',
    [switch]$SkipCode,
    [switch]$NoRetention,
    [switch]$RetentionDryRun,
    [string]$Operator = 'Alex Salvatierra'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$config = Get-BackupConfig
$class = Get-BackupClassName -Requested $Class
$timestamp = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH-mm-ssZ')
$outDir = Join-Path $config.Root "logical\$class\$timestamp"
$lock = $null
$stagingDir = $null
$startedAt = Get-Date
$result = [ordered]@{
    status = 'FAIL'
    class = $class
    timestamp = $timestamp
    startedAt = $startedAt.ToUniversalTime().ToString('o')
}

try {
    Assert-BackupDestination -Config $config
    New-Item -ItemType Directory -Force -Path $outDir | Out-Null
    $lock = New-BackupLock -Root $config.Root -Owner "logical-$class"
    Write-BackupLog -Root $config.Root -Message "INICIO respaldo lógico ($class) -> $outDir"

    $freeGB = Assert-FreeSpace -Path $config.Root -MinFreeGB $config.MinFreeGB
    Write-BackupLog -Root $config.Root -Message "Espacio libre en destino: $freeGB GB"

    # A-01: toda la exportación en claro vive en un temporal restringido y se
    # elimina siempre (éxito o error). El destino final solo conserva el
    # archivo cifrado y metadatos no sensibles.
    $stagingDir = New-SecureTempDirectory -Root $config.Root -Prefix "backup-$class"

    if (-not (Test-Path -LiteralPath $config.AgeExe)) {
        throw "age no encontrado en $($config.AgeExe)"
    }
    if (-not (Test-Path -LiteralPath $config.IdentityFile)) {
        throw "Clave privada no encontrada en $($config.IdentityFile)"
    }

    $recipient = (Get-Content -LiteralPath $config.RecipientFile -Raw).Trim()
    if ($recipient -notmatch '^age1') {
        throw "Clave pública inválida en $($config.RecipientFile)"
    }

    # 1. Exportación lógica (solo lectura de DynamoDB).
    $exportScript = Join-Path $config.BackendRoot 'scripts\backup\export-logical.mjs'
    $export = Invoke-NodeJson -Script $exportScript -WorkingDirectory $config.BackendRoot -Arguments @(
        '--out', $stagingDir,
        '--class', $class,
        '--trigger', 'manual',
        '--operator', $Operator,
        '--tool-version', $config.ToolVersion
    )
    Write-BackupLog -Root $config.Root -Message "Exportación: $($export.count) registros, hash $($export.canonicalSha256)" -Level PASS

    # 2. Verificación independiente desde disco.
    $verifyScript = Join-Path $config.BackendRoot 'scripts\backup\verify-logical.mjs'
    $verify = Invoke-NodeJson -Script $verifyScript -WorkingDirectory $config.BackendRoot -Arguments @('--dir', $stagingDir)

    if ($verify.status -ne 'PASS' -or $verify.canonicalSha256 -ne $export.canonicalSha256) {
        throw "Verificación lógica falló: $($verify.errors -join '; ')"
    }
    Write-BackupLog -Root $config.Root -Message "Verificación lógica PASS ($($verify.count) registros, $($verify.uniqueIds) IDs)" -Level PASS

    # 2b. Respaldo lógico de identidad (usuarios y sesiones), solo lectura.
    $identityExportScript = Join-Path $config.BackendRoot 'scripts\backup\export-identity.mjs'
    $identityExport = Invoke-NodeJson -Script $identityExportScript -WorkingDirectory $config.BackendRoot -Arguments @(
        '--out', $stagingDir,
        '--class', $class,
        '--trigger', 'manual',
        '--operator', $Operator,
        '--tool-version', $config.ToolVersion
    )
    $identityDir = Join-Path $stagingDir 'identity'
    $identityVerifyScript = Join-Path $config.BackendRoot 'scripts\backup\verify-identity.mjs'
    $identityVerify = Invoke-NodeJson -Script $identityVerifyScript -WorkingDirectory $config.BackendRoot -Arguments @('--dir', $identityDir)

    if ($identityVerify.status -ne 'PASS') {
        throw "Verificación de identidad falló: $($identityVerify.errors -join '; ')"
    }

    $identityTotal = 0
    foreach ($table in $identityExport.tables) {
        $identityTotal += [int]$table.count
        Write-BackupLog -Root $config.Root -Message "Identidad $($table.kind): $($table.count) registros, hash $($table.canonicalSha256)" -Level PASS
    }

    # 3. Snapshot de código (D-06), sin .env.
    $code = $null
    if (-not $SkipCode) {
        $code = New-CodeSnapshot -Config $config -OutDir $stagingDir
        Write-BackupLog -Root $config.Root -Message "Snapshot de código: $($code.fileCount) archivos, zip $($code.zipBytes) B, hash $($code.zipSha256)" -Level PASS
    }

    # 4. Empaquetado y cifrado.
    $tarPath = Join-Path $stagingDir 'backup.tar'
    $tarMembers = @('items.ndjson', 'table-metadata.json', 'manifest.json', 'SHA256SUMS.txt', 'identity')
    if ($code) { $tarMembers += 'code-manifest.json'; $tarMembers += 'code-snapshot.zip' }

    & tar -cf $tarPath -C $stagingDir @tarMembers
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $tarPath)) {
        throw "tar falló (exit=$LASTEXITCODE)"
    }

    $tarSha = Get-Sha256 -Path $tarPath
    $encryptedPath = Join-Path $outDir 'backup.tar.age'
    Invoke-AgeEncrypt -AgeExe $config.AgeExe -Recipient $recipient -InFile $tarPath -OutFile $encryptedPath
    $encryptedSha = Get-Sha256 -Path $encryptedPath
    Write-BackupLog -Root $config.Root -Message "Cifrado age: $encryptedPath ($encryptedSha)" -Level PASS

    # 5. Verificación de ida y vuelta del cifrado.
    $decryptDir = New-SecureTempDirectory -Root $config.Root -Prefix 'decrypt'
    $decryptedTar = Join-Path $decryptDir 'backup.tar'
    $extractDir = Join-Path $decryptDir 'content'
    New-Item -ItemType Directory -Force -Path $extractDir | Out-Null

    try {
        Invoke-AgeDecrypt -AgeExe $config.AgeExe -IdentityFile $config.IdentityFile -InFile $encryptedPath -OutFile $decryptedTar
        $decryptedSha = Get-Sha256 -Path $decryptedTar

        if ($decryptedSha -ne $tarSha) {
            throw "El descifrado no reproduce el tar original ($decryptedSha != $tarSha)"
        }

        & tar -xf $decryptedTar -C $extractDir
        if ($LASTEXITCODE -ne 0) {
            throw "Extracción del tar descifrado falló (exit=$LASTEXITCODE)"
        }

        $verifyDecrypted = Invoke-NodeJson -Script $verifyScript -WorkingDirectory $config.BackendRoot -Arguments @('--dir', $extractDir)
        if ($verifyDecrypted.status -ne 'PASS' -or $verifyDecrypted.canonicalSha256 -ne $export.canonicalSha256) {
            throw "El contenido descifrado no verifica: $($verifyDecrypted.errors -join '; ')"
        }

        $identityDecrypted = Invoke-NodeJson -Script $identityVerifyScript -WorkingDirectory $config.BackendRoot -Arguments @('--dir', (Join-Path $extractDir 'identity'))
        if ($identityDecrypted.status -ne 'PASS') {
            throw "El contenido de identidad descifrado no verifica: $($identityDecrypted.errors -join '; ')"
        }

        Write-BackupLog -Root $config.Root -Message "Ida y vuelta cifrado PASS: tar $tarSha, descifrado coincide y verifica (productos + identidad)" -Level PASS
    } finally {
        Remove-SecureTempDirectory -Path $decryptDir
    }

    # 6. Metadatos de cifrado.
    $encryption = @{
        schemaVersion = 1
        createdAt = (Get-Date).ToUniversalTime().ToString('o')
        algorithm = 'age-x25519'
        ageVersion = (& $config.AgeExe --version)
        recipientFingerprint = (Get-Sha256 -Path $config.RecipientFile)
        plaintextFile = 'backup.tar'
        plaintextSha256 = $tarSha
        encryptedFile = 'backup.tar.age'
        encryptedSha256 = $encryptedSha
        plaintextBytes = (Get-Item -LiteralPath $tarPath).Length
        encryptedBytes = (Get-Item -LiteralPath $encryptedPath).Length
        decryptRoundtripVerified = $true
        containsEnv = $false
        containsIdentity = $true
        identityCount = $identityTotal
    }
    $encryptionPath = Join-Path $outDir 'encryption.json'
    $encryption | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $encryptionPath -Encoding utf8

    # Metadatos no sensibles necesarios para verificación y retención.
    Copy-Item -LiteralPath (Join-Path $stagingDir 'manifest.json') -Destination (Join-Path $outDir 'manifest.json') -Force

    # El tar sin cifrar no se conserva en el destino.
    Remove-Item -LiteralPath $tarPath -Force

    # A-01: el destino final no debe contener NDJSON ni identidad en claro.
    $forbidden = @('items.ndjson', 'table-metadata.json', 'SHA256SUMS.txt', 'identity', 'code-manifest.json', 'code-snapshot.zip')
    $leaks = @($forbidden | Where-Object { Test-Path -LiteralPath (Join-Path $outDir $_) })
    if ($leaks.Count -gt 0) {
        throw "A-01: datos en claro en el destino final: $($leaks -join ', ')"
    }

    # 7. Destino único (D-01 T19-R1): sin copia en nube.
    $destination = [ordered]@{
        mode = $config.StoragePolicy
        root = $config.Root
        status = 'local-only'
    }

    # 8. Índice.
    $elapsedMs = [int]((Get-Date) - $startedAt).TotalMilliseconds
    $record = @{
        backupId = $export.backupId
        createdAt = $export.createdAt
        type = 'logical'
        class = $class
        dir = $outDir
        count = $export.count
        uniqueIds = $export.uniqueIds
        canonicalSha256 = $export.canonicalSha256
        identityCount = $identityTotal
        encryptedSha256 = $encryptedSha
        codeFiles = if ($code) { $code.fileCount } else { 0 }
        storagePolicy = $config.StoragePolicy
        operator = $Operator
        host = $env:COMPUTERNAME
        result = 'PASS'
        elapsedMs = $elapsedMs
    }
    Add-BackupIndex -Root $config.Root -Record $record

    # 9. Retención.
    $retention = $null
    if (-not $NoRetention) {
        $retention = Invoke-RetentionPolicy -Config $config -Class $class -DryRun:$RetentionDryRun
    }

    $result.status = 'PASS'
    $result.backupId = $export.backupId
    $result.outDir = $outDir
    $result.count = $export.count
    $result.uniqueIds = $export.uniqueIds
    $result.canonicalSha256 = $export.canonicalSha256
    $result.identityCount = $identityTotal
    $result.encryptedSha256 = $encryptedSha
    $result.encryptedBytes = $encryption.encryptedBytes
    $result.codeFileCount = if ($code) { $code.fileCount } else { 0 }
    $result.plaintextInDestination = $false
    $result.destination = $destination
    $result.retention = $retention
    $result.elapsedMs = $elapsedMs

    Write-BackupLog -Root $config.Root -Message "FIN respaldo lógico PASS en $elapsedMs ms" -Level PASS
} catch {
    $result.status = 'FAIL'
    $result.error = $_.Exception.Message
    if (Test-Path -LiteralPath $config.Root) {
        try {
            Write-BackupLog -Root $config.Root -Message "FALLO respaldo lógico: $($_.Exception.Message)" -Level ERROR
        } catch {
            Write-Warning "No se pudo escribir el log en $($config.Root): $($_.Exception.Message)"
        }
    } else {
        Write-Warning "Destino no disponible ($($config.Root)): $($_.Exception.Message)"
    }
    throw
} finally {
    Remove-SecureTempDirectory -Path $stagingDir
    Remove-BackupLock -LockFile $lock
}

$result | ConvertTo-Json -Depth 8

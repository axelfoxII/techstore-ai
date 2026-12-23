#requires -Version 7.0
param(
    [switch]$KeepPlaintext,
    [string]$Operator = 'Alex Salvatierra'
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$config = Get-BackupConfig
$timestamp = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH-mm-ssZ')
$outDir = Join-Path $config.Root "physical\weekly\$timestamp"
$lock = $null
$containerStopped = $false
$startedAt = Get-Date
$stopwatch = [System.Diagnostics.Stopwatch]::StartNew()
$result = [ordered]@{
    status = 'FAIL'
    timestamp = $timestamp
    outDir = $outDir
    startedAt = $startedAt.ToUniversalTime().ToString('o')
}

function Start-ContainerAndWait {
    param($Config, [int]$TimeoutSeconds = 60)

    $null = docker start $Config.Container 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo arrancar $($Config.Container)"
    }

    $healthScript = Join-Path $Config.BackendRoot 'scripts\backup\health.mjs'
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    $lastError = ''

    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 700
        try {
            $health = Invoke-NodeJson -Script $healthScript -WorkingDirectory $Config.BackendRoot
            if ($health.status -eq 'PASS') {
                return $health
            }
            $lastError = ($health | ConvertTo-Json -Compress)
        } catch {
            $lastError = $_.Exception.Message
        }
    }

    throw "El servicio no volvió a estar sano en $TimeoutSeconds s: $lastError"
}

$healthScript = Join-Path $config.BackendRoot 'scripts\backup\health.mjs'

try {
    Assert-BackupDestination -Config $config
    New-Item -ItemType Directory -Force -Path $outDir | Out-Null
    $lock = New-BackupLock -Root $config.Root -Owner 'physical-weekly'
    Write-BackupLog -Root $config.Root -Message "INICIO respaldo físico del volumen $($config.Volume)"

    $freeGB = Assert-FreeSpace -Path $config.Root -MinFreeGB $config.MinFreeGB

    $before = Invoke-NodeJson -Script $healthScript -WorkingDirectory $config.BackendRoot
    Write-BackupLog -Root $config.Root -Message "Salud previa: $($before.count) registros, hash $($before.canonicalSha256)" -Level PASS

    $inspect = docker inspect $config.Container --format '{{.Id}}|{{.State.Status}}|{{.Image}}|{{range .Mounts}}{{.Name}}={{.Destination}};{{end}}' 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo inspeccionar $($config.Container)"
    }
    Write-BackupLog -Root $config.Root -Message "Contenedor: $inspect"

    if ($inspect -notmatch [regex]::Escape("$($config.Volume)=/home/dynamodblocal/data")) {
        throw "El volumen $($config.Volume) no está montado en /home/dynamodblocal/data"
    }

    $statBefore = docker exec $config.Container stat -c '%s' /home/dynamodblocal/data/shared-local-instance.db 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw 'No se pudo leer el tamaño del archivo de datos'
    }

    # Parada controlada y breve.
    $stopAt = Get-Date
    $null = docker stop --time 15 $config.Container 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo detener $($config.Container)"
    }
    $containerStopped = $true
    $stopMs = [int]((Get-Date) - $stopAt).TotalMilliseconds
    Write-BackupLog -Root $config.Root -Message "Contenedor detenido en $stopMs ms" -Level WARN

    $dataDir = Join-Path $outDir 'data'
    $null = docker cp "$($config.Container):/home/dynamodblocal/data/." $dataDir 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "docker cp falló (exit=$LASTEXITCODE)"
    }

    $dbFile = Join-Path $dataDir 'shared-local-instance.db'
    if (-not (Test-Path -LiteralPath $dbFile)) {
        throw "El copiado físico no contiene shared-local-instance.db"
    }

    $copyBytes = (Get-Item -LiteralPath $dbFile).Length
    if ([int64]$statBefore -ne $copyBytes) {
        throw "Tamaño copiado ($copyBytes) distinto del original ($statBefore)"
    }
    $dbSha = Get-Sha256 -Path $dbFile
    Write-BackupLog -Root $config.Root -Message "Copia física: $copyBytes B, hash $dbSha" -Level PASS

    # Restablecer el servicio.
    $health = Start-ContainerAndWait -Config $config
    $containerStopped = $false
    $stopwatch.Stop()
    $rtoSeconds = [math]::Round($stopwatch.Elapsed.TotalSeconds, 2)
    Write-BackupLog -Root $config.Root -Message "Servicio restablecido y verificado en $rtoSeconds s" -Level PASS

    if ($health.canonicalSha256 -ne $before.canonicalSha256) {
        throw "El catálogo cambió tras el ciclo físico ($($before.canonicalSha256) != $($health.canonicalSha256))"
    }

    # Empaquetar y cifrar.
    $tarPath = Join-Path $outDir 'volume-data.tar.gz'
    & tar -czf $tarPath -C $outDir 'data'
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $tarPath)) {
        throw "tar del volumen falló (exit=$LASTEXITCODE)"
    }

    $tarSha = Get-Sha256 -Path $tarPath
    $recipient = (Get-Content -LiteralPath $config.RecipientFile -Raw).Trim()
    $encryptedPath = Join-Path $outDir 'volume-data.tar.gz.age'
    Invoke-AgeEncrypt -AgeExe $config.AgeExe -Recipient $recipient -InFile $tarPath -OutFile $encryptedPath
    $encryptedSha = Get-Sha256 -Path $encryptedPath

    # Ida y vuelta.
    $roundtripDir = Join-Path $config.Root ('tmp\physical-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Force -Path $roundtripDir | Out-Null
    try {
        $decrypted = Join-Path $roundtripDir 'volume-data.tar.gz'
        Invoke-AgeDecrypt -AgeExe $config.AgeExe -IdentityFile $config.IdentityFile -InFile $encryptedPath -OutFile $decrypted
        if ((Get-Sha256 -Path $decrypted) -ne $tarSha) {
            throw 'El descifrado del respaldo físico no coincide'
        }
        New-Item -ItemType Directory -Force -Path (Join-Path $roundtripDir 'x') | Out-Null
        & tar -xzf $decrypted -C (Join-Path $roundtripDir 'x')
        if ($LASTEXITCODE -ne 0) { throw 'Extracción del tar físico falló' }
        $insideDb = Join-Path $roundtripDir 'x\data\shared-local-instance.db'
        if ((Get-Sha256 -Path $insideDb) -ne $dbSha) {
            throw 'El archivo de datos descifrado no coincide'
        }
    } finally {
        if (Test-Path -LiteralPath $roundtripDir) {
            Remove-Item -LiteralPath $roundtripDir -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    Remove-Item -LiteralPath $tarPath -Force
    if (-not $KeepPlaintext) {
        Remove-Item -LiteralPath $dataDir -Recurse -Force
    }

    $metadata = @{
        schemaVersion = 1
        type = 'physical'
        createdAt = (Get-Date).ToUniversalTime().ToString('o')
        volume = $config.Volume
        container = $config.Container
        containerId = ($inspect -split '\|')[0]
        dataFile = 'shared-local-instance.db'
        dataBytes = $copyBytes
        dataSha256 = $dbSha
        table = 'TechStoreProducts'
        counts = @{ records = $health.count; uniqueIds = $health.uniqueIds }
        canonicalSha256 = $health.canonicalSha256
        stopMs = $stopMs
        rtoSeconds = $rtoSeconds
        plaintextKept = [bool]$KeepPlaintext
        encryptedFile = 'volume-data.tar.gz.age'
        encryptedSha256 = $encryptedSha
        operator = $Operator
        host = $env:COMPUTERNAME
    }
    $metadata | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $outDir 'physical-manifest.json') -Encoding utf8

    # Destino único (D-01 T19-R1): sin copia en nube.
    $destination = [ordered]@{
        mode = $config.StoragePolicy
        root = $config.Root
        status = 'local-only'
    }

    Add-BackupIndex -Root $config.Root -Record @{
        type = 'physical'
        class = 'weekly'
        createdAt = $metadata.createdAt
        dir = $outDir
        dataSha256 = $dbSha
        encryptedSha256 = $encryptedSha
        count = $health.count
        canonicalSha256 = $health.canonicalSha256
        rtoSeconds = $rtoSeconds
        storagePolicy = $config.StoragePolicy
        operator = $Operator
        result = 'PASS'
    }

    $result.status = 'PASS'
    $result.dataBytes = $copyBytes
    $result.dataSha256 = $dbSha
    $result.encryptedSha256 = $encryptedSha
    $result.count = $health.count
    $result.canonicalSha256 = $health.canonicalSha256
    $result.stopMs = $stopMs
    $result.rtoSeconds = $rtoSeconds
    $result.destination = $destination
    $result.freeGB = $freeGB

    Write-BackupLog -Root $config.Root -Message "FIN respaldo físico PASS (RTO $rtoSeconds s)" -Level PASS
} catch {
    $result.status = 'FAIL'
    $result.error = $_.Exception.Message
    if (Test-Path -LiteralPath $config.Root) {
        try {
            Write-BackupLog -Root $config.Root -Message "FALLO respaldo físico: $($_.Exception.Message)" -Level ERROR
        } catch {
            Write-Warning "No se pudo escribir el log en $($config.Root): $($_.Exception.Message)"
        }
    } else {
        Write-Warning "Destino no disponible ($($config.Root)): $($_.Exception.Message)"
    }
    throw
} finally {
    if ($containerStopped) {
        try {
            $healthAfter = Start-ContainerAndWait -Config $config
            Write-BackupLog -Root $config.Root -Message "Contenedor restablecido en finally: $($healthAfter.count) registros" -Level WARN
        } catch {
            Write-BackupLog -Root $config.Root -Message "CRÍTICO: no se pudo restablecer el contenedor: $($_.Exception.Message)" -Level ERROR
        }
    }
    Remove-BackupLock -LockFile $lock
}

$result | ConvertTo-Json -Depth 8

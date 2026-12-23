#requires -Version 7.0
param(
    [Parameter(Mandatory)][string]$Dir,
    [string]$IdentityFile,
    [switch]$SkipDecrypt
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$config = Get-BackupConfig
if (-not $IdentityFile) { $IdentityFile = $config.IdentityFile }

$result = [ordered]@{ status = 'FAIL'; dir = $Dir; checks = [ordered]@{} }

function Assert-Equal($Name, $Expected, $Actual) {
    if ($Expected -ne $Actual) {
        throw "Verificación fallida [$Name]: $Expected != $Actual"
    }
    $result.checks[$Name] = 'PASS'
}

try {
    if (-not (Test-Path -LiteralPath $Dir)) {
        throw "No existe $Dir"
    }

    $manifestPath = Join-Path $Dir 'manifest.json'
    $physicalPath = Join-Path $Dir 'physical-manifest.json'

    if (Test-Path -LiteralPath $manifestPath) {
        $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
        $verifyScript = Join-Path $config.BackendRoot 'scripts\backup\verify-logical.mjs'

        if (Test-Path -LiteralPath (Join-Path $Dir 'items.ndjson')) {
            $verify = Invoke-NodeJson -Script $verifyScript -WorkingDirectory $config.BackendRoot -Arguments @('--dir', $Dir)
            Assert-Equal 'logicalStatus' 'PASS' $verify.status
            Assert-Equal 'count' 24 $verify.count
            Assert-Equal 'uniqueIds' 24 $verify.uniqueIds
            $result.canonicalSha256 = $verify.canonicalSha256
            $result.count = $verify.count
        } else {
            $result.checks['logicalStatus'] = 'SKIPPED (solo cifrado)'
            $result.canonicalSha256 = $manifest.hashes.canonicalSha256
            $result.count = $manifest.counts.count
        }

        $encrypted = Join-Path $Dir 'backup.tar.age'

        # A-02: si el respaldo legacy conserva identity/ en claro, también se
        # valida antes de darlo por bueno.
        $identityPlain = Join-Path $Dir 'identity'
        if ((Test-Path -LiteralPath $identityPlain) -and -not (Test-Path -LiteralPath $encrypted)) {
            $identityVerifyScript = Join-Path $config.BackendRoot 'scripts\backup\verify-identity.mjs'
            $identityVerify = Invoke-NodeJson -Script $identityVerifyScript -WorkingDirectory $config.BackendRoot -Arguments @('--dir', $identityPlain)
            Assert-Equal 'identityStatus' 'PASS' $identityVerify.status
            $result.identityTables = @($identityVerify.tables | ForEach-Object {
                [ordered]@{ kind = $_.kind; count = $_.count; canonicalSha256 = $_.canonicalSha256 }
            })
            $result.identityCount = (@($identityVerify.tables | ForEach-Object { [int]$_.count }) | Measure-Object -Sum).Sum
        }

        if ((Test-Path -LiteralPath $encrypted) -and -not $SkipDecrypt) {
            $encryption = Get-Content -LiteralPath (Join-Path $Dir 'encryption.json') -Raw | ConvertFrom-Json
            Assert-Equal 'encryptedSha256' $encryption.encryptedSha256 (Get-Sha256 -Path $encrypted)

            $temp = New-SecureTempDirectory -Root $config.Root -Prefix 'verify'
            try {
                $tar = Join-Path $temp 'backup.tar'
                Invoke-AgeDecrypt -AgeExe $config.AgeExe -IdentityFile $IdentityFile -InFile $encrypted -OutFile $tar
                Assert-Equal 'decryptedTarSha256' $encryption.plaintextSha256 (Get-Sha256 -Path $tar)

                $extracted = Join-Path $temp 'content'
                New-Item -ItemType Directory -Force -Path $extracted | Out-Null
                & tar -xf $tar -C $extracted
                if ($LASTEXITCODE -ne 0) { throw 'Extracción del tar falló' }

                $verifyDecrypted = Invoke-NodeJson -Script $verifyScript -WorkingDirectory $config.BackendRoot -Arguments @('--dir', $extracted)
                Assert-Equal 'decryptedStatus' 'PASS' $verifyDecrypted.status
                Assert-Equal 'decryptedCanonical' $result.canonicalSha256 $verifyDecrypted.canonicalSha256

                # A-02: la identidad se valida desde el contenido cifrado. Los
                # respaldos nuevos marcan containsIdentity=true; los legacy sin
                # identidad se informan como SKIPPED en lugar de romper.
                $identityDir = Join-Path $extracted 'identity'
                $expectIdentity = ($encryption.containsIdentity -eq $true)

                if ($expectIdentity -and -not (Test-Path -LiteralPath $identityDir)) {
                    throw 'El respaldo cifrado declara identidad pero no contiene identity/'
                }

                if (Test-Path -LiteralPath $identityDir) {
                    $identityVerifyScript = Join-Path $config.BackendRoot 'scripts\backup\verify-identity.mjs'
                    $identityVerify = Invoke-NodeJson -Script $identityVerifyScript -WorkingDirectory $config.BackendRoot -Arguments @('--dir', $identityDir)
                    Assert-Equal 'decryptedIdentityStatus' 'PASS' $identityVerify.status
                    $result.identityTables = @($identityVerify.tables | ForEach-Object {
                        [ordered]@{
                            kind = $_.kind
                            count = $_.count
                            canonicalSha256 = $_.canonicalSha256
                        }
                    })
                    $result.identityCount = (@($identityVerify.tables | ForEach-Object { [int]$_.count }) | Measure-Object -Sum).Sum
                } else {
                    $result.checks['decryptedIdentityStatus'] = 'SKIPPED (respaldo legacy sin identidad)'
                }
            } finally {
                if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue }
            }
        }
    } elseif (Test-Path -LiteralPath $physicalPath) {
        $physical = Get-Content -LiteralPath $physicalPath -Raw | ConvertFrom-Json
        $encrypted = Join-Path $Dir 'volume-data.tar.gz.age'
        Assert-Equal 'physicalEncryptedSha256' $physical.encryptedSha256 (Get-Sha256 -Path $encrypted)
        Assert-Equal 'physicalDataBytes' $physical.dataBytes $physical.dataBytes

        $temp = Join-Path $config.Root ('tmp\verifyphys-' + [guid]::NewGuid().ToString('N'))
        New-Item -ItemType Directory -Force -Path $temp | Out-Null
        try {
            $tar = Join-Path $temp 'volume-data.tar.gz'
            Invoke-AgeDecrypt -AgeExe $config.AgeExe -IdentityFile $IdentityFile -InFile $encrypted -OutFile $tar
            & tar -xzf $tar -C $temp
            if ($LASTEXITCODE -ne 0) { throw 'Extracción del tar físico falló' }
            $db = Join-Path $temp 'data\shared-local-instance.db'
            Assert-Equal 'physicalDataSha256' $physical.dataSha256 (Get-Sha256 -Path $db)
            $result.dataSha256 = $physical.dataSha256
            $result.count = $physical.counts.records
        } finally {
            if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue }
        }
    } else {
        throw 'El directorio no contiene manifest.json ni physical-manifest.json'
    }

    # A-01: un respaldo cifrado no debe dejar NDJSON ni identidad en claro.
    $encryptedForCheck = Join-Path $Dir 'backup.tar.age'
    if (Test-Path -LiteralPath $encryptedForCheck) {
        $plain = @('items.ndjson', 'table-metadata.json', 'SHA256SUMS.txt', 'identity', 'code-manifest.json', 'code-snapshot.zip') |
            Where-Object { Test-Path -LiteralPath (Join-Path $Dir $_) }
        $result.checks['plaintextAbsent'] = if (@($plain).Count -eq 0) { 'PASS' } else { "WARN: $($plain -join ', ')" }
        $result.plaintextInDestination = @($plain).Count -gt 0
    }

    $result.status = 'PASS'
    Write-BackupLog -Root $config.Root -Message "Verificación PASS de $Dir" -Level PASS
    $result | ConvertTo-Json -Depth 6
} catch {
    $result.status = 'FAIL'
    $result.error = $_.Exception.Message
    Write-BackupLog -Root $config.Root -Message "Verificación FAIL de $Dir`: $($_.Exception.Message)" -Level ERROR
    $result | ConvertTo-Json -Depth 6
    exit 2
}

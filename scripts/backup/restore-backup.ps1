#requires -Version 7.0
param(
    [Parameter(Mandatory)][string]$Dir,
    [Parameter(Mandatory)][string]$TargetTable,
    [switch]$FromEncrypted,
    [switch]$IncludeIdentity,
    [string]$UsersTargetTable,
    [string]$SessionsTargetTable,
    [string]$IdentityFile
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$config = Get-BackupConfig
if (-not $IdentityFile) { $IdentityFile = $config.IdentityFile }

$temp = $null
$sourceDir = $Dir
$output = [ordered]@{
    status = 'FAIL'
    targetTable = $TargetTable
    sourceBackup = $Dir
}

try {
    # A-02: nunca restaurar sobre tablas comerciales.
    Assert-IsolatedTableName -Table $TargetTable -Label 'tabla destino de productos'

    if ($IncludeIdentity) {
        if (-not $UsersTargetTable -or -not $SessionsTargetTable) {
            throw 'Con -IncludeIdentity debe indicar -UsersTargetTable y -SessionsTargetTable'
        }
        Assert-IsolatedTableName -Table $UsersTargetTable -Label 'tabla destino de usuarios'
        Assert-IsolatedTableName -Table $SessionsTargetTable -Label 'tabla destino de sesiones'
    }

    # Los respaldos nuevos no conservan items.ndjson en claro: se descifra
    # automáticamente cuando no hay contenido plano.
    $plainItems = Join-Path $Dir 'items.ndjson'
    $mustDecrypt = $FromEncrypted -or -not (Test-Path -LiteralPath $plainItems)

    if ($mustDecrypt) {
        $encrypted = Join-Path $Dir 'backup.tar.age'
        if (-not (Test-Path -LiteralPath $encrypted)) {
            throw "No existe $encrypted y no hay items.ndjson en claro"
        }

        $temp = New-SecureTempDirectory -Root $config.Root -Prefix 'restore'
        $tar = Join-Path $temp 'backup.tar'
        Invoke-AgeDecrypt -AgeExe $config.AgeExe -IdentityFile $IdentityFile -InFile $encrypted -OutFile $tar
        $sourceDir = Join-Path $temp 'content'
        New-Item -ItemType Directory -Force -Path $sourceDir | Out-Null
        & tar -xf $tar -C $sourceDir
        if ($LASTEXITCODE -ne 0) { throw 'Extracción del tar falló' }
    }

    $manifest = Get-Content -LiteralPath (Join-Path $sourceDir 'manifest.json') -Raw | ConvertFrom-Json
    $restoreScript = Join-Path $config.BackendRoot 'scripts\backup\restore-logical.mjs'

    $restore = Invoke-NodeJson -Script $restoreScript -WorkingDirectory $config.BackendRoot -Arguments @(
        '--dir', $sourceDir,
        '--table', $TargetTable,
        '--expect-hash', $manifest.hashes.canonicalSha256
    )
    $output.products = $restore

    if ($IncludeIdentity) {
        $identityDir = Join-Path $sourceDir 'identity'
        if (-not (Test-Path -LiteralPath $identityDir)) {
            throw 'El respaldo no contiene identity/'
        }

        # A-02: validar manifiestos, hashes y datos antes de escribir.
        $identityVerifyScript = Join-Path $config.BackendRoot 'scripts\backup\verify-identity.mjs'
        $identityVerify = Invoke-NodeJson -Script $identityVerifyScript -WorkingDirectory $config.BackendRoot -Arguments @('--dir', $identityDir)
        if ($identityVerify.status -ne 'PASS') {
            throw "Verificación de identidad falló: $($identityVerify.errors -join '; ')"
        }

        $usersManifest = Get-Content -LiteralPath (Join-Path $identityDir 'users\manifest.json') -Raw | ConvertFrom-Json
        $sessionsManifest = Get-Content -LiteralPath (Join-Path $identityDir 'sessions\manifest.json') -Raw | ConvertFrom-Json

        $identityRestoreScript = Join-Path $config.BackendRoot 'scripts\backup\restore-identity.mjs'
        $identityRestore = Invoke-NodeJson -Script $identityRestoreScript -WorkingDirectory $config.BackendRoot -Arguments @(
            '--dir', $identityDir,
            '--users-table', $UsersTargetTable,
            '--sessions-table', $SessionsTargetTable,
            '--expect-users-hash', $usersManifest.hashes.canonicalSha256,
            '--expect-sessions-hash', $sessionsManifest.hashes.canonicalSha256
        )
        $output.identity = $identityRestore
    }

    $output.status = 'PASS'
    $output | ConvertTo-Json -Depth 10
} catch {
    $output.status = 'FAIL'
    $output.error = $_.Exception.Message
    $output | ConvertTo-Json -Depth 10
    exit 2
} finally {
    Remove-SecureTempDirectory -Path $temp
}

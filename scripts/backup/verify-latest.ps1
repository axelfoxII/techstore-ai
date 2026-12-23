#requires -Version 7.0
param(
    [switch]$PhysicalOnly
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$config = Get-BackupConfig
$failures = @()
$checked = @()

function Get-LatestComplete {
    param([string]$BasePath)

    if (-not (Test-Path -LiteralPath $BasePath)) { return $null }

    return Get-ChildItem -LiteralPath $BasePath -Directory |
        Where-Object {
            (Test-Path -LiteralPath (Join-Path $_.FullName 'manifest.json')) -or
            (Test-Path -LiteralPath (Join-Path $_.FullName 'physical-manifest.json'))
        } |
        Sort-Object Name -Descending |
        Select-Object -First 1
}

try {
    if (-not $PhysicalOnly) {
        $logicalRoot = Join-Path $config.Root 'logical'
        foreach ($class in 'daily', 'weekly', 'monthly') {
            $latest = Get-LatestComplete -BasePath (Join-Path $logicalRoot $class)
            if (-not $latest) {
                Write-BackupLog -Root $config.Root -Message "Verificación: sin respaldos $class" -Level WARN
                continue
            }
            try {
                $verifyScript = Join-Path $PSScriptRoot 'verify-backup.ps1'
                $out = & $verifyScript -Dir $latest.FullName 2>&1
                $json = ($out | Out-String) | ConvertFrom-Json
                if ($json.status -ne 'PASS') { throw "status=$($json.status)" }
                $checked += [pscustomobject]@{ type = "logical/$class"; dir = $latest.FullName; status = 'PASS'; hash = $json.canonicalSha256 }
                Write-BackupLog -Root $config.Root -Message "Verificación programada PASS: logical/$class $($latest.Name)" -Level PASS
            } catch {
                $failures += "logical/$class $($latest.Name): $($_.Exception.Message)"
                Write-BackupLog -Root $config.Root -Message "Verificación programada FAIL: logical/$class $($latest.Name): $($_.Exception.Message)" -Level ERROR
            }
        }
    }

    $physicalRoot = Join-Path $config.Root 'physical\weekly'
    $latestPhysical = Get-LatestComplete -BasePath $physicalRoot
    if ($latestPhysical) {
        try {
            $verifyScript = Join-Path $PSScriptRoot 'verify-backup.ps1'
            $out = & $verifyScript -Dir $latestPhysical.FullName 2>&1
            $json = ($out | Out-String) | ConvertFrom-Json
            if ($json.status -ne 'PASS') { throw "status=$($json.status)" }
            $checked += [pscustomobject]@{ type = 'physical/weekly'; dir = $latestPhysical.FullName; status = 'PASS'; hash = $json.dataSha256 }
            Write-BackupLog -Root $config.Root -Message "Verificación programada PASS: physical/weekly $($latestPhysical.Name)" -Level PASS
        } catch {
            $failures += "physical/weekly $($latestPhysical.Name): $($_.Exception.Message)"
            Write-BackupLog -Root $config.Root -Message "Verificación programada FAIL: physical/weekly $($latestPhysical.Name): $($_.Exception.Message)" -Level ERROR
        }
    }

    @{
        status = if ($failures.Count -eq 0) { 'PASS' } else { 'FAIL' }
        checked = $checked
        failures = $failures
        timestamp = (Get-Date).ToUniversalTime().ToString('o')
    } | ConvertTo-Json -Depth 6

    if ($failures.Count -gt 0) { exit 2 }
} catch {
    Write-BackupLog -Root $config.Root -Message "Verificación programada FAIL: $($_.Exception.Message)" -Level ERROR
    @{ status = 'FAIL'; error = $_.Exception.Message } | ConvertTo-Json
    exit 2
}

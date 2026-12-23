#requires -Version 7.0
param(
    [ValidateSet('daily', 'weekly', 'monthly')][string]$Class = 'daily',
    [int]$Keep = 0,
    [string]$BasePath,
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$config = Get-BackupConfig
$result = Invoke-RetentionPolicy -Config $config -Class $Class -Keep $Keep -BasePath $BasePath -DryRun:$DryRun
$result | ConvertTo-Json -Depth 6

#requires -Version 7.0
param(
    [switch]$Unregister
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$config = Get-BackupConfig
$pwsh = (Get-Command pwsh).Source
$taskPrefix = 'TechStoreAI'
$results = @()

function Register-TechStoreTask {
    param(
        [string]$Name,
        [string]$ScriptPath,
        [string[]]$ScriptArgs,
        $Trigger,
        [string]$Description
    )

    $existing = Get-ScheduledTask -TaskName $Name -ErrorAction SilentlyContinue
    if ($existing) {
        Unregister-ScheduledTask -TaskName $Name -Confirm:$false
    }

    $action = New-ScheduledTaskAction -Execute $pwsh -Argument (
        '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "{0}" {1}' -f $ScriptPath, ($ScriptArgs -join ' ')
    ) -WorkingDirectory $config.RepoRoot
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)
    $principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited

    Register-ScheduledTask -TaskName $Name -Action $action -Trigger $Trigger -Settings $settings -Principal $principal -Description $Description | Out-Null

    $task = Get-ScheduledTask -TaskName $Name
    return [pscustomobject]@{
        name = $Name
        state = $task.State
        trigger = $Trigger.CimClass.CimClassName
        script = $ScriptPath
        principal = $principal.UserId
        logonType = 'Interactive'
        runLevel = 'Limited'
    }
}

try {
    if ($Unregister) {
        foreach ($name in "$taskPrefix-Backup-Daily", "$taskPrefix-Backup-Physical", "$taskPrefix-Verify-Latest") {
            $existing = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
            if ($existing) {
                Unregister-ScheduledTask -TaskName $name -Confirm:$false
                $results += [pscustomobject]@{ name = $name; state = 'removed' }
            }
        }
        $results | ConvertTo-Json -Depth 5
        exit 0
    }

    $results += Register-TechStoreTask -Name "$taskPrefix-Backup-Daily" `
        -ScriptPath (Join-Path $PSScriptRoot 'backup-techstore.ps1') `
        -ScriptArgs @('-Class', 'auto') `
        -Trigger (New-ScheduledTaskTrigger -Daily -At '02:00') `
        -Description 'TechStore AI: respaldo logico diario cifrado en el disco externo G:.'

    $results += Register-TechStoreTask -Name "$taskPrefix-Backup-Physical" `
        -ScriptPath (Join-Path $PSScriptRoot 'backup-physical.ps1') `
        -ScriptArgs @() `
        -Trigger (New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At '03:30') `
        -Description 'TechStore AI: respaldo fisico semanal del volumen con parada breve.'

    $results += Register-TechStoreTask -Name "$taskPrefix-Verify-Latest" `
        -ScriptPath (Join-Path $PSScriptRoot 'verify-latest.ps1') `
        -ScriptArgs @() `
        -Trigger (New-ScheduledTaskTrigger -Daily -At '04:30') `
        -Description 'TechStore AI: verificacion diaria de integridad del ultimo respaldo.'

    Write-BackupLog -Root $config.Root -Message "Tareas programadas registradas: $($results.name -join ', ')" -Level PASS
    $results | ConvertTo-Json -Depth 5
} catch {
    Write-BackupLog -Root $config.Root -Message "Fallo al registrar tareas: $($_.Exception.Message)" -Level ERROR
    @{ status = 'FAIL'; error = $_.Exception.Message } | ConvertTo-Json
    exit 2
}

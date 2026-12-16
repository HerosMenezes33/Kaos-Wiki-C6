<#
.SYNOPSIS
  Registers the universal Windows Task Scheduler task 'KAOS Research Engine Watchdog'.
.DESCRIPTION
  Configures native Windows persistence:
  - Trigger 1: AtLogOn (+30s delay) for automatic recovery after Windows reboot/power loss.
  - Trigger 2: Every 5 minutes indefinitely (safety net that restarts Watchdog if it ever stops).
  - MultipleInstances=IgnoreNew (prevents duplicate instances).
  - RestartCount=3, RestartInterval=1min, RunLevel=Limited (minimum privileges, zero stored passwords).
  - Never reboots the machine.
#>
param(
    [string]$TaskName = "KAOS Research Engine Watchdog"
)

$ErrorActionPreference = "Stop"
$EngineDir = $PSScriptRoot
$Launcher = Join-Path $EngineDir "start-watchdog.ps1"
if (!(Test-Path $Launcher)) { throw "Launcher nao encontrado: $Launcher" }

$PsArgs = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Launcher`""

$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument $PsArgs -WorkingDirectory $EngineDir
$triggerLogon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$triggerLogon.Delay = "PT30S"
$triggerPeriodic = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
$settings = New-ScheduledTaskSettingsSet `
    -MultipleInstances IgnoreNew `
    -StartWhenAvailable `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Hours 0) `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1)
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited

Register-ScheduledTask `
    -TaskName $TaskName `
    -Action $action `
    -Trigger @($triggerLogon, $triggerPeriodic) `
    -Settings $settings `
    -Principal $principal `
    -Description "KAOS Research Engine V3 Universal Watchdog — autonomous heartbeat monitoring, checkpoint recovery, and duplicate prevention." `
    -Force | Out-Null

$task = Get-ScheduledTask -TaskName $TaskName
$info = Get-ScheduledTaskInfo -TaskName $TaskName
Write-Output ("TASK_REGISTERED: Name='{0}' | State={1} | Triggers={2} | MultipleInstances={3} | RunLevel={4}" -f $task.TaskName, $task.State, $task.Triggers.Count, $task.Settings.MultipleInstances, $task.Principal.RunLevel)
Write-Output ("TASK_ACTION: Execute={0} | Args={1}" -f $task.Actions[0].Execute, $task.Actions[0].Arguments)
Write-Output ("TASK_NEXT_RUN: {0}" -f $info.NextRunTime)

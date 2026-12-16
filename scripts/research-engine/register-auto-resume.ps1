<#
.SYNOPSIS
  Registers Windows auto-resume for KAOS Research Engine (L2Servera recovery + port 8094 mirror)
  without duplicating processes.
#>
$ErrorActionPreference = 'Stop'

$taskName = 'KAOS Research Engine L2Servera'
$launcher = 'D:\Projetos\KAOS-Atlas\scripts\research-engine\start-research-engine.ps1'
$psArgs = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$launcher`""

$registeredMethod = $null

try {
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $psArgs -WorkingDirectory 'D:\KAOS-Research\L2Servera-Local'
  $triggerLogon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
  $triggerLogon.Delay = 'PT30S'
  $triggerWatchdog = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Minutes 15) -RepetitionDuration (New-TimeSpan -Days 365)
  $settings = New-ScheduledTaskSettingsSet `
    -MultipleInstances IgnoreNew `
    -StartWhenAvailable `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Hours 0) `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 5)
  $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited

  Register-ScheduledTask -TaskName $taskName -Action $action -Trigger @($triggerLogon, $triggerWatchdog) -Settings $settings -Principal $principal -Force | Out-Null
  $registeredMethod = "Windows Scheduled Task '$taskName' (AtLogOn +30s + 15min watchdog, MultipleInstances=IgnoreNew)"
} catch {
  Write-Warning "ScheduledTask registration failed ($($_.Exception.Message)); falling back to HKCU Run key."
  $runKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
  $cmdVal = "powershell.exe $psArgs"
  Set-ItemProperty -Path $runKey -Name 'KAOSResearchEngineL2Servera' -Value $cmdVal
  $registeredMethod = "HKCU Run key 'KAOSResearchEngineL2Servera'"
}

Write-Output "AUTO_RESUME_REGISTERED=$registeredMethod"
Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue | Select-Object TaskName, State, TaskPath | Format-Table -AutoSize

<#
.SYNOPSIS
  Displays live KAOS Research Engine progress, throughput, ETA, active PIDs, and port 8094 status.
#>
$ErrorActionPreference = 'Stop'
$venvPython = 'D:\KAOS-Research\.venv\Scripts\python.exe'
$engineScript = 'D:\Projetos\KAOS-Atlas\scripts\research-engine\engine.py'
$mdReport = 'D:\KAOS-Research\reports\research-engine-progress.md'

Write-Host "=== ACTIVE PROCESSES (KAOS Research Engine & Mirror 8094) ==="
Get-CimInstance Win32_Process | Where-Object {
  $_.Name -match '^python' -and ($_.CommandLine -match 'research-engine\\engine\.py|mirror_v5\.py')
} | Select-Object ProcessId, ParentProcessId, CreationDate, CommandLine | Format-List

if (Test-Path $mdReport) {
  Write-Host "=== LIVE REPORT ($mdReport) ==="
  Get-Content -Path $mdReport -Encoding UTF8
} else {
  & $venvPython $engineScript --mode l2servera --status
}

<#
.SYNOPSIS
  Starts/resumes KAOS Research Engine (L2Servera recovery) and ensures mirror_v5.py on port 8094 is running.
  Safe to call repeatedly (AtLogOn, watchdog, or manual): never duplicates mirror_v5.py or engine.py.
#>
param(
  [int]$Workers = 4,
  [int]$InitialWorkers = 2,
  [double]$Delay = 0.5,
  [double]$MinDelay = 0.25,
  [switch]$NoWaitMirror
)

$ErrorActionPreference = 'Stop'

# KAOS Gamer Mode & Dota 2 Guard (never launch scrapers/mirrors while gaming)
if (Get-Process -Name 'dota2' -ErrorAction SilentlyContinue) { exit 0 }
$kaosStateFile = 'D:\KAOS-Research\KaosControl\state.json'
if (Test-Path $kaosStateFile) {
  try {
    $st = Get-Content -LiteralPath $kaosStateFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($st.mode -eq 'gamer') { exit 0 }
  } catch {}
}

$venvPython = 'D:\KAOS-Research\.venv\Scripts\python.exe'
$engineScript = 'D:\Projetos\KAOS-Atlas\scripts\research-engine\engine.py'
$mirrorScript = 'D:\KAOS-Research\L2Servera-Local\mirror_v5.py'
$mirrorDir = 'D:\KAOS-Research\L2Servera-Local'
$logDir = 'D:\KAOS-Research\logs'
$launcherLog = Join-Path $logDir 'research-engine-launcher.log'
$pidFile = Join-Path $mirrorDir 'research-engine.pid'

New-Item -ItemType Directory -Path $logDir -Force | Out-Null

function Write-Log([string]$msg) {
  $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [LAUNCHER] $msg"
  Add-Content -Path $launcherLog -Value $line -Encoding UTF8
  Write-Output $line
}

if (-not (Test-Path $venvPython)) {
  Write-Log "ERROR: Python venv not found at $venvPython"
  exit 1
}

# 1. Preserve or start L2Servera-Local mirror on port 8094 without duplicating
$port8094 = Get-NetTCPConnection -LocalPort 8094 -State Listen -ErrorAction SilentlyContinue
if ($port8094) {
  Write-Log "Mirror port 8094 already active (PID $($port8094[0].OwningProcess)) - preserved."
} else {
  Write-Log "Port 8094 not listening; starting mirror_v5.py..."
  $mirrorOut = Join-Path $logDir 'mirror-8094.out.log'
  $mirrorErr = Join-Path $logDir 'mirror-8094.err.log'
  Start-Process -FilePath $venvPython `
    -ArgumentList "`"$mirrorScript`"" `
    -WorkingDirectory $mirrorDir `
    -WindowStyle Hidden `
    -RedirectStandardOutput $mirrorOut `
    -RedirectStandardError $mirrorErr | Out-Null

  if (-not $NoWaitMirror) {
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep -Seconds 1
      try {
        $resp = Invoke-WebRequest -Uri 'http://127.0.0.1:8094/audit' -UseBasicParsing -TimeoutSec 3
        if ($resp.StatusCode -eq 200) { $ready = $true; break }
      } catch {}
    }
    if ($ready) {
      Write-Log "Mirror port 8094 ready (HTTP 200 on /audit)."
    } else {
      Write-Log "WARNING: Mirror port 8094 did not answer within 30s; engine will still proceed safely."
    }
  }
}

# 2. Check for already-running KAOS Research Engine instance (PID file + command-line check)
if (Test-Path $pidFile) {
  $rawPid = (Get-Content -Path $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  if ($rawPid -match '^\d+$') {
    $existing = Get-Process -Id ([int]$rawPid) -ErrorAction SilentlyContinue
    if ($existing) {
      Write-Log "KAOS Research Engine already running (PID $rawPid) - skipping duplicate launch."
      exit 0
    }
  }
}

$runningEngines = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
  $_.Name -match '^python' -and $_.CommandLine -match 'research-engine\\engine\.py' -and $_.CommandLine -match '--mode\s+l2servera'
}
if ($runningEngines) {
  $pids = ($runningEngines | ForEach-Object { $_.ProcessId }) -join ','
  Write-Log "KAOS Research Engine already active in process table (PID(s): $pids) - skipping duplicate launch."
  exit 0
}

# 3. Ensure no legacy recover_all.py / recover_missing_v5.py is competing for l2-servera.com
$legacy = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
  $_.Name -match '^python' -and $_.CommandLine -match 'L2Servera-Local\\(recover_all|recover_missing|recover_missing_v5)\.py'
}
if ($legacy) {
  foreach ($proc in $legacy) {
    Write-Log "Stopping legacy extractor PID $($proc.ProcessId) ($($proc.CommandLine)) before starting v2 engine."
    Stop-Process -Id $proc.ProcessId -Force -ErrorAction SilentlyContinue
  }
}

# 4. Launch KAOS Research Engine v2 in background (FileLock inside engine.py provides hard mutual exclusion)
$argsList = @(
  "`"$engineScript`"",
  "--mode", "l2servera",
  "--import-legacy",
  "--continuous",
  "--workers", "$Workers",
  "--initial-workers", "$InitialWorkers",
  "--delay", "$Delay",
  "--min-delay", "$MinDelay"
)
$engineOut = Join-Path $logDir 'research-engine-stdout.log'
$engineErr = Join-Path $logDir 'research-engine-stderr.log'

$procObj = Start-Process -FilePath $venvPython `
  -ArgumentList ($argsList -join ' ') `
  -WorkingDirectory $mirrorDir `
  -WindowStyle Hidden `
  -RedirectStandardOutput $engineOut `
  -RedirectStandardError $engineErr `
  -PassThru

Write-Log "Started KAOS Research Engine v2 (Launcher PID $($procObj.Id), workers=$InitialWorkers..$Workers, delay=$MinDelay..$Delay s)."
exit 0

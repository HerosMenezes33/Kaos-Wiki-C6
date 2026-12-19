<#
.SYNOPSIS
  Starts the KAOS Watchdog autonomous supervisor (one-shot sweep or persistent detached daemon).
  Completely independent of AI sessions and terminals; prevents duplicate instances via FileLock + PID identity.
#>
param(
    [switch]$Once,
    [double]$Interval = 30.0,
    [string]$MissionsDb = "D:\KAOS-Research\missions\kaos-missions.sqlite",
    [string]$WatchdogDir = "D:\KAOS-Research\watchdog"
)

$ErrorActionPreference = "Stop"

# KAOS Gamer Mode & Dota 2 Guard (never launch or flash terminals while gaming)
$KaosStateFile = "D:\KAOS-Research\KaosControl\state.json"
if (Get-Process -Name "dota2" -ErrorAction SilentlyContinue) { exit 0 }
if (Test-Path $KaosStateFile) {
    try {
        $st = Get-Content -LiteralPath $KaosStateFile -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($st.mode -eq "gamer") { exit 0 }
    } catch {}
}

$EngineDir = $PSScriptRoot
$PythonExe = "D:\KAOS-Research\.venv\Scripts\python.exe"
$KaosPy = Join-Path $EngineDir "kaos.py"

if (!(Test-Path $PythonExe)) { throw "Python .venv nao encontrado em $PythonExe" }
if (!(Test-Path $WatchdogDir)) { New-Item -ItemType Directory -Path $WatchdogDir -Force | Out-Null }

$env:PYTHONUTF8 = "1"
$env:PYTHONIOENCODING = "utf-8"

if ($Once) {
    & $PythonExe $KaosPy "watchdog" "--once" "--missions-db" $MissionsDb "--watchdog-dir" $WatchdogDir
    exit $LASTEXITCODE
}

# Check identity-verified existing Watchdog before spawning
$PidFile = Join-Path $WatchdogDir "watchdog.pid"
if (Test-Path $PidFile) {
    try {
        $meta = Get-Content -LiteralPath $PidFile -Raw | ConvertFrom-Json
        if ($meta.pid) {
            $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $([int]$meta.pid)" -ErrorAction SilentlyContinue
            if ($proc -and $proc.CommandLine -match "watchdog") {
                Write-Output "KAOS Watchdog ja ativo (PID=$($meta.pid)). Nenhuma duplicata iniciada."
                exit 0
            }
        }
    } catch {}
}

$StdoutLog = Join-Path $WatchdogDir "watchdog-stdout.log"
$StderrLog = Join-Path $WatchdogDir "watchdog-stderr.log"

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $PythonExe
$psi.Arguments = "`"$KaosPy`" watchdog --daemon --interval $Interval --missions-db `"$MissionsDb`" --watchdog-dir `"$WatchdogDir`""
$psi.WorkingDirectory = $EngineDir
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $true
$psi.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Hidden

$procObj = [System.Diagnostics.Process]::Start($psi)
if (-not $procObj) {
    Write-Error "Falha ao iniciar KAOS Watchdog oculto."
    exit 1
}
Start-Sleep -Seconds 2
Write-Output ("WATCHDOG_LAUNCHED: PID={0} | Dir={1} | Interval={2}s | Hidden=True" -f $procObj.Id, $WatchdogDir, $Interval)
exit 0

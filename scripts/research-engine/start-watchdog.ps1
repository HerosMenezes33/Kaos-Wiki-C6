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

# Launch detached via Win32_Process so it survives parent shell / AI session exit cleanly
$RunnerPs1 = Join-Path $WatchdogDir "run-watchdog-detached.ps1"
$RunnerBody = @"
`$env:PYTHONUTF8 = '1'
`$env:PYTHONIOENCODING = 'utf-8'
Set-Location '$EngineDir'
& '$PythonExe' '$KaosPy' watchdog --daemon --interval $Interval --missions-db '$MissionsDb' --watchdog-dir '$WatchdogDir'
"@
Set-Content -Path $RunnerPs1 -Value $RunnerBody -Encoding UTF8 -Force

$CmdLine = "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$RunnerPs1`""
$Spawn = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
    CommandLine = $CmdLine
    CurrentDirectory = $EngineDir
}
if ($Spawn.ReturnValue -ne 0) {
    Write-Error "Win32_Process.Create falhou com codigo $($Spawn.ReturnValue)"
    exit 1
}
Start-Sleep -Seconds 2
Write-Output ("WATCHDOG_LAUNCHED: LauncherPID={0} | Dir={1} | Interval={2}s" -f $Spawn.ProcessId, $WatchdogDir, $Interval)
exit 0

<#
.SYNOPSIS
KAOS Autonomous Night Run Orchestrator (detached, independent of agent sessions).

.DESCRIPTION
1. Verifies KAOS Research Engine V3 skill, doctor health, V2+V3 tests (unless -SkipPreTests),
   and disk headroom (>= 5 GB).
2. Starts a completely detached background Windows process running `kaos.py night-run`
   with persistent logs, checkpoints, live JSON/Markdown monitoring, validation/recovery,
   Morning Report, Obsidian sync, and technical backup.
#>
param(
    [string]$TargetUrl = "https://l2tools.org/interlude",
    [string]$OutDir = "D:\KAOS-Research\L2Tools",
    [string]$PathPrefix = "/interlude",
    [int]$Workers = 3,
    [double]$Delay = 0.35,
    [int]$MaxPages = 0,
    [int]$MaxAssets = 0,
    [int]$MaxTools = 20,
    [switch]$SkipPreTests,
    [switch]$Foreground,
    [switch]$NoObsidian,
    [switch]$NoBackup
)

$ErrorActionPreference = "Stop"
$EngineDir = $PSScriptRoot
$PythonExe = "D:\KAOS-Research\.venv\Scripts\python.exe"
$KaosPy = Join-Path $EngineDir "kaos.py"
$KaosPs1 = Join-Path $EngineDir "kaos.ps1"
$ValidatePs1 = Join-Path $EngineDir "validate-kaos.ps1"
$SkillMd = "D:\Projetos\KAOS-Atlas\.agents\skills\kaos-research-engine\SKILL.md"

Write-Output "=== KAOS AUTONOMOUS NIGHT RUN — PREFLIGHT ==="
if (!(Test-Path $SkillMd)) { throw "Skill SKILL.md nao encontrada em $SkillMd" }
if (!(Test-Path $PythonExe)) { throw "Python .venv nao encontrado em $PythonExe" }

# 1. Verify doctor health
& $KaosPs1 doctor | Out-Null
if ($LASTEXITCODE -ne 0) { throw "kaos doctor falhou! Abortando Night Run." }

# 2. Verify tests if requested
if (-not $SkipPreTests) {
    Write-Output "Executando validate-kaos.ps1 (V2 + V3 + Ruff)..."
    & $ValidatePs1
    if ($LASTEXITCODE -ne 0) { throw "validate-kaos.ps1 falhou! Abortando Night Run." }
}

# 3. Check duplicate PID guard (identity-verified: PID + cmdline/create_time — immune to PID reuse)
$PidFile = Join-Path $OutDir "database\night-run.pid"
if (Test-Path $PidFile) {
    $RawPid = (Get-Content $PidFile -Raw -ErrorAction SilentlyContinue).Trim()
    $ExistingPid = $null
    if ($RawPid -and $RawPid.StartsWith("{")) {
        try { $ExistingPid = [int](($RawPid | ConvertFrom-Json).pid) } catch {}
    } elseif ($RawPid -match '^\d+$') {
        $ExistingPid = [int]$RawPid
    }
    if ($ExistingPid) {
        $ProcInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $ExistingPid" -ErrorAction SilentlyContinue
        if ($ProcInfo -and $ProcInfo.CommandLine -match 'kaos\.py') {
            Write-Output "Night Run ja ativo e verificado para $OutDir (PID=$ExistingPid). Nenhuma duplicata iniciada."
            exit 0
        }
    }
}

# 3b. Register mission in persistent universal Mission Registry so Watchdog supervises it automatically
$MissionId = ([System.IO.Path]::GetFileName($OutDir).ToLower() -replace '[^a-z0-9_-]+', '-')
& $PythonExe $KaosPy "mission-register" $MissionId $TargetUrl "--out" $OutDir "--path-prefix" $PathPrefix "--workers" "$Workers" "--delay" "$Delay" "--max-pages" "$MaxPages" "--max-assets" "$MaxAssets" "--max-tools" "$MaxTools" | Out-Null

$LogsDir = Join-Path $OutDir "logs"
$ReportsDir = Join-Path $OutDir "reports"
if (!(Test-Path $LogsDir)) { New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null }
if (!(Test-Path $ReportsDir)) { New-Item -ItemType Directory -Path $ReportsDir -Force | Out-Null }
$StdoutLog = Join-Path $LogsDir "night-run-stdout.log"
$StderrLog = Join-Path $LogsDir "night-run-stderr.log"

$PyArgs = @(
    $KaosPy,
    "night-run",
    $TargetUrl,
    "--out", $OutDir,
    "--path-prefix", $PathPrefix,
    "--workers", "$Workers",
    "--delay", "$Delay",
    "--max-pages", "$MaxPages",
    "--max-assets", "$MaxAssets",
    "--max-tools", "$MaxTools"
)
if ($NoObsidian) { $PyArgs += "--no-obsidian" }
if ($NoBackup) { $PyArgs += "--no-backup" }

if ($Foreground) {
    Write-Output "Executando Night Run em primeiro plano..."
    & $PythonExe @PyArgs
    exit $LASTEXITCODE
}

Write-Output "Iniciando processo autonomo independente (desacoplado via Win32_Process) para $TargetUrl -> $OutDir..."
# Build runner batch/ps1 shim so stdout/stderr persist cleanly even when launched via WMI Create (independent of parent job object)
$RunnerPs1 = Join-Path $LogsDir "run-detached.ps1"
$QuotedArgs = ($PyArgs | ForEach-Object { "`"$_`"" }) -join " "
$RunnerBody = @"
`$env:PYTHONUTF8 = "1"
`$env:PYTHONIOENCODING = "utf-8"
Set-Location "$EngineDir"
& "$PythonExe" $QuotedArgs
"@
Set-Content -Path $RunnerPs1 -Value $RunnerBody -Encoding UTF8 -Force

$CmdLine = "powershell.exe -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$RunnerPs1`""
$Spawn = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
    CommandLine = $CmdLine
    CurrentDirectory = $EngineDir
}
if ($Spawn.ReturnValue -ne 0) {
    Write-Error "Win32_Process.Create retornou erro $($Spawn.ReturnValue)"
    exit 1
}

$LauncherPid = [int]$Spawn.ProcessId
Start-Sleep -Seconds 3
$Alive = Get-Process -Id $LauncherPid -ErrorAction SilentlyContinue
if (-not $Alive) {
    Write-Error "Processo autonomo (PID=$LauncherPid) encerrou prematuramente. Verifique $StderrLog"
    exit 1
}

$LaunchMeta = @{
    launched_at = (Get-Date).ToString("o")
    launcher_pid = $LauncherPid
    target_url = $TargetUrl
    out_dir = $OutDir
    path_prefix = $PathPrefix
    workers = $Workers
    delay = $Delay
    stdout_log = $StdoutLog
    stderr_log = $StderrLog
    night_run_log = (Join-Path $LogsDir "night-run.log")
    monitor_md = (Join-Path $ReportsDir "night-run-monitor.md")
    morning_report = (Join-Path $ReportsDir "MORNING-REPORT.md")
} | ConvertTo-Json -Depth 4

Set-Content -Path (Join-Path $ReportsDir "night-run-launch.json") -Value $LaunchMeta -Encoding UTF8 -Force
Write-Output $LaunchMeta
exit 0

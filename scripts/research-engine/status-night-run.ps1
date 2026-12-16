param(
    [string]$OutDir = "D:\KAOS-Research\L2Tools"
)

$ErrorActionPreference = "Stop"
$EngineDir = $PSScriptRoot
$PythonExe = "D:\KAOS-Research\.venv\Scripts\python.exe"
$KaosPy = Join-Path $EngineDir "kaos.py"

$env:PYTHONUTF8 = "1"
$env:PYTHONIOENCODING = "utf-8"

Write-Output "=== KAOS RESEARCH ENGINE — REAL LIVE STATUS ($OutDir) ==="
& $PythonExe $KaosPy "status" $OutDir
exit $LASTEXITCODE

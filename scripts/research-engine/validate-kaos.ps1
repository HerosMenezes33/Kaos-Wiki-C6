param(
    [switch]$SkipLint
)

$ErrorActionPreference = "Stop"
$PythonExe = "D:\KAOS-Research\.venv\Scripts\python.exe"
$KaosPs1 = Join-Path $PSScriptRoot "kaos.ps1"

Write-Output "=== 1. KAOS Doctor ==="
& $KaosPs1 doctor
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Output "=== 2. V2 Regression Suite ==="
& $PythonExe (Join-Path $PSScriptRoot "test_research_engine.py")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Output "=== 3. V3 Comprehensive Controlled Suite + Watchdog Resilience + Reconstructor (pytest) ==="
& $PythonExe -m pytest -v (Join-Path $PSScriptRoot "test_research_engine_v3.py") (Join-Path $PSScriptRoot "test_watchdog_resilience.py") (Join-Path $PSScriptRoot "test_reconstructor.py")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not $SkipLint) {
    Write-Output "=== 4. Ruff Static Quality Check ==="
    & $PythonExe -m ruff check --select E,F,W,I,UP --ignore E501,E402 (Join-Path $PSScriptRoot "kaos_v3") (Join-Path $PSScriptRoot "kaos.py")
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Output "=== KAOS VALIDATE PASSED ==="
exit 0

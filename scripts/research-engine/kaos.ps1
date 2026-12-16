param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$KaosArgs
)

$ErrorActionPreference = "Stop"
$PythonExe = "D:\KAOS-Research\.venv\Scripts\python.exe"
if (!(Test-Path $PythonExe)) {
    $PythonExe = "python"
}
$Entry = Join-Path $PSScriptRoot "kaos.py"
& $PythonExe $Entry @KaosArgs
exit $LASTEXITCODE

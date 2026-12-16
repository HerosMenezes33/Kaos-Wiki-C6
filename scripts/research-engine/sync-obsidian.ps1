param(
    [string]$BenchmarkJson = "",
    [string]$ValidationJson = "",
    [string]$BackupJson = ""
)

$ErrorActionPreference = "Stop"
$KaosPs1 = Join-Path $PSScriptRoot "kaos.ps1"
$ArgsList = @("sync-obsidian")
if ($BenchmarkJson) { $ArgsList += @("--benchmark-json", $BenchmarkJson) }
if ($ValidationJson) { $ArgsList += @("--validation-json", $ValidationJson) }
if ($BackupJson) { $ArgsList += @("--backup-json", $BackupJson) }
& $KaosPs1 @ArgsList
exit $LASTEXITCODE

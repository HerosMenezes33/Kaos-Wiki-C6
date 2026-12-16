param(
    [string]$Label = "KAOS-Research-Engine-V3",
    [string]$BackupDir = "D:\KAOS-Atlas-Backups",
    [switch]$SkipVerify
)

$ErrorActionPreference = "Stop"
$KaosPs1 = Join-Path $PSScriptRoot "kaos.ps1"
$ArgsList = @("backup", "--label", $Label, "--out", $BackupDir)
if (-not $SkipVerify) {
    $ArgsList += "--verify"
}
& $KaosPs1 @ArgsList
exit $LASTEXITCODE

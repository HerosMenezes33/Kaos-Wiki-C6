param(
    [Parameter(Mandatory = $true)]
    [string]$BackupZip,
    [string]$TargetDir = "",
    [switch]$IsolatedTest,
    [switch]$Overwrite
)

$ErrorActionPreference = "Stop"
$KaosPs1 = Join-Path $PSScriptRoot "kaos.ps1"
$ArgsList = @("restore", $BackupZip)
if ($IsolatedTest -or [string]::IsNullOrWhiteSpace($TargetDir)) {
    $ArgsList += "--isolated-test"
} else {
    $ArgsList += @("--target", $TargetDir)
}
if ($Overwrite) {
    $ArgsList += "--overwrite"
}
& $KaosPs1 @ArgsList
exit $LASTEXITCODE

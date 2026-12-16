$ErrorActionPreference = 'Stop'

$projectPath = 'D:\Projetos\KAOS-Atlas'
$logDirectory = Join-Path $env:LOCALAPPDATA 'KAOS-Atlas'
$logPath = Join-Path $logDirectory 'preview.log'

New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
Set-Location -LiteralPath $projectPath

& npm.cmd run preview -- --host 0.0.0.0 --port 4173 *>> $logPath
exit $LASTEXITCODE

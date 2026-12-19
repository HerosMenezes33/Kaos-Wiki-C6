$ErrorActionPreference = 'Stop'

# KAOS Gamer Mode & Dota 2 Guard
if (Get-Process -Name 'dota2' -ErrorAction SilentlyContinue) { exit 0 }
$kaosStateFile = 'D:\KAOS-Research\KaosControl\state.json'
if (Test-Path $kaosStateFile) {
  try {
    $st = Get-Content -LiteralPath $kaosStateFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($st.mode -eq 'gamer') { exit 0 }
  } catch {}
}

$projectPath = 'D:\Projetos\KAOS-Atlas'
$logDirectory = Join-Path $env:LOCALAPPDATA 'KAOS-Atlas'
$logPath = Join-Path $logDirectory 'preview.log'

New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
Set-Location -LiteralPath $projectPath

& npm.cmd run preview -- --host 0.0.0.0 --port 4173 *>> $logPath
exit $LASTEXITCODE

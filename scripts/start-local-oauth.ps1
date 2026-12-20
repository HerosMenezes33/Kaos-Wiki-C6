[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$envFile = Join-Path $projectRoot '.local-private\.env.oauth.local'

$listener = Get-NetTCPConnection -State Listen -LocalPort 4173 -ErrorAction SilentlyContinue
if ($listener) {
  throw 'A porta 4173 já está em uso. O launcher não reinicia nem interrompe o servidor ativo.'
}

Push-Location $projectRoot
try {
  & node 'scripts/oauth-local-doctor.mjs'
  if ($LASTEXITCODE -ne 0) {
    throw 'Configuração OAuth local reprovada. Corrija o arquivo privado antes de iniciar.'
  }
  & node "--env-file=$envFile" 'server/kaos-server.mjs'
  exit $LASTEXITCODE
} finally {
  Pop-Location
}

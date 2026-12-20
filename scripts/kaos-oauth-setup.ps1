<#
  KAOS Wiki — Secure Local OAuth 2.0 Setup (.env.local)
  - Prompts locally with masked input (-AsSecureString) for Client Secrets
  - Writes ONLY to git-ignored D:\Projetos\KAOS-Atlas\.env.local
  - Never prints secrets to stdout, chat, logs, Git, or Obsidian
  - Verifies /api/auth/providers/status after restart
#>
$ErrorActionPreference = 'Stop'
$root = 'D:\Projetos\KAOS-Atlas'
$envLocal = Join-Path $root '.env.local'

function Read-PlainSecret([string]$prompt) {
  $sec = Read-Host -Prompt $prompt -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr).Trim() }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}

Write-Host "=== KAOS WIKI — Configuracao Segura OAuth 2.0 Local (.env.local) ===" -ForegroundColor Yellow
Write-Host "Os segredos digitados ficam mascarados e sao gravados apenas em .env.local (ignorado pelo Git)." -ForegroundColor Gray

$discordId = (Read-Host "DISCORD_CLIENT_ID (Enter para manter/pular)").Trim()
$discordSecret = Read-PlainSecret "DISCORD_CLIENT_SECRET (mascarado, Enter para pular)"
$googleId = (Read-Host "GOOGLE_CLIENT_ID (Enter para manter/pular)").Trim()
$googleSecret = Read-PlainSecret "GOOGLE_CLIENT_SECRET (mascarado, Enter para pular)"
$leaderEmails = (Read-Host "KAOS_AUTHORIZED_LEADER_EMAILS (opcional, separados por virgula)").Trim()

# Preserve existing non-OAuth keys if .env.local already exists
$map = [ordered]@{}
if (Test-Path $envLocal) {
  foreach ($line in Get-Content $envLocal) {
    if ($line -match '^\s*([A-Z0-9_]+)\s*=(.*)$') {
      $map[$Matches[1]] = $Matches[2]
    }
  }
}

if ($discordId) { $map['DISCORD_CLIENT_ID'] = $discordId }
if ($discordSecret) { $map['DISCORD_CLIENT_SECRET'] = $discordSecret }
$map['DISCORD_REDIRECT_URI'] = 'http://localhost:4173/api/auth/discord/callback'

if ($googleId) { $map['GOOGLE_CLIENT_ID'] = $googleId }
if ($googleSecret) { $map['GOOGLE_CLIENT_SECRET'] = $googleSecret }
$map['GOOGLE_REDIRECT_URI'] = 'http://localhost:4173/api/auth/google/callback'
if ($leaderEmails) { $map['KAOS_AUTHORIZED_LEADER_EMAILS'] = $leaderEmails }

$outLines = @('# KAOS Wiki Local OAuth Env (GIT-IGNORED - NEVER COMMIT)')
foreach ($k in $map.Keys) { $outLines += "$k=$($map[$k])" }
Set-Content -Path $envLocal -Value $outLines -Encoding UTF8

# Restrict ACL to current user + SYSTEM/Administrators
icacls $envLocal /inheritance:r /grant:r "$($env:USERNAME):(R,W)" "SYSTEM:(F)" "Administrators:(F)" | Out-Null

Write-Host "`n.env.local atualizado com permissoes restritas. Reiniciando servidor 4173/4174..." -ForegroundColor Cyan
$pids = (netstat -ano | Select-String ":4173\s.*LISTENING|:4174\s.*LISTENING" | ForEach-Object { ($_ -split "\s+")[-1] } | Sort-Object -Unique)
foreach ($p in $pids) { if ($p -match '^\d+$' -and $p -ne '0') { Stop-Process -Id ([int]$p) -Force -ErrorAction SilentlyContinue } }
Start-Sleep -Seconds 1
Start-Process -FilePath "node" -ArgumentList "server/kaos-server.mjs" -WorkingDirectory $root -WindowStyle Hidden
Start-Sleep -Seconds 3

$status = Invoke-RestMethod -Uri 'http://127.0.0.1:4173/api/auth/providers/status' -TimeoutSec 5
Write-Host ("Status local -> Discord configured: {0} | Google configured: {1}" -f $status.discord.configured, $status.google.configured) -ForegroundColor Green

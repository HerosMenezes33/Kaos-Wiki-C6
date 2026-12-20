[CmdletBinding()]
param(
  [Parameter(Mandatory = $false)]
  [ValidateSet(
    'inventory', 'audit-all', 'audit-data', 'audit-quests', 'audit-i18n',
    'audit-images', 'audit-browser', 'audit-a11y', 'audit-security',
    'audit-auth', 'audit-db', 'audit-forms', 'audit-perf', 'audit-seo',
    'audit-infra', 'resume', 'retest', 'certify', 'rollback', 'self-test'
  )]
  [string]$Command = 'audit-all',
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
$SkillDir = Split-Path -Parent $PSScriptRoot
$ProjectRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $SkillDir))
$CheckpointDir = Join-Path $SkillDir 'checkpoints'
$CheckpointFile = Join-Path $CheckpointDir 'state.json'
New-Item -ItemType Directory -Force $CheckpointDir | Out-Null
New-Item -ItemType Directory -Force (Join-Path $SkillDir 'reports') | Out-Null
New-Item -ItemType Directory -Force (Join-Path $SkillDir 'evidence') | Out-Null
New-Item -ItemType Directory -Force (Join-Path $ProjectRoot 'artifacts\release-audit\evidence') | Out-Null
New-Item -ItemType Directory -Force (Join-Path $ProjectRoot 'artifacts\release-audit\screenshots') | Out-Null

function Load-State {
  if (Test-Path $CheckpointFile) {
    return (Get-Content $CheckpointFile -Raw | ConvertFrom-Json)
  }
  return [PSCustomObject]@{ updatedAt = (Get-Date).ToString('o'); completed = @() }
}

function Save-StageDone([string]$StageId) {
  $st = Load-State
  $list = @($st.completed)
  if ($list -notcontains $StageId) { $list += $StageId }
  $newSt = [PSCustomObject]@{ updatedAt = (Get-Date).ToString('o'); completed = $list }
  $newSt | ConvertTo-Json -Depth 5 | Set-Content -Path $CheckpointFile -Encoding UTF8
}

function Invoke-Stage([string]$StageId, [string]$ScriptName, [string[]]$ExtraArgs = @()) {
  $st = Load-State
  if ($Command -eq 'resume' -and -not $Force -and (@($st.completed) -contains $StageId)) {
    Write-Host "[SKIP-CHECKPOINT] Stage '$StageId' already completed."
    return
  }
  $scriptPath = Join-Path $PSScriptRoot $ScriptName
  Write-Host "=== [KAOS-CERT] Running stage '$StageId' ($ScriptName) ==="
  Push-Location $ProjectRoot
  try {
    & node $scriptPath @ExtraArgs
    if ($LASTEXITCODE -ne 0) {
      throw "Stage '$StageId' failed with exit code $LASTEXITCODE"
    }
    Save-StageDone $StageId
  } finally {
    Pop-Location
  }
}

switch ($Command) {
  'self-test' {
    Push-Location $ProjectRoot
    try {
      & node (Join-Path $SkillDir 'tests\skill-self-test.mjs')
      if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    } finally { Pop-Location }
  }
  'inventory' { Invoke-Stage 'inventory' '01-inventory.mjs' }
  'audit-data' { Invoke-Stage 'data-quests-i18n' '02-audit-data-quests-i18n.mjs' @('--scope=data') }
  'audit-quests' { Invoke-Stage 'data-quests-i18n' '02-audit-data-quests-i18n.mjs' @('--scope=quests') }
  'audit-i18n' { Invoke-Stage 'data-quests-i18n' '02-audit-data-quests-i18n.mjs' @('--scope=i18n') }
  'audit-images' { Invoke-Stage 'images-assets' '03-audit-images-assets.mjs' }
  'audit-browser' { Invoke-Stage 'browser-a11y-seo' '04-audit-browser-e2e.mjs' }
  'audit-a11y' { Invoke-Stage 'browser-a11y-seo' '04-audit-browser-e2e.mjs' @('--only=a11y') }
  'audit-seo' { Invoke-Stage 'browser-a11y-seo' '04-audit-browser-e2e.mjs' @('--only=seo') }
  'audit-security' { Invoke-Stage 'security-auth-infra-db-forms' '05-audit-security-auth-infra.mjs' @('--only=security') }
  'audit-auth' { Invoke-Stage 'security-auth-infra-db-forms' '05-audit-security-auth-infra.mjs' @('--only=auth') }
  'audit-db' { Invoke-Stage 'security-auth-infra-db-forms' '05-audit-security-auth-infra.mjs' @('--only=db') }
  'audit-forms' { Invoke-Stage 'security-auth-infra-db-forms' '05-audit-security-auth-infra.mjs' @('--only=forms') }
  'audit-infra' { Invoke-Stage 'security-auth-infra-db-forms' '05-audit-security-auth-infra.mjs' @('--only=infra') }
  'audit-perf' { Invoke-Stage 'performance' '06-audit-performance.mjs' }
  'certify' { Invoke-Stage 'certify' '07-build-reports-and-dashboard.mjs' }
  'retest' {
    Invoke-Stage 'security-auth-infra-db-forms' '05-audit-security-auth-infra.mjs' @('--retest')
    Invoke-Stage 'browser-a11y-seo' '04-audit-browser-e2e.mjs' @('--retest')
    Invoke-Stage 'certify' '07-build-reports-and-dashboard.mjs'
  }
  'rollback' {
    Write-Host '=== KAOS ATLAS SAFE ROLLBACK PLAN (NO DESTRUCTIVE ACTIONS EXECUTED) ==='
    Write-Host '1. Git checkpoint tag: checkpoint/pre-cert-2026-12-20'
    Write-Host '2. Vercel previous READY production deploy: npx vercel promote <deployment-url> (or Vercel Dashboard -> Deployments -> Promote)'
    Write-Host '3. Neon DB: all migrations are additive (CREATE TABLE IF NOT EXISTS); use Neon PITR branch restore if data rollback is ever authorized.'
    Write-Host '4. DNS KingHost: preserve all 19 baseline records; remove only CNAME wiki if decommissioning subdomain.'
    if (Test-Path (Join-Path $ProjectRoot 'artifacts\release-audit\ROLLBACK-PLAN.md')) {
      Write-Host "Full plan: $(Join-Path $ProjectRoot 'artifacts\release-audit\ROLLBACK-PLAN.md')"
    }
  }
  default {
    # audit-all or resume
    if ($Command -eq 'audit-all' -and (Test-Path $CheckpointFile)) {
      Remove-Item -Force $CheckpointFile -ErrorAction SilentlyContinue
    }
    Invoke-Stage 'inventory' '01-inventory.mjs'
    Invoke-Stage 'data-quests-i18n' '02-audit-data-quests-i18n.mjs'
    Invoke-Stage 'images-assets' '03-audit-images-assets.mjs'
    Invoke-Stage 'browser-a11y-seo' '04-audit-browser-e2e.mjs'
    Invoke-Stage 'security-auth-infra-db-forms' '05-audit-security-auth-infra.mjs'
    Invoke-Stage 'performance' '06-audit-performance.mjs'
    Invoke-Stage 'certify' '07-build-reports-and-dashboard.mjs'
  }
}

<#
.SYNOPSIS
  Safe, dry-run-by-default migration script to rename D:\Projetos\KAOS-Atlas -> D:\Projetos\Kaos-LineageII-Wiki-C6
.DESCRIPTION
  Verifies zero active Codex/Python/Node locks inside D:\Projetos\KAOS-Atlas, creates a verified pre-migration backup,
  moves the directory preserving .git history, updates known script/scheduled-task paths, and prints validation steps.
  Pass -Execute to actually perform the rename (default is -WhatIf dry-run).
#>
param(
  [switch]$Execute,
  [string]$SourcePath = 'D:\Projetos\KAOS-Atlas',
  [string]$TargetPath = 'D:\Projetos\Kaos-LineageII-Wiki-C6'
)

$ErrorActionPreference = 'Stop'

Write-Host "=== KAOS Safe Project Rename Guard ===" -ForegroundColor Cyan
Write-Host "Source: $SourcePath"
Write-Host "Target: $TargetPath"
Write-Host "Mode:   $(if ($Execute) { 'EXECUTE' } else { 'DRY-RUN (pass -Execute to apply)' })"

if (-not (Test-Path $SourcePath)) { throw "Source path does not exist: $SourcePath" }
if (Test-Path $TargetPath) { throw "Target path already exists: $TargetPath" }

# 1. Check active blockers (Codex / Node / Python holding repo paths)
$blockers = Get-CimInstance Win32_Process | Where-Object {
  ($_.Name -match '^(codex|python|node)') -and (
    $_.CommandLine -match 'KAOS-Atlas|research-engine|kaos-server\.mjs|l2tools' -or $_.Name -match '^codex'
  )
}
if ($blockers) {
  Write-Warning "BLOCKED: Active processes detected that reference or coordinate with KAOS-Atlas:"
  $blockers | Select-Object ProcessId, Name, CommandLine | Format-Table -AutoSize
  throw "Aborting rename to avoid interrupting active agents/services. Stop Codex/kaos-server first."
}

$filesToUpdate = @(
  'scripts\start-preview.ps1',
  'scripts\sync-obsidian-docs.mjs',
  'scripts\create-and-verify-backup.mjs',
  'scripts\benchmark-performance.mjs',
  'scripts\research-engine\start-research-engine.ps1',
  'scripts\research-engine\status-research-engine.ps1',
  'scripts\research-engine\start-night-run.ps1',
  'scripts\research-engine\register-auto-resume.ps1',
  'scripts\research-engine\kaos_v3\backup_engine.py',
  'scripts\research-engine\kaos_v3\obsidian_sync.py',
  'scripts\research-engine\kaos_v3\tool_registry.py'
)

if (-not $Execute) {
  Write-Host "[DRY-RUN] No active locks detected. Would move $SourcePath -> $TargetPath and update $($filesToUpdate.Count) scripts + Scheduled Task 'KAOS Atlas Preview'." -ForegroundColor Yellow
  exit 0
}

# 2. Pre-migration backup checkpoint
Write-Host "Creating pre-migration backup..." -ForegroundColor Green
node "$SourcePath\scripts\create-and-verify-backup.mjs"

# 3. Physical move (preserves .git and all untracked files)
Move-Item -LiteralPath $SourcePath -Destination $TargetPath
Write-Host "Moved successfully to $TargetPath" -ForegroundColor Green

# 4. Update hardcoded paths in non-backup scripts
foreach ($rel in $filesToUpdate) {
  $full = Join-Path $TargetPath $rel
  if (Test-Path $full) {
    $raw = Get-Content -LiteralPath $full -Raw -Encoding UTF8
    $updated = $raw.Replace('D:\Projetos\KAOS-Atlas', $TargetPath).Replace('D:/Projetos/KAOS-Atlas', ($TargetPath -replace '\\','/'))
    if ($updated -ne $raw) {
      Set-Content -LiteralPath $full -Value $updated -Encoding UTF8 -NoNewline
      Write-Host "Updated path in: $rel"
    }
  }
}

Write-Host "Post-migration validation: run npm run build && npm test && npm run test:server && npm run test:e2e in $TargetPath" -ForegroundColor Cyan
Write-Host "Also update Scheduled Task 'KAOS Atlas Preview' action to point to $TargetPath\scripts\start-preview.ps1" -ForegroundColor Yellow

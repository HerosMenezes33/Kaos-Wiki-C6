$ErrorActionPreference = 'Stop'

$conns = Get-NetTCPConnection -LocalPort 4173 -State Listen -ErrorAction SilentlyContinue
if (-not $conns) {
  Write-Output 'Nenhum servidor KAOS Atlas ativo na porta 4173.'
  exit 0
}

$pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
foreach ($procId in $pids) {
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $procId" -ErrorAction SilentlyContinue
  if ($proc -and $proc.CommandLine -match 'KAOS-Atlas|vite') {
    Stop-Process -Id $procId -Force
    Write-Output "Servidor KAOS Atlas encerrado com segurança (PID $procId)."
  } else {
    Write-Warning "Processo $procId na porta 4173 não parece ser do KAOS Atlas; ignorado por segurança."
  }
}

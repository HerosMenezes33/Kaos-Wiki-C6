"""KAOS Obsidian & Canvas Sync Engine — populates D:\\Obsidian\\Kaos\\KAOS Ecosystem without duplicating knowledge."""
from __future__ import annotations

import json
import shutil
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from .tool_registry import ToolRegistry

DEFAULT_OBSIDIAN_ROOT = Path(r"D:\Obsidian\Kaos")
DEFAULT_REPO_ROOT = Path(r"D:\Projetos\KAOS-Atlas")


def _write_if_changed(path: Path, content: str) -> bool:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.is_file() and path.read_text(encoding="utf-8") == content:
        return False
    path.write_text(content, encoding="utf-8")
    return True


def sync_obsidian_ecosystem(
    *,
    obsidian_root: Path = DEFAULT_OBSIDIAN_ROOT,
    repo_root: Path = DEFAULT_REPO_ROOT,
    benchmark_data: dict[str, Any] | None = None,
    validation_summary: dict[str, Any] | None = None,
    backup_summary: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Synchronize KAOS Research Engine V3 documentation, Tool Registry, Rules, Backup guides & Canvas into Obsidian."""
    eco = Path(obsidian_root) / "KAOS Ecosystem"
    skill_dir = eco / "Skills" / "KAOS Research Engine"
    rules_dir = eco / "Rules"
    brain_dir = eco / "Brain"
    backup_dir = eco / "Backup"
    reports_dir = eco / "Reports"

    for d in (
        skill_dir,
        rules_dir,
        brain_dir,
        backup_dir / "Manifests",
        backup_dir / "Scripts",
        backup_dir / "Configurations",
        backup_dir / "Dependencies",
        backup_dir / "Skills",
        backup_dir / "Recovery",
        eco / "Projects",
        eco / "Research",
        reports_dir,
    ):
        d.mkdir(parents=True, exist_ok=True)

    now_iso = datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")
    reg = ToolRegistry().inspect_all()
    updated_files: list[str] = []

    # Mirror live SKILL.md into Obsidian Skills & Backup/Skills
    src_skill = repo_root / ".agents" / "skills" / "kaos-research-engine" / "SKILL.md"
    if src_skill.is_file():
        skill_text = src_skill.read_text(encoding="utf-8")
        for dst in (skill_dir / "SKILL.md", backup_dir / "Skills" / "kaos-research-engine-SKILL.md"):
            if _write_if_changed(dst, skill_text):
                updated_files.append(str(dst))

    # Mirror PowerShell recovery scripts into Backup/Scripts
    for ps_name in ("kaos.ps1", "backup-kaos.ps1", "restore-kaos.ps1", "install-kaos.ps1", "validate-kaos.ps1", "sync-obsidian.ps1", "start-night-run.ps1", "status-night-run.ps1"):
        src_ps = repo_root / "scripts" / "research-engine" / ps_name
        if src_ps.is_file():
            dst_ps = backup_dir / "Scripts" / ps_name
            shutil.copy2(src_ps, dst_ps)
            updated_files.append(str(dst_ps))

    # 1. Architecture.md
    arch_md = f"""# KAOS Research Engine V3 — Architecture

> Atualizado em `{now_iso}` | Ecossistema KAOS | Universal, modular e custo operacional zero.

## Visão Arquitetural

```text
KAOS Research Engine V3 (D:\\Projetos\\KAOS-Atlas\\scripts\\research-engine)
├── engine.py / storage.py / adaptive.py / monitor.py / legacy_adapter.py  (Núcleo V2 preservado 100%)
└── kaos_v3/
    ├── models.py          → Contratos de dados + 8 estados oficiais de validação
    ├── intent_router.py   → Roteador de linguagem natural + seleção inteligente de adaptadores
    ├── tool_registry.py   → Catálogo permanente de ferramentas GitHub + detecção live
    ├── permissions.py     → Permission & License Engine (robots.txt fail-closed, anti-bypass)
    ├── discovery.py       → Sitemaps, HTML links, srcset, CSS url(), extruct JSON-LD/OG, APIs
    ├── resources.py       → Resource Manager (CPU, RAM, disco e controle de banda via psutil)
    ├── adapters.py        → Static HTML, Streaming Range, Assets Pillow, Docs PDF/DOCX, APIs, Media yt-dlp, 3D trimesh, WARC, FTS5+Graph, DeepDiff
    ├── inspector.py       → Functional Inspector, Formula Research Engine & Visual Inspector (Playwright)
    ├── validator.py       → Validation Engine (16 etapas) + Recovery Engine
    ├── full_scraper.py    → KAOS Full Scraper end-to-end
    ├── benchmark.py       → Benchmark Engine local controlado
    ├── backup_engine.py   → Backup & Restore Engine (SHA-256 + validação isolada + anti-segredos)
    ├── obsidian_sync.py   → Sincronização automática de documentação e Canvas no Vault
    └── cli.py             → Interface CLI unificada (18 comandos operacionais)
```

## Links Internos
- [[Tool Registry]]
- [[Commands]]
- [[Installation]]
- [[Configuration]]
- [[Validation]]
- [[Recovery]]
- [[Troubleshooting]]
- [[Changelog]]
- [[KAOS-Universal-Extraction-Validation-Standard]]
- [[KAOS-Obsidian-Backup-Recovery-Standard]]
- [[L2Tools-Readiness-Plan]]
"""
    if _write_if_changed(skill_dir / "Architecture.md", arch_md):
        updated_files.append(str(skill_dir / "Architecture.md"))

    # 2. Tool Registry.md
    rows = [
        "# KAOS Research Engine V3 — Tool Registry",
        "",
        f"> Gerado automaticamente em `{now_iso}` | Python `{reg['python']}` (`{reg['python_executable']}`)",
        f"> Avaliadas: `{reg['summary']['total_evaluated']}` | Core aprovadas: `{reg['summary']['approved_core']}` | Instaladas: `{reg['summary']['installed_count']}` | Core ausentes: `{len(reg['summary']['missing_core'])}`",
        "",
        "| ID | Ferramenta | Categoria | Licença | Decisão | Status Live | Versão | Repositório |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for t in reg["tools"]:
        ver = t["installed_version"] or "—"
        rows.append(
            f"| `{t['id']}` | {t['name']} | {t['category']} | `{t['license']}` | `{t['decision']}` | `{t['live_status']}` | `{ver}` | [GitHub]({t['repo']}) |"
        )
    rows.extend([
        "",
        "## Política de Seleção",
        "- Prioridade absoluta para licenças permissivas (MIT, Apache-2.0, BSD, Unlicense, CC0) e custo zero.",
        "- Ferramentas redundantes ou com dependências pesadas (JVM, Docker obrigatório, APIs pagas, AGPL no core) ficam classificadas como `redundant` ou `deferred` com alternativa nativa documentada.",
    ])
    if _write_if_changed(skill_dir / "Tool Registry.md", "\n".join(rows) + "\n"):
        updated_files.append(str(skill_dir / "Tool Registry.md"))

    # 3. Commands.md
    cmds_md = f"""# KAOS Research Engine V3 — Comandos Operacionais

> Atualizado em `{now_iso}` | Wrapper PowerShell: `D:\\Projetos\\KAOS-Atlas\\scripts\\research-engine\\kaos.ps1`

| Comando | Finalidade | Exemplo |
|---|---|---|
| `kaos doctor` | Verifica Python, Tool Registry, CPU/RAM/disco e integridade | `.\\kaos.ps1 doctor` |
| `kaos tools` | Lista catálogo permanente de ferramentas, versões e licenças | `.\\kaos.ps1 tools --json` |
| `kaos benchmark` | Executa benchmark local controlado (parsers, hashes, HTTP) | `.\\kaos.ps1 benchmark` |
| `kaos discover` | Inventaria sitemaps, páginas, imagens, docs, APIs e 3D | `.\\kaos.ps1 discover https://exemplo.org` |
| `kaos extract` | Extração inteligente guiada por comando natural ou URL | `.\\kaos.ps1 extract https://exemplo.org --prompt "Extraia imagens originais"` |
| `kaos full` | Executa o modo completo **KAOS Full Scraper** | `.\\kaos.ps1 full https://exemplo.org --out D:\\KAOS-Research\\MeuSite` |
| `kaos inspect` | Inspeção funcional, visual e de fórmulas via Playwright | `.\\kaos.ps1 inspect https://exemplo.org --screenshots D:\\tmp\\shots` |
| `kaos validate` | Valida SQLite, SHA-256, imagens Pillow e WARC | `.\\kaos.ps1 validate D:\\KAOS-Research\\MeuSite` |
| `kaos recover` | Reenfileira itens `running` presos, faltantes ou corrompidos | `.\\kaos.ps1 recover D:\\KAOS-Research\\MeuSite` |
| `kaos resume` | Retoma fila interrompida em um workspace existente | `.\\kaos.ps1 resume D:\\KAOS-Research\\MeuSite` |
| `kaos pause` | Sinaliza pausa controlada em `database/control.json` | `.\\kaos.ps1 pause D:\\KAOS-Research\\MeuSite` |
| `kaos stop` | Sinaliza parada limpa em `database/control.json` | `.\\kaos.ps1 stop D:\\KAOS-Research\\MeuSite` |
| `kaos status` | Exibe estado atual da fila, controle e recursos | `.\\kaos.ps1 status D:\\KAOS-Research\\MeuSite` |
| `kaos report` | Consolida e exibe relatório de extração/validação | `.\\kaos.ps1 report D:\\KAOS-Research\\MeuSite` |
| `kaos export` | Exporta fila/dados em JSONL, CSV e Parquet (Polars/DuckDB) | `.\\kaos.ps1 export D:\\KAOS-Research\\MeuSite` |
| `kaos backup` | Gera backup técnico ZIP + SHA-256 + manifesto sem segredos | `.\\kaos.ps1 backup` |
| `kaos restore` | Restaura backup ou valida restauração em diretório temporário isolado | `.\\kaos.ps1 restore <zip> --isolated-test` |
| `kaos sync-obsidian` | Atualiza documentação, regras, scripts e Canvas no Vault | `.\\kaos.ps1 sync-obsidian` |
"""
    if _write_if_changed(skill_dir / "Commands.md", cmds_md):
        updated_files.append(str(skill_dir / "Commands.md"))

    # 4. Installation.md & Configuration.md
    install_md = f"""# KAOS Research Engine V3 — Instalação (Windows)

> Atualizado em `{now_iso}`

## Pré-requisitos
- Windows 10/11 x64
- Python 3.12 (`D:\\KAOS-Research\\.venv\\Scripts\\python.exe`)
- Node.js 20+ e Git

## Instalação Idempotente
```powershell
Set-Location "D:\\Projetos\\KAOS-Atlas\\scripts\\research-engine"
.\\install-kaos.ps1
```

## Validação Pós-Instalação
```powershell
.\\validate-kaos.ps1
```
"""
    if _write_if_changed(skill_dir / "Installation.md", install_md):
        updated_files.append(str(skill_dir / "Installation.md"))

    cfg_md = f"""# KAOS Research Engine V3 — Configuração

> Atualizado em `{now_iso}` | **Nunca armazenar credenciais, tokens ou senhas em texto aberto.**

## Caminhos Padrão
- Repositório principal: `D:\\Projetos\\KAOS-Atlas`
- Motor V3: `D:\\Projetos\\KAOS-Atlas\\scripts\\research-engine`
- Base de pesquisas: `D:\\KAOS-Research`
- Espelho L2Servera preservado: `D:\\KAOS-Research\\L2Servera-Local` (porta `8094`)
- Diretório futuro L2Tools: `D:\\KAOS-Research\\L2Tools`
- Vault Obsidian: `D:\\Obsidian\\Kaos`
- Backups técnicos ZIP: `D:\\KAOS-Atlas-Backups`

## Políticas de Segurança e Ética
- `robots.txt` avaliado em modo fail-closed.
- Zero contorno de autenticação, CAPTCHA, WAF, DRM ou paywalls.
- Limites de concorrência respeitosos (padrão inicial 2 workers, teto rígido 6) com AIMD e `Retry-After`.
- Templates sem segredos preservados em `Backup/Configurations/`.
"""
    if _write_if_changed(skill_dir / "Configuration.md", cfg_md):
        updated_files.append(str(skill_dir / "Configuration.md"))

    # 5. Recovery.md & Troubleshooting.md
    rec_md = f"""# KAOS Research Engine V3 — Recuperação Pós-Formatação (3-2-1)

> Atualizado em `{now_iso}` | Padrão: [[KAOS-Obsidian-Backup-Recovery-Standard]]

## Cenários Cobertos
Formatação do Windows, troca de computador, falha de disco, corrupção de `.venv`/`node_modules` ou reinstalação de agentes.

## Procedimento Completo de Restauração
1. Instalar Python 3.12, Node.js LTS e Git no Windows.
2. Obter o último ZIP técnico em `D:\\KAOS-Atlas-Backups\\` (ou cópia externa 3-2-1) e conferir SHA-256 contra `Backup/Manifests/`.
3. Executar `restore-kaos.ps1 -BackupZip <arquivo.zip> -TargetDir D:\\Projetos\\KAOS-Atlas`.
4. Executar `install-kaos.ps1` para recriar `D:\\KAOS-Research\\.venv` a partir de `requirements-v3-freeze.txt`.
5. Executar `validate-kaos.ps1` para validar `kaos doctor`, regressões V2 e testes V3.
6. Reconfigurar localmente variáveis/segredos apenas quando necessários (nunca versionados).

## Estratégia 3-2-1 Recomendada (Custo Zero)
- **Cópia 1 (Primária):** `D:\\Projetos\\KAOS-Atlas` + `D:\\Obsidian\\Kaos`
- **Cópia 2 (Mídia local separada):** `D:\\KAOS-Atlas-Backups\\*.zip` + disco externo físico
- **Cópia 3 (Offsite):** Repositório Git privado (código, skills, regras, manifestos) ou nuvem já contratada pelo proprietário (nenhum envio automático sem autorização).

## Último Backup Registrado
```json
{json.dumps(backup_summary or {"status": "execute backup-kaos.ps1"}, ensure_ascii=False, indent=2)}
```
"""
    if _write_if_changed(skill_dir / "Recovery.md", rec_md):
        updated_files.append(str(skill_dir / "Recovery.md"))
    if _write_if_changed(backup_dir / "Recovery" / "RECOVERY-RUNBOOK.md", rec_md):
        updated_files.append(str(backup_dir / "Recovery" / "RECOVERY-RUNBOOK.md"))

    trouble_md = f"""# KAOS Research Engine V3 — Troubleshooting

> Atualizado em `{now_iso}`

- **Processo duplicado recusado (`already_running`):** `SingleInstanceGuard` protege contra concorrência dupla. Verifique PID em `database/engine.pid` ou rode `kaos status`.
- **Itens presos em `running` após queda de energia/reboot:** Execute `kaos recover <workspace>` seguido de `kaos resume <workspace>`.
- **Bloqueio HTTP 401/403/CAPTCHA:** Comportamento esperado — o motor registra estado `BLOQUEADO` e interrompe sem tentar contorno.
- **Pacote opcional ausente (ex.: `ffmpeg`, `tesseract`, `rclone`):** Consulte [[Tool Registry]] para o comando `winget`/`pip` correspondente.
"""
    if _write_if_changed(skill_dir / "Troubleshooting.md", trouble_md):
        updated_files.append(str(skill_dir / "Troubleshooting.md"))

    # 6. Validation.md & Changelog.md
    val_md = f"""# KAOS Research Engine V3 — Validação & Benchmarks

> Atualizado em `{now_iso}`

## Resumo de Validação
```json
{json.dumps(validation_summary or {"status": "pending_run"}, ensure_ascii=False, indent=2)}
```

## Benchmarks Locais Controlados
```json
{json.dumps(benchmark_data or {"status": "run kaos benchmark"}, ensure_ascii=False, indent=2)}
```
"""
    if _write_if_changed(skill_dir / "Validation.md", val_md):
        updated_files.append(str(skill_dir / "Validation.md"))

    ch_md = f"""# KAOS Research Engine — Changelog

## v3.0.0 ({now_iso})
- Evolução modular do V2 para **KAOS Research Engine V3** preservando 100% do motor V2 e da extração L2Servera (`:8094`).
- Implementados: Intent Router (comandos naturais), Tool Registry permanente (`{reg['summary']['total_evaluated']}` ferramentas avaliadas, `{reg['summary']['installed_count']}` instaladas), Permission & License Engine, Discovery Engine, Resource Manager, Adapters (Selectolax, Trafilatura, Extruct, Streaming Range, Pillow, PyPDF/PDFPlumber/python-docx, DuckDB/Polars, yt-dlp, trimesh, warcio WARC, SQLite FTS5 + NetworkX, DeepDiff), Functional/Formula/Visual Inspector (Playwright), Validation/Recovery Engine (16 etapas, 8 estados), KAOS Full Scraper, Benchmark Engine, Backup & Restore Engine e Obsidian/Canvas Sync.
- Criados os 18 comandos operacionais (`kaos.ps1` / `kaos.py`) e os 5 scripts PowerShell de recuperação (`backup-kaos.ps1`, `restore-kaos.ps1`, `install-kaos.ps1`, `validate-kaos.ps1`, `sync-obsidian.ps1`).
"""
    if _write_if_changed(skill_dir / "Changelog.md", ch_md):
        updated_files.append(str(skill_dir / "Changelog.md"))

    # 7. Permanent Standards in Rules/
    std_val = """# KAOS Universal Extraction & Validation Standard

Toda extração executada no ecossistema KAOS deve seguir as **16 etapas obrigatórias**:
1. Identificar objetivo
2. Verificar permissões (`robots.txt`, termos, limites — nunca contornar auth/CAPTCHA/DRM/paywall)
3. Inventariar recursos
4. Planejar execução
5. Executar benchmark quando aplicável
6. Extrair
7. Testar integridade (SQLite `PRAGMA integrity_check`, SHA-256/BLAKE3, magic bytes)
8. Testar estrutura (HTML, schemas, FTS5, grafo)
9. Testar visualmente (Playwright desktop/mobile quando aplicável)
10. Testar funcionalidades (calculadoras, filtros, APIs públicas)
11. Identificar falhas
12. Corrigir ou recuperar (`kaos recover`)
13. Retestar
14. Gerar relatório
15. Documentar no Obsidian (`kaos sync-obsidian`)
16. Atualizar backup técnico (`kaos backup`)

## Classificação Obrigatória de Estados
- `VALIDADO`
- `PARCIALMENTE VALIDADO`
- `INCORRETO`
- `NÃO TESTADO`
- `PENDENTE`
- `BLOQUEADO`
- `INDISPONÍVEL`
- `NÃO APLICÁVEL`
"""
    if _write_if_changed(rules_dir / "KAOS-Universal-Extraction-Validation-Standard.md", std_val):
        updated_files.append(str(rules_dir / "KAOS-Universal-Extraction-Validation-Standard.md"))

    std_bak = """# KAOS Obsidian Backup & Recovery Standard

Ao finalizar qualquer desenvolvimento, atualização, instalação, configuração, correção ou integração no ecossistema KAOS:
1. Atualizar documentação técnica, manifestos, versões, regras e Canvas no Obsidian (`D:\\Obsidian\\Kaos\\KAOS Ecosystem`).
2. Gerar backup técnico ZIP verificado com SHA-256 e `BACKUP-MANIFEST.json` contendo código próprio, skills, scripts PowerShell/Python/Node, lockfiles, `requirements-v3-freeze.txt` e templates de configuração **sem valores secretos**.
3. Nunca incluir `.venv`, `node_modules`, caches temporários ou segredos em texto aberto.
4. Validar restauração em diretório temporário isolado (`restore-kaos.ps1 -IsolatedTest` / `kaos restore <zip> --isolated-test`) confirmando `missing_count=0`, `hash_mismatch_count=0` e compilação limpa.
5. Manter estratégia **3-2-1** (cópia primária + backup local separado + cópia externa autorizada).
"""
    if _write_if_changed(rules_dir / "KAOS-Obsidian-Backup-Recovery-Standard.md", std_bak):
        updated_files.append(str(rules_dir / "KAOS-Obsidian-Backup-Recovery-Standard.md"))

    # 8. Brain Overview + L2Tools Readiness Plan (without starting full L2Tools crawl yet!)
    brain_md = f"""# KAOS Research Engine V3 — Visão Central (Brain)

> Atualizado em `{now_iso}`

O **KAOS Research Engine V3** é o motor universal de pesquisa, extração, inspeção, validação e backup do ecossistema KAOS.
- [[Architecture]] · [[Tool Registry]] · [[Commands]] · [[Validation]] · [[Recovery]]
- Padrões permanentes: [[KAOS-Universal-Extraction-Validation-Standard]] · [[KAOS-Obsidian-Backup-Recovery-Standard]]
- Próxima missão preparada (aguardando disparo): [[L2Tools-Readiness-Plan]]
"""
    if _write_if_changed(brain_dir / "KAOS-Research-Engine-V3-Overview.md", brain_md):
        updated_files.append(str(brain_dir / "KAOS-Research-Engine-V3-Overview.md"))

    l2tools_md = f"""# L2Tools — Interlude C6 Readiness Plan (Próxima Missão)

> Preparado em `{now_iso}` | **Status:** `PENDENTE` (conforme diretriz, extração completa NÃO iniciada nesta missão)

- **Alvo:** `https://l2tools.org/interlude`
- **Diretório dedicado:** `D:\\KAOS-Research\\L2Tools` (estrutura pronta, preservando `D:\\KAOS-Research\\L2Servera-Local`)
- **Módulos a verificar e mapear individualmente:**
  1. Character Builder
  2. Farm Spot Finder
  3. Crafting Planner
  4. Teleport Cost
  5. Soulshot Craft Cost
  6. Soul Crystal
  7. Augmentation
  8. Mob Comparator
  9. XP Curve
  10. Class Tier List
  11. SystemMsg DAT
  12. Market
  13. Clan
  14. Warehouse
- **Comando pronto para quando o proprietário autorizar o início:**
  ```powershell
  D:\\Projetos\\KAOS-Atlas\\scripts\\research-engine\\kaos.ps1 full https://l2tools.org/interlude --out D:\\KAOS-Research\\L2Tools --dynamic
  ```
"""
    if _write_if_changed(reports_dir / "L2Tools-Readiness-Plan.md", l2tools_md):
        updated_files.append(str(reports_dir / "L2Tools-Readiness-Plan.md"))

    # 9. Research Engine.canvas (Valid Obsidian JSON Canvas linking all pillars)
    canvas = {
        "nodes": [
            {"id": "n-brain", "type": "file", "file": "KAOS Ecosystem/Brain/KAOS-Research-Engine-V3-Overview.md", "x": 0, "y": -260, "width": 360, "height": 150, "color": "4"},
            {"id": "n-skill", "type": "file", "file": "KAOS Ecosystem/Skills/KAOS Research Engine/SKILL.md", "x": -440, "y": -40, "width": 340, "height": 180, "color": "5"},
            {"id": "n-arch", "type": "file", "file": "KAOS Ecosystem/Skills/KAOS Research Engine/Architecture.md", "x": 0, "y": -40, "width": 360, "height": 180, "color": "4"},
            {"id": "n-tools", "type": "file", "file": "KAOS Ecosystem/Skills/KAOS Research Engine/Tool Registry.md", "x": 440, "y": -40, "width": 360, "height": 180, "color": "6"},
            {"id": "n-cmds", "type": "file", "file": "KAOS Ecosystem/Skills/KAOS Research Engine/Commands.md", "x": -440, "y": 210, "width": 340, "height": 160, "color": "5"},
            {"id": "n-val", "type": "file", "file": "KAOS Ecosystem/Skills/KAOS Research Engine/Validation.md", "x": 0, "y": 210, "width": 360, "height": 160, "color": "3"},
            {"id": "n-rec", "type": "file", "file": "KAOS Ecosystem/Skills/KAOS Research Engine/Recovery.md", "x": 440, "y": 210, "width": 360, "height": 160, "color": "2"},
            {"id": "n-rval", "type": "file", "file": "KAOS Ecosystem/Rules/KAOS-Universal-Extraction-Validation-Standard.md", "x": -220, "y": 430, "width": 360, "height": 150, "color": "1"},
            {"id": "n-rbak", "type": "file", "file": "KAOS Ecosystem/Rules/KAOS-Obsidian-Backup-Recovery-Standard.md", "x": 220, "y": 430, "width": 360, "height": 150, "color": "1"},
            {"id": "n-l2t", "type": "file", "file": "KAOS Ecosystem/Reports/L2Tools-Readiness-Plan.md", "x": 0, "y": 640, "width": 420, "height": 150, "color": "5"},
        ],
        "edges": [
            {"id": "e1", "fromNode": "n-brain", "toNode": "n-arch", "label": "arquitetura"},
            {"id": "e2", "fromNode": "n-brain", "toNode": "n-skill", "label": "controla via skill"},
            {"id": "e3", "fromNode": "n-brain", "toNode": "n-tools", "label": "catálogo"},
            {"id": "e4", "fromNode": "n-skill", "toNode": "n-cmds", "label": "18 comandos"},
            {"id": "e5", "fromNode": "n-arch", "toNode": "n-val", "label": "16 etapas"},
            {"id": "e6", "fromNode": "n-arch", "toNode": "n-rec", "label": "backup 3-2-1"},
            {"id": "e7", "fromNode": "n-val", "toNode": "n-rval", "label": "padrão"},
            {"id": "e8", "fromNode": "n-rec", "toNode": "n-rbak", "label": "padrão"},
            {"id": "e9", "fromNode": "n-rval", "toNode": "n-l2t", "label": "próxima missão"},
            {"id": "e10", "fromNode": "n-rbak", "toNode": "n-l2t", "label": "próxima missão"},
        ],
    }
    canvas_path = skill_dir / "Research Engine.canvas"
    if _write_if_changed(canvas_path, json.dumps(canvas, ensure_ascii=False, indent=2)):
        updated_files.append(str(canvas_path))

    return {
        "ok": True,
        "obsidian_ecosystem": str(eco),
        "canvas_path": str(canvas_path),
        "updated_files_count": len(updated_files),
        "updated_files": updated_files,
    }

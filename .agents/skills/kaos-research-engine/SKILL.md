---
name: kaos-research-engine
description: Universal, modular, cost-zero KAOS Research Engine V3.2, KAOS Full Scraper, KAOS Functional Reconstruction Engine, KAOS Watchdog & Persistent Mission Registry controller. Interprets natural-language extraction, local functional reconstruction, offline certification, supervision, auto-recovery, pause/resume, validation, backup/restore, and Obsidian sync commands across any permitted public source with independent Windows Task Scheduler persistence.
---

# KAOS Research Engine V3.2 — Universal Extraction, Functional Reconstruction & Watchdog Controller

## 1. Mission, Permanent Rule & Identity
Control the modular **KAOS Research Engine V3.2** + **Functional Reconstruction Engine** + **KAOS Watchdog** located at `D:\Projetos\KAOS-Atlas\scripts\research-engine\` (Python `.venv`: `D:\KAOS-Research\.venv\Scripts\python.exe`, Windows wrapper: `kaos.ps1`, Watchdog launcher: `start-watchdog.ps1`, Task Scheduler installer: `register-watchdog-task.ps1`).

**Permanent KAOS Ecosystem Rule (Mandatory for ALL Future Extractions):**
> **`EXTRAIR → RECONSTRUIR → EXECUTAR → TESTAR → VALIDAR → CORRIGIR → CERTIFICAR → DOCUMENTAR`**

An extraction of a website or web app is **NEVER** complete when it delivers only raw files or a static catalog. The default mode is **`FULL`** (`DATA | MEDIA | ARCHIVE | MIRROR | FUNCTIONAL | FULL`), which automatically reconstructs a locally executable, visually faithful, functionally tested, and offline-certified version bound strictly to `127.0.0.1` while preserving the raw extraction and admin catalog (`/_kaos-catalog`).

This infrastructure is **universal** (sites, SPAs/SSR apps, videos, images, documents, APIs, repositories, maps, 3D models, knowledge bases), prioritizes **zero operational cost**, runs **autonomously on Windows independent of any AI session or terminal**, preserves existing work (`D:\KAOS-Research\L2Servera-Local` on `:8094`, `D:\KAOS-Research\L2Tools-Local` on `:8085`, `/side`, backups), and enforces strict compliance:
- **Never** bypass authentication, CAPTCHA, WAF challenges, DRM, paywalls, or `robots.txt` disallow rules.
- **Never** restart a mission marked `PAUSED` or `CANCELLED` by the user.
- **Never** report an interrupted or stale mission as running (`evaluate_monitor_truth` verifies PID + `create_time` + `cmdline` + heartbeat age).
- **Never** claim `CERTIFIED` or `100% offline` if any feature depends on a live private backend; document external/live-only dependencies honestly (`INDISPONÍVEL OFFLINE`).
- **Never** store tokens, passwords, cookies, or private keys in backups, scripts, Task Scheduler, or Obsidian notes.

## 2. Natural-Language Intent Routing (Zero Technical Memorization Required)
When the user issues a natural-language request, invoke `kaos.ps1` / `kaos_v3` automatically:

| Natural Command | Operational Action | Primary Subsystem |
|---|---|---|
| "Extraia este site inteiro" / "Extraia e reconstrua" | `kaos.ps1 full <url> --out <dir> --mode FULL` + `kaos.ps1 reconstruct` | Full Scraper + Functional Reconstruction Engine |
| "Reconstrua este site" / "Levante este site localmente" | `kaos.ps1 reconstruct <workspace> --origin <url> --entry <path> --port <port>` | Functional Reconstruction Engine + Local Server |
| "Abra a versão local" / "Mostre o IP e a porta" / "Reinicie o servidor local" | `kaos.ps1 serve-local <local_dir> --port <port>` + `GET /_kaos-health` | Local Mirror Server (`127.0.0.1`) |
| "Teste offline" / "Valide todas as ferramentas" / "Certifique esta extração" | `kaos.ps1 certify <base_url> <local_dir> --routes <csv>` | Playwright Visual + Functional + Strict Offline Certifier |
| "Extraia este vídeo" | `kaos.ps1 extract <url> --prompt "Extraia este vídeo"` | `yt-dlp` (public media; zero DRM bypass) |
| "Extraia todas as imagens" | `kaos.ps1 extract <url> --prompt "Extraia todas as imagens" --out <dir>` | HTTPX + Selectolax + Pillow + SHA-256/BLAKE3 |
| "Extraia os documentos" | `kaos.ps1 extract <path_or_url> --prompt "Extraia os documentos"` | `pdfplumber` + `pypdf` + `python-docx` |
| "Extraia esta API" | `kaos.ps1 extract <api_url> --prompt "Extraia esta API" --out <dir>` | HTTPX + JSON pagination + DuckDB/Polars |
| "Compare com o original" | `kaos.ps1 compare <left_json> <right_json>` | DeepDiff structural comparator |
| "Mostre minhas extrações" / "Verifique todas as extrações" | `kaos.ps1 missions` | Mission Registry + Live Truth Audit |
| "Verifique o L2Tools" / "Mostre o progresso real" | `status-night-run.ps1 -OutDir D:\KAOS-Research\L2Tools` | Live Process Identity + Heartbeat + Multi-Stage Progress |
| "Pause esta extração" / "Pause esta missão" | `kaos.ps1 mission-pause <mission_id>` | Sets `desired_state=PAUSE` (Watchdog honors strictly) |
| "Retome a extração" / "Retome esta extração" | `kaos.ps1 mission-resume <mission_id>` + `kaos.ps1 watchdog --once` | Preserves checkpoint, never redownloads validated files |
| "Recupere operações interrompidas" | `kaos.ps1 watchdog --once` | 12-step Safe Auto-Recovery + SQLite check |
| "Ative a recuperação automática" | `register-watchdog-task.ps1` + `start-watchdog.ps1` | Windows Task Scheduler (`AtLogOn +30s` + `Every 5 min`) |
| "Verifique a saúde do extrator" / "Audite o extrator" | `kaos.ps1 doctor` + `validate-kaos.ps1` | ToolRegistry + V2/V3/Watchdog/Reconstructor + Ruff |
| "Valide todas as extrações" | `kaos.ps1 validate <workspace>` | SQLite `PRAGMA integrity_check` + SHA-256 + Pillow |
| "Mostre os erros" / "Gere um relatório" | `kaos.ps1 report <workspace>` + `D:\KAOS-Research\watchdog\watchdog-status.md` | Real error, missing-request & recovery audit |
| "Faça backup" / "Documente no Obsidian" | `kaos.ps1 backup --verify` + `kaos.ps1 sync-obsidian` | SHA-256 ZIP + Isolated Restore + Obsidian/Canvas Sync |

## 3. Complete Operational Command Reference (27 Commands)
All commands execute via `D:\Projetos\KAOS-Atlas\scripts\research-engine\kaos.ps1 <command> [args]`:
`doctor`, `tools`, `benchmark`, `discover`, `extract`, `full`, `inspect`, `validate`, `recover`, `resume`, `pause`, `stop`, `status`, `report`, `export`, `backup`, `restore`, `sync-obsidian`, `compare`, `night-run`, `watchdog`, `missions`, `mission-register`, `mission-pause`, `mission-resume`, `mission-cancel`, **`reconstruct`**, **`serve-local`**, **`certify`**.

## 4. Permanent Architecture Rules (V3.2 — Mandatory for ALL Future Extractions)
1. **Functional Reconstruction Standard (`FULL` Default):** Every website/web-app extraction runs through `kaos_v3/reconstructor.py`: architecture detection (Next.js App Router / SSR / SPA / Static), missing static & runtime dependency recovery, local server bundle (`server_local.py` + `kaos-local-shim.js` + `start-local.ps1` + `stop-local.ps1` + `health-local.ps1` bound to `127.0.0.1`), `/_kaos-health`, `/_kaos-catalog`, `/_next/image` local resolver, local `/api/*` cache adapter, and Playwright Desktop/Tablet/Mobile + interactive + strict offline validation.
2. **12 Independent Certification States & Multi-Stage Progress:** `DISCOVERED | EXTRACTED | ARCHIVED | RECONSTRUCTING | RECONSTRUCTED | ONLINE_LOCAL | VISUALLY_VALIDATED | FUNCTIONALLY_VALIDATED | OFFLINE_VALIDATED | PARTIAL | BLOCKED | CERTIFIED`. Track Discovery, Extraction, Integrity, Visual Reconstruction, Functional Reconstruction, Test Coverage, and Offline Validation independently — never collapse into a single misleading percentage.
3. **Universal Supervision (`KAOS Watchdog`):** Every extraction registers in `D:\KAOS-Research\missions\kaos-missions.sqlite` (`12` operational states), differentiating `desired_state` (`RUN | PAUSE | CANCEL`) from observed `actual_state`.
4. **Process Identity & Heartbeat:** Heartbeat every `15s`, supervisor check every `30s`, stale heartbeat threshold `90s`, no-progress investigation `300s`. Process verification checks `PID + create_time + cmdline` (immune to Windows PID reuse).
5. **Resilient Auto-Recovery:** Exponential backoff with ±15% jitter (`30s → 60s → 120s → 300s → 900s`) + Circuit Breaker after `5` consecutive failures. Reconciles orphaned `'running'` rows back to `'pending'` preserving all validated `'success'` items. Never deletes SQLite DBs on error.
6. **Windows Persistence:** Native Windows Task Scheduler task `KAOS Research Engine Watchdog` (`AtLogOn +30s` + periodic `Every 5 min`, `MultipleInstances=IgnoreNew`, `RestartCount=3`, `RunLevel=Limited`, zero stored passwords).
7. **KAOS Universal Extraction & Validation Standard (16 Stages) & Backup Standard:** After any engine upgrade or milestone, run `validate-kaos.ps1`, `backup-kaos.ps1` (verified isolated restore + SHA-256), and `sync-obsidian.ps1`.


---

## V3.4 — Definitive Functional Reconstruction, Deep 3D Validation & Recursive Wave Recovery (2026-12-15)

- **Ciclo obrigatório permanente:** `DISCOVER → INVENTORY → EXTRACT → ARCHIVE → RECOVER → RECONSTRUCT → EXECUTE → TEST → AUDIT → FIX → RETEST → VALIDATE → CERTIFY → DOCUMENT`.
- **Recuperação recursiva em ondas (BFS):** Ao recuperar qualquer `.gltf`, manifesto JSON de animações (`builder-motions`), efeitos visuais (`builder-effects`), encantamentos (`enchant/erica-v1`) ou cena 3D (`scene.json`), o motor DEVE inspecionar recursivamente buffers `.bin`, texturas, props e chunks JS até que não restem dependências recuperáveis.
- **Validação física profunda (`validate_glb_deep`):** Jamais validar `.glb`/`.gltf` apenas por extensão ou 4 bytes; exigir container GLB 2.0 íntegro, JSON chunk válido, contagem de meshes/vértices/skins/animações, verificação de referências externas e rejeição explícita de HTML-salvo-como-GLB ou arquivos truncados.
- **Reescrita HTML segura para Next.js App Router:** Usar `ATTR_ORIGIN_RE` exclusivamente sobre atributos (`href`, `src`, `action`, `poster`) — nunca substituir `ORIGIN` dentro de `self.__next_f` ou JSON-LD — prevenindo erros de hidratação `Minified React error #418`.
- **Observabilidade & Adaptadores Locais (`server_local.py` V3.4):** Endpoint vivo `/_kaos-audit` (padrão L2Servera V5) + suporte a `OPTIONS`/`POST` locais rotulados com `"local_mirror": true` (nunca forjar HTTP 200 com dados fictícios).
- **Biblioteca 3D Independente (`D:\KAOS-Research\Lineage-II\Interlude-C6\Assets-3D\`):** Organização deduplicada por manifesto/índice com separação explícita de licenças (`UNKNOWN_THIRD_PARTY_DO_NOT_AUTO_IMPORT`; nunca importar automaticamente na KAOS Wiki).

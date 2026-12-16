"""KAOS Backup & Restore Engine — manifest-driven, SHA-256 verified, secret-free recovery snapshots.

Implements KAOS Obsidian Backup & Recovery Standard:
- Preserves own code, skills, PowerShell/Python/Node scripts, dependency manifests, lockfiles,
  agent rules, and secret-free configuration templates.
- Excludes .venv, node_modules, caches, temp files, and secret values.
- Validates restoration in an isolated temporary directory without modifying the main workspace.
"""
from __future__ import annotations

import hashlib
import json
import py_compile
import re
import subprocess
import sys
import tempfile
import zipfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

SECRET_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"ghp_[A-Za-z0-9]{30,}"),
    re.compile(r"sk-[A-Za-z0-9]{24,}"),
    re.compile(r"AIza[0-9A-Za-z\-_]{35}"),
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    re.compile(r"(?i)(?:discord_bot_token|oauth_client_secret|password)\s*=\s*['\"]?[A-Za-z0-9_\-\.]{16,}"),
)

EXCLUDED_DIR_NAMES = {
    ".venv",
    "venv",
    "node_modules",
    "__pycache__",
    ".pytest_cache",
    ".ruff_cache",
    "dist",
    "dist-admin",
    "test-results",
    "playwright-report",
    ".git",
}

DEFAULT_REPO_ROOT = Path(r"D:\Projetos\KAOS-Atlas")
DEFAULT_BACKUP_DIR = Path(r"D:\KAOS-Atlas-Backups")
DEFAULT_OBSIDIAN_ECOSYSTEM = Path(r"D:\Obsidian\Kaos\KAOS Ecosystem")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def scan_for_secrets(text: str) -> list[str]:
    hits: list[str] = []
    for rx in SECRET_PATTERNS:
        if rx.search(text):
            hits.append(rx.pattern)
    return hits


def freeze_python_requirements(python_exe: Path | None = None) -> str:
    exe = str(python_exe or Path(sys.executable))
    try:
        out = subprocess.check_output([exe, "-m", "pip", "freeze"], text=True, stderr=subprocess.STDOUT, timeout=30)
        return out.strip() + "\n"
    except Exception as exc:
        return f"# pip freeze unavailable: {exc}\n"


def _collect_backup_files(repo_root: Path) -> list[tuple[Path, str]]:
    """Collect essential own code, skills, scripts, configs, and dependency lockfiles (never secrets/caches)."""
    collected: list[tuple[Path, str]] = []

    rel_dirs = (
        "scripts/research-engine",
        ".agents/skills/kaos-research-engine",
        ".agents/skills/kaos-full-audit",
    )
    rel_files = (
        "AGENTS.md",
        "GEMINI.md",
        "package.json",
        "package-lock.json",
        "tsconfig.json",
        "vite.config.ts",
        "vite.admin.config.ts",
        "playwright.config.ts",
    )

    for rd in rel_dirs:
        base = repo_root / rd
        if not base.is_dir():
            continue
        for p in sorted(base.rglob("*")):
            if not p.is_file():
                continue
            if any(part in EXCLUDED_DIR_NAMES for part in p.parts):
                continue
            if p.suffix.lower() in {".pyc", ".pyo", ".lock", ".pid", ".tmp", ".log"}:
                continue
            arc = p.relative_to(repo_root).as_posix()
            collected.append((p, arc))

    for rf in rel_files:
        p = repo_root / rf
        if p.is_file():
            collected.append((p, rf))

    return collected


def create_ecosystem_backup(
    *,
    repo_root: Path = DEFAULT_REPO_ROOT,
    backup_dir: Path = DEFAULT_BACKUP_DIR,
    obsidian_ecosystem: Path | None = DEFAULT_OBSIDIAN_ECOSYSTEM,
    label: str = "KAOS-Research-Engine-V3",
) -> dict[str, Any]:
    """Create a SHA-256 verified, secret-free KAOS technical backup ZIP + manifest."""
    ts_utc = datetime.now(UTC)
    stamp = ts_utc.strftime("%Y-%m-%d_%H-%M")
    backup_dir = Path(backup_dir)
    backup_dir.mkdir(parents=True, exist_ok=True)
    zip_path = backup_dir / f"{stamp}_{label}-Backup.zip"

    files = _collect_backup_files(repo_root)
    manifest_entries: list[dict[str, Any]] = []
    secrets_skipped: list[str] = []

    req_freeze = freeze_python_requirements()
    env_template = (
        "# KAOS Ecosystem Environment Variables Template (ZERO SECRET VALUES)\n"
        "KAOS_RESEARCH_ROOT=D:\\KAOS-Research\n"
        "KAOS_ATLAS_ROOT=D:\\Projetos\\KAOS-Atlas\n"
        "KAOS_OBSIDIAN_ROOT=D:\\Obsidian\\Kaos\n"
        "KAOS_PYTHON_VENV=D:\\KAOS-Research\\.venv\\Scripts\\python.exe\n"
        "KAOS_PUBLIC_PORT=4173\n"
        "KAOS_ADMIN_PORT=4174\n"
        "KAOS_MIRROR_PORT=8094\n"
    )
    mcp_template = json.dumps(
        {
            "note": "Secret-free MCP reference template. Fill credentials locally only; never commit secrets.",
            "recommended_mcps": [
                {"name": "chrome-devtools", "command": "npx", "args": ["-y", "chrome-devtools-mcp@latest"]},
            ],
        },
        indent=2,
    )

    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for src, arc in files:
            raw = src.read_bytes()
            if src.suffix.lower() in {".py", ".ps1", ".ts", ".tsx", ".mjs", ".js", ".json", ".md", ".yaml", ".yml", ".txt", ".env"}:
                text = raw.decode("utf-8", errors="ignore")
                if scan_for_secrets(text):
                    secrets_skipped.append(arc)
                    continue
            zf.writestr(arc, raw)
            manifest_entries.append({
                "path": arc,
                "bytes": len(raw),
                "sha256": sha256_bytes(raw),
            })

        # Add generated dependency & secret-free config snapshots
        generated = {
            "recovery-meta/requirements-v3-freeze.txt": req_freeze.encode("utf-8"),
            "recovery-meta/env.template": env_template.encode("utf-8"),
            "recovery-meta/mcp-config.template.json": mcp_template.encode("utf-8"),
        }
        for arc, raw in generated.items():
            zf.writestr(arc, raw)
            manifest_entries.append({
                "path": arc,
                "bytes": len(raw),
                "sha256": sha256_bytes(raw),
            })

        manifest = {
            "standard": "KAOS Obsidian Backup & Recovery Standard",
            "version": "3.0.0",
            "label": label,
            "created_at_utc": ts_utc.isoformat(),
            "repo_root": str(repo_root),
            "python_version": sys.version.split()[0],
            "files_count": len(manifest_entries),
            "secrets_skipped": secrets_skipped,
            "backup_strategy_3_2_1": {
                "copy_1_primary": str(repo_root),
                "copy_2_local_archive": str(zip_path),
                "copy_3_offsite_recommended": "Repositório Git privado (código/regras/skills) + disco externo ou nuvem sincronizada autorizada pelo proprietário.",
            },
            "files": manifest_entries,
        }
        zf.writestr("BACKUP-MANIFEST.json", json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8"))

    zip_sha = sha256_file(zip_path)
    zip_size = zip_path.stat().st_size

    # Also mirror manifest & secret-free templates to Obsidian Backup folder if provided
    obsidian_manifest_path = None
    if obsidian_ecosystem is not None:
        obs_man_dir = Path(obsidian_ecosystem) / "Backup" / "Manifests"
        obs_dep_dir = Path(obsidian_ecosystem) / "Backup" / "Dependencies"
        obs_cfg_dir = Path(obsidian_ecosystem) / "Backup" / "Configurations"
        for d in (obs_man_dir, obs_dep_dir, obs_cfg_dir):
            d.mkdir(parents=True, exist_ok=True)
        obs_man_file = obs_man_dir / f"{stamp}_{label}-manifest.json"
        obs_man_file.write_text(
            json.dumps({**manifest, "zip_path": str(zip_path), "zip_sha256": zip_sha, "zip_bytes": zip_size}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        (obs_dep_dir / "requirements-v3-freeze.txt").write_text(req_freeze, encoding="utf-8")
        (obs_cfg_dir / "env.template").write_text(env_template, encoding="utf-8")
        (obs_cfg_dir / "mcp-config.template.json").write_text(mcp_template, encoding="utf-8")
        obsidian_manifest_path = str(obs_man_file)

    return {
        "ok": True,
        "zip_path": str(zip_path),
        "zip_bytes": zip_size,
        "zip_sha256": zip_sha,
        "files_count": len(manifest_entries),
        "secrets_skipped": secrets_skipped,
        "obsidian_manifest": obsidian_manifest_path,
    }


def restore_and_validate_backup(
    zip_path: Path,
    *,
    target_dir: Path | None = None,
    isolated_test: bool = True,
    overwrite: bool = False,
) -> dict[str, Any]:
    """Restore a KAOS backup ZIP into target_dir (or an isolated temp directory) and verify every SHA-256 + Python compile."""
    zip_path = Path(zip_path)
    if not zip_path.is_file():
        return {"ok": False, "error": f"Backup ZIP not found: {zip_path}"}

    tmp_obj = tempfile.TemporaryDirectory(prefix="kaos-restore-verify-") if (isolated_test or target_dir is None) else None
    dest = Path(tmp_obj.name) if tmp_obj is not None else Path(target_dir)  # type: ignore[arg-type]
    dest.mkdir(parents=True, exist_ok=True)

    missing_files: list[str] = []
    hash_mismatches: list[str] = []
    skipped_existing: list[str] = []
    compile_errors: list[str] = []
    restored_count = 0

    try:
        with zipfile.ZipFile(zip_path, "r") as zf:
            manifest = json.loads(zf.read("BACKUP-MANIFEST.json").decode("utf-8"))
            for info in zf.infolist():
                if info.is_dir():
                    continue
                out_file = dest / info.filename
                out_file.parent.mkdir(parents=True, exist_ok=True)
                if out_file.exists() and not overwrite:
                    skipped_existing.append(info.filename)
                    continue
                out_file.write_bytes(zf.read(info.filename))
                restored_count += 1

        # Verify every manifest file exists & matches SHA-256
        for entry in manifest.get("files", []):
            p = dest / entry["path"]
            if not p.is_file():
                missing_files.append(entry["path"])
                continue
            actual = sha256_file(p)
            if actual != entry["sha256"]:
                hash_mismatches.append(entry["path"])
            if p.suffix.lower() == ".py":
                try:
                    py_compile.compile(str(p), doraise=True)
                except py_compile.PyCompileError as exc:
                    compile_errors.append(f"{entry['path']}: {exc}")

        ok = (len(missing_files) == 0) and (len(hash_mismatches) == 0) and (len(compile_errors) == 0)
        return {
            "ok": ok,
            "isolated_test": tmp_obj is not None,
            "zip_path": str(zip_path),
            "zip_sha256": sha256_file(zip_path),
            "restored_dir": str(dest) if tmp_obj is None else "(temp_isolated_cleaned)",
            "restored_count": restored_count,
            "manifest_files_count": len(manifest.get("files", [])),
            "skipped_existing": len(skipped_existing),
            "missing_count": len(missing_files),
            "hash_mismatch_count": len(hash_mismatches),
            "compile_errors": compile_errors,
        }
    finally:
        if tmp_obj is not None:
            tmp_obj.cleanup()

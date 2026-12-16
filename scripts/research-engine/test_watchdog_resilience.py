"""Comprehensive isolated resilience test suite for KAOS Watchdog & Mission Registry (V3.1).

Simulates all mandatory failure & recovery modes in temporary isolated workspaces
without ever touching D:\\KAOS-Research\\L2Tools or D:\\KAOS-Research\\L2Servera-Local.
"""
from __future__ import annotations

import hashlib
import json
import os
import random
import subprocess
import sys
import time
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from adaptive import parse_retry_after  # noqa: E402
from engine import SingleInstanceGuard  # noqa: E402
from kaos_v3.backup_engine import create_ecosystem_backup, restore_and_validate_backup  # noqa: E402
from kaos_v3.intent_router import IntentRouter  # noqa: E402
from kaos_v3.missions import (  # noqa: E402
    DesiredState,
    MissionState,
    get_process_identity,
    verify_process_identity,
)
from kaos_v3.validator import recover_project_workspace, validate_project_workspace  # noqa: E402
from kaos_v3.watchdog import (  # noqa: E402
    KaosWatchdog,
    WatchdogInstanceGuard,
    classify_failure,
    compute_backoff_seconds,
    evaluate_monitor_truth,
)
from storage import ResearchStorage  # noqa: E402


def _seed_workspace_with_checkpoint(ws: Path) -> Path:
    """Create an isolated workspace with 2 validated success items + 2 stale running + 1 pending."""
    (ws / "database").mkdir(parents=True, exist_ok=True)
    (ws / "reports").mkdir(parents=True, exist_ok=True)
    (ws / "raw").mkdir(parents=True, exist_ok=True)

    db_path = ws / "database" / "research.sqlite"
    st = ResearchStorage(db_path)

    for i in (1, 2):
        f = ws / "raw" / f"ok_{i}.html"
        data = f"<html><body>Validated page {i}</body></html>".encode()
        f.write_bytes(data)
        sha = hashlib.sha256(data).hexdigest()
        url = f"https://example.test/page-{i}"
        st.enqueue(url=url, kind="page", priority=10)
        st.mark_success(
            f"page:{url}",
            http_status=200,
            content_type="text/html",
            etag=None,
            last_modified=None,
            sha256=sha,
            size_bytes=len(data),
            local_path=str(f),
        )

    for i in (3, 4):
        url = f"https://example.test/stale-{i}"
        st.enqueue(url=url, kind="asset", priority=20)
        st.conn.execute("UPDATE queue SET state='running' WHERE canonical_key=?", (f"asset:{url}",))

    st.enqueue(url="https://example.test/pending-5", kind="page", priority=30)
    st.commit()
    st.close()
    return db_path


def test_1_worker_interruption_checkpoint_recovery_preserves_validated(tmp_path: Path) -> None:
    ws = tmp_path / "ws_interrupted"
    db_path = _seed_workspace_with_checkpoint(ws)
    # Simulate dead worker leaving stale pid, lock, and monitor claiming 'extracting'
    (ws / "database" / "night-run.pid").write_text("999999", encoding="utf-8")
    (ws / "database" / "night-run.lock").write_text("", encoding="utf-8")
    (ws / "reports" / "night-run-monitor.json").write_text(
        json.dumps({"phase": "extracting", "pid": 999999, "progress_pct": 40.0, "queue": {"total": 5, "success": 2}}),
        encoding="utf-8",
    )

    # Truth check must NEVER claim dead process is running
    truth = evaluate_monitor_truth(ws)
    assert truth["process_alive"] is False
    assert truth["real_state"] == MissionState.INTERRUPTED.value

    spawned: list[dict] = []
    wd = KaosWatchdog(
        missions_db=tmp_path / "missions.sqlite",
        watchdog_dir=tmp_path / "wd",
        spawn_fn=lambda m: spawned.append(m) or {"ok": True, "pid": os.getpid(), "create_time": get_process_identity()["create_time"], "cmdline": "kaos.py night-run"},
        network_probe_fn=lambda: True,
        disk_free_fn=lambda _p: 50.0,
    )
    wd.registry.register_mission(mission_id="m1", name="TestM1", source_url="https://example.test", output_dir=ws)
    summary = wd.run_once()
    wd.close()

    assert len(spawned) == 1
    assert summary["results"][0]["action"] == "recovered_and_resumed"
    assert summary["results"][0]["reconcile"]["stale_running_requeued"] == 2
    # Validated success rows MUST remain untouched (never redownloaded!)
    st = ResearchStorage(db_path)
    q = st.queue_summary()
    st.close()
    assert q["by_state"]["success"] == 2
    assert q["by_state"]["pending"] == 3
    assert q["by_state"].get("running", 0) == 0


def test_2_pid_reuse_detected_and_recovered(tmp_path: Path) -> None:
    # Current process PID exists, but recorded create_time is 1000s in the past -> PID REUSED!
    ident = get_process_identity()
    chk = verify_process_identity(ident["pid"], expected_create_time=ident["create_time"] - 1000.0)
    assert chk["alive"] is False
    assert chk["pid_reused"] is True

    ws = tmp_path / "ws_pidreuse"
    _seed_workspace_with_checkpoint(ws)
    (ws / "database" / "night-run.pid").write_text(
        json.dumps({"pid": ident["pid"], "create_time": ident["create_time"] - 1000.0, "cmdline_sig": "kaos.py"}),
        encoding="utf-8",
    )
    truth = evaluate_monitor_truth(ws)
    assert truth["pid_reused"] is True
    assert truth["process_alive"] is False
    assert truth["real_state"] == MissionState.INTERRUPTED.value


def test_3_stale_heartbeat_detected_and_hung_worker_recovered(tmp_path: Path) -> None:
    ws = tmp_path / "ws_stale"
    _seed_workspace_with_checkpoint(ws)
    # Spawn a real harmless sleeping subprocess to simulate a hung worker
    hung = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])
    try:
        ident = get_process_identity(hung.pid)
        stale_epoch = time.time() - 300.0
        (ws / "database" / "night-run.pid").write_text(
            json.dumps({"pid": hung.pid, "create_time": ident["create_time"], "cmdline_sig": "python"}),
            encoding="utf-8",
        )
        (ws / "reports" / "night-run-monitor.json").write_text(
            json.dumps({"phase": "extracting", "pid": hung.pid, "heartbeat_epoch": stale_epoch}),
            encoding="utf-8",
        )
        truth = evaluate_monitor_truth(ws, stale_heartbeat_s=90.0)
        assert truth["stale"] is True
        assert truth["real_state"] == "STALE"

        restarted = []
        wd = KaosWatchdog(
            missions_db=tmp_path / "missions.sqlite",
            watchdog_dir=tmp_path / "wd",
            spawn_fn=lambda m: restarted.append(m["mission_id"]) or {"ok": True, "pid": os.getpid(), "create_time": get_process_identity()["create_time"], "cmdline": "kaos.py"},
            network_probe_fn=lambda: True,
            disk_free_fn=lambda _p: 50.0,
        )
        wd.registry.register_mission(mission_id="m_stale", name="Stale", source_url="https://example.test", output_dir=ws)
        wd.registry.conn.execute(
            "UPDATE missions SET pid=?, proc_create_time=?, heartbeat_at=? WHERE mission_id='m_stale'",
            (hung.pid, ident["create_time"], stale_epoch),
        )
        wd.registry.conn.commit()
        res = wd.run_once()
        wd.close()

        assert restarted == ["m_stale"]
        assert res["results"][0]["action"] == "recovered_and_resumed"
    finally:
        if hung.poll() is None:
            hung.terminate()
            hung.wait(timeout=5)


def test_4_manual_pause_and_cancel_strictly_respected(tmp_path: Path) -> None:
    ws_p = tmp_path / "ws_paused"
    ws_c = tmp_path / "ws_cancelled"
    _seed_workspace_with_checkpoint(ws_p)
    _seed_workspace_with_checkpoint(ws_c)

    spawned: list[str] = []
    wd = KaosWatchdog(
        missions_db=tmp_path / "missions.sqlite",
        watchdog_dir=tmp_path / "wd",
        spawn_fn=lambda m: spawned.append(m["mission_id"]) or {"ok": True, "pid": 1234},
        network_probe_fn=lambda: True,
        disk_free_fn=lambda _p: 50.0,
    )
    wd.registry.register_mission(mission_id="mp", name="Paused", source_url="https://example.test", output_dir=ws_p)
    wd.registry.register_mission(mission_id="mc", name="Cancelled", source_url="https://example.test", output_dir=ws_c)
    wd.registry.set_desired_state("mp", DesiredState.PAUSE.value, "User paused")
    wd.registry.set_desired_state("mc", DesiredState.CANCEL.value, "User cancelled")

    res = wd.run_once()
    wd.close()
    assert spawned == []
    actions = {r["mission_id"]: r["action"] for r in res["results"]}
    assert actions["mp"] == "respected_pause"
    assert actions["mc"] == "respected_cancel"


def test_5_network_loss_low_disk_and_circuit_breaker(tmp_path: Path) -> None:
    ws = tmp_path / "ws_cb"
    _seed_workspace_with_checkpoint(ws)

    # Network loss defers with backoff
    wd_net = KaosWatchdog(
        missions_db=tmp_path / "m_net.sqlite",
        watchdog_dir=tmp_path / "wd_net",
        spawn_fn=lambda _m: {"ok": True, "pid": 1},
        network_probe_fn=lambda: False,
        disk_free_fn=lambda _p: 50.0,
    )
    wd_net.registry.register_mission(mission_id="m_net", name="Net", source_url="https://example.test", output_dir=ws)
    r_net = wd_net.run_once()
    wd_net.close()
    assert r_net["results"][0]["action"] == "deferred_offline"
    assert r_net["results"][0]["state"] == MissionState.RETRYING.value

    # Low disk space defers with backoff
    wd_disk = KaosWatchdog(
        missions_db=tmp_path / "m_disk.sqlite",
        watchdog_dir=tmp_path / "wd_disk",
        spawn_fn=lambda _m: {"ok": True, "pid": 1},
        network_probe_fn=lambda: True,
        disk_free_fn=lambda _p: 0.4,
    )
    wd_disk.registry.register_mission(mission_id="m_disk", name="Disk", source_url="https://example.test", output_dir=ws)
    r_disk = wd_disk.run_once()
    wd_disk.close()
    assert r_disk["results"][0]["action"] == "deferred_low_disk"

    # Circuit breaker trips after 5 consecutive spawn failures (no infinite loop!)
    wd_cb = KaosWatchdog(
        missions_db=tmp_path / "m_cb.sqlite",
        watchdog_dir=tmp_path / "wd_cb",
        spawn_fn=lambda _m: {"ok": False, "error": "simulated crash"},
        network_probe_fn=lambda: True,
        disk_free_fn=lambda _p: 50.0,
    )
    wd_cb.registry.register_mission(mission_id="m_cb", name="CB", source_url="https://example.test", output_dir=ws)
    t_now = time.time()
    for _ in range(5):
        out = wd_cb.run_once(now_ts=t_now)
        assert out["results"][0]["action"] == "spawn_failed_backoff"
        t_now += 2000.0  # advance past backoff window
    tripped = wd_cb.run_once(now_ts=t_now)
    wd_cb.close()
    assert tripped["results"][0]["action"] == "circuit_breaker_tripped"
    assert tripped["results"][0]["state"] == MissionState.FAILED.value


def test_6_sqlite_corruption_preserved_never_deleted(tmp_path: Path) -> None:
    ws = tmp_path / "ws_corrupt"
    (ws / "database").mkdir(parents=True, exist_ok=True)
    bad_db = ws / "database" / "research.sqlite"
    bad_db.write_bytes(b"NOT_A_VALID_SQLITE_DATABASE_HEADER_0000000")

    wd = KaosWatchdog(
        missions_db=tmp_path / "m_corrupt.sqlite",
        watchdog_dir=tmp_path / "wd_corrupt",
        spawn_fn=lambda _m: {"ok": True, "pid": 1},
        network_probe_fn=lambda: True,
        disk_free_fn=lambda _p: 50.0,
    )
    wd.registry.register_mission(mission_id="m_bad", name="BadDB", source_url="https://example.test", output_dir=ws)
    res = wd.run_once()
    wd.close()

    assert res["results"][0]["action"] == "aborted_sqlite_error"
    assert bad_db.is_file()  # NEVER deletes DB to hide errors!


def test_7_duplicate_worker_and_duplicate_watchdog_guards(tmp_path: Path) -> None:
    # Worker SingleInstanceGuard
    g1 = SingleInstanceGuard(tmp_path / "w.lock", tmp_path / "w.pid")
    g2 = SingleInstanceGuard(tmp_path / "w.lock", tmp_path / "w.pid")
    assert g1.acquire() is True
    assert g2.acquire() is False
    assert g2.existing_pid() == os.getpid()
    g1.release()
    assert g2.acquire() is True
    g2.release()

    # WatchdogInstanceGuard
    wg1 = WatchdogInstanceGuard(tmp_path / "wd.lock", tmp_path / "wd.pid")
    wg2 = WatchdogInstanceGuard(tmp_path / "wd.lock", tmp_path / "wd.pid")
    assert wg1.acquire() is True
    assert wg2.acquire() is False
    wg1.release()
    assert wg2.acquire() is True
    wg2.release()


def test_8_backoff_jitter_http429_503_and_incomplete_download_recovery(tmp_path: Path) -> None:
    rng = random.Random(42)
    b1 = compute_backoff_seconds(1, rng=rng)
    b2 = compute_backoff_seconds(2, rng=rng)
    b5 = compute_backoff_seconds(5, rng=rng)
    assert 25.0 <= b1 <= 35.0
    assert 50.0 <= b2 <= 70.0
    assert 760.0 <= b5 <= 1040.0

    assert classify_failure("HTTP 429 Too Many Requests", http_status=429) == "rate_limited"
    assert classify_failure("HTTP 503 Service Unavailable", http_status=503) == "rate_limited"
    assert classify_failure("HTTP 403 Cloudflare WAF", http_status=403) == "blocked_access"
    assert classify_failure("ReadTimeout on network") == "temporary_network"
    assert parse_retry_after("45") == 45.0

    # Incomplete/corrupted file detected by validator & requeued by recover_project_workspace
    ws = tmp_path / "ws_incomplete"
    _seed_workspace_with_checkpoint(ws)
    (ws / "raw" / "ok_2.html").write_bytes(b"TRUNCATED")  # hash mismatch!
    val = validate_project_workspace(ws)
    assert len(val["corrupted_files"]) == 1
    assert val["verified_files"] == 1
    rec = recover_project_workspace(ws)
    assert rec["requeued_corrupted_files"] == 1
    assert rec["requeued_stale_running"] == 2


def test_9_intent_router_and_isolated_backup_restore(tmp_path: Path) -> None:
    router = IntentRouter()
    assert router.route("Recupere operações interrompidas").primary_adapter == "watchdog_supervisor"
    assert router.route("Verifique todas as extrações").primary_adapter == "watchdog_supervisor"
    assert router.route("Pause esta missão").primary_adapter == "watchdog_supervisor"

    # Backup + isolated restore validation
    bak = create_ecosystem_backup(backup_dir=tmp_path / "bak", obsidian_ecosystem=None, label="ResilienceTest")
    assert bak["ok"] is True
    rst = restore_and_validate_backup(Path(bak["zip_path"]), isolated_test=True)
    assert rst["ok"] is True
    assert not rst.get("mismatches")
    assert not rst.get("missing_files")

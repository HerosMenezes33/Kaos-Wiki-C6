#!/usr/bin/env python3
"""KAOS Research Engine V3 CLI entrypoint."""
from __future__ import annotations

import sys
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parent
if str(ENGINE_DIR) not in sys.path:
    sys.path.insert(0, str(ENGINE_DIR))

from kaos_v3.cli import main

if __name__ == "__main__":
    raise SystemExit(main())

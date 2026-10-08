#!/usr/bin/env python3
"""
migrate.py — Kavach AI Controlled Schema Migration CLI (REM-18)
Provides safe, controlled execution of Alembic migrations.
Usage:
    python migrate.py upgrade [revision]   (default: head)
    python migrate.py current
    python migrate.py history
    python migrate.py stamp [revision]
"""
import sys
import os
from pathlib import Path

# Add backend directory to path
backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

from alembic.config import Config
from alembic import command
from app.core.config import settings

def get_alembic_config() -> Config:
    ini_path = backend_dir / "alembic.ini"
    cfg = Config(str(ini_path))
    cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    cfg.set_main_option("sqlalchemy.url", settings.DATABASE_URL)
    return cfg

def main():
    if len(sys.argv) < 2:
        print("Usage: python migrate.py [upgrade|current|history|stamp] [revision]")
        sys.exit(1)

    cmd = sys.argv[1].lower()
    cfg = get_alembic_config()

    if cmd == "upgrade":
        rev = sys.argv[2] if len(sys.argv) > 2 else "head"
        print(f"[Migration] Executing upgrade to: {rev}")
        command.upgrade(cfg, rev)
        print("[Migration] Upgrade completed successfully.")
    elif cmd == "current":
        print("[Migration] Current revision:")
        command.current(cfg)
    elif cmd == "history":
        print("[Migration] Revision history:")
        command.history(cfg)
    elif cmd == "stamp":
        rev = sys.argv[2] if len(sys.argv) > 2 else "head"
        print(f"[Migration] Stamping database to revision: {rev}")
        command.stamp(cfg, rev)
        print("[Migration] Database stamped successfully.")
    else:
        print(f"Unknown command: {cmd}")
        sys.exit(1)

if __name__ == "__main__":
    main()

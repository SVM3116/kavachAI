"""
config/config.py — Unified Configuration Forwarder
Re-exports settings from app.core.config so all legacy imports reference the single source of truth.
"""
from app.core.config import settings

# Single authoritative configuration instance
config = settings

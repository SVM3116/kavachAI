"""
Kavach AI — Backend Test Suite Configuration (conftest.py)
Provides isolated test fixtures, JWT helpers, and test client configurations
for automated security regression testing and CI verification gates.
"""
import os
import sys
from pathlib import Path

# Ensure backend root is in Python sys.path
backend_root = Path(__file__).resolve().parent.parent
if str(backend_root) not in sys.path:
    sys.path.insert(0, str(backend_root))

# Set test environment flags before importing any app modules
os.environ["ENVIRONMENT"] = "test"
os.environ["SECRET_KEY"] = "kavach_ci_test_jwt_secret_key_32_bytes_min"
os.environ["PDF_INTERNAL_KEY"] = "kavach_pdf_dev_key_2026"
os.environ["DATABASE_URL"] = "postgresql+asyncpg://mock:mock@localhost:5432/mock_db"

import pytest
import uuid
from typing import Dict, Any
from unittest.mock import AsyncMock, MagicMock, patch

from app.core.config import settings
from app.core.security import create_access_token, hash_password


@pytest.fixture
def test_secret_key():
    return settings.SECRET_KEY


@pytest.fixture
def make_test_token():
    """Helper fixture to create valid signed JWT tokens for arbitrary user profiles."""
    def _generator(
        user_id: str = None,
        kgid: str = "KGID-1234567",
        role: str = "officer",
        station_code: str = "BGM-UDY-001",
        station_name: str = "Udyambag PS",
        station_id: str = "b890835f-141d-4213-a8cc-657cd6fc4388"
    ) -> str:
        u_id = user_id or str(uuid.uuid4())
        payload = {
            "id": u_id,
            "user_id": u_id,
            "sub": u_id,
            "kgidNumber": kgid,
            "name": "Officer Test Kumar",
            "role": role,
            "stationCode": station_code,
            "station": station_name,
            "stationKn": station_name,
            "station_id": station_id,
            "district": "Belagavi",
            "designation": "Police Sub-Inspector"
        }
        return create_access_token(u_id, payload, settings.SECRET_KEY)
    return _generator


@pytest.fixture
def mock_station():
    """Returns a mock PoliceStation database entity."""
    station = MagicMock()
    station.station_id = uuid.UUID("b890835f-141d-4213-a8cc-657cd6fc4388")
    station.station_code = "BGM-UDY-001"
    station.station_name = "Udyambag Police Station"
    station.district = "Belagavi"
    station.sho_name = "Inspector Patil"
    station.sho_designation = "Station House Officer"
    station.copy_to_default = ["DSP Office", "SP Office"]
    return station

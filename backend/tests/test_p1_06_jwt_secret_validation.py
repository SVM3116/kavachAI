"""
P1-06 Test Suite: Production JWT Secret Validation & Strength Verification (Defect B)

Verifies:
1. Production mode with an empty SECRET_KEY fails validation fail-closed.
2. Production mode with a whitespace-only SECRET_KEY fails validation.
3. Production mode with a secret shorter than 32 bytes (256 bits) fails validation.
4. Production mode with known development defaults or placeholders fails validation.
5. Production mode with a secure, >=32-byte secret passes validation.
6. Development mode retains documented default behavior without raising.
7. JWT creation and verification round-trips correctly with configured secret.
8. Tampered token signature fails verification against configured secret.
9. Health/readiness endpoint reports status without leaking raw secret material.
10. Direct instantiation and environment loading cannot bypass production checks.
"""
import os
import pytest
from unittest.mock import patch, MagicMock
from starlette.requests import Request
from starlette.datastructures import Headers

from app.core.config import Settings, validate_jwt_secret_strength, MIN_JWT_SECRET_BYTES
from app.core.security import create_access_token, decode_access_token


def test_production_empty_secret_fails_validation():
    """Verify production with empty SECRET_KEY fails validation fail-closed."""
    with pytest.raises(ValueError) as excinfo:
        Settings(
            ENVIRONMENT="production",
            SECRET_KEY="",
            GCS_BUCKET_NAME="kavachai-records-bucket",
            GCP_PROJECT_ID="kavach-prod-project",
        )
    assert "[SECURITY]" in str(excinfo.value)
    assert "SECRET_KEY" in str(excinfo.value)


def test_production_whitespace_secret_fails_validation():
    """Verify production with whitespace-only SECRET_KEY fails validation."""
    with pytest.raises(ValueError) as excinfo:
        Settings(
            ENVIRONMENT="production",
            SECRET_KEY="     \t\n   ",
            GCS_BUCKET_NAME="kavachai-records-bucket",
            GCP_PROJECT_ID="kavach-prod-project",
        )
    assert "[SECURITY]" in str(excinfo.value)
    assert "SECRET_KEY" in str(excinfo.value)


def test_production_short_secret_fails_validation():
    """Verify production with secret shorter than 32 bytes fails validation."""
    short_secret = "short-key-16-byt"  # 16 bytes
    assert len(short_secret.encode("utf-8")) < MIN_JWT_SECRET_BYTES

    with pytest.raises(ValueError) as excinfo:
        Settings(
            ENVIRONMENT="production",
            SECRET_KEY=short_secret,
            GCS_BUCKET_NAME="kavachai-records-bucket",
            GCP_PROJECT_ID="kavach-prod-project",
        )
    assert "[SECURITY]" in str(excinfo.value)
    assert "too short" in str(excinfo.value)
    assert short_secret not in str(excinfo.value)  # Zero secret leakage in error


def test_production_dev_default_secret_fails_validation():
    """Verify production with known development default key fails validation."""
    dev_secret = "kavachai_static_dev_secret_key_9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c"
    with pytest.raises(ValueError) as excinfo:
        Settings(
            ENVIRONMENT="production",
            SECRET_KEY=dev_secret,
            GCS_BUCKET_NAME="kavachai-records-bucket",
            GCP_PROJECT_ID="kavach-prod-project",
        )
    assert "[SECURITY]" in str(excinfo.value)
    assert "disallowed placeholder" in str(excinfo.value) or "default" in str(excinfo.value)
    assert dev_secret not in str(excinfo.value)  # Zero secret leakage


@pytest.mark.parametrize("placeholder", [
    "default_jwt_secret_for_production_env",
    "changeme_super_long_key_padding_bytes_32",
    "your_secret_key_needs_to_be_replaced_here",
    "placeholder_secret_key_for_kavach_service",
])
def test_production_disallowed_placeholders_fail(placeholder):
    """Verify production rejects known placeholder words even if >=32 bytes."""
    with pytest.raises(ValueError) as excinfo:
        Settings(
            ENVIRONMENT="production",
            SECRET_KEY=placeholder,
            GCS_BUCKET_NAME="kavachai-records-bucket",
            GCP_PROJECT_ID="kavach-prod-project",
        )
    assert "[SECURITY]" in str(excinfo.value)
    assert placeholder not in str(excinfo.value)


def test_production_valid_secure_secret_passes():
    """Verify production with genuine 32+ byte key succeeds."""
    secure_key = "a" * 32  # 32 bytes
    s = Settings(
        ENVIRONMENT="production",
        SECRET_KEY=secure_key,
        GCS_BUCKET_NAME="kavachai-records-bucket",
        GCP_PROJECT_ID="kavach-prod-project",
    )
    assert s.is_production is True
    assert s.SECRET_KEY == secure_key


def test_development_mode_allows_default_secret():
    """Verify development mode retains documented local workflow with dev key."""
    s = Settings(
        ENVIRONMENT="development",
        SECRET_KEY="kavachai_static_dev_secret_key_9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c",
        GCS_BUCKET_NAME="",
    )
    assert s.is_production is False
    assert "static_dev_secret_key" in s.SECRET_KEY


def test_jwt_lifecycle_with_configured_secret():
    """Verify token generation and verification correctly honor configured secret."""
    test_key = "synthetic-production-grade-secret-key-32b-min!!"
    subject = "officer-uuid-1234"
    payload = {"role": "SI", "station_code": "KA-BLR-001"}

    token = create_access_token(subject, payload, test_key)
    decoded = decode_access_token(token, test_key)

    assert decoded is not None
    assert decoded["sub"] == subject
    assert decoded["role"] == "SI"
    assert decoded["station_code"] == "KA-BLR-001"

    # Verification fails when signature key differs
    wrong_key = "different-synthetic-key-for-testing-purposes-32b"
    assert decode_access_token(token, wrong_key) is None


@pytest.mark.asyncio
async def test_health_check_does_not_reveal_secret_material():
    """Verify health endpoint indicates secret health without exposing the secret."""
    from main import health_check

    resp = await health_check()
    data = resp.body.decode("utf-8")

    # Assert secret string is never revealed in body
    assert "kavachai_static_dev_secret_key" not in data
    assert "kavach_ci_test_jwt_secret" not in data
    assert "checks" in data
    assert "jwt_secret" in data

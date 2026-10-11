"""
Kavach AI — P0-02 Security Regression Tests
Verifies that:
1. Application startup never resets an existing developer/privileged account's password.
2. In production mode (settings.is_production), auto-seeding is strictly disabled.
3. Without explicit BOOTSTRAP_DEV_PASSWORD, startup does not create accounts with known credentials.
4. Existing administrator password modifications persist across startup routines.
"""
import pytest
import os
import uuid
from unittest.mock import AsyncMock, MagicMock, patch

from app.core.database import seed_developer_account
from app.core.security import hash_password, verify_password
from app.models.models import User


@pytest.mark.asyncio
async def test_startup_does_not_reset_existing_developer_password():
    """P0-02: Existing administrator password changes must NEVER be overwritten on startup."""
    custom_secure_password = "VerySecurePassword!987654"
    existing_hash = hash_password(custom_secure_password)

    existing_dev = User(
        user_id=uuid.UUID("80e6ee51-141d-4213-a8cc-657cd6fc4388"),
        kgid_number="KGID-1000001",
        full_name="Lead Developer",
        role="developer",
        password_hash=existing_hash,
        status="active"
    )

    with patch.dict(os.environ, {"BOOTSTRAP_DEV_PASSWORD": "SomeNewBootstrapPassword123"}):
        with patch("app.core.database.AsyncSessionLocal") as mock_session_cls:
            mock_session = AsyncMock()
            mock_session_cls.return_value.__aenter__.return_value = mock_session

            # Mock finding existing developer user
            exec_mock = MagicMock()
            exec_mock.scalars.return_value.first.return_value = existing_dev
            mock_session.execute.return_value = exec_mock

            await seed_developer_account()

            # Verify that the password hash was NOT changed
            assert existing_dev.password_hash == existing_hash
            assert verify_password(custom_secure_password, existing_dev.password_hash)
            # Verify that the old backdoor password does not match
            assert not verify_password("Dev@12345", existing_dev.password_hash)
            # Verify no commit was made to overwrite credentials
            mock_session.commit.assert_not_awaited()


@pytest.mark.asyncio
async def test_startup_in_production_never_seeds_developer():
    """P0-02: In production, seed_developer_account must immediately exit without modifying DB."""
    from app.core.config import settings
    with patch.object(settings, "ENVIRONMENT", "production"):
        with patch("app.core.database.AsyncSessionLocal") as mock_session_cls:
            await seed_developer_account()
            # Database session was never even opened
            mock_session_cls.assert_not_called()


@pytest.mark.asyncio
async def test_startup_without_bootstrap_env_skips_creation():
    """P0-02: If no BOOTSTRAP_DEV_PASSWORD is set, startup does not create a default account."""
    from app.core.config import settings
    # Ensure BOOTSTRAP_DEV_PASSWORD is not set
    env_clean = {k: v for k, v in os.environ.items() if k != "BOOTSTRAP_DEV_PASSWORD"}
    with patch.dict(os.environ, env_clean, clear=True):
        with patch.object(settings, "ENVIRONMENT", "development"):
            with patch("app.core.database.AsyncSessionLocal") as mock_session_cls:
                await seed_developer_account()
                # Database session was never opened because bootstrap password was absent
                mock_session_cls.assert_not_called()

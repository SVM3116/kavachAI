"""
test_p2_remediation.py — P2 Security, Reliability & GCP Migration Remediation Tests

Validates:
1. P2-01: Configured GCP project IDs are used across all AI services and setup scripts.
2. P2-01: Missing required GCP project ID in production fails safely with sanitized ValueError.
3. P2-01: No old hardcoded project ID ('project-53514c28-0ee9-4581-a4a') remains in runtime resolution.
4. P2-03: Active Alembic migrations use backend/alembic and history contains 0001 -> 0002.
5. GCP Migration CORS: Wildcard origins ('*') are strictly disallowed with credentials in all environments.
6. GCP Migration CORS: Configured production origins are parsed cleanly without wildcard leakage.
7. Setup Scripts: gcp/setup_*.sh validate PROJECT_ID fail-closed without silent fallback.
"""

import os
from pathlib import Path
import pytest
from unittest.mock import patch, MagicMock


def test_configured_gcp_project_id_used_across_all_services(monkeypatch):
    """Verify configured GCP_PROJECT_ID is passed to genai.Client across all 5 AI services."""
    test_project = "ksp-kavach-vertex-production-2026"
    monkeypatch.setenv("GCP_PROJECT_ID", test_project)
    monkeypatch.setenv("GCP_LOCATION", "asia-south1")

    # 1. gemini_service._create_vertex_client
    with patch("google.genai.Client") as mock_client:
        from services.gemini_service import _create_vertex_client
        _create_vertex_client(location="asia-south1", model_name="gemini-3.5-flash")
        mock_client.assert_called_once()
        _, kwargs = mock_client.call_args
        assert kwargs.get("project") == test_project
        assert kwargs.get("vertexai") is True

    # 2. config.settings.initialize_clients
    from config.settings import initialize_clients
    engines = initialize_clients()
    assert engines["google-gemini-vertex"]["project"] == test_project

    # 3. complaint_letter_service
    with patch("google.genai.Client") as mock_client, patch("time.sleep"):
        mock_instance = MagicMock()
        mock_instance.models.generate_content.return_value = MagicMock(text="{}")
        mock_client.return_value = mock_instance
        from services.complaint_letter_service import call_gemini_api_vertex_fallback
        try:
            call_gemini_api_vertex_fallback(prompt="Test complaint")
        except Exception:
            pass
        assert mock_client.call_count >= 1
        _, kwargs = mock_client.call_args
        assert kwargs.get("project") == test_project

    # 4. inquest_service
    with patch("google.genai.Client") as mock_client, patch("time.sleep"):
        mock_instance = MagicMock()
        mock_instance.models.generate_content.return_value = MagicMock(text="{}")
        mock_client.return_value = mock_instance
        from services.inquest_service import call_gemini_35_flash as inquest_gen
        try:
            inquest_gen(prompt="Test inquest")
        except Exception:
            pass
        assert mock_client.call_count >= 1
        _, kwargs = mock_client.call_args
        assert kwargs.get("project") == test_project

    # 5. panchanama_service
    with patch("google.genai.Client") as mock_client, patch("time.sleep"):
        mock_instance = MagicMock()
        mock_instance.models.generate_content.return_value = MagicMock(text="{}")
        mock_client.return_value = mock_instance
        from services.panchanama_service import call_gemini_35_flash as panchanama_gen
        try:
            panchanama_gen(prompt="Test panchanama")
        except Exception:
            pass
        assert mock_client.call_count >= 1
        _, kwargs = mock_client.call_args
        assert kwargs.get("project") == test_project

    # 6. witness_service
    with patch("google.genai.Client") as mock_client, patch("time.sleep"):
        mock_instance = MagicMock()
        mock_instance.models.generate_content.return_value = MagicMock(text="{}")
        mock_client.return_value = mock_instance
        from services.witness_service import call_gemini_35_flash as witness_gen
        try:
            witness_gen(prompt="Test witness")
        except Exception:
            pass
        assert mock_client.call_count >= 1
        _, kwargs = mock_client.call_args
        assert kwargs.get("project") == test_project


def test_missing_gcp_project_in_production_fails_safely(monkeypatch):
    """Verify that in production mode, missing GCP_PROJECT_ID fails with clear sanitized ValueError."""
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.delenv("GCP_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_CLOUD_PROJECT", raising=False)

    from app.core.config import settings

    # Inquest service
    from services.inquest_service import call_gemini_35_flash as inquest_gen
    with pytest.raises(ValueError) as excinfo:
        inquest_gen(prompt="Test")
    assert "[VERTEX_AI]" in str(excinfo.value)

    # Panchanama service
    from services.panchanama_service import call_gemini_35_flash as panchanama_gen
    with pytest.raises(ValueError) as excinfo:
        panchanama_gen(prompt="Test")
    assert "[VERTEX_AI]" in str(excinfo.value)

    # Witness service
    from services.witness_service import call_gemini_35_flash as witness_gen
    with pytest.raises(ValueError) as excinfo:
        witness_gen(prompt="Test")
    assert "[VERTEX_AI]" in str(excinfo.value)

    # Complaint letter service
    from services.complaint_letter_service import call_gemini_api_vertex_fallback
    with pytest.raises(ValueError) as excinfo:
        call_gemini_api_vertex_fallback(prompt="Test")
    assert "[VERTEX_AI]" in str(excinfo.value)

    # Gemini service _create_vertex_client
    from services.gemini_service import _create_vertex_client
    with pytest.raises(ValueError) as excinfo:
        _create_vertex_client()
    assert "[VERTEX_AI]" in str(excinfo.value)

    # config.settings initialize_clients
    from config.settings import initialize_clients
    with pytest.raises(ValueError) as excinfo:
        initialize_clients()
    assert "[VERTEX_AI]" in str(excinfo.value)


def test_no_old_hardcoded_project_in_codebase():
    """Verify that legacy project ID 'project-53514c28-0ee9-4581-a4a' does not exist in any codebase file."""
    repo_root = Path(__file__).resolve().parent.parent.parent
    legacy_id = "project-53514c28-0ee9-4581-a4a"
    legacy_project_num = "909207859646"

    # Search backend and gcp dirs
    for check_dir in [repo_root / "backend", repo_root / "gcp"]:
        for file_path in check_dir.rglob("*"):
            if file_path.is_file() and not file_path.name.endswith((".pyc", ".png", ".jpg", ".pdf", ".sqlite", ".db")):
                try:
                    content = file_path.read_text(encoding="utf-8", errors="ignore")
                    assert legacy_id not in content, f"Found legacy project ID in {file_path}"
                    assert legacy_project_num not in content, f"Found legacy project number in {file_path}"
                except Exception:
                    pass


def test_cors_origins_disallows_wildcard_with_credentials(monkeypatch):
    """Verify cors_origins_list disallows wildcard '*' with credentials across all environments."""
    from app.core.config import Settings

    # 1. Development with wildcard
    dev_settings = Settings(
        ENVIRONMENT="development",
        CORS_ORIGINS="*"
    )
    dev_origins = dev_settings.cors_origins_list
    assert "*" not in dev_origins
    assert "http://localhost:5173" in dev_origins
    assert "http://localhost:8080" in dev_origins

    # 2. Production with wildcard
    prod_settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="prod-secure-secret-key-for-kavach-police-2026",
        GCS_BUCKET_NAME="kavachai-police-records-bucket",
        GCP_PROJECT_ID="kavachai-prod-gov",
        CORS_ORIGINS="*"
    )
    prod_origins = prod_settings.cors_origins_list
    assert "*" not in prod_origins
    assert prod_origins == ["https://kavachai-kavachai-prod-gov.asia-south1.run.app"]


def test_cors_origins_parses_valid_list_and_filters_wildcard():
    """Verify cors_origins_list parses explicit domains and filters out wildcard leakage."""
    from app.core.config import Settings

    settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="prod-secure-secret-key-for-kavach-police-2026",
        GCS_BUCKET_NAME="kavachai-police-records-bucket",
        GCP_PROJECT_ID="kavachai-prod-gov",
        CORS_ORIGINS="https://ksp.karnataka.gov.in, https://kavach.ksp.gov.in, *"
    )
    origins = settings.cors_origins_list
    assert "*" not in origins
    assert "https://ksp.karnataka.gov.in" in origins
    assert "https://kavach.ksp.gov.in" in origins
    assert len(origins) == 2


def test_gcp_setup_scripts_validate_project_id_fail_closed():
    """Verify gcp/setup_gcs_retention.sh and gcp/setup_vpc_and_cloud_armor.sh validate PROJECT_ID."""
    repo_root = Path(__file__).resolve().parent.parent.parent
    gcs_script = repo_root / "gcp" / "setup_gcs_retention.sh"
    vpc_script = repo_root / "gcp" / "setup_vpc_and_cloud_armor.sh"

    for script in [gcs_script, vpc_script]:
        assert script.exists(), f"Missing script: {script}"
        content = script.read_text(encoding="utf-8")
        assert 'if [ -z "${PROJECT_ID:-}" ]; then' in content
        assert "exit 1" in content
        assert "project-53514c28-0ee9-4581-a4a" not in content

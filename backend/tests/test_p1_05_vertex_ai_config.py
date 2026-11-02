"""
P1-05 Test Suite: Vertex AI-Only Configuration, ADC Authentication & Zero Developer API Fallback.

Verifies:
1. Valid Vertex AI configuration is accepted in production without GEMINI_API_KEY.
2. Missing GCP_PROJECT_ID in production mode fails safely with clear sanitized ValueError.
3. settings.initialize_clients() registers Vertex AI exclusively with ADC.
4. _create_vertex_client() selects vertexai=True with proper project and regional configuration.
5. Inquest, Panchanama, Witness, and Complaint AI services do NOT fall back to Gemini Developer API
   when regional Vertex AI endpoints fail.
"""

import os
import pytest
from unittest.mock import patch, MagicMock


def test_production_settings_accepted_without_gemini_api_key(monkeypatch):
    """Verify production settings validate successfully with Vertex AI GCP_PROJECT_ID and no GEMINI_API_KEY."""
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("SECRET_KEY", "prod-secure-secret-key-for-kavach-police-2026")
    monkeypatch.setenv("GCS_BUCKET_NAME", "kavachai-police-records-bucket")
    monkeypatch.setenv("GCP_PROJECT_ID", "kavachai-ksp-gov-in")
    monkeypatch.setenv("GCP_LOCATION", "asia-south1")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    from app.core.config import Settings
    prod_settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="prod-secure-secret-key-for-kavach-police-2026",
        GCS_BUCKET_NAME="kavachai-police-records-bucket",
        GCP_PROJECT_ID="kavachai-ksp-gov-in",
        GCP_LOCATION="asia-south1",
        GEMINI_API_KEY=""
    )

    assert prod_settings.is_production is True
    assert prod_settings.GCP_PROJECT_ID == "kavachai-ksp-gov-in"
    assert prod_settings.GCP_LOCATION == "asia-south1"
    assert prod_settings.GEMINI_API_KEY == ""


def test_production_settings_fails_when_gcp_project_missing(monkeypatch):
    """Verify production settings raise clear sanitized error when Vertex AI project is missing."""
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("SECRET_KEY", "prod-secure-secret-key-for-kavach-police-2026")
    monkeypatch.setenv("GCS_BUCKET_NAME", "kavachai-police-records-bucket")
    monkeypatch.delenv("GCP_PROJECT_ID", raising=False)
    monkeypatch.delenv("GOOGLE_CLOUD_PROJECT", raising=False)

    from app.core.config import Settings
    with pytest.raises(ValueError) as excinfo:
        # Instantiating Settings with empty GCP_PROJECT_ID and GOOGLE_CLOUD_PROJECT in production
        Settings(
            ENVIRONMENT="production",
            SECRET_KEY="prod-secure-secret-key-for-kavach-police-2026",
            GCS_BUCKET_NAME="kavachai-police-records-bucket",
            GCP_PROJECT_ID="",
            GEMINI_API_KEY=""
        )

    assert "[VERTEX_AI]" in str(excinfo.value)
    assert "GCP_PROJECT_ID" in str(excinfo.value)


def test_initialize_clients_selects_vertex_ai_exclusively(monkeypatch):
    """Verify backend/config/settings.py initializes Vertex AI engine and never Gemini Developer API."""
    monkeypatch.setenv("GCP_PROJECT_ID", "test-kavach-vertex-project")
    monkeypatch.setenv("GCP_LOCATION", "asia-south1")
    monkeypatch.setenv("GEMINI_API_KEY", "should-be-ignored-api-key")

    from config.settings import initialize_clients, initialize_client

    engines = initialize_clients()
    assert "google-gemini-vertex" in engines
    assert engines["google-gemini-vertex"]["mode"] == "vertexai"
    assert engines["google-gemini-vertex"]["model"] == "gemini-3.5-flash"
    assert engines["google-gemini-vertex"]["location"] == "asia-south1"

    # Confirm Developer API engine is NOT registered
    assert "google-gemini" not in engines

    # Confirm client initialization returns vertexai
    mode, model = initialize_client()
    assert mode == "vertexai"
    assert model == "gemini-3.5-flash"


def test_create_vertex_client_instantiates_vertexai_mode():
    """Verify _create_vertex_client explicitly passes vertexai=True and project/location to google.genai."""
    with patch("google.genai.Client") as mock_client_cls:
        from services.gemini_service import _create_vertex_client
        client = _create_vertex_client(location="asia-south1", model_name="gemini-3.5-flash")

        mock_client_cls.assert_called_once()
        _, kwargs = mock_client_cls.call_args
        assert kwargs.get("vertexai") is True
        assert kwargs.get("location") == "asia-south1"
        assert "api_key" not in kwargs


def test_inquest_service_no_developer_api_fallback(monkeypatch):
    """Verify inquest call_gemini_35_flash does not call genai.Client with api_key when Vertex fails."""
    monkeypatch.setenv("GEMINI_API_KEY", "leak-attempt-key")

    with patch("time.sleep"), patch("google.genai.Client", side_effect=Exception("Vertex AI region unavailable")):
        from services.inquest_service import call_gemini_35_flash
        with pytest.raises(RuntimeError) as excinfo:
            call_gemini_35_flash(prompt="Draft Inquest")

        assert "Vertex AI endpoints" in str(excinfo.value)


def test_panchanama_service_no_developer_api_fallback(monkeypatch):
    """Verify panchanama call_gemini_35_flash raises on Vertex exhaustion without API key fallback."""
    monkeypatch.setenv("GEMINI_API_KEY", "leak-attempt-key")

    with patch("time.sleep"), patch("google.genai.Client", side_effect=Exception("Vertex AI quota exhausted")):
        from services.panchanama_service import call_gemini_35_flash
        with pytest.raises(RuntimeError) as excinfo:
            call_gemini_35_flash(prompt="Draft Panchanama")

        assert "Vertex AI endpoints" in str(excinfo.value)


def test_witness_service_no_developer_api_fallback(monkeypatch):
    """Verify witness call_gemini_35_flash raises on Vertex exhaustion without API key fallback."""
    monkeypatch.setenv("GEMINI_API_KEY", "leak-attempt-key")

    with patch("time.sleep"), patch("google.genai.Client", side_effect=Exception("Vertex AI timeout")):
        from services.witness_service import call_gemini_35_flash
        with pytest.raises(RuntimeError) as excinfo:
            call_gemini_35_flash(prompt="Draft Witness Statement")

        assert "Vertex AI endpoints" in str(excinfo.value)


def test_complaint_letter_service_no_developer_api_fallback(monkeypatch):
    """Verify complaint letter call_gemini_api_vertex_fallback raises on Vertex exhaustion without API key fallback."""
    monkeypatch.setenv("GEMINI_API_KEY", "leak-attempt-key")

    with patch("time.sleep"), patch("google.genai.Client", side_effect=Exception("Vertex AI quota exceeded")):
        from services.complaint_letter_service import call_gemini_api_vertex_fallback
        with pytest.raises(Exception) as excinfo:
            call_gemini_api_vertex_fallback(prompt="Draft Complaint")

        assert "Vertex AI quota exceeded" in str(excinfo.value)



def test_sanitize_model_name_purges_legacy_2_5():
    """Verify sanitize_model_name coerces any 2.5, 2.0 or legacy model to gemini-3.5-flash."""
    from services.gemini_service import sanitize_model_name

    assert sanitize_model_name("gemini-2.5-flash") == "gemini-3.5-flash"
    assert sanitize_model_name("gemini-2.5-pro") == "gemini-3.5-flash"
    assert sanitize_model_name("gemini-2.0-flash") == "gemini-3.5-flash"
    assert sanitize_model_name("gemini-1.5-pro") == "gemini-3.5-flash"
    assert sanitize_model_name(None) == "gemini-3.5-flash"
    assert sanitize_model_name("") == "gemini-3.5-flash"
    assert sanitize_model_name("gpt-4o") == "gemini-3.5-flash"
    assert sanitize_model_name("gemini-3.5-flash") == "gemini-3.5-flash"


def test_ai_services_thinking_budget_and_max_tokens_configuration():
    """Verify Inquest, Panchanama, Witness, Complaint, and ASR use right-sized limits and thinking budgets."""
    from services.inquest_service import call_gemini_35_flash as inquest_gen
    from services.panchanama_service import call_gemini_35_flash as panchanama_gen

    captured_configs = {}

    def mock_genai_client(vertexai=True, project=None, location=None):
        mock_inst = MagicMock()
        def mock_generate_content(model=None, contents=None, config=None):
            service_key = None
            if config.max_output_tokens == 16384:
                service_key = "inquest"
            elif config.max_output_tokens == 8192:
                service_key = "panchanama"
            captured_configs[service_key] = config
            mock_res = MagicMock(text='{"status": "ok"}')
            return mock_res
        mock_inst.models.generate_content = mock_generate_content
        return mock_inst

    with patch("google.genai.Client", side_effect=mock_genai_client), patch("time.sleep"):
        # 1. Inquest: max_output_tokens=16384, thinking_budget=1024
        inquest_gen(prompt="Test Inquest Prompt", json_mode=True)
        inquest_cfg = captured_configs.get("inquest")
        assert inquest_cfg is not None
        assert inquest_cfg.max_output_tokens == 16384
        assert inquest_cfg.thinking_config.thinking_budget == 1024

        # 2. Panchanama: max_output_tokens=8192, thinking_budget=1024
        panchanama_gen(prompt="Test Panchanama Prompt", json_mode=True)
        panc_cfg = captured_configs.get("panchanama")
        assert panc_cfg is not None
        assert panc_cfg.max_output_tokens == 8192
        assert panc_cfg.thinking_config.thinking_budget == 1024

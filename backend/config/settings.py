import os
import sys
from pathlib import Path
from dotenv import load_dotenv

env_path = Path(__file__).resolve().parent.parent.parent / '.env'
load_dotenv(dotenv_path=env_path, override=False)

from config.config import config

def initialize_clients() -> dict:
    """
    Initializes configured Vertex AI Gemini engine using GCP Application Default Credentials (ADC).
    Kavach AI exclusively uses Google Cloud Vertex AI (asia-south1 / asia-southeast1).
    """
    env = os.getenv("ENVIRONMENT") or getattr(config, "ENVIRONMENT", "development")
    is_prod = str(env).lower() == "production"
    gcp_project = (os.getenv("GCP_PROJECT_ID") or os.getenv("GOOGLE_CLOUD_PROJECT") or getattr(config, "GCP_PROJECT_ID", None) or "").strip()
    if is_prod and not gcp_project:
        raise ValueError(
            "[VERTEX_AI] Missing GCP_PROJECT_ID. Configure GCP_PROJECT_ID or GOOGLE_CLOUD_PROJECT in environment or Secret Manager."
        )
    gcp_location = (getattr(config, "GCP_LOCATION", None) or os.getenv("GCP_LOCATION") or "asia-south1").strip()

    engines = {
        "google-gemini-vertex": {
            "mode": "vertexai",
            "project": gcp_project,
            "location": gcp_location,
            "model": "gemini-3.5-flash",
            "name": "Google Vertex AI Gemini"
        }
    }
    return engines

def initialize_client() -> tuple[str, str]:
    """
    Client initialization returning Gemini configuration (Vertex AI).
    """
    return "vertexai", "gemini-3.5-flash"

import os
import sys
from pathlib import Path
from dotenv import load_dotenv

env_path = Path(__file__).resolve().parent.parent.parent / '.env'
load_dotenv(dotenv_path=env_path, override=True)

from config.config import config

def initialize_clients() -> dict:
    """
    Initializes configured Vertex AI Gemini engine using GCP Application Default Credentials (ADC).
    Kavach AI exclusively uses Google Cloud Vertex AI (asia-south1 / asia-southeast1).
    """
    gcp_project = getattr(config, "GCP_PROJECT_ID", os.getenv("GCP_PROJECT_ID", os.getenv("GOOGLE_CLOUD_PROJECT", "project-53514c28-0ee9-4581-a4a")))
    gcp_location = getattr(config, "GCP_LOCATION", os.getenv("GCP_LOCATION", "asia-south1"))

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

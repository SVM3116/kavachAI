import os
import sys
from pathlib import Path
from dotenv import load_dotenv

env_path = Path(__file__).resolve().parent.parent.parent / '.env'
load_dotenv(dotenv_path=env_path, override=True)

from config.config import config

def initialize_clients() -> dict:
    """
    Initializes configured Google Gemini engine.
    Returns a dictionary of configured engines.
    """
    engines = {}
    gemini_key = config.GEMINI_API_KEY
    
    if gemini_key:
        engines["google-gemini"] = {
            "client": gemini_key,
            "model": "gemini-3.5-flash",
            "name": "Google Gemini"
        }
        
    if not engines:
        import logging
        logging.getLogger("kavachai.config").critical("GEMINI_API_KEY is not set. Configure it in your .env file.")
        sys.exit(1)
        
    return engines

def initialize_client() -> tuple[str, str]:
    """
    Client initialization returning Gemini configuration.
    """
    engines = initialize_clients()
    return engines["google-gemini"]["client"], engines["google-gemini"]["model"]

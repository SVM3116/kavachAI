import json
import re
import logging
import httpx
from config.prompts import get_english_to_kannada_translation_gemini_prompt

logger = logging.getLogger("kavachai.translation")
# Translation utilities for text processing

def clean_json_wrapping(text: str) -> str:
    """
    Strips JSON formatting (like {"transcription": "..."} or {"translation": "..."}) 
    and markdown code blocks to return clean plain text.
    """
    if not text:
        return ""
    text_stripped = text.strip()
    
    # Remove markdown code block wraps (e.g. ```json ... ``` or ``` ... ```)
    if text_stripped.startswith("```"):
        text_stripped = re.sub(r"^```[a-zA-Z0-9]*\s*\n", "", text_stripped)
        text_stripped = re.sub(r"\n\s*```$", "", text_stripped)
        text_stripped = text_stripped.strip()
        
    # Check if it is a JSON object
    if text_stripped.startswith("{") and text_stripped.endswith("}"):
        try:
            data = json.loads(text_stripped)
            if isinstance(data, dict):
                # Check standard keys
                for key in ["complaint_letter", "letter", "petition", "transcription", "translation", "text", "transcript", "english_transcript"]:
                    if key in data and isinstance(data[key], str) and data[key].strip():
                        return data[key].strip()
                # If other keys, return the first non-empty string value
                for val in data.values():
                    if isinstance(val, str) and val.strip():
                        return val.strip()
        except Exception:
            pass
            # Fallback regex search to find key values if JSON fails due to unescaped quotes
            for key in ["transcription", "translation", "text", "transcript", "english_transcript"]:
                pattern = r'"' + re.escape(key) + r'"\s*:\s*"(.*)"\s*\}\s*$'
                match = re.search(pattern, text_stripped, re.DOTALL | re.IGNORECASE)
                if match:
                    val = match.group(1).strip()
                    val = val.replace('\\n', '\n').replace('\\t', '\t').replace('\\"', '"').replace('\\\\', '\\')
                    return val
                
                pattern_comma = r'"' + re.escape(key) + r'"\s*:\s*"(.*?)"\s*,\s*"'
                match_comma = re.search(pattern_comma, text_stripped, re.DOTALL | re.IGNORECASE)
                if match_comma:
                    val = match_comma.group(1).strip()
                    val = val.replace('\\n', '\n').replace('\\t', '\t').replace('\\"', '"').replace('\\\\', '\\')
                    return val
            
    # Check if it starts with "transcription:" or "translation:" in plain text
    match = re.match(r'^(?:transcription|translation|text|transcript)\s*:\s*"(.*)"\s*$', text_stripped, re.IGNORECASE | re.DOTALL)
    if match:
        return match.group(1).strip()
        
    match_plain = re.match(r'^(?:transcription|translation|text|transcript)\s*:\s*(.*)$', text_stripped, re.IGNORECASE | re.DOTALL)
    if match_plain:
        return match_plain.group(1).strip()
        
    return text_stripped

def is_kannada_text(text: str) -> bool:
    """
    Returns True if the text contains a significant portion of Kannada Unicode characters.
    """
    if not text:
        return False
    kannada_chars = len([c for c in text if '\u0c80' <= c <= '\u0cff'])
    latin_chars = len([c for c in text if 'a' <= c.lower() <= 'z'])
    if (kannada_chars + latin_chars) == 0:
        return False
    return kannada_chars > 0.05 * (kannada_chars + latin_chars)

def translate_english_to_kannada_gemini(gemini_api_key: str, english_text: str, model_name: str = "gemini-2.5-flash") -> str:
    """
    Translates English transcription to Kannada using Google Gemini model via Vertex AI (GCP credits).
    """
    if not english_text:
        return ""
    
    english_text = clean_json_wrapping(english_text)
    prompt = get_english_to_kannada_translation_gemini_prompt(english_text)

    # Primary: Use Vertex AI SDK with GCP credits (asia-south1 Mumbai for gemini-2.5-flash)
    gcp_project = (os.getenv("GCP_PROJECT_ID", "project-53514c28-0ee9-4581-a4a") or "").strip()
    clean_key = (gemini_api_key or os.getenv("GEMINI_API_KEY") or "").strip()

    locations_to_try = []
    if "2.5-flash" in model_name.lower():
        locations_to_try = ["asia-south1", "us-central1"]
    else:
        locations_to_try = ["us-central1", "asia-south1"]

    for loc in locations_to_try:
        try:
            import os
            from google import genai
            from google.genai import types
            client = genai.Client(vertexai=True, project=gcp_project, location=loc)
            res = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.2)
            )
            if res and res.text:
                return clean_json_wrapping(res.text.strip())
        except Exception as ex:
            logger.warning(f"Gemini translation via Vertex AI ({loc}) failed: {str(ex)[:200]}")

    # Fallback: API key
    if clean_key:
        try:
            from google import genai
            from google.genai import types
            api_client = genai.Client(api_key=clean_key)
            res = api_client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.2)
            )
            if res and res.text:
                return clean_json_wrapping(res.text.strip())
        except Exception as ex:
            logger.error("Gemini translation via API Key fallback failed", exc_info=True)

    return english_text


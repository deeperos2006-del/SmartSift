"""Runtime configuration for the SmartSift API."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()
configured_data_directory = Path(
    os.getenv("SMARTSIFT_DATA_DIR", str(PROJECT_ROOT / "data"))
).expanduser()
DATA_DIRECTORY = (
    configured_data_directory
    if configured_data_directory.is_absolute()
    else PROJECT_ROOT / configured_data_directory
)
ALLOWED_ORIGINS = tuple(
    origin.strip()
    for origin in os.getenv("SMARTSIFT_ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
)
SMARTSIFT_ENVIRONMENT = os.getenv("SMARTSIFT_ENVIRONMENT", "development").strip().lower()
API_TOKEN = os.getenv("SMARTSIFT_API_TOKEN", "").strip()
API_AUTH_REQUIRED = SMARTSIFT_ENVIRONMENT in {"prod", "production"}


def configuration_status() -> dict[str, object]:
    """Return a safe-to-expose summary of configured runtime services."""
    return {
        "groq_configured": bool(GROQ_API_KEY),
        "groq_model": GROQ_MODEL,
        "data_directory_writable": DATA_DIRECTORY.exists() and os.access(DATA_DIRECTORY, os.W_OK),
        "api_auth_required": API_AUTH_REQUIRED,
        "api_auth_configured": bool(API_TOKEN),
    }

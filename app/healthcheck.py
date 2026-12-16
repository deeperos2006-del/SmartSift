"""Configuration and runtime checks for local and deployed instances."""

from __future__ import annotations

import argparse
import importlib.util
import json
import logging
import os
import sys
from typing import Any

from app.config import API_AUTH_REQUIRED, API_TOKEN, DATA_DIRECTORY, GROQ_API_KEY
from app.services.llm import llm_is_configured
from app.services.triage import MODEL_NAME, _load_encoder, model_is_ready

logger = logging.getLogger(__name__)


def health_report(*, warm_model: bool = False) -> dict[str, Any]:
    """Inspect local prerequisites without making an external API request."""
    directory_error = None
    try:
        DATA_DIRECTORY.mkdir(parents=True, exist_ok=True)
        data_writable = DATA_DIRECTORY.is_dir() and os.access(DATA_DIRECTORY, os.W_OK)
    except OSError as error:
        data_writable = False
        directory_error = type(error).__name__

    model_dependencies = all(
        importlib.util.find_spec(module) is not None
        for module in ("torch", "sentence_transformers")
    )
    model_loaded = model_is_ready()
    model_error = None

    if warm_model and model_dependencies and not model_loaded:
        try:
            _load_encoder()
            model_loaded = True
        except Exception as error:
            model_error = type(error).__name__
            logger.exception("The semantic model could not be initialized.")

    checks = {
        "data_directory": {"ok": data_writable, "error": directory_error},
        "semantic_model": {
            "ok": model_dependencies,
            "loaded": model_loaded,
            "name": MODEL_NAME,
            "error": model_error,
        },
        "groq": {
            "dependency_available": importlib.util.find_spec("groq") is not None,
            "configured": llm_is_configured(),
            "api_key_present": bool(GROQ_API_KEY),
        },
        "api_auth": {
            "ok": not API_AUTH_REQUIRED or bool(API_TOKEN),
            "required": API_AUTH_REQUIRED,
            "configured": bool(API_TOKEN),
        },
    }
    ready = data_writable and model_dependencies and model_error is None and checks["api_auth"]["ok"]
    return {"status": "ok" if ready else "degraded", "ready": ready, "checks": checks}


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate SmartSift runtime configuration.")
    parser.add_argument(
        "--warm-model",
        action="store_true",
        help="Load the semantic model as part of the check; may download model files.",
    )
    parser.add_argument(
        "--require-groq",
        action="store_true",
        help="Return a failure status when GROQ_API_KEY is not configured.",
    )
    args = parser.parse_args()

    report = health_report(warm_model=args.warm_model)
    print(json.dumps(report, indent=2))
    if args.require_groq and not GROQ_API_KEY:
        return 1
    return 0 if report["ready"] else 1


if __name__ == "__main__":
    sys.exit(main())

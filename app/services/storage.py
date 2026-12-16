"""Local persistence helpers for analysis history, review items, and batch state."""

from __future__ import annotations

import csv
import json
import random
from datetime import datetime, timezone
from typing import Any

from app.config import DATA_DIRECTORY

HISTORY_PATH = DATA_DIRECTORY / "history_log.csv"
REVIEW_PATH = DATA_DIRECTORY / "human_review_queue.csv"
LATEST_BATCH_PATH = DATA_DIRECTORY / "latest_batch.json"


def ensure_data_directory() -> None:
    DATA_DIRECTORY.mkdir(parents=True, exist_ok=True)


def save_latest_batch(payload: dict[str, Any]) -> None:
    ensure_data_directory()
    temporary_path = LATEST_BATCH_PATH.with_suffix(".tmp")
    temporary_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary_path.replace(LATEST_BATCH_PATH)


def load_latest_batch() -> dict[str, Any] | None:
    if not LATEST_BATCH_PATH.exists():
        return None
    try:
        return json.loads(LATEST_BATCH_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def record_analysis(data: dict[str, Any]) -> None:
    ensure_data_directory()
    routing = data.get("routing") or {}
    if hasattr(routing, "model_dump"):
        routing = routing.model_dump()
    elif hasattr(routing, "dict"):
        routing = routing.dict()

    analysis = data.get("analysis")
    summary = getattr(analysis, "summary", None)
    if isinstance(analysis, dict):
        summary = analysis.get("summary")

    row = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "id": data.get("id") or f"req_{random.randint(1000, 9999)}",
        "text": str(data.get("text", ""))[:10000],
        "decision": routing.get("decision", "Unknown") if isinstance(routing, dict) else str(routing),
        "confidence": routing.get("confidence", 0.0) if isinstance(routing, dict) else 0.0,
        "summary": summary or "N/A",
        "status": data.get("status", ""),
    }
    write_header = not HISTORY_PATH.exists() or HISTORY_PATH.stat().st_size == 0
    with HISTORY_PATH.open("a", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(row))
        if write_header:
            writer.writeheader()
        writer.writerow(row)


def add_review_item(text: str, reason: str) -> None:
    ensure_data_directory()
    normalized_text = text.strip()
    if REVIEW_PATH.exists():
        with REVIEW_PATH.open("r", newline="", encoding="utf-8") as stream:
            if any(row.get("text", "").strip() == normalized_text for row in csv.DictReader(stream)):
                return

    row = {
        "id": f"rev_{int(datetime.now(timezone.utc).timestamp())}_{random.randint(1000, 9999)}",
        "text": text,
        "reason_for_flagging": reason,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    write_header = not REVIEW_PATH.exists() or REVIEW_PATH.stat().st_size == 0
    with REVIEW_PATH.open("a", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(row))
        if write_header:
            writer.writeheader()
        writer.writerow(row)


def remove_review_item(item_id: str) -> bool:
    """Remove a queued item by ID, returning whether a row was removed."""
    if not REVIEW_PATH.exists():
        return False

    with REVIEW_PATH.open("r", newline="", encoding="utf-8") as stream:
        rows = list(csv.DictReader(stream))
    remaining = [row for row in rows if row.get("id") != item_id]
    if len(remaining) == len(rows):
        return False

    temporary_path = REVIEW_PATH.with_suffix(".tmp")
    fields = ["id", "text", "reason_for_flagging", "created_at"]
    with temporary_path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(remaining)
    temporary_path.replace(REVIEW_PATH)
    return True

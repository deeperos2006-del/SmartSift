"""FastAPI application exposing SmartSift complaint workflows."""

from __future__ import annotations

import csv
import logging
import random
import secrets
from datetime import datetime
from io import BytesIO
from typing import Any

import pandas as pd
from fastapi import Body, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import API_AUTH_REQUIRED, API_TOKEN, ALLOWED_ORIGINS
from app.healthcheck import health_report
from app.models.schemas import ComplaintRequest
from app.services.llm import analyze_technical_feedback, create_insights_report
from app.services.storage import (
    HISTORY_PATH,
    REVIEW_PATH,
    add_review_item,
    ensure_data_directory,
    load_latest_batch,
    record_analysis,
    remove_review_item,
    save_latest_batch,
)
from app.services.triage import classify_complaint

logger = logging.getLogger(__name__)
app = FastAPI(title="SmartSift API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(ALLOWED_ORIGINS),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


_PUBLIC_ROUTES = {"/", "/health", "/docs", "/redoc", "/openapi.json"}


@app.middleware("http")
async def require_api_token(request: Request, call_next):
    """Protect API routes when configured; production mode fails closed."""
    if request.method == "OPTIONS" or request.url.path in _PUBLIC_ROUTES:
        return await call_next(request)

    if API_AUTH_REQUIRED and not API_TOKEN:
        return JSONResponse(
            status_code=503,
            content={"detail": "API authentication is required but not configured."},
        )

    if API_TOKEN:
        scheme, separator, credential = request.headers.get("authorization", "").partition(" ")
        valid = (
            bool(separator)
            and scheme.lower() == "bearer"
            and secrets.compare_digest(credential.strip().encode("utf-8"), API_TOKEN.encode("utf-8"))
        )
        if not valid:
            return JSONResponse(
                status_code=401,
                content={"detail": "A valid bearer token is required."},
                headers={"WWW-Authenticate": "Bearer"},
            )

    return await call_next(request)


@app.get("/")
def service_info() -> dict[str, str]:
    return {"message": "SmartSift API is running. See /docs for available endpoints."}


@app.get("/health")
def service_health() -> dict[str, Any]:
    return health_report()


@app.post("/analyze", response_model=dict)
async def analyze_feedback(payload: ComplaintRequest) -> dict[str, Any]:
    route = classify_complaint(payload.text)
    route_data = route.model_dump()
    response: dict[str, Any] = {
        "id": payload.id,
        "text": payload.text,
        "routing": route_data,
        "analysis": None,
        "status": "Processing",
    }

    if route.decision == "Simple":
        category = route.tags[0] if route.tags else "General"
        response.update(
            status="Auto-Resolved (Simple)",
            analysis={
                "summary": f"Routine inquiry categorized as {category}.",
                "aspects": [
                    {"aspect": "Category", "sentiment": category},
                    {"aspect": "System Priority", "sentiment": "Low"},
                ],
                "status": "Complete",
            },
        )
    else:
        analysis = analyze_technical_feedback(payload.text, payload.id)
        if analysis is None:
            response["status"] = "Detailed analysis is unavailable."
        elif analysis.status == "Review_Queue":
            reason = analysis.flag_reason or "Requires manual review."
            add_review_item(payload.text, reason)
            route_data.update(decision="Review_Queue", reason=f"Flagged for review: {reason}")
            response["status"] = "Flagged for human review"
        else:
            response["analysis"] = analysis.model_dump()
            response["status"] = "Analysis complete"

    try:
        record_analysis(response)
    except OSError:
        logger.exception("Complaint result could not be written to history.")
    return response


@app.get("/batch/latest")
def latest_batch() -> dict[str, Any]:
    latest = load_latest_batch()
    return {"exists": latest is not None, "data": latest}


@app.post("/batch/upload")
async def process_batch_upload(file: UploadFile = File(...)) -> dict[str, Any]:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Upload a CSV file to process a batch.")

    try:
        content = await file.read()
        try:
            table = pd.read_csv(BytesIO(content), engine="python", on_bad_lines="skip", encoding="utf-8")
        except UnicodeDecodeError:
            table = pd.read_csv(BytesIO(content), engine="python", on_bad_lines="skip", encoding="latin1")
        if table.empty or len(table.columns) == 0:
            raise HTTPException(status_code=400, detail="The uploaded CSV contains no records.")

        columns = list(table.columns)
        text_column = next(
            (column for column in columns if "text" in str(column).lower() or "complaint" in str(column).lower()),
            columns[0],
        )
        preview: list[dict[str, Any]] = []
        resolved_count = critical_count = negative_count = row_errors = 0

        for row_number, (_, row) in enumerate(table.head(30).iterrows(), start=1):
            try:
                raw_text = row.get(text_column, "")
                text = str(raw_text).strip() if pd.notna(raw_text) else ""
                if not text:
                    row_errors += 1
                    continue

                route = classify_complaint(text)
                identifier = f"req_{random.randint(1000, 9999)}"
                sentiment, score, tag, action = "Neutral", 50, "Processing", "Pending"

                if route.decision == "Simple":
                    resolved_count += 1
                    tag = route.tags[0] if route.tags else "General"
                    sentiment = "Positive" if "Positive" in tag else "Neutral"
                    score = 95 if sentiment == "Positive" else 90
                    action = "Auto-Reply Sent"
                else:
                    analysis = analyze_technical_feedback(text, identifier)
                    if analysis and analysis.status == "Review_Queue":
                        score, tag, action = 40, "Flagged for Review", "Queued for Manual Review"
                        add_review_item(text, analysis.flag_reason or "Flagged by analysis.")
                    elif analysis and analysis.aspects:
                        aspect = analysis.aspects[0]
                        tag = aspect.aspect.split(":")[-1].strip()
                        if "negative" in aspect.sentiment.lower():
                            sentiment, score, action = "Negative", random.randint(20, 45), "Route to Engineering"
                            negative_count += 1
                            if "high" in aspect.severity.lower():
                                tag, action = "Critical", "Urgent Escalation"
                                critical_count += 1
                        else:
                            sentiment, score, action = "Neutral", 75, "Route to Support"
                    else:
                        tag, action = "Technical", "Route to Support"

                preview.append({
                    "id": identifier,
                    "text": text,
                    "tag": tag,
                    "sentiment": sentiment,
                    "sentiment_score": score,
                    "action": action,
                })
                record_analysis({
                    "id": identifier,
                    "text": text,
                    "routing": {"decision": route.decision, "confidence": score / 100},
                    "analysis": {"summary": f"Batch item processed: {action}"},
                    "status": "Processed",
                })
            except Exception as error:
                logger.warning("Batch row %s failed (%s).", row_number, type(error).__name__)
                row_errors += 1

        result = {
            "id": random.randint(1000, 9999),
            "filename": file.filename,
            "status": "completed",
            "items": len(preview),
            "processed": len(preview),
            "insights": {
                "auto_resolved": resolved_count,
                "critical": critical_count,
                "negative": negative_count,
                "preview_rows": len(preview),
                "row_errors": row_errors,
            },
            "preview": preview,
        }
        save_latest_batch(result)
        return result
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Batch upload failed.")
        raise HTTPException(status_code=500, detail="The batch could not be processed.") from error


@app.get("/stats")
def dashboard_statistics() -> dict[str, Any]:
    try:
        pending_reviews = 0
        if REVIEW_PATH.exists():
            with REVIEW_PATH.open("r", encoding="utf-8", newline="") as stream:
                pending_reviews = sum(1 for _ in csv.DictReader(stream))

        total = resolved = validated = critical = 0
        if HISTORY_PATH.exists() and HISTORY_PATH.stat().st_size:
            history = pd.read_csv(HISTORY_PATH)
            total = len(history)
            if "decision" in history:
                resolved = int((history["decision"] == "Simple").sum())
            if "status" in history:
                validated = int((history["status"] == "Validated").sum())
            critical = int(history.astype(str).apply(
                lambda column: column.str.contains("Critical", case=False, na=False)
            ).any(axis=1).sum())

        return {
            "total_processed": total,
            "human_review_count": pending_reviews + validated,
            "auto_resolved": resolved,
            "critical_count": critical,
            "growth_rate": "+15%",
        }
    except Exception:
        logger.exception("Dashboard statistics could not be calculated.")
        raise HTTPException(status_code=500, detail="Dashboard statistics are temporarily unavailable.")


@app.get("/generate-report")
def executive_report() -> dict[str, Any]:
    total = resolved = flagged = 0
    recent_complaints: list[str] = []
    if HISTORY_PATH.exists() and HISTORY_PATH.stat().st_size:
        try:
            history = pd.read_csv(HISTORY_PATH)
            history.columns = [str(column).lower().strip() for column in history.columns]
            total = len(history)
            if "text" in history:
                recent_complaints = history["text"].dropna().astype(str).tail(30).tolist()
            if "decision" in history:
                resolved = int((history["decision"] == "Simple").sum())
                flagged = int((history["decision"] == "Review_Queue").sum())
        except (OSError, pd.errors.ParserError, UnicodeDecodeError):
            logger.exception("Complaint history could not be read for reporting.")

    context = {
        "total_complaints": total,
        "period": datetime.now().strftime("%B %Y"),
        "triage_breakdown": {
            "Simple (Auto-Resolved)": resolved,
            "Complex (Detailed Analysis)": max(0, total - resolved - flagged),
            "Human Review": flagged,
        },
        "recent_complaints": recent_complaints,
    }
    return {"report": create_insights_report(context)}


@app.get("/annotator/queue")
def review_queue() -> list[dict[str, Any]]:
    if not REVIEW_PATH.exists():
        return []
    try:
        with REVIEW_PATH.open("r", newline="", encoding="utf-8") as stream:
            return [
                {
                    "id": row.get("id"),
                    "text": row.get("text"),
                    "reason": row.get("reason_for_flagging") or row.get("reason"),
                }
                for row in csv.DictReader(stream)
                if row.get("text")
            ]
    except OSError:
        logger.exception("Review queue could not be loaded.")
        raise HTTPException(status_code=500, detail="The review queue is unavailable.")


@app.delete("/annotator/queue/{item_id}")
def delete_review_item(item_id: str) -> dict[str, str]:
    if not remove_review_item(item_id):
        raise HTTPException(status_code=404, detail="Review item not found.")
    return {"status": "ok", "id": item_id, "message": "Review item deleted."}


@app.post("/annotator/validate")
async def validate_review_item(payload: dict[str, Any] = Body(...)) -> dict[str, str]:
    ensure_data_directory()
    item_id = str(payload.get("id") or f"req_{random.randint(1000, 9999)}")
    text = str(payload.get("text", ""))
    if not text.strip():
        raise HTTPException(status_code=422, detail="A complaint text is required for validation.")

    corrected_label = str(payload.get("corrected_label", "Validated"))
    routing = payload.get(
        "original_routing",
        {"decision": "Validated", "confidence": 1.0, "tags": [corrected_label]},
    )
    record_analysis({
        "id": item_id,
        "text": text,
        "routing": routing,
        "analysis": {"summary": payload.get("remark") or f"Validated as {corrected_label}"},
        "status": "Validated",
    })

    remove_review_item(item_id)
    return {"status": "ok", "id": item_id, "message": "Review decision saved."}

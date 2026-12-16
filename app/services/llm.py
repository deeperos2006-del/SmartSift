"""Groq-backed complaint analysis and aggregate report generation."""

from __future__ import annotations

import json
import logging
from typing import Any

try:
    from groq import Groq
except ImportError:
    Groq = None

from app.config import GROQ_API_KEY, GROQ_MODEL
from app.models.schemas import ComplaintAnalysis

logger = logging.getLogger(__name__)
_client = Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY and Groq else None


def llm_is_configured() -> bool:
    return _client is not None


def analyze_technical_feedback(text: str, complaint_id: str) -> ComplaintAnalysis | None:
    """Extract device, defect, severity, and review status from one complaint."""
    if _client is None:
        logger.warning("Detailed analysis is unavailable because the Groq API key is not configured.")
        return None

    system_prompt = """
You analyze consumer-electronics support complaints. Return only a JSON object matching this shape:
{
  "complaint_id": "string",
  "status": "Success" or "Review_Queue",
  "flag_reason": "string or null",
  "aspects": [{"aspect": "Device or issue", "sentiment": "Negative", "severity": "Low, Medium, or High"}],
  "summary": "Concise technical summary"
}
Flag sarcasm, ambiguity, or complaints without enough technical detail for human review. For valid complaints, identify the device, defect, and severity. Use an empty aspects list only when no reliable extraction is possible.
""".strip()

    try:
        completion = _client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Complaint ID: {complaint_id}\nText: {text}"},
            ],
            temperature=0,
            response_format={"type": "json_object"},
        )
        content = completion.choices[0].message.content or "{}"
        return ComplaintAnalysis(**json.loads(content))
    except Exception:
        logger.exception("Detailed complaint analysis failed.")
        return None


def create_insights_report(data_context: dict[str, Any]) -> dict[str, Any]:
    """Summarize recent records into issue clusters and engineering actions."""
    if _client is None:
        return {"error": "Detailed reports require GROQ_API_KEY to be configured."}

    system_prompt = f"""
Review recent customer complaints and return JSON only with this schema:
{{
  "top_issues": [{{"issue": "Short issue name", "count": 1, "severity": "High|Medium|Low"}}],
  "remediation_steps": ["Actionable engineering step"]
}}
Identify up to three distinct technical clusters. Provide three or four specific actions without markdown bullets inside each string.

Recent complaints:
{json.dumps(data_context.get("recent_complaints", []), ensure_ascii=False)}
""".strip()

    try:
        completion = _client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": "Generate the structured report."},
            ],
            temperature=0.1,
            response_format={"type": "json_object"},
        )
        report = json.loads(completion.choices[0].message.content or "{}")
        steps = report.get("remediation_steps", [])
        plan = "\n\n".join(f"• {step}" for step in steps) if isinstance(steps, list) else ""
        if not plan:
            plan = str(report.get("remediation_plan", ""))
        return {"top_issues": report.get("top_issues", []), "remediation_plan": plan}
    except Exception:
        logger.exception("Aggregate report generation failed.")
        return {"top_issues": [], "remediation_plan": "A report could not be generated."}

"""Semantic routing for routine requests and technical complaints."""

from __future__ import annotations

from functools import lru_cache
from typing import Any

from app.models.schemas import RouteResult

MODEL_NAME = "all-MiniLM-L6-v2"
ROUTINE_EXAMPLES = [
    "reset password", "forgot my password", "cannot login", "login issue",
    "where is my invoice", "request invoice", "refund request", "cancel subscription",
    "payment failed", "where is my receipt", "shipping status", "track my order",
    "return policy", "warranty check", "change address", "great product",
    "excellent service", "very happy with the purchase", "amazing experience",
    "fast delivery", "packaging was perfect",
]

SERVICE_CATEGORIES = {
    "invoice": "Billing/Account", "billing": "Billing/Account",
    "refund": "Billing/Account", "subscription": "Billing/Account",
    "payment": "Billing/Account", "receipt": "Billing/Account",
    "password": "Authentication", "login": "Authentication",
    "shipping": "Logistics", "delivery": "Logistics", "tracking": "Logistics",
    "order status": "Logistics", "return": "Returns/Warranty",
    "warranty": "Returns/Warranty",
}
ISSUE_TERMS = (
    "battery", "screen", "display", "pixel", "keyboard", "mouse", "trackpad",
    "hinge", "port", "usb", "charger", "charging", "fan", "noise", "overheat",
    "camera", "lens", "focus", "button", "switch", "sensor", "bluetooth", "wifi",
    "connection", "pairing", "sound", "audio", "speaker", "microphone", "mic",
    "crash", "freeze", "lag", "slow", "update", "firmware", "install", "boot",
    "loop", "glitch", "error", "blue screen", "shut down", "won't turn on",
)
NEGATIVE_TERMS = (
    "bad", "terrible", "worst", "hate", "broken", "awful", "useless",
    "disappointed", "waste", "garbage", "trash", "fail", "scam", "nightmare",
    "never buy", "joke", "ridiculous",
)
CONTRAST_TERMS = ("but", "however", "although", "except", "despite")


@lru_cache(maxsize=1)
def _load_encoder() -> Any:
    from sentence_transformers import SentenceTransformer

    return SentenceTransformer(MODEL_NAME)


@lru_cache(maxsize=1)
def _routine_embeddings():
    return _load_encoder().encode(ROUTINE_EXAMPLES, convert_to_tensor=True)


def model_is_ready() -> bool:
    """Report whether the embedding model has loaded successfully in this process."""
    return _load_encoder.cache_info().currsize > 0


def classify_complaint(text: str) -> RouteResult:
    import torch
    from sentence_transformers import util

    normalized_text = text.lower()
    encoder = _load_encoder()
    routine_vectors = _routine_embeddings()
    text_vector = encoder.encode(text, convert_to_tensor=True)
    best_similarity = torch.max(util.cos_sim(text_vector, routine_vectors)).item()

    matched_category = next(
        (category for term, category in SERVICE_CATEGORIES.items() if term in normalized_text),
        None,
    )
    technical = any(term in normalized_text for term in ISSUE_TERMS)
    negative = any(term in normalized_text for term in NEGATIVE_TERMS)
    mixed = any(term in normalized_text for term in CONTRAST_TERMS)

    if technical or negative or mixed:
        cause = "Technical content" if technical else "Negative or mixed sentiment"
        return RouteResult(
            decision="Complex",
            confidence=0.0,
            tags=["Technical Support"],
            reason=f"Forwarded for detailed analysis: {cause}.",
        )

    if matched_category:
        return RouteResult(
            decision="Simple",
            confidence=0.95,
            tags=[matched_category],
            reason=f"Routine request categorized as {matched_category}.",
        )

    if best_similarity > 0.45:
        return RouteResult(
            decision="Simple",
            confidence=round(best_similarity, 2),
            tags=["Positive Feedback"],
            reason="Routine positive feedback detected.",
        )

    return RouteResult(
        decision="Complex",
        confidence=0.0,
        tags=["General Inquiry"],
        reason="The request requires detailed review.",
    )

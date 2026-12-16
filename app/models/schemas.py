"""Validated request and response models used by the API."""

from typing import Literal

from pydantic import BaseModel, Field


class ComplaintRequest(BaseModel):
    id: str
    text: str = Field(min_length=5, description="Customer complaint text")


class RouteResult(BaseModel):
    decision: Literal["Simple", "Complex", "Review_Queue"]
    confidence: float
    tags: list[str] = Field(default_factory=list)
    reason: str


class IssueAspect(BaseModel):
    aspect: str
    sentiment: str
    severity: str


class ComplaintAnalysis(BaseModel):
    complaint_id: str
    status: Literal["Success", "Review_Queue"]
    flag_reason: str | None = None
    aspects: list[IssueAspect] = Field(default_factory=list)
    summary: str

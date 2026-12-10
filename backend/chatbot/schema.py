"""API 契約的唯一程式定義來源（對應 docs/api_contract.md v1.0）。

改這個檔案 = 改契約，請先在群組確認。
"""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

CONTRACT_VERSION = "1.1"
MAX_TURNS = 4

# ---- 標籤字典 ----------------------------------------------------------
Language = Literal["中文", "英文", "都可以"]  # 使用者偏好；「都可以」= 不過濾語言
TherapistLanguage = Literal["中文", "英文"]  # 諮商師會的語言
PainPoint = Literal[
    "跨代衝突", "文化認同", "語言翻譯負擔", "職場壓力",
    "移民適應", "伴侶關係", "焦慮情緒", "其他",
]
Status = Literal["collecting", "crisis_alert", "matched", "error"]
FieldName = Literal["language", "pain_points", "budget_cad"]

LANGUAGES: tuple[str, ...] = Language.__args__
PAIN_POINTS: tuple[str, ...] = PainPoint.__args__


# ---- Request -----------------------------------------------------------
class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class Extracted(BaseModel):
    language: Optional[Language] = None
    pain_points: list[PainPoint] = Field(default_factory=list, max_length=3)
    budget_cad: Optional[float] = Field(default=None, ge=0)

    def missing_fields(self) -> list[FieldName]:
        missing: list[FieldName] = []
        if self.language is None:
            missing.append("language")
        if not self.pain_points:
            missing.append("pain_points")
        if self.budget_cad is None:
            missing.append("budget_cad")
        return missing


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    history: list[Message] = Field(default_factory=list, max_length=20)
    extracted: Extracted = Field(default_factory=Extracted)
    turn: int = Field(default=0, ge=0)


# ---- Response ----------------------------------------------------------
class CrisisResource(BaseModel):
    name: str
    contact: str
    hours: str
    note: str = ""


class Crisis(BaseModel):
    level: Literal["high"] = "high"
    resources: list[CrisisResource]


class Therapist(BaseModel):
    """therapists.json 每一筆的格式（A 載入時可用它驗證）。"""
    id: str
    name: str
    credential: str
    languages: list[TherapistLanguage]
    specialties: list[PainPoint]
    rate_per_session: float
    currency: Literal["CAD"] = "CAD"
    free_intake: bool
    location: str
    bio: str


class Match(Therapist):
    score: float = Field(ge=0, le=100)
    match_reasons: list[str] = Field(default_factory=list)
    why_she_gets_you: str


class ChatResponse(BaseModel):
    status: Status
    reply: str
    turn: int
    extracted: Extracted
    missing_fields: list[FieldName]
    crisis: Optional[Crisis] = None
    matches: Optional[list[Match]] = None

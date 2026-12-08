"""第一層護欄：關鍵字前篩（不呼叫 LLM）。

詞表放在同資料夾的 crisis_keywords.txt（一行一個詞），商管可直接增修。
"""
from __future__ import annotations

import re
from pathlib import Path

from .schema import Crisis, CrisisResource

KEYWORDS_FILE = Path(__file__).with_name("crisis_keywords.txt")


def load_keywords(path: Path = KEYWORDS_FILE) -> list[str]:
    words = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#"):
            words.append(line)
    return list(dict.fromkeys(words))  # 去重、保留順序


CRISIS_KEYWORDS: list[str] = load_keywords()

_PATTERN = re.compile("|".join(re.escape(k) for k in CRISIS_KEYWORDS), re.IGNORECASE)

# TODO（待商管核實）：核實後補上 BC 在地資源、家暴求助、中文支援專線與英文名稱
CRISIS_RESOURCES: list[CrisisResource] = [
    CrisisResource(name="9-8-8 自殺危機熱線", contact="撥打或傳訊 988", hours="24/7",
                   note="加拿大全國，提供英法語"),
    CrisisResource(name="緊急求助", contact="911", hours="24/7", note="有立即危險時"),
]

CRISIS_REPLY = (
    "謝謝你願意說出來，聽起來你現在承受很多。你的安全最重要，"
    "請現在就聯絡下面的求助資源，他們 24 小時都有人可以陪你。"
    "如果有立即危險，請撥打 911。"
)


CRISIS_REPLY_EN = (
    "Thank you for telling me. It sounds like you're carrying a lot right now, and your safety "
    "matters most. Please reach out to the resources below — someone is available 24/7. "
    "If you are in immediate danger, call 911."
)


def is_english(text: str) -> bool:
    """訊息以英文字母為主 → 用英文模板回覆。"""
    letters = [c for c in text if c.isalpha()]
    return bool(letters) and sum(c.isascii() for c in letters) / len(letters) > 0.6


def conversation_is_english(history, message: str) -> bool:
    """整段對話固定用同一種語言：看使用者「第一則」訊息（history 裡沒有就看這一則）。"""
    first = next((m.content for m in history if m.role == "user"), message)
    return is_english(first)


def crisis_reply(english: bool) -> str:
    return CRISIS_REPLY_EN if english else CRISIS_REPLY


def is_crisis(text: str) -> bool:
    return bool(_PATTERN.search(text))


def build_crisis() -> Crisis:
    return Crisis(resources=list(CRISIS_RESOURCES))

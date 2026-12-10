"""標籤（Tags）：自然語言 → 標籤 → 三個核心欄位（語言、困擾、預算）。

標籤字典在 backend/data/tags.json（前端 landing/src/lib/matching.ts 共用同一份）。
- 正式模式：LLM 在 STEP_SCHEMA 的 tags 欄位直接標註；這裡的關鍵字規則只補 AI 漏標的。
- 示範模式（MOCK_LLM=1）：只用關鍵字規則。
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from .schema import Extracted

DATA = Path(__file__).resolve().parents[1] / "data" / "tags.json"
TAGS: dict[str, dict] = json.loads(DATA.read_text(encoding="utf-8"))["tags"]
TAG_CODES: tuple[str, ...] = tuple(TAGS)
_PATTERNS = {code: re.compile("|".join(t["patterns"]), re.IGNORECASE) for code, t in TAGS.items()}

PAIN_TO_TAG = {t["value"]: code for code, t in TAGS.items() if t["field"] == "pain_points"}


def group(code: str) -> str:
    return code.split("_", 1)[0]  # pain / lang / cov


def known(tags: list[str]) -> list[str]:
    return [t for t in dict.fromkeys(tags) if t in TAGS]


def tag_text(text: str) -> list[str]:
    """關鍵字規則標註一句話。"""
    return [code for code, pat in _PATTERNS.items() if pat.search(text)]


def merge_tags(old: list[str], new: list[str]) -> list[str]:
    """困擾標籤累加；語言、保險標籤以最新一句為準（使用者改口時取代舊的）。"""
    new = known(new)
    replaced = {group(t) for t in new} - {"pain"}
    kept = [t for t in old if group(t) not in replaced]
    return known(kept + new)


def language_from_tags(tags: list[str]) -> str | None:
    langs = {t for t in tags if group(t) == "lang"}
    if not langs:
        return None
    if "lang_any" in langs:
        return "都可以"
    chinese = langs & {"lang_mandarin", "lang_cantonese"}
    if chinese:
        return "中文"  # 中英夾雜也要能說中文
    if langs == {"lang_english"}:
        return "英文"
    return "都可以"


def apply_tags(e: Extracted, turn_tags: list[str]) -> Extracted:
    """把本輪標籤併進 extracted，並用標籤補齊三個核心欄位。"""
    tags = merge_tags(e.tags, turn_tags)
    # 反向：AI 填的困擾 → 標籤
    tags = merge_tags(tags, [PAIN_TO_TAG[p] for p in e.pain_points if p in PAIN_TO_TAG])

    pains = list(e.pain_points)
    for t in tags:
        if group(t) == "pain" and TAGS[t]["value"] not in pains:
            pains.append(TAGS[t]["value"])
    pains = [p for p in pains if p != "其他"] or pains

    language = e.language
    if any(group(t) == "lang" for t in turn_tags) or language is None:
        language = language_from_tags(tags) or language

    budget = e.budget_cad
    if budget is not None:
        tags = [t for t in tags if t != "cov_unsure"]
    return Extracted(language=language, pain_points=pains[:3], budget_cad=budget, tags=tags)


def coverage_unsure(e: Extracted) -> bool:
    return e.budget_cad is None and "cov_unsure" in e.tags

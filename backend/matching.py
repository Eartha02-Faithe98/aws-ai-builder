"""最小媒合引擎（MVP）：標籤 → 規則篩選與排序 → 最多 3 位 + 推薦理由。

- 資料：backend/data/demo_counsellors.json（虛構示範資料）。前端 landing/src/lib/matching.ts 是同一套規則。
- 規則（依 matching-design.md 簡化）：
  1. 必要條件：語言。國語／粵語／英文標籤都要符合；只知道「中文」時，國語或粵語其一即可；
     「中英夾雜」與「都可以」不篩選。不接新個案的排除。
  2. 排序：符合的困擾數 ×2 ＋ 想中英夾雜且諮商師可以 ×1；同分依 id。
  3. 狀態：有人符合困擾 → match_found；只符合語言 → alternatives_available；都沒有 → no_match。
  4. 理由：只引用資料裡實際符合的欄位。不輸出契合度百分比。
- 預算／保險不參與篩選（費用尚無已確認資料），交給初談確認。
"""
from __future__ import annotations

import json
from pathlib import Path

from chatbot.schema import Extracted, Match
from chatbot.tags import TAGS

DATA = Path(__file__).resolve().parent / "data" / "demo_counsellors.json"
COUNSELLORS: list[dict] = json.loads(DATA.read_text(encoding="utf-8"))["counsellors"]

LANG_REQUIRED = {"lang_mandarin": "國語", "lang_cantonese": "粵語", "lang_english": "英文"}
LIMIT = 3


def _required_languages(e: Extracted) -> tuple[list[str], bool]:
    """回傳 (必須會的語言, 是否只要會國語或粵語其一)。"""
    required = [LANG_REQUIRED[t] for t in e.tags if t in LANG_REQUIRED]
    if required or "lang_any" in e.tags:
        return required, False
    if e.language == "英文":
        return ["英文"], False
    return [], e.language == "中文"


def _eligible(c: dict, required: list[str], any_chinese: bool) -> bool:
    if c.get("accepting_new_clients") is False:
        return False
    if not all(lang in c["languages"] for lang in required):
        return False
    return not any_chinese or bool({"國語", "粵語"} & set(c["languages"]))


def _reasons(c: dict, required: list[str], any_chinese: bool, overlap: list[str],
             wants_mix: bool) -> list[str]:
    reasons = []
    if required:
        reasons.append(f"可以用{'、'.join(required)}和你談")
    elif any_chinese:
        reasons.append(f"可以用中文（{'、'.join(l for l in c['languages'] if l != '英文')}）和你談")
    if wants_mix and c.get("code_switch"):
        reasons.append("可以中英夾雜著聊")
    if overlap:
        reasons.append("專長包含" + "、".join(TAGS[t]["label"] for t in overlap))
    else:
        reasons.append("困擾主題沒有直接符合，可以在初談時確認是否適合")
    return reasons


def match(e: Extracted, limit: int = LIMIT) -> tuple[str, list[Match]]:
    required, any_chinese = _required_languages(e)
    pains = [t for t in e.tags if t.startswith("pain_")]
    wants_mix = "lang_bilingual_codeswitch" in e.tags

    scored = []
    for c in COUNSELLORS:
        if not _eligible(c, required, any_chinese):
            continue
        overlap = [p for p in pains if p in c["topics"]]
        mix = wants_mix and c.get("code_switch", False)
        scored.append((2 * len(overlap) + (1 if mix else 0), c, overlap))

    direct = [s for s in scored if s[2]]
    status = "match_found" if direct else "alternatives_available" if scored else "no_match"
    picked = sorted(direct or scored, key=lambda s: (-s[0], s[1]["id"]))[:limit]

    matches = []
    for score, c, overlap in picked:
        reasons = _reasons(c, required, any_chinese, overlap, wants_mix)
        matches.append(Match(
            id=c["id"], name=c["name"], credential="示範資料（虛構人物，資格未經驗證）",
            languages=c["languages"], specialties=[TAGS[t]["value"] for t in c["topics"]],
            rate_per_session=c.get("rate_per_session"), free_intake=None,
            location=f"{c['city']}（{'／'.join(c['formats'])}）", bio=c["bio"],
            is_demo=True, code_switch=c.get("code_switch", False),
            score=float(score), match_reasons=reasons, why_she_gets_you="；".join(reasons) + "。",
        ))
    return status, matches

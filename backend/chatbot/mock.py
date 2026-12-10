"""MOCK_LLM=1 時使用的假 LLM：用關鍵字規則萃取欄位，不連網、不花額度。

目的只是讓前後端可以開發；正式版由 llm.py 取代，回傳格式完全相同。
"""
from __future__ import annotations

import re

from .schema import Extracted
from .tags import tag_text

_LANG_RULES = [  # 順序有意義：先判斷「都可以」
    ("都可以", r"都可以|都行|中英都|中英文都|either|both|whatever"),
    ("英文", r"英文|英語|英语|english"),
    ("中文", r"中文|國語|国语|普通話|普通话|華語|粵語|粤语|廣東話|广东话|mandarin|cantonese|chinese"),
]

_PAIN_RULES = [
    ("跨代衝突", r"爸|媽|妈|父母|家人|長輩|长辈|parents"),
    ("職場壓力", r"工作|上班|老闆|老板|同事|職場|职场|job|work"),
    ("移民適應", r"移民|剛來|刚来|適應|适应|新環境"),
    ("文化認同", r"文化|認同|认同|身分|身份|identity"),
    ("語言翻譯負擔", r"翻譯|翻译|幫爸媽講|translate"),
    ("伴侶關係", r"伴侶|另一半|老公|老婆|男友|女友|partner"),
    ("焦慮情緒", r"焦慮|焦虑|緊張|睡不著|失眠|anxious|anxiety"),
]

_NUM = re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*(k|千|萬|万)?", re.IGNORECASE)


def _extract_budget(text: str) -> float | None:
    best = None
    for num, unit in _NUM.findall(text):
        value = float(num.replace(",", ""))
        if unit and unit.lower() in ("k", "千"):
            value *= 1000
        elif unit in ("萬", "万"):
            value *= 10000
        if value >= 100:  # 太小的數字多半不是預算
            best = value
    return best


def mock_step(message: str) -> tuple[Extracted, str | None, str, bool]:
    """回傳 (本輪新萃取到的欄位, 助理回覆或 None, risk_level, budget_declined)。"""
    lower = message.lower()
    language = next((lang for lang, pat in _LANG_RULES if re.search(pat, lower)), None)
    pains = [p for p, pat in _PAIN_RULES if re.search(pat, lower)][:3]
    return (
        Extracted(language=language, pain_points=pains, budget_cad=_extract_budget(message),
                  tags=tag_text(message)),
        None,      # 交給 core 用模板追問
        "none",    # mock 不做第二層風險判斷
        bool(re.search(r"不知道|不確定|不想講|不想說|not sure|don't know|rather not", lower)),
    )


def mock_reasons(extracted: Extracted, therapists: list[dict], english: bool = False,
                 tag: str = "") -> list[str]:
    """模板推薦理由：mock 模式用，也是正式模式 LLM 失敗時的備案（tag 留空）。"""
    reasons = []
    for t in therapists:
        name = t.get("name", "This counsellor" if english else "這位諮商師")
        overlap = [p for p in extracted.pain_points if p in t.get("specialties", [])]
        if english:
            langs = " and ".join({"中文": "Chinese", "英文": "English"}.get(x, x)
                                 for x in t.get("languages", []))
            reasons.append(f"{name} can talk with you in {langs} and works closely with "
                           f"challenges many Chinese-Canadian newcomers face.{tag}")
        else:
            focus = "、".join(overlap) if overlap else "華人移民常見的困擾"
            langs = "、".join(t.get("languages", []))
            reasons.append(f"{name} 可以用{langs}和你談，特別熟悉{focus}，"
                           f"能理解你在兩種文化之間的拉扯。{tag}")
    return reasons

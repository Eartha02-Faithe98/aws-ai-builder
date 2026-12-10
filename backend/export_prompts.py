"""把 chatbot 的 system prompt、輸出 JSON Schema 匯出成 data/step_prompt.json，
危機關鍵字匯出成 data/crisis_keywords.json，給 Netlify Functions（landing/netlify/）
與前端共用，避免兩份各自改動。

改了 chatbot/prompts.py、data/tags.json 或 chatbot/crisis_keywords.txt 之後重跑：
    python backend/export_prompts.py
tests/test_matching.py 會檢查匯出檔是否和目前的 prompt 一致。
"""
from __future__ import annotations

import json
from pathlib import Path

from chatbot import guardrail, prompts
from chatbot.schema import MAX_TURNS

DATA = Path(__file__).resolve().parent / "data"
OUT = DATA / "step_prompt.json"
CRISIS_OUT = DATA / "crisis_keywords.json"


def build() -> dict:
    return {
        "_note": "由 backend/export_prompts.py 產生，請勿手動修改。",
        "max_turns": MAX_TURNS,
        "system": prompts.STEP_SYSTEM,
        "schema": prompts.STEP_SCHEMA,
    }


def build_crisis() -> dict:
    return {"_note": "由 backend/export_prompts.py 從 chatbot/crisis_keywords.txt 產生，請勿手動修改。",
            "keywords": guardrail.load_keywords()}


if __name__ == "__main__":
    for path, data in ((OUT, build()), (CRISIS_OUT, build_crisis())):
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {path}")

"""MVP：自然語言 → 標籤 → 媒合 → 推薦（MOCK_LLM=1，不呼叫 AI）。

執行：cd backend && MOCK_LLM=1 python -m pytest -q
"""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from chatbot.schema import ChatRequest, Extracted  # noqa: E402
from chatbot.tags import tag_text  # noqa: E402
from main import RateLimiter, respond  # noqa: E402
from matching import match  # noqa: E402


@pytest.fixture(autouse=True)
def mock_mode(monkeypatch):
    monkeypatch.setenv("MOCK_LLM", "1")


def test_demo_scenario_tags_and_matches():
    r = respond(ChatRequest(message="作業寫不完讓我很焦慮"))
    assert r.status == "collecting" and r.intent == "share_concern"
    assert {"pain_anxiety", "pain_academic_study"} <= set(r.extracted.tags)

    r = respond(ChatRequest(message="我希望使用國語，有時候會中英夾雜", extracted=r.extracted, turn=r.turn))
    assert r.status == "collecting" and r.intent == "language_preference"
    assert {"lang_mandarin", "lang_bilingual_codeswitch"} <= set(r.extracted.tags)
    assert r.extracted.language == "中文"

    r = respond(ChatRequest(message="我不知道保險有多少", extracted=r.extracted, turn=r.turn))
    assert "cov_unsure" in r.extracted.tags
    assert r.status == "matched" and r.match_status == "match_found"  # 保險不確定不擋媒合
    assert 2 <= len(r.matches) <= 3
    top = r.matches[0]
    assert top.is_demo and "國語" in top.languages
    assert any("中英夾雜" in x for x in top.match_reasons)
    assert all(m.rate_per_session is None for m in r.matches)  # 沒有已確認的費用


def test_homework_is_not_work():
    assert "pain_work" not in tag_text("homework is too much")
    assert "pain_academic_study" in tag_text("homework is too much")


def test_language_is_hard_requirement():
    status, ms = match(Extracted(language="中文", pain_points=["跨代衝突"],
                                 tags=["pain_intergenerational", "lang_cantonese"]))
    assert status == "match_found" and all("粵語" in m.languages for m in ms)


def test_alternatives_when_no_topic_overlap():
    status, ms = match(Extracted(language="英文", pain_points=["職場壓力"], tags=["pain_work", "lang_english"]))
    assert status == "match_found"  # demo-03 會英文、專長職場
    status, ms = match(Extracted(language="中文", pain_points=["其他"], tags=["lang_mandarin"]))
    assert status == "alternatives_available" and ms


def test_rate_limiter(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_PER_MIN", "2")
    rl = RateLimiter()
    assert rl.allow("a") and rl.allow("a") and not rl.allow("a")
    assert rl.allow("b")


def test_intent_uses_new_tags_when_ai_repeats_old_ones(monkeypatch):
    """AI 每輪都帶回之前的困擾標籤時，意圖仍依本輪新標籤判斷（不呼叫真實 AI）。"""
    import chatbot.llm as llm
    monkeypatch.setenv("MOCK_LLM", "0")
    monkeypatch.setattr(llm, "llm_step", lambda req: (
        Extracted(language="中文", pain_points=["學業壓力", "焦慮情緒"],
                  tags=["pain_academic_study", "pain_anxiety", "lang_mandarin", "lang_bilingual_codeswitch"]),
        "好的", "none", False))
    prev = Extracted(pain_points=["學業壓力", "焦慮情緒"], tags=["pain_academic_study", "pain_anxiety"])
    r = respond(ChatRequest(message="我希望使用國語，有時候會中英夾雜。", extracted=prev, turn=1))
    assert r.intent == "language_preference" and r.nlu_source == "llm"
    assert "lang_mandarin" in r.tags_ai and not r.tags_rules


def test_exported_prompt_is_current():
    """Netlify Functions 用的 data/step_prompt.json 要和 Python prompt 一致（不一致就重跑 export_prompts.py）。"""
    import json
    from export_prompts import CRISIS_OUT, OUT, build, build_crisis
    for path, data in ((OUT, build()), (CRISIS_OUT, build_crisis())):
        assert json.loads(path.read_text(encoding="utf-8")) == json.loads(json.dumps(data, ensure_ascii=False))

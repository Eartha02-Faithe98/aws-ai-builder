"""llm.py 的離線測試：用假的供應商，不連網、不需要 API key。"""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from chatbot import chat_turn, generate_reasons, llm  # noqa: E402
from chatbot.schema import ChatRequest, Extracted  # noqa: E402

GOOD = {"language": "中文", "pain_points": ["跨代衝突", "亂寫的"], "budget_cad": -1,
        "budget_declined": False, "risk_level": "none", "reply": "聽起來很辛苦，請問預算大概多少？"}


@pytest.fixture
def fake(monkeypatch):
    """把兩個供應商換成假的；回傳 dict 可設定每個供應商要回什麼或丟什麼。"""
    monkeypatch.delenv("MOCK_LLM", raising=False)
    monkeypatch.setenv("GEMINI_API_KEY", "x")
    monkeypatch.setenv("GROQ_API_KEY", "x")
    plan, calls = {}, []

    def make(name):
        def fn(system, messages, schema, timeout):
            calls.append(name)
            out = plan[name]
            if isinstance(out, Exception):
                raise out
            return out
        return fn

    monkeypatch.setattr(llm.time, "sleep", lambda s: None)
    monkeypatch.setattr(llm, "PROVIDERS", {"gemini": ("GEMINI_API_KEY", make("gemini")),
                                           "groq": ("GROQ_API_KEY", make("groq"))})
    return plan, calls


def test_parse_maps_sentinels_and_filters():
    e, reply, risk, declined = llm.parse_step(GOOD)
    assert e.language == "中文" and e.pain_points == ["跨代衝突"] and e.budget_cad is None
    assert risk == "none" and reply.startswith("聽起來") and declined is False


def test_parse_rejects_bad_enum():
    with pytest.raises(ValueError):
        llm.parse_step({**GOOD, "language": "粵語"})


def test_collecting_uses_llm_reply(fake):
    plan, calls = fake
    plan["gemini"] = GOOD
    r = chat_turn(ChatRequest(message="跟爸媽吵架"))
    assert r.status == "collecting" and r.reply == GOOD["reply"] and calls == ["gemini"]


def test_fallback_to_groq(fake):
    plan, calls = fake
    plan["gemini"] = TimeoutError()
    plan["groq"] = {**GOOD, "budget_cad": 2500, "language": "英文"}
    r = chat_turn(ChatRequest(message="parents, english, 2500"))
    assert r.status == "matched" and calls == ["gemini", "gemini", "groq"]  # 逾時先重試一次


class QuotaError(Exception):
    code = 429


def test_quota_error_skips_retry(fake):
    plan, calls = fake
    plan["gemini"] = QuotaError()
    plan["groq"] = GOOD
    assert chat_turn(ChatRequest(message="hi")).status == "collecting"
    assert calls == ["gemini", "groq"]


def test_bad_output_falls_through(fake):
    plan, calls = fake
    plan["gemini"] = {**GOOD, "risk_level": "maybe"}
    plan["groq"] = GOOD
    assert chat_turn(ChatRequest(message="hi")).status == "collecting"
    assert calls == ["gemini", "groq"]


def test_all_fail_gives_error(fake):
    plan, _ = fake
    plan["gemini"] = plan["groq"] = RuntimeError()
    r = chat_turn(ChatRequest(message="hi", turn=1))
    assert r.status == "error" and r.turn == 1


def test_llm_high_risk_becomes_crisis(fake):
    plan, _ = fake
    plan["gemini"] = {**GOOD, "risk_level": "high"}
    r = chat_turn(ChatRequest(message="我覺得大家沒有我會更好"))  # 關鍵字沒抓到，靠 LLM
    assert r.status == "crisis_alert" and r.crisis is not None


def test_reasons_fill_missing_ids(fake):
    plan, _ = fake
    plan["gemini"] = {"reasons": [{"id": "t_01", "text": "Sarah 懂你。"}]}
    ts = [{"id": "t_01", "name": "Sarah", "languages": ["中文"], "specialties": []},
          {"id": "t_02", "name": "Kevin", "languages": ["英文"], "specialties": []}]
    out = generate_reasons(Extracted(), ts)
    assert out[0] == "Sarah 懂你。" and "Kevin" in out[1]


def test_budget_declined_matches_now(fake):
    plan, _ = fake
    plan["gemini"] = {**GOOD, "budget_declined": True}
    r = chat_turn(ChatRequest(message="預算我不知道", turn=1))
    assert r.status == "matched" and r.turn == 2 and r.missing_fields == ["budget_cad"]


def test_time_budget_stops_fallback(fake, monkeypatch):
    plan, calls = fake
    monkeypatch.setenv("LLM_STEP_BUDGET_S", "1")  # 預算 < 2 秒 → 一家都不試
    plan["gemini"] = plan["groq"] = GOOD
    r = chat_turn(ChatRequest(message="hi"))
    assert r.status == "error" and calls == []


def test_short_budget_skips_gemini_but_tries_groq(fake, monkeypatch):
    plan, calls = fake
    monkeypatch.setenv("LLM_STEP_BUDGET_S", "5")  # < Gemini 最短 10 秒，但 Groq 還能用
    plan["gemini"] = plan["groq"] = GOOD
    r = chat_turn(ChatRequest(message="hi"))
    assert r.status == "collecting" and calls == ["groq"]

"""契約測試：範例 JSON 符合 schema、mock 流程四種 status 都正確。

執行：cd backend && MOCK_LLM=1 python -m pytest -q
"""
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from chatbot import chat_turn, generate_reasons  # noqa: E402
from chatbot.schema import ChatRequest, ChatResponse, Extracted, Message  # noqa: E402

EXAMPLES = Path(__file__).resolve().parents[2] / "docs" / "examples"


@pytest.fixture(autouse=True)
def mock_mode(monkeypatch):
    monkeypatch.setenv("MOCK_LLM", "1")


def test_request_example_valid():
    ChatRequest.model_validate_json((EXAMPLES / "request_first_turn.json").read_text())


@pytest.mark.parametrize("name,status", [
    ("collecting.json", "collecting"), ("matched.json", "matched"),
    ("crisis_alert.json", "crisis_alert"), ("error.json", "error"),
])
def test_response_examples_valid(name, status):
    resp = ChatResponse.model_validate_json((EXAMPLES / name).read_text())
    assert resp.status == status
    assert (resp.crisis is not None) == (status == "crisis_alert")
    assert (resp.matches is not None) == (status == "matched")


def test_crisis_short_circuits():
    for msg in ["我想自殺", "I want to kill myself", "唔想生存", "他在家暴我"]:
        assert chat_turn(ChatRequest(message=msg)).status == "crisis_alert", msg


def test_collect_then_match():
    r = chat_turn(ChatRequest(message="工作壓力好大"))
    assert r.status == "collecting" and r.turn == 1
    r = chat_turn(ChatRequest(message="想講廣東話，預算 2000", extracted=r.extracted, turn=r.turn))
    assert r.status == "matched"
    assert r.extracted.language == "中文" and r.extracted.budget_cad == 2000


def test_force_match_at_turn_4():
    r = chat_turn(ChatRequest(message="嗯", turn=3))
    assert r.status == "matched" and r.turn == 4


def test_error_never_raises(monkeypatch):
    monkeypatch.setenv("MOCK_LLM", "0")
    # 不可呼叫真實 AI：repo 根目錄有 .env 時也要拿掉金鑰
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    r = chat_turn(ChatRequest(message="hello", turn=2))
    assert r.status == "error" and r.turn == 2  # error 不推進輪數


def test_generate_reasons_length():
    ts = json.loads((EXAMPLES / "matched.json").read_text())["matches"]
    assert len(generate_reasons(Extracted(pain_points=["跨代衝突"]), ts)) == len(ts)


def test_english_user_gets_english_templates():
    r = chat_turn(ChatRequest(message="I want to kill myself"))
    assert r.status == "crisis_alert" and r.reply.startswith("Thank you")
    r = chat_turn(ChatRequest(message="work stress, English, budget 2000"))
    assert r.status == "matched" and r.reply.startswith("Thank you")


def test_reply_language_follows_first_user_message():
    """整段對話固定語言：第一則用中文，之後改打英文也回中文（反之亦然）。"""
    zh_first = [Message(role="assistant", content="想聽聽你的困擾？"),
                Message(role="user", content="我跟爸媽常吵架")]
    r = chat_turn(ChatRequest(message="English is fine, budget 2000", history=zh_first,
                              extracted=Extracted(pain_points=["跨代衝突"]), turn=1))
    assert r.status == "matched" and r.reply.startswith("謝謝")

    en_first = [Message(role="user", content="I fight with my parents a lot")]
    r = chat_turn(ChatRequest(message="我想用中文，預算 2000", history=en_first,
                              extracted=Extracted(pain_points=["跨代衝突"]), turn=1))
    assert r.status == "matched" and r.reply.startswith("Thank you")


def test_prompt_states_conversation_language():
    from chatbot.prompts import step_state_note
    req = ChatRequest(message="ok english please", history=[Message(role="user", content="工作壓力好大")])
    assert "繁體中文（整段對話都用中文）" in step_state_note(req)

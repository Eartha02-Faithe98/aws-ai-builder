"""對話狀態機：護欄 → 萃取 → 合併 → 判斷 status。mock 與正式模式共用。"""
from __future__ import annotations

import logging
import os

from . import guardrail, tags as tagging
from .schema import MAX_TURNS, ChatRequest, ChatResponse, Extracted

log = logging.getLogger("chatbot")

QUESTIONS = {
    "pain_points": "可以多說一點最近最困擾你的是什麼嗎？例如家人相處、工作、適應新環境之類的。",
    "language": "你比較希望用中文還是英文跟諮商師聊呢？兩種都可以也沒問題。",
    "budget_cad": "最後想了解一下，你有延伸醫療保險（Extended Health Benefits）嗎？一年大概可以用多少（CAD）？自費的話大概預算多少也可以。",
}
MATCHED_REPLY = "謝謝你願意分享這些，我幫你找了幾位可能適合的諮商師，可以看看他們的介紹 👇"
MATCHED_REPLY_EN = "Thank you for sharing. Here are a few counsellors who might be a good fit for you 👇"
ERROR_REPLY = ("抱歉，系統剛剛有點忙不過來，請稍後按「重試」再試一次。"
               "如果你現在需要立即幫助，請撥打或傳訊 988，緊急危險請撥 911。")
ERROR_REPLY_EN = ("Sorry, the system is busy right now. Please tap Retry in a moment. "
                  "If you need help right now, call or text 988, or call 911 in an emergency.")


def is_mock() -> bool:
    return os.getenv("MOCK_LLM") == "1"


def _merge(old: Extracted, new: Extracted) -> Extracted:
    pains = list(dict.fromkeys(old.pain_points + new.pain_points))[:3]
    return Extracted(
        language=new.language or old.language,
        pain_points=pains,
        budget_cad=new.budget_cad if new.budget_cad is not None else old.budget_cad,
        tags=old.tags,
    )


def turn_intent(turn_tags: list[str]) -> str:
    """本輪意圖（規則判斷，Demo 分析面板用）。"""
    groups = {tagging.group(t) for t in turn_tags}
    if "pain" in groups:
        return "share_concern"
    if "lang" in groups:
        return "language_preference"
    if "cov" in groups:
        return "coverage_info"
    return "other"


def reply_in_english(req: ChatRequest) -> bool:
    """這段對話要用英文回覆嗎？（依使用者第一則訊息，整段固定）"""
    return guardrail.conversation_is_english(req.history, req.message)


def chat_turn(req: ChatRequest) -> ChatResponse:
    turn = req.turn + 1
    english = reply_in_english(req)
    try:
        # 第一層護欄：不呼叫 LLM
        if guardrail.is_crisis(req.message):
            return ChatResponse(
                status="crisis_alert", reply=guardrail.crisis_reply(english), turn=turn,
                extracted=req.extracted, missing_fields=req.extracted.missing_fields(),
                crisis=guardrail.build_crisis(), intent="crisis_support",
            )

        source = "mock" if is_mock() else "llm"
        if is_mock():
            from .mock import mock_step
            delta, reply, risk, declined = mock_step(req.message)
        else:
            from .llm import llm_step
            delta, reply, risk, declined = llm_step(req)

        # 標籤：AI（或示範規則）標的 + 關鍵字補標；使用者說不知道預算 = 保險不確定
        # 來源分開記：AI 標的（含 AI 判斷的困擾）vs 關鍵字規則補標（示範模式全部算規則）
        ai_tags = [] if source == "mock" else tagging.merge_tags(
            delta.tags, [tagging.PAIN_TO_TAG[p] for p in delta.pain_points if p in tagging.PAIN_TO_TAG])
        turn_tags = tagging.merge_tags(delta.tags, tagging.tag_text(req.message))
        # 示範規則的「不知道」很寬鬆，只在只剩預算沒問時才算；AI 模式由模型判斷
        if declined and delta.budget_cad is None and (
                source == "llm" or req.extracted.missing_fields() == ["budget_cad"]):
            turn_tags = tagging.merge_tags(turn_tags, ["cov_unsure"])
            if source == "llm":
                ai_tags = tagging.merge_tags(ai_tags, ["cov_unsure"])
        turn_tags = tagging.merge_tags(turn_tags, ai_tags)
        rule_tags = [t for t in turn_tags if t not in ai_tags]
        tag_info = {"tags_ai": ai_tags, "tags_rules": rule_tags}
        extracted = tagging.apply_tags(_merge(req.extracted, delta), turn_tags)
        missing = extracted.missing_fields()
        # 意圖看「這一輪新出現」的標籤（AI 常把前幾輪的困擾標籤一起帶回來）
        intent = turn_intent([t for t in turn_tags if t not in req.extracted.tags] or turn_tags)

        # 第二層護欄：LLM 判斷高風險
        if risk == "high":
            return ChatResponse(
                status="crisis_alert", reply=guardrail.crisis_reply(english), turn=turn,
                extracted=extracted, missing_fields=missing, crisis=guardrail.build_crisis(),
                intent="crisis_support", nlu_source=source, **tag_info,
            )

        # 使用者明說不知道／不想給預算（cov_unsure）→ 預算不再是必填，直接媒合
        ready = not missing or (missing == ["budget_cad"] and (declined or tagging.coverage_unsure(extracted)))
        if ready or turn >= MAX_TURNS:
            # 收尾句用固定模板（LLM 在這裡偶爾會多問一句），語言跟整段對話一致
            done = MATCHED_REPLY_EN if english else MATCHED_REPLY
            return ChatResponse(status="matched", reply=done, turn=turn,
                                extracted=extracted, missing_fields=missing,
                                intent=intent, nlu_source=source, **tag_info)

        return ChatResponse(status="collecting", reply=reply or QUESTIONS[missing[0]],
                            turn=turn, extracted=extracted, missing_fields=missing,
                            intent=intent, nlu_source=source, **tag_info)

    except Exception:  # 契約：chat_turn 不丟例外
        log.exception("chat_turn failed")
        err = ERROR_REPLY_EN if english else ERROR_REPLY
        return ChatResponse(status="error", reply=err, turn=req.turn,
                            extracted=req.extracted, missing_fields=req.extracted.missing_fields())


def generate_reasons(extracted: Extracted, therapists: list[dict],
                     user_message: str | None = None, *, english: bool | None = None) -> list[str]:
    """回傳與 therapists 等長、順序對應的推薦理由；失敗時退回模板，不丟例外。

    語言：建議傳 english=reply_in_english(req)，跟整段對話一致。
    沒傳時看 user_message（舊寫法），再沒有就看 extracted.language。
    """
    from .mock import mock_reasons
    if english is None:
        english = (guardrail.is_english(user_message) if user_message
                   else extracted.language == "英文")
    if is_mock():
        return mock_reasons(extracted, therapists, english, tag="（mock 推薦理由）")
    try:
        from .llm import llm_reasons
        reasons = llm_reasons(extracted, therapists, english)
        if len(reasons) == len(therapists):
            return reasons
    except Exception:
        log.exception("generate_reasons failed, fallback to template")
    return mock_reasons(extracted, therapists, english)

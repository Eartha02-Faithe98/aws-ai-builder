"""正式 LLM 模式：Gemini（主力）→ Groq（備援），皆使用 JSON Schema 結構化輸出。

環境變數
  GEMINI_API_KEY / GROQ_API_KEY   沒設定的供應商會被跳過
  GEMINI_MODEL       預設 gemini-3.5-flash-lite（免費額度；2.5 系列對新帳號已不開放）
  GROQ_MODEL     預設 openai/gpt-oss-120b（支援 strict json_schema）
  LLM_PROVIDERS  呼叫順序，預設 "gemini,groq"
  LLM_TIMEOUT_S         單次呼叫逾時秒數，預設 12（Gemini 下限 10 秒，不要設更低）
  LLM_STEP_BUDGET_S     一輪對話（含重試與備援）最多花幾秒，預設 20
  LLM_REASON_BUDGET_S   推薦理由最多花幾秒，預設 12（超過就用模板）
  → /api/chat 最壞約：collecting ≈ 20 秒；matched ≈ 20 + 12 ≈ 32 秒（不含 Render 冷啟動）

隱私：log 只記錄供應商、延遲與錯誤類型，不記錄使用者訊息內容。
"""
from __future__ import annotations

import json
import logging
import os
import time
from functools import lru_cache

from . import prompts
from .schema import LANGUAGES, PAIN_POINTS, ChatRequest, Extracted, Message

log = logging.getLogger("chatbot.llm")

HISTORY_LIMIT = 12  # 只送最近幾則，省 token
TRANSIENT_RETRIES = 1  # 503／逾時等暫時性錯誤，同一家先重試幾次再換下一家
# 每家最短可設定的等待秒數；剩餘預算不到就跳過這家。Gemini 低於 10 秒會直接回 400。
MIN_TIMEOUT_S = {"gemini": 10.0}
DEFAULT_MIN_TIMEOUT_S = 2.0


class LLMUnavailable(RuntimeError):
    """所有供應商都失敗。core 會把它轉成 status="error"。"""


# ---------------------------------------------------------------------------
# 供應商
# ---------------------------------------------------------------------------
def _timeout() -> float:
    return float(os.getenv("LLM_TIMEOUT_S", "12"))


def _budget(kind: str) -> float:
    if kind == "step":
        return float(os.getenv("LLM_STEP_BUDGET_S", "20"))
    return float(os.getenv("LLM_REASON_BUDGET_S", "12"))


@lru_cache(maxsize=1)
def _gemini_client():
    from google import genai
    from google.genai import types
    return genai.Client(api_key=os.environ["GEMINI_API_KEY"],
                        http_options=types.HttpOptions(timeout=int(_timeout() * 1000)))


@lru_cache(maxsize=1)
def _groq_client():
    from groq import Groq
    return Groq(api_key=os.environ["GROQ_API_KEY"], timeout=_timeout(), max_retries=0)


def _call_gemini(system: str, messages: list[dict], schema: dict, timeout: float,
                 model: str | None = None) -> dict:
    from google.genai import types

    # Gemini 對話需從 user 開始：去掉開頭的助理訊息（開場白已涵蓋在 system prompt）
    while messages and messages[0]["role"] == "assistant":
        messages = messages[1:]
    contents = [
        types.Content(role="user" if m["role"] == "user" else "model",
                      parts=[types.Part(text=m["content"])])
        for m in messages
    ]
    config = types.GenerateContentConfig(
        system_instruction=system,
        response_mime_type="application/json",
        response_json_schema=schema,
        temperature=0.4,
        max_output_tokens=1024,
        automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        http_options=types.HttpOptions(timeout=int(timeout * 1000)),
    )
    resp = _gemini_client().models.generate_content(
        model=model or os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        contents=contents, config=config,
    )
    u = getattr(resp, "usage_metadata", None)
    if u is not None:  # 只記數字，不記內容
        log.info("gemini usage model=%s prompt_tokens=%s output_tokens=%s thoughts_tokens=%s total_tokens=%s",
                 getattr(resp, "model_version", None) or model or os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
                 u.prompt_token_count, u.candidates_token_count,
                 getattr(u, "thoughts_token_count", None), u.total_token_count)
    return json.loads(resp.text)


def _call_groq(system: str, messages: list[dict], schema: dict, timeout: float) -> dict:
    resp = _groq_client().chat.completions.create(
        model=os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
        messages=[{"role": "system", "content": system}, *messages],
        response_format={"type": "json_schema",
                         "json_schema": {"name": "output", "strict": True, "schema": schema}},
        temperature=0.4,
        timeout=timeout,
    )
    return json.loads(resp.choices[0].message.content)


def _is_transient(e: Exception) -> bool:
    """503 過載、5xx、逾時、連線錯誤 → 值得重試；429 額度用完或輸出格式錯 → 直接換下一家。"""
    code = getattr(e, "code", None) or getattr(e, "status_code", None)
    if isinstance(code, int):
        return code >= 500
    return any(k in type(e).__name__ for k in ("Timeout", "Connection", "ServerError", "InternalServer"))


PROVIDERS = {
    "gemini": ("GEMINI_API_KEY", _call_gemini),
    "groq": ("GROQ_API_KEY", _call_groq),
}


def _call_with_fallback(system: str, messages: list[dict], schema: dict, parse, budget_s: float):
    """依序嘗試各供應商；呼叫失敗或輸出不合格都換下一個。總時間不超過 budget_s。"""
    deadline = time.perf_counter() + budget_s
    order = [p.strip() for p in os.getenv("LLM_PROVIDERS", "gemini,groq").split(",") if p.strip()]
    tried = []
    for name in order:
        if name not in PROVIDERS:
            log.warning("unknown provider in LLM_PROVIDERS: %s", name)
            continue
        key_env, fn = PROVIDERS[name]
        if not os.getenv(key_env):
            continue
        for attempt in range(1 + TRANSIENT_RETRIES):
            remaining = deadline - time.perf_counter()
            if remaining < MIN_TIMEOUT_S.get(name, DEFAULT_MIN_TIMEOUT_S):
                tried.append(f"{name}:no_time_left")  # 換下一家（可能還來得及）
                break
            t0 = time.perf_counter()
            try:
                result = parse(fn(system, list(messages), schema, min(_timeout(), remaining)))
                log.info("llm ok provider=%s attempt=%d latency=%.2fs", name, attempt + 1,
                         time.perf_counter() - t0)
                return result
            except Exception as e:  # 429、逾時、JSON 壞掉、欄位不合格……
                log.warning("llm fail provider=%s attempt=%d latency=%.2fs err=%s code=%s",
                            name, attempt + 1, time.perf_counter() - t0, type(e).__name__,
                            getattr(e, "code", None) or getattr(e, "status_code", None))
                tried.append(f"{name}:{type(e).__name__}")
                if not _is_transient(e) or attempt == TRANSIENT_RETRIES:
                    break
                time.sleep(1.0)
    raise LLMUnavailable("no provider succeeded: " + (", ".join(tried) or "no API key set"))


# ---------------------------------------------------------------------------
# 1. 對話引導＋萃取
# ---------------------------------------------------------------------------
def _to_messages(history: list[Message], message: str) -> list[dict]:
    msgs = [{"role": m.role, "content": m.content} for m in history[-HISTORY_LIMIT:]]
    msgs.append({"role": "user", "content": message})
    return msgs


def parse_step(raw: dict) -> tuple[Extracted, str | None, str, bool]:
    """LLM 輸出 → (Extracted, reply, risk_level, budget_declined)。不合格就丟例外，讓下一個供應商接手。"""
    lang = raw["language"]
    if lang not in (*LANGUAGES, "unknown"):
        raise ValueError(f"bad language {lang!r}")
    pains = list(dict.fromkeys(p for p in raw["pain_points"] if p in PAIN_POINTS))[:3]
    budget = float(raw["budget_cad"])
    risk = raw["risk_level"]
    if risk not in ("none", "low", "high"):
        raise ValueError(f"bad risk_level {risk!r}")
    reply = str(raw["reply"]).strip() or None
    from .tags import known
    extracted = Extracted(
        language=None if lang == "unknown" else lang,
        pain_points=pains,
        budget_cad=budget if budget >= 0 else None,
        tags=known(list(raw.get("tags", []))),
    )
    return extracted, reply, risk, bool(raw.get("budget_declined", False))


def llm_step(req: ChatRequest) -> tuple[Extracted, str | None, str, bool]:
    system = prompts.STEP_SYSTEM + prompts.step_state_note(req)
    return _call_with_fallback(system, _to_messages(req.history, req.message),
                               prompts.STEP_SCHEMA, parse_step, _budget("step"))


# ---------------------------------------------------------------------------
# 2. 推薦理由
# ---------------------------------------------------------------------------
def llm_reasons(extracted: Extracted, therapists: list[dict], english: bool = False) -> list[str]:
    from .mock import mock_reasons

    user = prompts.reason_user_prompt(extracted.model_dump(), therapists, english)

    def parse(raw: dict) -> dict[str, str]:
        return {r["id"]: r["text"].strip() for r in raw["reasons"] if r.get("text", "").strip()}

    by_id = _call_with_fallback(prompts.REASON_SYSTEM, [{"role": "user", "content": user}],
                                prompts.REASON_SCHEMA, parse, _budget("reason"))
    # 某位諮商師沒拿到理由 → 該位用模板補上
    fallback = mock_reasons(extracted, therapists, english)
    return [by_id.get(t.get("id"), fb) for t, fb in zip(therapists, fallback)]

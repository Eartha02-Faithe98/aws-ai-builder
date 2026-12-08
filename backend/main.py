"""最小的 HTTP 入口：只把 chatbot 包成 API，還沒有媒合。

本機啟動（在 repo 根目錄）：
    .venv/bin/uvicorn --app-dir backend main:app --port 8000 --reload

端點：
    GET  /health    → 前端可先打一次喚醒 Render（免費方案會休眠）
    POST /api/chat  → ChatRequest → ChatResponse（格式見 docs/api_contract.md）

TODO（全端 A）：status == "matched" 時接上媒合，填入 resp.matches。
寫法見 docs/api_contract.md §6；在那之前 matches 一律是 None，前端顯示「配對結果準備中」。
"""
from __future__ import annotations

import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from tests._dotenv import load_dotenv

load_dotenv()  # 讀 repo 根目錄的 .env；已設定的環境變數不會被覆蓋

from chatbot import CONTRACT_VERSION, chat_turn  # noqa: E402
from chatbot.schema import ChatRequest, ChatResponse  # noqa: E402

app = FastAPI(title="Counselling matching chatbot", version=CONTRACT_VERSION)

# 前端網址（逗號分隔）。沒設定 = 允許所有來源，方便 Hackathon Demo。
_origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "contract": CONTRACT_VERSION,
        "mock": os.getenv("MOCK_LLM") == "1",
    }


@app.post("/api/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    # 同步函式：FastAPI 會放到 thread pool 執行，LLM 等待不會卡住其他請求
    return chat_turn(req)

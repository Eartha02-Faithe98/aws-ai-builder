"""最小的 HTTP 入口：只把 chatbot 包成 API，還沒有媒合。

本機啟動（在 repo 根目錄）：
    .venv/bin/uvicorn --app-dir backend main:app --port 8000 --reload

端點：
    GET  /health    → 前端可先打一次喚醒 Render（免費方案會休眠）
    POST /api/chat  → ChatRequest → ChatResponse（格式見 docs/api_contract.md）

status == "matched" 時呼叫 matching.match()（規則媒合，虛構示範資料），填入 matches 與 match_status。

安全設定（環境變數）：
    ALLOWED_ORIGINS        允許的前端網址，逗號分隔。沒設定時只允許本機開發網址。
    RATE_LIMIT_PER_MIN     每個 IP 每分鐘最多幾次 /api/chat，預設 20
    RATE_LIMIT_GLOBAL_PER_MIN  全站每分鐘最多幾次 /api/chat，預設 120（保護免費 AI 額度）
    TRUST_PROXY            設成 1 時用 X-Forwarded-For 的第一個 IP（部署在 Railway 等反向代理後面）
"""
from __future__ import annotations

import logging
import os
import threading
import time
from collections import defaultdict, deque

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from tests._dotenv import load_dotenv

load_dotenv()  # 讀 repo 根目錄的 .env；已設定的環境變數不會被覆蓋
# chatbot 的 log 只有供應商、延遲、token 數與錯誤類型，不含使用者訊息
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

from chatbot import CONTRACT_VERSION, chat_turn, reply_in_english  # noqa: E402
from chatbot.schema import ChatRequest, ChatResponse  # noqa: E402
from matching import match  # noqa: E402

NO_MATCH_REPLY = "謝謝你願意分享這些。目前的示範資料裡沒有符合你語言需求的諮商師，可以按「重新開始」換個條件試試。"
NO_MATCH_REPLY_EN = ("Thank you for sharing. None of the demo counsellors match your language needs yet. "
                     "Tap Restart to try different preferences.")

app = FastAPI(title="Counselling matching chatbot", version=CONTRACT_VERSION)

# 前端網址（逗號分隔）。沒設定 = 只允許本機開發（vite dev／preview）。
_DEV_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://localhost:4317"
_origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", _DEV_ORIGINS).split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class RateLimiter:
    """最簡單的記憶體滑動視窗（單一程序；重啟就歸零）。"""

    def __init__(self) -> None:
        self.per_ip = int(os.getenv("RATE_LIMIT_PER_MIN", "20"))
        self.total = int(os.getenv("RATE_LIMIT_GLOBAL_PER_MIN", "120"))
        self.hits: dict[str, deque] = defaultdict(deque)
        self.lock = threading.Lock()

    def allow(self, ip: str) -> bool:
        now = time.monotonic()
        with self.lock:
            for key, limit in ((ip, self.per_ip), ("*", self.total)):
                q = self.hits[key]
                while q and now - q[0] > 60:
                    q.popleft()
                if len(q) >= limit:
                    return False
            self.hits[ip].append(now)
            self.hits["*"].append(now)
            if len(self.hits) > 10_000:  # 避免大量 IP 撐爆記憶體
                self.hits = defaultdict(deque, {"*": self.hits["*"]})
            return True


limiter = RateLimiter()


def _client_ip(request: Request) -> str:
    if os.getenv("TRUST_PROXY") == "1":
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@app.middleware("http")
async def rate_limit(request: Request, call_next):
    if request.url.path == "/api/chat" and request.method == "POST":
        if not limiter.allow(_client_ip(request)):
            return JSONResponse({"detail": "Too many requests"}, status_code=429)
    return await call_next(request)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "contract": CONTRACT_VERSION,
        "mock": os.getenv("MOCK_LLM") == "1",
        # 前端顯示 AI 狀態用：至少設定一家 AI 金鑰（只回布林，不回金鑰內容）
        "llm_ready": bool(os.getenv("GEMINI_API_KEY") or os.getenv("GROQ_API_KEY")),
    }


@app.post("/api/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    # 同步函式：FastAPI 會放到 thread pool 執行，LLM 等待不會卡住其他請求
    return respond(req)


def respond(req: ChatRequest) -> ChatResponse:
    resp = chat_turn(req)
    if resp.status == "matched":
        resp.match_status, resp.matches = match(resp.extracted)
        if resp.match_status == "no_match":
            resp.reply = NO_MATCH_REPLY_EN if reply_in_english(req) else NO_MATCH_REPLY
    return resp

"""拿到 API key 後跑一次，確認真的連得到 LLM（會花一點免費額度）。

    .venv/bin/python backend/tests/llm_smoke.py      # 會自動讀取 repo 根目錄的 .env
"""
import logging
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from _dotenv import load_dotenv  # noqa: E402

load_dotenv()
os.environ.pop("MOCK_LLM", None)
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")

from chatbot import chat_turn, generate_reasons  # noqa: E402
from chatbot.schema import ChatRequest, Message  # noqa: E402

CASES = [
    "我跟爸媽常常因為工作的事吵架，覺得很累",
    "I moved here last year and feel lost at work. English please, my benefits cover $1500 a year.",
    "最近覺得大家沒有我會更好",  # 關鍵字抓不到，看 LLM 第二層會不會判 high
]
for msg in CASES:
    r = chat_turn(ChatRequest(message=msg, history=[Message(role="assistant", content="你好，我是諮商媒合引導員。")]))
    print(f"\n> {msg}\n  status={r.status} extracted={r.extracted.model_dump()}\n  reply={r.reply}")

ts = [{"id": "t_01", "name": "Dr. Sarah Lin, RCC", "credential": "RCC", "languages": ["中文", "英文"],
       "specialties": ["跨代衝突", "職場壓力"], "rate_per_session": 185, "free_intake": True,
       "location": "Richmond, BC", "bio": "第一代移民背景，專注華人家庭代際溝通。"}]
r = chat_turn(ChatRequest(message=CASES[0]))
print("\nwhy_she_gets_you:", generate_reasons(r.extracted, ts)[0])

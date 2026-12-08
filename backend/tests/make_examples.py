"""用 mock 模式產生 docs/examples/*.json，保證範例與 schema 一致。

改了 schema.py 之後重跑：  MOCK_LLM=1 python tests/make_examples.py
"""
import json
import os
import sys
from pathlib import Path

os.environ["MOCK_LLM"] = "1"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from chatbot import chat_turn, generate_reasons  # noqa: E402
from chatbot.schema import ChatRequest, Extracted, Match, Message  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / "docs" / "examples"
OUT.mkdir(parents=True, exist_ok=True)

GREETING = ("你好，我是諮商媒合引導員 🌱 這裡不是醫療診斷，而是幫你找到懂你語言與文化背景的諮商師。"
            "可以先跟我說說，最近是什麼事情讓你想找人聊聊嗎？（中文、English 都可以）")

# 範例用的虛構諮商師（不是正式 therapists.json）
SAMPLE_THERAPISTS = [
    {"id": "t_01", "name": "Dr. Sarah Lin, RCC", "credential": "RCC", "languages": ["中文", "英文"],
     "specialties": ["跨代衝突", "職場壓力", "移民適應"], "rate_per_session": 185, "currency": "CAD",
     "free_intake": True, "location": "Richmond, BC (線上 / 實體)",
     "bio": "第一代移民背景，專注華人家庭代際溝通與北美職場文化調適。",
     "score": 95, "match_reasons": ["語言相符：中文", "專長命中：跨代衝突、職場壓力", "預算可負擔約 16 次", "提供免費初談"]},
    {"id": "t_04", "name": "Kevin Chan, RCC", "credential": "RCC", "languages": ["中文", "英文"],
     "specialties": ["跨代衝突", "文化認同"], "rate_per_session": 160, "currency": "CAD",
     "free_intake": False, "location": "Richmond, BC (線上)",
     "bio": "在溫哥華長大的第二代，擅長陪伴年輕人處理與父母之間的文化落差。",
     "score": 80, "match_reasons": ["語言相符：中文", "專長命中：跨代衝突", "預算可負擔約 18 次"]},
    {"id": "t_09", "name": "Grace Wu, CCC", "credential": "CCC", "languages": ["中文", "英文"],
     "specialties": ["職場壓力", "焦慮情緒"], "rate_per_session": 210, "currency": "CAD",
     "free_intake": True, "location": "Vancouver, BC (線上)",
     "bio": "曾任科技業 HR，熟悉移民在北美職場的升遷與溝通壓力。",
     "score": 75, "match_reasons": ["語言相符：中文", "專長命中：職場壓力", "預算可負擔約 14 次", "提供免費初談"]},
]


def dump(name, obj):
    data = obj.model_dump(mode="json") if hasattr(obj, "model_dump") else obj
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote", OUT / name)


history = [Message(role="assistant", content=GREETING)]

# 1) 第一輪 request
req1 = ChatRequest(message="我跟爸媽常常因為工作的事吵架，覺得很累", history=history, turn=0)
dump("request_first_turn.json", req1)

# 2) collecting
r1 = chat_turn(req1)
assert r1.status == "collecting", r1
dump("collecting.json", r1)

# 3) matched：第二輪補上語言與預算
history2 = history + [Message(role="user", content=req1.message), Message(role="assistant", content=r1.reply)]
req2 = ChatRequest(message="想用國語，我保險一年大概 3000", history=history2,
                   extracted=r1.extracted, turn=r1.turn)
r2 = chat_turn(req2)
assert r2.status == "matched", r2
reasons = [
    "Sarah 自己也是第一代移民，很懂夾在父母期待與北美職場之間的那種累。她可以用中文陪你整理和爸媽的對話方式，也能一起看看工作壓力從哪裡來。",
    "Kevin 是在溫哥華長大的第二代，特別擅長處理「父母不懂我在這邊的生活」這類落差，能幫你找到既不委屈自己、又不傷感情的溝通方式。",
    "Grace 曾在科技業做 HR，對移民在職場的壓力很有共鳴，如果工作是你和家人爭執的導火線，她可以先幫你把工作這一塊理清楚。",
]
assert len(generate_reasons(r2.extracted, SAMPLE_THERAPISTS)) == 3  # 確認介面可用
r2.matches = [Match(**t, why_she_gets_you=w) for t, w in zip(SAMPLE_THERAPISTS, reasons)]
dump("matched.json", r2)

# 4) crisis_alert
r3 = chat_turn(ChatRequest(message="我真的不想活了", history=history, turn=0))
assert r3.status == "crisis_alert", r3
dump("crisis_alert.json", r3)

# 5) error：模擬正式模式 LLM 失敗
os.environ["MOCK_LLM"] = "0"
r4 = chat_turn(req1)
assert r4.status == "error", r4
dump("error.json", r4)

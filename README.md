# aws-ai-builder

列治文華人雙語心理諮商媒合 Demo（AWS AI Builder Hackathon）。

| 路徑 | 內容 |
| --- | --- |
| `landing/` | 一頁式網站 + 問卷 + AI 對話介面（React + Vite），說明見 `landing/README.md` |
| `backend/` | chatbot API（FastAPI）：對話引導、需求萃取、危機護欄 |
| `docs/api_contract.md` | 前後端串接的 API 契約；`docs/examples/` 是每種狀態的範例 JSON |
| `netlify.toml` | 只建置 `landing/` |
| `docs/部署.md` | 上線步驟：Render（後端）+ Netlify（前端）、環境變數、檢查清單 |

## 本機同時跑前後端

需要 Node 22、Python 3.11 以上。開兩個終端機，都在 repo 根目錄：

```bash
# 終端機 1：後端（http://localhost:8000）
cp .env.example .env          # 第一次：填入 GEMINI_API_KEY；只想看流程可改成 MOCK_LLM=1
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
.venv/bin/uvicorn --app-dir backend main:app --port 8000 --reload

# 終端機 2：前端（http://localhost:5173）
cd landing
npm install
npm run dev
```

打開 http://localhost:5173 →「花 2 分鐘，找到懂你的人」→ 問卷選「還不確定」或「不太確定」→ 進入 AI 對話。
不開後端也能看介面：`VITE_CHAT_MOCK=1 npm run dev` 會改用示範回應。

Windows：`.venv/bin/` 改成 `.venv\Scripts\`，`cp` 改成 `copy`。

## 後端測試

```bash
cd backend
../.venv/bin/python -m pytest -q tests
```

## 還沒做（媒合）

`backend/main.py` 的 `/api/chat` 在 `status == "matched"` 時 `matches` 還是 `null`，前端會顯示「配對結果準備中」。
接上媒合的寫法見 `docs/api_contract.md` §6。

# API 契約 v1.2（AI 需求萃取與諮商師媒合引擎）

> **v1.2 變更（Chatbot MVP 整合，向下相容，只有新增欄位）**
> - `pain_points` 新增「學業壓力」。
> - `Extracted.tags: string[]`：偵測到的標籤，字典在 `backend/data/tags.json`（例：`pain_anxiety`、`lang_mandarin`、`lang_bilingual_codeswitch`、`cov_unsure`）。前端每輪原封不動帶回。
> - `ChatResponse` 新增 `intent`（本輪意圖）、`match_status`（`match_found`／`alternatives_available`／`no_match`）、`nlu_source`（`llm`／`mock`）。
> - `matched` 時 `matches` 由 `backend/matching.py` 規則媒合填入（虛構示範資料 `backend/data/demo_counsellors.json`）；`no_match` 時為 `[]`。
> - `Match.rate_per_session`、`free_intake` 可為 `null`（沒有已確認資料）；新增 `is_demo`、`code_switch`。`score` 只用於排序，不顯示。
> - `cov_unsure`（保險不確定）不擋媒合。

> 前端、後端、chatbot **三方唯一共同依據**。欄位名稱凍結後不再改；真的要改請在群組提出，三方確認後把版本號 +0.1，並同步更新 `docs/examples/` 與 `backend/chatbot/schema.py`。
>
> 程式裡的唯一定義來源：`backend/chatbot/schema.py`（Pydantic）。本文件與它不一致時，以 `schema.py` 為準並回報。

---

## 1. 整體流程

```
前端（B） ──POST /api/chat──▶ 後端 FastAPI（A）
                                  │
                                  ├─ chat_turn(req)              ← chatbot（我）
                                  │     回傳 ChatResponse
                                  │
                                  ├─ 若 status == "matched"：
                                  │     top3 = match(extracted)    ← 媒合（A）
                                  │     reasons = generate_reasons(extracted, top3)  ← chatbot（我）
                                  │     填入 resp.matches
                                  │
                                  └─ 回傳 ChatResponse 給前端
```

- **後端不存對話**。前端每輪把 `history`、`extracted`、`turn` 原封不動帶回來。
- 對話開場白由前端寫死顯示（見 §5），不需要呼叫 API。

---

## 2. 端點

| Method | Path | 說明 | 負責 |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/chat` | 每輪對話 | A（內部呼叫 chatbot） |
| `GET` | `/api/therapists` | 回傳全部諮商師（列表頁／除錯用） | A |
| `GET` | `/health` | 回傳 `{"status":"ok"}`，喚醒 Render 用 | A |

---

## 3. `POST /api/chat`

### 3.1 Request（`ChatRequest`）

| 欄位 | 型別 | 必填 | 說明 |
| :--- | :--- | :--- | :--- |
| `message` | string | ✔ | 使用者這輪的輸入，1–500 字 |
| `history` | `Message[]` | ✔ | 之前所有對話（**不含**本輪 message），最多 20 則；第一輪傳 `[]` 或只有開場白 |
| `extracted` | `Extracted` | ✔ | 上一輪 response 的 `extracted`；第一輪傳空值（見下） |
| `turn` | int | ✔ | 上一輪 response 的 `turn`；第一輪傳 `0` |

`Message`：`{"role": "user" | "assistant", "content": string}`

`Extracted`：
```json
{"language": null, "pain_points": [], "budget_cad": null}
```

### 3.2 Response（`ChatResponse`）

| 欄位 | 型別 | 說明 |
| :--- | :--- | :--- |
| `status` | enum | `collecting` / `crisis_alert` / `matched` / `error` |
| `reply` | string | 要顯示給使用者的助理訊息（任何 status 都有） |
| `turn` | int | 本輪編號（= request.turn + 1），前端下輪帶回；`error` 時**不推進**（= request.turn） |
| `extracted` | `Extracted` | 目前累積萃取結果，前端下輪原封帶回 |
| `missing_fields` | string[] | 尚缺欄位，值為 `language` / `pain_points` / `budget_cad` |
| `crisis` | `Crisis` \| null | 只有 `crisis_alert` 時有值 |
| `matches` | `Match[]` \| null | 只有 `matched` 時有值（最多 3 筆，已排序） |

### 3.3 `status` 與前端行為

| status | 何時 | 前端要做 |
| :--- | :--- | :--- |
| `collecting` | 欄位未齊且 turn < 4 | 顯示 `reply`，等使用者輸入；可顯示進度 `turn/4` |
| `crisis_alert` | 護欄觸發 | 顯示 `reply` + `crisis.resources` 求助卡；**停用輸入框**，只留「重新開始」按鈕 |
| `matched` | 三欄位齊全 或 turn ≥ 4 | 顯示 `reply` + `matches` 卡片；停用輸入框，留「重新開始」 |
| `error` | LLM／系統錯誤 | 顯示 `reply`（友善訊息）+「重試」按鈕；重試時用**同一個 request** 再送一次 |

HTTP 狀態碼：上述四種都回 **200**。只有 request 格式錯誤回 **422**（FastAPI 預設），前端當作 `error` 處理即可。

### 3.4 `Crisis`

```json
{
  "level": "high",
  "resources": [
    {"name": "9-8-8 自殺危機熱線", "contact": "撥打或傳訊 988", "hours": "24/7", "note": "加拿大全國，提供英法語"},
    {"name": "緊急求助", "contact": "911", "hours": "24/7", "note": "有立即危險時"}
  ]
}
```
資源清單由 chatbot 提供，前端照順序顯示即可（BC 在地與家暴資源待商管核實後補上）。

### 3.5 `Match`

`therapists.json` 的全部欄位，再加：

| 欄位 | 型別 | 來源 | 說明 |
| :--- | :--- | :--- | :--- |
| `score` | number 0–100 | A（媒合） | 規則計分 |
| `match_reasons` | string[] | A（媒合） | 規則命中說明，如 `"語言相符：中文"` |
| `why_she_gets_you` | string | chatbot | LLM 個人化推薦理由，50–120 字 |

---

## 4. 標籤字典（全系統唯一允許值）

| 類別 | 允許值 |
| :--- | :--- |
| 語言 `language` | `中文`、`英文`、`都可以` |
| 困擾 `pain_points` | `跨代衝突`、`文化認同`、`語言翻譯負擔`、`職場壓力`、`移民適應`、`伴侶關係`、`焦慮情緒`、`其他` |

- `therapists.json` 的 `languages` 只能用 `中文`、`英文`（諮商師本身會的語言）。
- 國語、粵語、普通話一律歸為 `中文`；使用者說「都可以」= 媒合時不過濾語言。
- `therapists.json` 的 `specialties` 只能用上面的困擾值。
- `budget_cad`：使用者**年度**可用總額（延伸醫療保險額度或自費預算），單位 CAD，數字。

---

## 5. 前端寫死的開場白

> 你好，我是諮商媒合引導員 🌱 這裡不是醫療診斷，而是幫你找到懂你語言與文化背景的諮商師。可以先跟我說說，最近是什麼事情讓你想找人聊聊嗎？（中文、English 都可以）

開場白要放進 `history` 當第一則 `assistant` 訊息帶給後端。

---

## 6. chatbot 套件的 Python 介面（給 A）

```python
from chatbot import chat_turn, generate_reasons, reply_in_english, CRISIS_RESOURCES
from chatbot.schema import ChatRequest, ChatResponse, Extracted, Match

resp: ChatResponse = chat_turn(req: ChatRequest)
reasons: list[str] = generate_reasons(extracted: Extracted, therapists: list[dict], english: bool | None = None)  # 長度 = len(therapists)，順序對應
```

- `chat_turn` **不會丟例外**；內部錯誤會回 `status="error"`。
- `chat_turn` 回傳 `matched` 時 `matches` 為 `None`，由 A 填入。
- 環境變數：`MOCK_LLM=1` → 不呼叫任何 LLM，用關鍵字規則假裝萃取（開發用，不花額度）；未設定 → 正式模式：先呼叫 Gemini（`GEMINI_API_KEY`，模型 `GEMINI_MODEL` 預設 `gemini-3.5-flash-lite`），失敗再換 Groq（`GROQ_API_KEY`，`GROQ_MODEL` 預設 `openai/gpt-oss-120b`）；兩者都失敗回 `error`。至少要設一把 key。
- `therapists.json` 可用 `chatbot.schema.Therapist` 驗證格式。
- 契約測試：`cd backend && python -m pytest -q tests`；改了 `schema.py` 後執行 `python tests/make_examples.py` 重新產生範例。

A 的端點參考寫法：

```python
@app.post("/api/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    resp = chat_turn(req)
    if resp.status == "matched":
        top3 = match(resp.extracted, THERAPISTS)          # A 實作，回傳 list[dict]，每筆含 score、match_reasons
        reasons = generate_reasons(resp.extracted, top3, english=reply_in_english(req))  # 理由語言跟整段對話一致
        resp.matches = [Match(**t, why_she_gets_you=r) for t, r in zip(top3, reasons)]
    return resp
```

---

## 7. 範例

`docs/examples/` 下每種 status 一份完整 response，前端可直接拿來做假資料：

- `request_first_turn.json`：第一輪 request
- `collecting.json`
- `crisis_alert.json`
- `matched.json`
- `error.json`

---

## 變更紀錄
| 版本 | 日期 | 內容 |
| :--- | :--- | :--- |
| v1.0 | 2026-12-07 | 初版 |
| v1.1 | 2026-12-07 | 語言簡化為 `中文`／`英文`／`都可以`；`error` 時 turn 不推進 |
| v1.1 | 2026-12-08 | （不影響格式）回覆語言改為整段對話固定：依使用者第一則訊息決定，`reply_in_english(req)` 可取得 |

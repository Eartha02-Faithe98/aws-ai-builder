# Netlify 單一平台部署（前端 + Netlify Functions）

前端與 AI 對話 API 都放在同一個 Netlify Project（`new-page-health`），不需要另外的後端主機。
Python FastAPI（`backend/`）保留作為本機開發、測試與參考；正式環境走 Netlify Functions。

## 架構

| 路徑 | 內容 | 程式 |
|---|---|---|
| `/`、`/chat/` | 靜態網站 | `landing/`（Vite 建置到 `landing/dist`） |
| `POST /api/chat` | 對話 API（契約 v1.2） | `landing/netlify/functions/chat.mts` |
| `GET /health` | AI 狀態（Demo Mode／AI Connected／API Error） | `landing/netlify/functions/health.mts` |

- 對話流程（標籤、意圖、媒合、推薦理由）：`landing/src/lib/chatCore.ts`、`matching.ts`，前端示範模式與 Function 共用。
- Gemini 呼叫：`landing/netlify/lib/gemini.ts`，用 REST API，不需要額外套件。
- 存取碼與限流：`landing/netlify/lib/guard.ts`。
- Prompt 和 JSON Schema 與 Python 後端共用：`backend/data/step_prompt.json`。改了 `backend/chatbot/prompts.py` 之後，執行 `python backend/export_prompts.py`。
- 危機關鍵字與 Python 後端共用：`backend/data/crisis_keywords.json`。改了 `crisis_keywords.txt` 之後，同樣執行 `python backend/export_prompts.py`。

`netlify.toml` 的相關設定（已確認）：
- `base = "landing"`
- `command = "npm run build"`
- `publish = "dist"`，也就是 `landing/dist`
- Functions 使用預設資料夾 `landing/netlify/functions`，不需要另外設定。
- `/chat`、`/chat/*` 重新導向到 `/chat/index.html`（200）。
- `/api/chat` 與 `/health` 由 Function 的 `config.path` 指定。

## 環境變數（只在伺服器端，不要用 `VITE_` 前綴）

在 Netlify → Project configuration → Environment variables 設定：

| 變數 | 說明 |
|---|---|
| `GEMINI_API_KEY` | 真實 AI 模式必填。不要寫進程式碼、`netlify.toml` 或 GitHub。 |
| `DEMO_ACCESS_CODE` | Demo 存取碼。真實 AI 模式必填；沒設定時，對話 API 一律拒絕，以免公開網址被直接消耗額度。 |
| `MOCK_LLM` | 設成 `1` 會改用示範模式：關鍵字規則回覆，不呼叫 AI。要切回真實 AI 時，刪除這個變數。 |
| `GEMINI_MODEL` | 選填，預設 `gemini-3.5-flash-lite`。 |
| `RATE_LIMIT_PER_MIN` | 選填，預設 10。這是 Function 內的第二道限流，只在同一個執行個體內計算。 |

- 若方案有提供變數範圍（Scopes），請只勾 Functions。
- 改了變數之後要重新部署，新的值才會生效。

### 使用者怎麼帶存取碼

分享這個網址：`https://<網站>/chat/?code=<存取碼>`。

- 開啟後，存取碼會存在這個分頁，網址上的 `?code=` 會自動移除。
- 沒有存取碼或存取碼錯誤時，狀態會顯示 API Error，送出訊息會被拒絕（HTTP 401）。

## 用 Netlify CLI 部署（前端 + Functions）

把網站 ZIP 拖放上傳時，不會部署 Functions，所以真實 AI 模式要用 CLI，或連接 GitHub 部署。

```bash
# 1. 安裝並登入（只要做一次）
npm install -g netlify-cli
netlify login

# 2. 在 repo 根目錄（netlify.toml 所在的位置）連結現有的 Project
cd aws-ai-builder
netlify link --name new-page-health

# 3. 環境變數：建議在 Netlify 網頁介面設定（在終端機輸入金鑰，會留在 shell 歷史紀錄）

# 4. 先部署預覽版（Draft URL）確認
netlify deploy --build

# 5. 確認沒問題後，正式部署
netlify deploy --build --prod
```

確認方式：開啟 `https://<網站>/health`（不會呼叫 AI），應該看到以下其中一種：
- 真實模式：`"mock": false, "llm_ready": true`
- 示範模式：`"mock": true`

送出對話就會呼叫 Gemini，會產生費用。

## BCACC 名錄媒合（正式站設定）

> ⚠️ **不可透過 Netlify 網頁直接上傳 ZIP 或資料夾（拖放 / Build from drop）。** 那樣建置的 Functions 不含名錄，
> `/health` 會變成 `dataset_ready:false`、`llm_ready:false`，聊天室顯示「API Error」。一律用下面的 CLI 步驟
> （或 repo 外的 `deploy-production.bat`）部署。

只有一組存取碼：`DEMO_ACCESS_CODE`。`COUNSELLOR_DATASET=bcacc_research` 時，通過存取碼的使用者直接用 18 位 BCACC 名錄媒合；
沒設定（或 `demo`）時用 6 位虛構諮商師（本機開發與測試用）。名錄 JSON 不進 Git、不進前端、不在公開靜態目錄，
只打包進 `chat` 與 `health` Function（`netlify.toml` 的 `included_files`；health 只回 `dataset_ready` 布林值）。

| 變數（Netlify 網頁設定） | 值 |
|---|---|
| `DEMO_ACCESS_CODE` | 唯一存取碼（Secret）。BCACC 模式下必填，沒設定時一律回 503（示範模式也一樣） |
| `COUNSELLOR_DATASET` | `bcacc_research` |
| `BCACC_DATA_PATH` | `private/bcacc-counsellors.json`（Function 套件內的相對路徑；本機 `netlify dev` 用絕對路徑） |

部署步驟（在 repo 根目錄）：

```bash
cd landing && npm run bcacc:stage && cd ..   # 把 repo 外的名錄複製到 landing/netlify/private/（Git 已忽略）
netlify deploy --build --dir landing/dist --functions landing/netlify/functions --prod --json
cd landing && npm run bcacc:unstage && cd ..  # 部署完刪除本機複本
```

- 沒有或錯誤的存取碼：`/api/chat` 回 401，不含任何名錄資料。
- 名錄讀不到：回 503，不會改用虛構資料。
- `/health` 回 `dataset`（`bcacc_research` 或 `demo`），只說明模式，不回任何名錄內容。
- 推薦卡片：姓名、城市與服務方式、語言、專業領域（只對應名錄原文）、媒合理由與原文依據、BCACC 原始頁面連結；
  資格標示「RCC Register 尚未個別查核」，費率、保險給付、接案狀態標示「未確認」，並附 BCACC 公開名錄資料說明。
- 停用：把 `COUNSELLOR_DATASET` 改回 `demo`，在沒有 stage 檔案的情況下重新部署（同時會從 Netlify 移除名錄）。

## 純示範（Mock）ZIP 備援

不需要 Functions，也不呼叫 AI，可以直接拖放到 Netlify 部署。

```bash
cd landing
VITE_CHAT_MOCK=1 npx vite build
```

- ZIP 內要另外放 `_redirects`、`_headers`，因為拖放部署不會讀取 `netlify.toml`。
- 對話流程、媒合、推薦卡片與分析面板都在瀏覽器裡執行。

## 測試

```bash
cd landing && npm run test:functions      # Functions：不連網，用假的 fetch 回放 Gemini 輸出
cd backend && MOCK_LLM=1 GEMINI_API_KEY= python -m pytest -q   # Python 後端
```

## 費用與安全

- 每個 IP 每分鐘最多 10 次：由 Netlify 平台的 `rateLimit` 執行（`chat.mts` 的 `config`）。本機 `netlify dev` 不會模擬這項限制。
- 每則訊息最多 500 字，history 最多 20 則，第 4 輪強制進入媒合。
- 沒有全站總量上限（需要 Enterprise 方案），費用上限靠 Gemini 預付額度：只儲值小額，用完時 Gemini 會直接拒絕（HTTP 402），網站會顯示錯誤訊息。
- 不儲存對話內容。Function log 只記錄延遲、token 數與錯誤類型。
- 危機關鍵字會直接回覆求助資源，不呼叫 AI；AI 判斷為高風險時，同樣走危機引導。

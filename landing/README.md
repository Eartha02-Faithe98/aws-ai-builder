# 新頁 NewPage Health — Landing Page

AWS AI Builder Hackathon 一頁式品牌官網。React + TypeScript + Vite，動畫使用 [Motion](https://motion.dev)。

```bash
cd landing
npm install
npm run dev       # http://localhost:5173
npm run build     # 型別檢查 + production build → dist/
npm run preview   # 預覽 production build
npm run lint
```

## 部署（Netlify）

設定在根目錄 `netlify.toml`，連結此 Repository 後即可自動建置：

| 項目 | 值 |
| --- | --- |
| Base directory | `landing` |
| Build command | `npm run build` |
| Publish directory | `landing/dist` |
| Node | 22 |

- 純靜態網站，沒有後端、環境變數或 API Key。
- 預覽版維持 Prototype 標記；`X-Robots-Tag: noindex` 避免未查證數字被搜尋引擎收錄。
- 需要乾淨版預覽時，可在 Netlify 環境變數設定 `VITE_SHOW_REVIEW_NOTES=false`。

## 結構

```
src/
├─ content/
│  ├─ zh-Hant.ts        # 所有文案（key → 文字）。原始文案逐字取自 /Copywrite
│  ├─ i18n.ts           # t(key)、lines(key)；新增語系在此註冊
│  └─ testimonials.ts   # 真實見證（目前為空，不得虛構）
├─ config/flags.ts      # Feature flags
├─ halftone/            # 原創點陣插畫引擎與插畫
├─ components/          # 文字動畫、審閱標記、Demo 流程
├─ sections/            # Nav、S1 Hero … S7 About、Closing/Footer
└─ assets/brand/        # 正式 Logo（原始 PNG + WebP）
```

## 文案

- 元件內不寫死文字，一律 `t('hero.h1')`。
- 原文中的「／」是斷行標記，由元件轉為換行。
- `zh-Hant.ts` 下半部「介面補充文案」（導覽、Demo 流程、審閱標記、頁尾緊急求助資訊）不是原始文案，上線前需團隊審閱。
- 新增簡體或英文：建立 `zh-Hans.ts`／`en.ts`（型別 `Copy`），在 `i18n.ts` 註冊。

## Feature Flags

| Flag | 預設 | 說明 |
| --- | --- | --- |
| `show_events` | `true` | S4 先來聽聽 |
| `show_testimonials` | `false` | S6 見證。取得真實、經同意的心得前保持關閉；開啟但無資料時只顯示「範本」卡 |
| `show_about_story` | `true` | S7 關於新頁（僅品牌命名由來，創辦人故事待補） |
| `show_review_notes` | `true` | 顯示「待查證／待確認／待補／上線前移除」標記；正式上線前改為 `false` |
| `show_ai_chat` | `true` | 問卷後的 AI 對話（見下方 CTA Demo Flow）；`false` = 回到純問卷示範 |

覆蓋方式：

- 建置時：`VITE_SHOW_TESTIMONIALS=true npm run build`（`VITE_SHOW_EVENTS`、`VITE_SHOW_ABOUT_STORY`、`VITE_SHOW_REVIEW_NOTES`、`VITE_SHOW_AI_CHAT`）
- 網址參數（QA／Demo）：`?flags=show_testimonials,show_events=0,show_review_notes=0`

## 上線前待辦（頁面上以橘色虛線標記）

- 場景三：華裔居民人數、比例、雙語諮商師人數 —— 需附來源。
- 場景四：保險額度與療程費用 —— 已附來源，需再核對。
- 「免費初談 30 分鐘」、「依保險額度安排」、「第一次見面就能開始」—— 費用由誰負擔待確認。
- 信任：諮商師資格審核流程待確認；訪談人數【】待實際訪談後填入。
- 場景一註記「情境為示意」—— 上線前移除並換成受訪家長真實說法。
- S6 見證、S7 創辦人故事 —— 待取得真實內容。
- 頁尾緊急求助資訊（911、9-8-8）—— 需由專業人員確認。

## CTA Demo Flow

「花 2 分鐘，找到懂你的人」開啟標示為 **DEMO** 的三步示範問卷：

- 問卷只有選項按鈕；不收集姓名、聯絡方式、病史或保單資料。
- 選擇只存在 React state，關閉即清除；問卷本身不呼叫 API、不寫入 localStorage／cookie。

### AI 對話（`show_ai_chat`）

問卷之後接 AI 對話，問卷答案先帶入，AI 只追問缺的資料：

- 問卷選了「還不確定」或「不太確定」→ 送出後直接進入 AI 對話。
- 都有明確答案 → 原本的示範結束畫面，多一個「想多說一點？跟 AI 聊聊」按鈕。
- 對話會送到後端（`backend/`，API 見 `docs/api_contract.md`），畫面上另有一段隱私說明（`chat.disclaimer`）。
- 狀態：`collecting` 繼續問；`matched` 顯示推薦（媒合完成前顯示「配對結果準備中」）；`crisis_alert` 顯示 988／911 並停止輸入；`error` 顯示重試。

| 檔案 | 內容 |
| --- | --- |
| `src/components/ChatPanel.tsx` | 對話介面 |
| `src/lib/chatApi.ts` | API 型別與呼叫；沒有後端時的示範回應 |
| `src/lib/answerMapping.ts` | 問卷選項 → chatbot 欄位的對照表（分類改版只改這裡） |

連線方式：

| 情境 | 行為 |
| --- | --- |
| `npm run dev` | 呼叫 `/api/chat`，由 `vite.config.ts` 轉給本機後端 `http://localhost:8000`（`BACKEND_URL` 可改） |
| `npm run build` 沒設 `VITE_API_URL` | 呼叫同網域的 `/api/chat`（Netlify Functions，見 docs/Netlify部署.md） |
| `npm run build` 有設 `VITE_API_URL` | 呼叫該網址的後端 |
| 任何情境設 `VITE_CHAT_MOCK=1` | 強制使用示範回應，不連線（純靜態 ZIP 部署用這個） |

## 設計

- Warm Human-Centered Editorial：米白紙感背景、Logo 深藍 `#0B2D4A`／暖橘 `#E8742F`。
- 標題 Noto Serif TC（自行託管，依 unicode-range 分片載入），數字 Fraunces，內文使用系統繁中無襯線字。
- 點陣插畫以 Canvas 程式繪製（`src/halftone`），不使用外部圖片素材；出場擴散、待機呼吸、Hero 滑鼠互動。
- 捲動敘事：場景區左側插畫固定、依閱讀段落切換；標題逐行升起、Hero 逐字淡入、數字計數、步驟連線隨捲動繪出。
- 支援 `prefers-reduced-motion`：動畫關閉，內容立即可見。

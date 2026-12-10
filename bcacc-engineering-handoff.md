# New Page BCACC 諮商師名冊交接

供工程師支援搜尋原型與團隊訪談規劃。2026-12-10 擷取使用者指定的 18 筆 BCACC 公開檔案。資料位於 `bcacc-counsellors.json`，UTF-8，版本 `1.0`。

## 這批資料的範圍

- 18 筆列有國語，17 筆列有英語，5 筆列有粵語。語言依檔案顯示，未推定族裔或中英交替服務。
- 3 筆列有 Richmond 地點。David Daoquan Zhang 與 Sze-Oi Lau 同時列有面談。Jun Zhong 列有視訊與電話。
- 親子／家庭／兒少 15 筆、移民／跨文化 12 筆、伴侶／關係 14 筆、焦慮／憂鬱／壓力 18 筆、創傷／哀傷 14 筆。每人可有多個分類。這些是本批樣本的結果。
- RCC 是 BCACC 名錄的資格類型。目前 18 筆均未在 RCC Register 個別覆核，接案、費率與保險給付未確認。 [BCACC RCC Register](https://bcacc.ca/search-our-member-register/)

## 欄位與前端行為

| 欄位 | 用法 |
|---|---|
| `id`, `display_name`, `practice_name` | 用來源 slug 去重，顯示原頁姓名。執業名稱缺值時為 `null`。 |
| `directory_designation`, `rcc_number_listed`, `rcc_register_verification` | 保留名錄類型、擷取到的 RCC 編號與查核狀態。 `not_checked` 時介面不顯示已驗證徽章。 |
| `listed_languages`, `office_cities`, `session_styles` | 可多選篩選。城市與服務形式各自呈現。若多人有相同城市，仍分別保留。 |
| `source_location_labels` | 原頁位置標籤。`Online` 和 `Telephone` 留在此欄，城市篩選排除這兩個值。 |
| `areas_of_practice`, `modalities` | 來源列出的專長和治療方法，保留原英文。 |
| `category_evidence` | 依專長欄關鍵字做多標籤分類，值是觸發分類的原文，供人工覆核。 |
| `availability_labels`, `accepting_new_clients` | 原頁可擷取的狀態標籤和已確認的接案狀態。未知時用 `null`，介面顯示「請向本人確認」。 |
| `professional_websites`, `source_url`, `retrieved_on` | 業務網站、來源檔案及擷取日。空陣列表示來源沒有相應資料可擷取。 |
| `publication_status` | 現為 `research_only`，供內部審查。公開媒合與預約前，由產品團隊確認刊載、參與意願與服務資訊。 |

**搜尋範例**　「Richmond、國語、面談」以三個欄位同時符合為條件，可回傳 2 筆。因原頁是分開列城市與形式，介面仍需提醒使用者向諮商師確認具體面談地點。對外 Demo 可沿用虛構資料。

## 18 筆名錄

| 諮商師及來源 | 地點 | 語言 | 方式 | 新頁關聯主題 |
|---|---|---|---|---|
| [David Daoquan Zhang](https://bcacc.ca/counsellors/david-daoquan-zhang/) | Richmond | 英語、國語 | 視訊、面談 | 親子／家庭／兒少、伴侶／關係 |
| [Jun Zhong](https://bcacc.ca/counsellors/jun-zhong/) | Richmond、Vancouver | 英語、國語 | 視訊、電話 | 移民／跨文化、伴侶／關係 |
| [Sze-Oi Lau](https://bcacc.ca/counsellors/sze-oi-lau/) | Richmond | 英語、國語 | 視訊、電話、面談 | 親子／家庭／兒少、移民／跨文化、伴侶／關係 |
| [Aien (Cathy) Feng](https://bcacc.ca/counsellors/aien-cathy-feng/) | Vancouver | 粵語、英語、國語 | 視訊、電話 | 親子／家庭／兒少、移民／跨文化、伴侶／關係 |
| [Christina Chen](https://bcacc.ca/counsellors/christina-chen/) | Vancouver | 英語、國語 | 視訊、面談 | 親子／家庭／兒少、移民／跨文化、伴侶／關係 |
| [Jennifer Lei King](https://bcacc.ca/counsellors/jennifer-lei-king/) | Victoria | 英語、國語 | 視訊、面談 | 親子／家庭／兒少、移民／跨文化 |
| [Jessy Lok](https://bcacc.ca/counsellors/jessy-lok/) | Vancouver | 粵語、英語、國語 | 視訊、電話、面談 | 親子／家庭／兒少、伴侶／關係 |
| [Jianbin (Mars) Qiu](https://bcacc.ca/counsellors/jianbin-mars-qiu/) | Vancouver | 粵語、英語、國語 | 視訊、面談 | 親子／家庭／兒少、移民／跨文化、伴侶／關係 |
| [Jing Zhang](https://bcacc.ca/counsellors/jing-zhang/) | Vancouver、Surrey | 英語、國語 | 視訊、電話、面談 | 親子／家庭／兒少 |
| [Jingyuan Zhang](https://bcacc.ca/counsellors/jingyuan-zhang/) | Vancouver | 英語、國語 | 視訊、電話、面談 | 親子／家庭／兒少、移民／跨文化、伴侶／關係 |
| [Kai-Lin Yang](https://bcacc.ca/counsellors/kai-lin-yang/) | Burnaby | 英語、國語 | 視訊、電話 | 移民／跨文化、伴侶／關係 |
| [Rachel Miao](https://bcacc.ca/counsellors/rachel-miao/) | Vancouver | 英語、國語 | 視訊、面談 | 伴侶／關係 |
| [Shennan Li](https://bcacc.ca/counsellors/shennan-li/) | Victoria、Vancouver | 英語、國語 | 視訊、電話、面談 | 親子／家庭／兒少、伴侶／關係 |
| [Wan Yi Huang](https://bcacc.ca/counsellors/wan-yi-huang/) | Port Coquitlam | 英語、國語 | 視訊、面談 | 親子／家庭／兒少、移民／跨文化 |
| [Xinyi Wang](https://bcacc.ca/counsellors/xinyi-wang/) | Vancouver | 英語、國語 | 視訊、面談 | 親子／家庭／兒少、移民／跨文化、伴侶／關係 |
| [Ying Fung (Alvina) Lui](https://bcacc.ca/counsellors/ying-fung-alvina-lui/) | Coquitlam、Burnaby | 粵語、英語、國語 | 視訊、電話、面談 | 親子／家庭／兒少、伴侶／關係 |
| [Yue Chang](https://bcacc.ca/counsellors/yue-chang/) | 未列城市 | 國語 | 視訊、電話 | 親子／家庭／兒少、移民／跨文化、伴侶／關係 |
| [Zhanhong (Viola) Su](https://bcacc.ca/counsellors/zhanhong-viola-su/) | 未列城市 | 粵語、英語、國語 | 視訊、電話 | 親子／家庭／兒少、移民／跨文化 |

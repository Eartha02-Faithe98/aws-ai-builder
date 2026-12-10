/**
 * 新頁 NewPage Health — 繁體中文文案（zh-Hant）
 *
 * 規則：
 * 1. 所有畫面文字以 key 取用（例如 t('hero.h1')），元件內不寫死文案。
 * 2. 「原始文案」區塊逐字取自 /Copywrite（S1～S7），請勿在程式中改寫；
 *    「／」為原文的斷行標記，由元件轉為換行。
 * 3. 「介面補充文案」為網站運作所需（導覽、Demo 流程、審閱標記、頁尾），
 *    非原始文案，上線前需由團隊審閱。
 * 4. 新增語系（zh-Hans、en）時，建立同結構的檔案並滿足 Copy 型別即可。
 */
export const zhHant = {
  /* ───────────── 原始文案：S1 Hero ───────────── */
  'hero.h1': '搬來之後，／你有多久沒好好說過一句心裡話了？',
  'hero.h2': '在這裡，話說一半，就被懂。',
  'hero.sub':
    '新頁 NewPage Health，為華人移民家庭配對真正聽得懂你的雙語諮商師。依你的保險額度安排療程，第一次見面就能開始。',
  'hero.cta': '花 2 分鐘，找到懂你的人',
  'hero.cta2': '看看怎麼運作 ↓',
  'hero.micro': '免費初談 30 分鐘・國語／粵語／中英夾雜',

  /* ───────────── 原始文案：S2 四個場景 ───────────── */
  'scenes.section': '四個場景',

  'scenes.1.index': '場景一',
  'scenes.1.label': '晚上十點',
  'scenes.1.title': '孩子的房門關著，／你站在門外，不知道要不要敲',
  'scenes.1.subtitle': '你想說的是「我擔心你」，講出口卻變成「你到底在想什麼」',
  'scenes.1.body':
    '你講中文，他回英文。你說「我是為你好」，他聽成「你又要管我」。你不是不懂孩子，只是你們被帶大的地方不一樣。',
  'scenes.1.conclusion': '這不是誰錯了，是兩代人都在學著適應同一個新地方。',
  'scenes.1.note': '情境為示意，訪談完成後換成受訪家長的真實說法。',

  'scenes.2.index': '場景二',
  'scenes.2.label': '朋友問你「最近好嗎」',
  'scenes.2.title': '你說「還好啦」，／然後把話吞回去',
  'scenes.2.subtitle': '以前，你是帶團隊的主管、教書的老師、有人脈的家長',
  'scenes.2.body':
    '現在履歷要重寫，英文要重練，連買菜結帳都要想一下怎麼說。沒人看得出來你一個人撐了多久，因為你從來沒說過。',
  'scenes.2.conclusion': '那種「從頭來過」的累，不用先解釋，我們的諮商師懂。',

  'scenes.3.index': '場景三',
  'scenes.3.label': '深夜搜尋',
  'scenes.3.title': '打了「Richmond 中文心理諮商」，／跳出一長串名單',
  'scenes.3.stat': 'Richmond 有 113,065 位華裔居民，占 54.3%',
  'scenes.3.body':
    '國語、粵語都能談的諮商師，大約有 20 到 35 位，各自開業，各有一頁簡介。你一頁一頁點開，每份看起來都差不多。誰真的聽得懂你？只能先約了再說。',
  'scenes.3.conclusion': '找對人，不該是你一個人的功課。',

  'scenes.4.index': '場景四',
  'scenes.4.label': '第三次諮商',
  'scenes.4.title': '剛談到重點，／保險額度用完了',
  'scenes.4.stat':
    '多數 BC 雇主保險，心理諮商一年給 $500 到 $3,000。一段完整的療程，大約要 $3,500 到 $4,000。',
  'scenes.4.body': '多出來的部分，要自己付，或者就停在這裡。',
  'scenes.4.conclusion':
    '所以我們把療程設計成 4 到 6 次，每一次都有明確的方向。我們也會陪你看保險怎麼報銷，不讓額度白白浪費。',
  'scenes.4.source':
    'Venturous Counselling，〈Extended Health Benefits for Counselling in BC〉，2025。',

  /* ───────────── 原始文案：S3 怎麼運作 ───────────── */
  'how.section': '怎麼運作',
  'how.title': '你只要說說自己的狀況，／找人的事交給我們',
  'how.step1': '花 2 分鐘填問卷。最近困擾你的是什麼、習慣說哪種語言、保險大概怎麼安排。',
  'how.step2':
    '我們幫你配對。看你的處境和成長背景，挑出最適合的雙語諮商師，不用再自己翻名單。',
  'how.step3': '先聊 30 分鐘，免費。覺得合就繼續，覺得不合也沒關係。',
  'how.conclusion': '沒有合適的人，你不需要簽任何東西。',

  /* ───────────── 原始文案：S4 先來聽聽（show_events） ───────────── */
  'events.section': '先來聽聽',
  'events.title': '有些話，／先聽別人怎麼說，就比較說得出口',
  'events.card1.title': '親子講座・心理衛教工作坊',
  'events.card1.body':
    '聊移民之後的壓力、孩子和父母之間說不通的地方。不用預約諮商，也不用開口講自己的事，在旁邊聽就好。',
  'events.card2.title': '中文衛教文章',
  'events.card2.body': '用熟悉的語言，看懂自己的狀況，也看懂保險怎麼用。',
  'events.card3.title': '保險怎麼報，我們一起看',
  'events.card3.body': 'RCC、CCC 是什麼資格、單據怎麼留、年底前要做什麼，我們幫你整理好。',

  /* ───────────── 原始文案：S5 信任 ───────────── */
  'trust.section': '信任',
  'trust.title': '你看到的每一件事，／都是真的',
  'trust.item1': '每位諮商師的資格（RCC／CCC）都先審核，標示清楚。',
  'trust.item2': '推薦與心得，來自真正用過的人。我們不請沒用過的網紅代言。',
  'trust.item3': '我們還在聽，已經訪談【】位諮商師、【】位家長，每一份意見都會改進服務。',

  /* ───────────── 原始文案：S6 見證（show_testimonials） ───────────── */
  'testimonials.section': '見證',
  'testimonials.title': '他們這樣說',
  'testimonials.template': '「【真實心得】」——【姓名縮寫／身分】',
  'testimonials.rule': '只放取得同意的內容。',

  /* ───────────── 原始文案：S7 關於新頁（show_about_story） ───────────── */
  'about.section': '關於新頁',
  'about.title': '為什麼叫「新頁」',
  'about.body': '來到一個新的地方，是人生翻開新的一頁。這一頁，由一個懂你的人陪你一起開始。',
  'about.pending': '創辦人故事一到兩段；初談 30 分鐘由誰負擔；諮商費用由誰決定、怎麼算。',

  /* ═════════════ 介面補充文案（非原始文案，上線前需審閱） ═════════════ */
  'meta.brand': '新頁 NewPage Health',
  'meta.brandZh': '新頁',
  'meta.brandEn': 'NewPage Health',
  'nav.scenes': '四個場景',
  'nav.how': '怎麼運作',
  'nav.events': '先來聽聽',
  'nav.trust': '信任',
  'nav.about': '關於新頁',
  'nav.cta': '開始配對',
  'nav.home': '回到頁首',

  'showcase.title': '你可能也經歷過這些時刻',
  'showcase.prev': '上一個場景',
  'showcase.next': '下一個場景',
  'showcase.tabs': '選擇場景',
  'scene1.photoTag': '聊聊心事',
  'a11y.scene1Photo': '插畫：女兒與母親坐在小圓桌兩側聊天，背景是溫暖的夕陽與山景',
  'a11y.heroArt': '點陣插畫：兩隻手緩緩靠近，指尖之間有一點暖光',
  'a11y.scene1Art': '點陣插畫：深夜關著的房門，門縫透出光',
  'a11y.scene2Art': '點陣插畫：一個人把話吞回去，對話框逐漸淡去',
  'a11y.scene3Art': '點陣插畫：手機上一長串的諮商師名單',
  'a11y.scene4Art': '點陣插畫：保險額度用完，療程停在第三次',
  'a11y.aboutArt': '點陣插畫：一本正在翻開新一頁的書',
  'a11y.close': '關閉',

  'review.badge': '審閱模式',
  'review.badgeHint': '橘色虛線標記為上線前需查證或補齊的內容，可用 ?flags=show_review_notes=0 隱藏。',
  'review.verify': '待查證',
  'review.confirm': '待確認',
  'review.fill': '待補',
  'review.remove': '上線前移除',
  'review.heroFree': '「免費初談」「依保險額度安排」「第一次見面就能開始」為服務承諾，費用由誰負擔尚未確認。',
  'review.scene3': '居民人數、比例與諮商師人數尚未附來源。',
  'review.scene4': '已附來源，數字與年度上線前需再次核對。',
  'review.howFree': '免費初談的負擔方式尚未確認。',
  'review.trust1': '資格審核流程上線前需確認。',
  'review.trust3': '訪談人數待實際訪談完成後填入，不得預估。',
  'review.events': '活動、文章與報銷整理服務的形式與時程尚未確認。',
  'review.about': '待補內容：',
  'review.emergency': '緊急求助資訊為介面補充，上線前需由專業人員確認。',

  'demo.tag': 'DEMO 示範流程',
  'demo.disclaimer': '這是示範流程：你的選擇只留在這個畫面上，不會被儲存或傳送，也不需要填寫任何個人資料。',
  'demo.stepOf': '步驟',
  'demo.q1': '最近，你比較想聊哪一類的事？',
  'demo.q1.o1': '和孩子或家人之間的溝通',
  'demo.q1.o2': '搬來之後的適應與壓力',
  'demo.q1.o3': '工作、身分的轉換',
  'demo.q1.o4': '還不確定，想先了解看看',
  'demo.q2': '你習慣用哪種語言聊？',
  'demo.q2.o1': '國語',
  'demo.q2.o2': '粵語',
  'demo.q2.o3': '中英夾雜',
  'demo.q2.o4': 'English',
  'demo.q3': '保險大概怎麼安排？',
  'demo.q3.o1': '有雇主保險',
  'demo.q3.o2': '不太確定',
  'demo.q3.o3': '沒有保險，打算自費',
  'demo.next': '下一步',
  'demo.back': '上一步',
  'demo.submit': '看看示範配對結果',
  'demo.matching': '正在示範配對流程…',
  'demo.doneTitle': '示範流程到這裡結束',
  'demo.doneBody':
    '正式上線後，這一步會由團隊依你的回答配對雙語諮商師，並安排初談。目前沒有任何資料被送出。',
  'demo.summary': '你剛才選了：',
  'demo.restart': '重新試一次',
  'demo.close': '回到網站',

  /* AI 對話（B 方案）：介面補充文案，上線前需由團隊審閱 */
  'chat.open': '想多說一點？跟 AI 聊聊',
  'chat.title': '跟 AI 聊聊',
  'chat.back': '上一頁',
  'chat.disclaimer':
    'AI 對話示範：你輸入的文字會經過新頁的伺服器，傳送至第三方 AI 服務 Google Gemini 產生回覆，並依 Google Gemini API 的服務條款處理；新頁平台不主動保存對話內容。AI 不是諮商師，不提供診斷。請勿輸入姓名、聯絡方式、病史等個人敏感資訊。',
  'chat.mockNotice': '目前沒有連線 AI 服務，以下是示範回覆。',
  'chat.opener': '謝謝你剛才的回答，我已經記下來了。',
  'chat.ask.pain_points': '想先聽聽你最近最困擾的是什麼？例如家人之間的溝通、搬來後的適應、工作壓力，用你自己的話說就好。',
  'chat.ask.language': '你比較希望用哪種語言跟諮商師聊呢？',
  'chat.ask.budget_cad':
    '想了解一下，你有延伸醫療保險（Extended Health）嗎？一年大概可以用多少（CAD）？自費的話大概預算多少也可以；不確定的話直接說「不確定」就好。',
  'chat.ask.more': '還有什麼想讓我知道、可以幫助配對的嗎？',
  'chat.placeholder': '輸入你想說的…（Enter 送出，Shift + Enter 換行）',
  'chat.inputLabel': '輸入訊息',
  'chat.send': '送出',
  'chat.thinking': '正在想怎麼回覆你…',
  'chat.slow': '回覆比較慢，請再稍等一下…',
  'chat.netError':
    '連線好像出了點問題，請按「重試」。如果你現在需要立即幫助，請撥打或傳訊 988；有立即危險請撥 911。',
  'chat.retry': '重試',
  'chat.access.label': 'Demo 存取碼',
  'chat.access.hint': '請輸入團隊提供的存取碼。',
  'chat.access.wrong': '存取碼不正確，請再確認一次。',
  'chat.access.expired': '存取碼不正確或已失效。請按「重新開始」，重新輸入存取碼後再試一次。',
  'chat.crisisTitle': '你現在的安全最重要，請聯絡：',
  'chat.res988.name': '9-8-8 自殺危機熱線',
  'chat.res988.contact': '撥打或傳訊 988',
  'chat.res988.note': '加拿大全國，提供英法語',
  'chat.res911.name': '緊急求助',
  'chat.res911.note': '有立即危險時',
  'chat.noMatch': '目前的示範資料裡沒有符合你語言需求的諮商師。可以按「重新開始」換個條件試試。',
  'chat.noMatchReply': '謝謝你願意分享這些。目前的示範資料裡沒有符合你語言需求的諮商師，可以按「重新開始」換個條件試試。',
  'chat.alternatives': '沒有人的專長和你的困擾直接符合，以下是語言符合、可以在初談時再確認的人選。',
  'chat.demoBadge': '示範資料',
  'chat.demoDataNote': '以上皆為虛構的示範資料，不是真實諮商師，也無法預約；資格、費用與服務方式都以正式上線後的資料為準。',
  'chat.card.languages': '語言',
  'chat.card.codeSwitch': '可中英夾雜',
  'chat.card.specialties': '專業領域',
  'chat.card.fee': '費用',
  'chat.card.feeUnknown': '尚無已確認資料，初談時確認',
  'chat.card.reasons': '推薦理由',
  'chat.researchBadge': 'BCACC 研究資料',
  'chat.card.location': '地點／服務方式',
  'chat.card.credential': '資格',
  'chat.card.unconfirmed': '費率、保險給付、接案狀態：未確認，請向諮商師本人確認',
  'chat.card.source': 'BCACC 原始名錄頁面',
  'chat.researchNote':
    'BCACC 公開名錄資料，僅供內部研究及展示，非正式合作或預約服務。資格（RCC Register）尚未個別查核；費率、保險給付與接案狀態皆未確認。',
  'chat.consent.title': '開始之前，請先確認',
  'chat.consent.body':
    'AI 不是心理諮商師，不提供診斷或治療。你輸入的文字會經過新頁的伺服器，傳送至第三方 AI 服務 Google Gemini 產生回覆，並依 Google Gemini API 的服務條款處理；新頁平台不主動保存對話內容。目前推薦的諮商師皆為虛構的示範資料。示範期間請只使用虛構情境，勿輸入姓名、聯絡方式、病史或自己真實的心理健康狀況等個人敏感資訊。',
  'chat.consent.bodyMock':
    'AI 不是心理諮商師，不提供診斷或治療。目前是示範模式，回覆由預先寫好的規則產生，對話不會傳送至任何 AI 服務。目前推薦的諮商師皆為虛構的示範資料。示範期間請只使用虛構情境，勿輸入姓名、聯絡方式、病史或自己真實的心理健康狀況等個人敏感資訊。',
  'chat.consent.bodyResearch':
    'AI 不是心理諮商師，不提供診斷或治療。這是內部授權展示：推薦結果來自 BCACC 公開名錄資料，僅供內部研究及展示，非正式合作或預約服務；資格尚未個別查核，費率、保險給付與接案狀態皆未確認。你輸入的文字會經過新頁的伺服器，傳送至第三方 AI 服務 Google Gemini 產生回覆，並依 Google Gemini API 的服務條款處理；新頁平台不主動保存對話內容。請只使用虛構情境，勿輸入姓名、聯絡方式、病史或自己真實的心理健康狀況等個人敏感資訊。',
  'chat.consent.bodyResearchMock':
    'AI 不是心理諮商師，不提供診斷或治療。這是內部授權展示：推薦結果來自 BCACC 公開名錄資料，僅供內部研究及展示，非正式合作或預約服務；資格尚未個別查核，費率、保險給付與接案狀態皆未確認。目前是示範模式，回覆由預先寫好的規則產生，對話不會傳送至任何 AI 服務。請只使用虛構情境，勿輸入姓名、聯絡方式、病史或自己真實的心理健康狀況等個人敏感資訊。',
  'chat.consent.agree': '我了解 AI 不是諮商師，也了解上面的資料傳送方式，同意開始示範對話。',
  'chat.consent.start': '同意並開始',
  'chat.mode.checking': '確認中',
  'chat.mode.checking.desc': '正在確認 AI 服務連線…',
  'chat.mode.demo': 'Demo Mode',
  'chat.mode.demo.desc': '規則式模擬回覆，未呼叫 AI',
  'chat.mode.ai': 'AI Connected',
  'chat.mode.ai.desc': 'Google Gemini 即時對話',
  'chat.mode.error': 'API Error',
  'chat.mode.error.desc': 'AI 服務暫時無法連線，請稍後再試',
  'chat.fab': '問問 AI 助手',
  'chat.fabLabel': '開啟新頁 AI 助手（另開對話頁）',
  'chat.page.docTitle': '新頁 AI 助手｜新頁 NewPage Health',
  'chat.page.title': '新頁 AI 助手',
  'chat.page.home': '返回首頁',
  'chat.page.restart': '重新開始',
  'chat.page.welcomeTitle': '今天想聊些什麼？',
  'chat.page.welcomeBody': '用你習慣的方式說說最近的狀況，我會幫你整理需求，從示範資料裡找出可能適合的雙語諮商師。',
  'chat.page.promptsLabel': '快速提問',
  'chat.page.prompt1': '最近作業寫不完，壓力好大',
  'chat.page.prompt2': '我想找會說國語的諮商師',
  'chat.page.prompt3': '我跟爸媽常常吵架，不知道怎麼溝通',
  'chat.page.prompt4': '我不確定保險能不能給付諮商',
  'chat.page.placeholder': '說說你最近的狀況…',
  'chat.page.footnote': 'AI 不是諮商師，不提供診斷。有立即危險請撥 911；需要情緒支持可撥打或傳訊 988。',
  'chat.analysis.title': 'AI 分析（Demo）',
  'chat.analysis.intent': '意圖 Intent',
  'chat.analysis.tags': '偵測標籤 Tags',
  'chat.analysis.language': '語言 Language',
  'chat.analysis.painPoints': '困擾 Pain points',
  'chat.analysis.budget': '預算／保險 Coverage',
  'chat.analysis.status': '配對狀態 Status',
  'chat.analysis.source': '分析來源',
  'chat.analysis.reasons': '配對理由 Reasons',
  'chat.analysis.unknown': '尚未得知',
  'chat.analysis.byAi': 'AI',
  'chat.analysis.byRule': '規則',
  'chat.intent.share_concern': '分享困擾（share_concern）',
  'chat.intent.language_preference': '語言偏好（language_preference）',
  'chat.intent.coverage_info': '保險／預算資訊（coverage_info）',
  'chat.intent.crisis_support': '危機求助（crisis_support）',
  'chat.intent.other': '其他（other）',
  'chat.matchStatus.collecting': '蒐集中（collecting）',
  'chat.matchStatus.crisis_alert': '危機引導（crisis_alert）',
  'chat.matchStatus.error': '錯誤（error）',
  'chat.matchStatus.matched': '已配對（matched）',
  'chat.matchStatus.match_found': '找到符合的人選（match_found）',
  'chat.matchStatus.alternatives_available': '只有替代人選（alternatives_available）',
  'chat.matchStatus.no_match': '沒有符合的人選（no_match）',
  'chat.source.llm': 'Google Gemini；標「規則」的標籤是關鍵字補標',
  'chat.source.mock': '示範模式：關鍵字規則（未呼叫 AI）',
  'chat.source.none': '—',
  'chat.perSession': '每次',
  'chat.freeIntake': '免費初談',
  'chat.restart': '重新開始',
  'chat.mock.matched': '謝謝你願意分享這些，我依你的回答從示範資料裡找了幾位可能適合的諮商師，可以看看下面的介紹。',
  'chat.mock.crisis':
    '謝謝你願意說出來，聽起來你現在承受很多。你的安全最重要，請現在就聯絡下面的求助資源，他們 24 小時都有人可以陪你。',

  'footer.tagline': '在這裡，話說一半，就被懂。',
  'footer.emergency':
    '如果你或身邊的人有立即的危險，請撥打 911。需要情緒支持，可撥打或傳訊 9-8-8（加拿大自殺危機求助專線）。',
  // PM 已確認（D-02）：同一份文案用在 AI 模式與純示範（Mock）部署，所以兩種情況都說明
  'footer.demo':
    '本網站為 AWS AI Builder Hackathon 示範版本，不是正式的心理健康服務；推薦的諮商師皆為虛構的示範資料。問卷不會收集或傳送個人資料。AI 助手連線時，你輸入的文字會傳送至第三方 AI 服務 Google Gemini 產生回覆，並依 Google Gemini API 的服務條款處理；示範模式則不會傳送至任何 AI 服務。新頁平台不主動保存對話內容，請勿輸入個人敏感資訊。',
  'footer.copyright': '© 2026 新頁 NewPage Health',
} as const

export type CopyKey = keyof typeof zhHant
export type Copy = Record<CopyKey, string>

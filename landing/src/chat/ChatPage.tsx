import { useRef, useState } from 'react'
import mark from '../assets/brand/newpage-mark-sm.webp'
import { ChatPanel } from '../components/ChatPanel'
import { t } from '../content/i18n'
import { newStandaloneChat, type ChatState } from '../lib/chatSession'

/**
 * /chat：獨立全頁的新頁 AI 助手（版面參考 ChatGPT 類介面：上方細標題列、置中訊息欄、底部固定輸入框）。
 * 對話、同意、危機引導、媒合與分析面板全部沿用 ChatPanel；這裡只負責頁面外框與獨立 Session。
 * Session 只在記憶體：重新整理或按「重新開始」就清除，不寫 localStorage／cookie。
 */
const PROMPTS = [t('chat.page.prompt1'), t('chat.page.prompt2'), t('chat.page.prompt3'), t('chat.page.prompt4')]

export function ChatPage() {
  const [chat, setChat] = useState<ChatState | null>(() => newStandaloneChat())
  const headingRef = useRef<HTMLHeadingElement>(null)
  const current = chat ?? newStandaloneChat()

  // 重新開始：開新的一段（同意已經給過，不再重問）
  const restart = () => setChat((c) => ({ ...newStandaloneChat(), consented: c?.consented ?? false }))
  const goHome = () => window.location.assign('/')

  const welcome = (
    <div className="chat-welcome">
      <img src={mark} alt="" width={72} height={57} />
      <h2 className="chat-welcome-title">{t('chat.page.welcomeTitle')}</h2>
      <p>{t('chat.page.welcomeBody')}</p>
    </div>
  )

  return (
    <div className="chat-app">
      <header className="chat-topbar">
        <a href="/" className="chat-topbar-btn" aria-label={t('chat.page.home')}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="chat-topbar-label">{t('chat.page.home')}</span>
        </a>
        <h1 className="chat-topbar-title">
          <img src={mark} alt="" width={30} height={24} />
          {t('chat.page.title')}
        </h1>
        <button type="button" className="chat-topbar-btn" onClick={restart} aria-label={t('chat.page.restart')}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="chat-topbar-label">{t('chat.page.restart')}</span>
        </button>
      </header>

      <main className="chat-main">
        <ChatPanel
          key={current.id}
          variant="page"
          chat={current}
          setChat={setChat}
          headingRef={headingRef}
          onBack={goHome}
          onRestart={restart}
          welcome={welcome}
          prompts={PROMPTS}
        />
      </main>
    </div>
  )
}

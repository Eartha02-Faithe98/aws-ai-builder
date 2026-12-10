import { t } from '../content/i18n'

/** 首頁右下角：開啟 /chat 獨立 AI 助手。一般連結（不是彈窗），可另開分頁、可直接分享網址。 */
export function ChatLauncher() {
  return (
    <a href="/chat/" className="chat-fab" aria-label={t('chat.fabLabel')}>
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="8.5" cy="11" r="1.1" fill="currentColor" />
        <circle cx="12" cy="11" r="1.1" fill="currentColor" />
        <circle cx="15.5" cy="11" r="1.1" fill="currentColor" />
      </svg>
      <span className="chat-fab-label">{t('chat.fab')}</span>
    </a>
  )
}

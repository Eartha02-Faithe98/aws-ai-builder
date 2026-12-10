import { useEffect, useRef, useState, type Dispatch, type FormEvent, type KeyboardEvent, type Ref, type SetStateAction } from 'react'
import { t } from '../content/i18n'
import { ChatNetworkError, MAX_MESSAGE_LENGTH, isMockMode, sendChat, warmUp, type ChatResponse } from '../lib/chatApi'
import type { ChatState } from '../lib/chatSession'

/**
 * AI 對話（B 方案）：接在 3 題問卷之後，問卷答案先帶入，AI 只追問缺的資料。
 *
 * - 對話狀態由外層（DemoFlowProvider）保存：關閉對話框再打開會接著聊；
 *   只在記憶體中，不寫 localStorage／cookie。
 * - 後端是無狀態的：每輪由前端帶回 history、extracted、turn（docs/api_contract.md）。
 */
interface Props {
  chat: ChatState
  setChat: Dispatch<SetStateAction<ChatState | null>>
  headingRef: Ref<HTMLHeadingElement>
  onBack: () => void
  onRestart: () => void
}

const SLOW_MS = 10_000
const fmtCad = (n: number) => `$${Math.round(n)} CAD`

function applyResponse(c: ChatState, text: string, res: ChatResponse): ChatState {
  const bubbles = [...c.bubbles, { role: 'assistant' as const, content: res.reply, isError: res.status === 'error' }]
  if (res.status === 'error') {
    // 契約：error 不推進 turn；這一輪不寫進 history，按「重試」會重送同一句
    return { ...c, bubbles, status: 'error', failed: text, pending: false }
  }
  return {
    ...c,
    bubbles,
    status: res.status,
    failed: null,
    pending: false,
    history: [...c.history, { role: 'user', content: text }, { role: 'assistant', content: res.reply }],
    extracted: res.extracted,
    turn: res.turn,
    crisis: res.crisis?.resources ?? null,
    matches: res.matches,
  }
}

export function ChatPanel({ chat, setChat, headingRef, onBack, onRestart }: Props) {
  const [slow, setSlow] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const refocus = useRef(false)
  const { pending, status, bubbles, draft } = chat

  useEffect(() => warmUp(), [])

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' })
  }, [bubbles, pending])

  useEffect(() => {
    if (!pending && refocus.current) {
      refocus.current = false
      inputRef.current?.focus()
    }
  }, [pending])

  /** 只更新同一段對話；按過「重新開始」後，舊的回應會被忽略。 */
  const update = (id: number, fn: (c: ChatState) => ChatState) =>
    setChat((c) => (c && c.id === id ? fn(c) : c))

  const send = async (text: string, isRetry = false) => {
    if (pending) return
    const snapshot = chat
    update(snapshot.id, (c) => ({
      ...c,
      pending: true,
      draft: isRetry ? c.draft : '',
      bubbles: isRetry ? c.bubbles : [...c.bubbles, { role: 'user', content: text }],
    }))
    setSlow(false)
    const slowTimer = window.setTimeout(() => setSlow(true), SLOW_MS)
    try {
      const res = await sendChat({
        message: text,
        history: snapshot.history,
        extracted: snapshot.extracted,
        turn: snapshot.turn,
      })
      update(snapshot.id, (c) => applyResponse(c, text, res))
    } catch (err) {
      if (!(err instanceof ChatNetworkError)) throw err
      update(snapshot.id, (c) => ({
        ...c,
        status: 'error',
        failed: text,
        pending: false,
        bubbles: [...c.bubbles, { role: 'assistant', content: t('chat.netError'), isError: true }],
      }))
    } finally {
      window.clearTimeout(slowTimer)
      refocus.current = true
      setSlow(false)
    }
  }

  const finished = status === 'matched' || status === 'crisis_alert'
  const text = draft.trim()

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!text || pending || finished) return
    void send(text)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // 中文輸入法選字時的 Enter 不送出
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e)
  }

  const backButton = (
    <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
      {t('chat.back')}
    </button>
  )

  return (
    <div className="demo-body chat">
      <h2 id="demo-heading" className="demo-q" tabIndex={-1} ref={headingRef}>
        {t('chat.title')}
      </h2>
      {isMockMode && <p className="chat-mode">{t('chat.mockNotice')}</p>}

      <div className="chat-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions">
        {bubbles.map((b, i) => (
          <p key={i} className={`chat-bubble is-${b.role}${b.isError ? ' is-error' : ''}`}>
            {b.content}
          </p>
        ))}
        {pending && (
          <p className="chat-bubble is-assistant is-pending">
            <span className="chat-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {t(slow ? 'chat.slow' : 'chat.thinking')}
          </p>
        )}
      </div>

      {status === 'crisis_alert' && chat.crisis && (
        <div className="chat-card chat-crisis" role="alert">
          <p className="chat-card-title">{t('chat.crisisTitle')}</p>
          <ul>
            {chat.crisis.map((r) => (
              <li key={r.name}>
                <strong>{r.name}</strong>：{r.contact}（{r.hours}）{r.note && `・${r.note}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {status === 'matched' &&
        (chat.matches?.length ? (
          <ul className="chat-matches">
            {chat.matches.map((m) => (
              <li key={m.id} className="chat-card">
                <p className="chat-card-title">
                  {m.name}
                  <span className="chat-card-sub">{m.credential}</span>
                </p>
                <p className="chat-card-meta">
                  {m.languages.join('・')}・{fmtCad(m.rate_per_session)} / {t('chat.perSession')}
                  {m.free_intake && `・${t('chat.freeIntake')}`}
                </p>
                <p>{m.why_she_gets_you}</p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="chat-card chat-pending-card">{t('chat.matchedPending')}</div>
        ))}

      {finished ? (
        <div className="demo-actions">
          {backButton}
          <button className="btn btn-primary" onClick={onRestart}>
            {t('chat.restart')}
          </button>
        </div>
      ) : (
        <form className="chat-form" onSubmit={submit}>
          <textarea
            ref={inputRef}
            className="chat-input"
            value={draft}
            onChange={(e) => {
              const value = e.target.value
              update(chat.id, (c) => ({ ...c, draft: value }))
            }}
            onKeyDown={onKeyDown}
            maxLength={MAX_MESSAGE_LENGTH}
            rows={2}
            placeholder={t('chat.placeholder')}
            aria-label={t('chat.inputLabel')}
            disabled={pending}
          />
          <div className="chat-form-actions">
            {backButton}
            <div className="chat-form-right">
              {status === 'error' && chat.failed && !pending ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => void send(chat.failed!, true)}>
                  {t('chat.retry')}
                </button>
              ) : (
                <span className="chat-count">
                  {draft.length} / {MAX_MESSAGE_LENGTH}
                </span>
              )}
              <button type="submit" className="btn btn-primary btn-sm" disabled={!text || pending}>
                {t('chat.send')}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  )
}

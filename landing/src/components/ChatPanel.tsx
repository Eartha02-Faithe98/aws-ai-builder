import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type Ref } from 'react'
import { t, type CopyKey } from '../content/i18n'
import { answersToExtracted } from '../lib/answerMapping'
import {
  ChatNetworkError,
  MAX_MESSAGE_LENGTH,
  isMockMode,
  missingFields,
  sendChat,
  warmUp,
  type ChatResponse,
  type CrisisResource,
  type Extracted,
  type Match,
  type Message,
  type Status,
} from '../lib/chatApi'

/**
 * AI 對話（B 方案）：接在 3 題問卷之後，問卷答案先帶入，AI 只追問缺的資料。
 *
 * - 對話狀態只在記憶體中，關閉對話框即清除；不寫 localStorage／cookie。
 * - 後端是無狀態的：每輪由前端帶回 history、extracted、turn（docs/api_contract.md）。
 */
interface Props {
  answers: (CopyKey | null)[]
  headingRef: Ref<HTMLHeadingElement>
  onRestart: () => void
}

interface Bubble {
  id: number
  role: 'user' | 'assistant'
  content: string
  isError?: boolean
}

const SLOW_MS = 10_000
const fmtCad = (n: number) => `$${Math.round(n)} CAD`

function openerText(extracted: Extracted): string {
  const [first] = missingFields(extracted)
  return `${t('chat.opener')}${t(first ? (`chat.ask.${first}` as const) : 'chat.ask.more')}`
}

export function ChatPanel({ answers, headingRef, onRestart }: Props) {
  const [extracted, setExtracted] = useState<Extracted>(() => answersToExtracted(answers))
  const [opener] = useState(() => openerText(extracted))
  const [history, setHistory] = useState<Message[]>(() => [{ role: 'assistant', content: opener }])
  const [bubbles, setBubbles] = useState<Bubble[]>(() => [{ id: 0, role: 'assistant', content: opener }])
  const [turn, setTurn] = useState(0)
  const [status, setStatus] = useState<Status>('collecting')
  const [crisis, setCrisis] = useState<CrisisResource[] | null>(null)
  const [matches, setMatches] = useState<Match[] | null>(null)
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  const [slow, setSlow] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  const nextId = useRef(1)
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const refocus = useRef(false)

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

  const push = (b: Omit<Bubble, 'id'>) => setBubbles((prev) => [...prev, { ...b, id: nextId.current++ }])

  const apply = (text: string, res: ChatResponse) => {
    push({ role: 'assistant', content: res.reply, isError: res.status === 'error' })
    setStatus(res.status)
    if (res.status === 'error') {
      // 契約：error 不推進 turn；這一輪不寫進 history，按「重試」會重送同一句
      setFailed(text)
      return
    }
    setFailed(null)
    setHistory((h) => [...h, { role: 'user', content: text }, { role: 'assistant', content: res.reply }])
    setExtracted(res.extracted)
    setTurn(res.turn)
    setCrisis(res.crisis?.resources ?? null)
    setMatches(res.matches)
  }

  const send = async (text: string, isRetry = false) => {
    if (pending) return
    if (!isRetry) push({ role: 'user', content: text })
    setPending(true)
    setSlow(false)
    const slowTimer = window.setTimeout(() => setSlow(true), SLOW_MS)
    try {
      apply(text, await sendChat({ message: text, history, extracted, turn }))
    } catch (err) {
      if (!(err instanceof ChatNetworkError)) throw err
      push({ role: 'assistant', content: t('chat.netError'), isError: true })
      setStatus('error')
      setFailed(text)
    } finally {
      window.clearTimeout(slowTimer)
      refocus.current = true
      setPending(false)
      setSlow(false)
    }
  }

  const finished = status === 'matched' || status === 'crisis_alert'
  const text = input.trim()

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!text || pending || finished) return
    setInput('')
    void send(text)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // 中文輸入法選字時的 Enter 不送出
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e)
  }

  return (
    <div className="demo-body chat">
      <h2 id="demo-heading" className="demo-q" tabIndex={-1} ref={headingRef}>
        {t('chat.title')}
      </h2>
      {isMockMode && <p className="chat-mode">{t('chat.mockNotice')}</p>}

      <div className="chat-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions">
        {bubbles.map((b) => (
          <p key={b.id} className={`chat-bubble is-${b.role}${b.isError ? ' is-error' : ''}`}>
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

      {status === 'crisis_alert' && crisis && (
        <div className="chat-card chat-crisis" role="alert">
          <p className="chat-card-title">{t('chat.crisisTitle')}</p>
          <ul>
            {crisis.map((r) => (
              <li key={r.name}>
                <strong>{r.name}</strong>：{r.contact}（{r.hours}）{r.note && `・${r.note}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {status === 'matched' &&
        (matches?.length ? (
          <ul className="chat-matches">
            {matches.map((m) => (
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
          <span />
          <button className="btn btn-primary" onClick={onRestart}>
            {t('chat.restart')}
          </button>
        </div>
      ) : (
        <form className="chat-form" onSubmit={submit}>
          <textarea
            ref={inputRef}
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            maxLength={MAX_MESSAGE_LENGTH}
            rows={2}
            placeholder={t('chat.placeholder')}
            aria-label={t('chat.inputLabel')}
            disabled={pending}
          />
          <div className="chat-form-actions">
            {status === 'error' && failed && !pending ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void send(failed, true)}>
                {t('chat.retry')}
              </button>
            ) : (
              <span className="chat-count">
                {input.length} / {MAX_MESSAGE_LENGTH}
              </span>
            )}
            <button type="submit" className="btn btn-primary btn-sm" disabled={!text || pending}>
              {t('chat.send')}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

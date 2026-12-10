import { useEffect, useRef, useState, type Dispatch, type FormEvent, type KeyboardEvent, type ReactNode, type Ref, type SetStateAction } from 'react'
import { flags } from '../config/flags'
import { t, type CopyKey } from '../content/i18n'
import {
  ChatAccessError,
  ChatNetworkError,
  MAX_MESSAGE_LENGTH,
  isMockMode,
  saveAccessCode,
  sendChat,
  warmUp,
  type ChatResponse,
  type Health,
} from '../lib/chatApi'
import type { ChatState } from '../lib/chatSession'
import { tagLabel } from '../lib/matching'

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
  /** dialog：問卷對話框裡（原本的樣子）；page：/chat 獨立全頁。 */
  variant?: 'dialog' | 'page'
  /** page：還沒開始聊時置中的歡迎畫面。 */
  welcome?: ReactNode
  /** page：快速提問，點了直接送出。 */
  prompts?: string[]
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
    intent: res.intent ?? null,
    matchStatus: res.match_status ?? null,
    nluSource: res.nlu_source ?? null,
    tagSources: {
      ...Object.fromEntries((res.tags_rules ?? []).map((x) => [x, 'rule' as const])),
      ...c.tagSources,
      ...Object.fromEntries((res.tags_ai ?? []).map((x) => [x, 'ai' as const])),
    },
  }
}

const copy = (key: string) => t(key as CopyKey)

/** Demo 分析面板：把 API 回傳的意圖、標籤、欄位與配對狀態攤開給評審看。 */
function Analysis({ chat }: { chat: ChatState }) {
  const { extracted: e } = chat
  const cov = e.tags.filter((x) => x.startsWith('cov_'))
  const budget =
    e.budget_cad !== null
      ? fmtCad(e.budget_cad)
      : cov.length
        ? cov.map(tagLabel).join('、')
        : t('chat.analysis.unknown')
  const rows: [CopyKey, ReactNode][] = [
    ['chat.analysis.intent', chat.intent ? copy(`chat.intent.${chat.intent}`) : t('chat.analysis.unknown')],
    [
      'chat.analysis.tags',
      e.tags.length ? (
        <span className="chat-tags">
          {e.tags.map((x) => {
            const src = chat.tagSources[x]
            return (
              <code key={x} title={tagLabel(x)} className={src ? `is-${src}` : undefined}>
                {x}
                {src && <small>{t(src === 'ai' ? 'chat.analysis.byAi' : 'chat.analysis.byRule')}</small>}
              </code>
            )
          })}
        </span>
      ) : (
        t('chat.analysis.unknown')
      ),
    ],
    ['chat.analysis.language', e.language ?? t('chat.analysis.unknown')],
    ['chat.analysis.painPoints', e.pain_points.join('、') || t('chat.analysis.unknown')],
    ['chat.analysis.budget', budget],
    ['chat.analysis.status', copy(`chat.matchStatus.${chat.matchStatus ?? chat.status}`)],
    ['chat.analysis.source', copy(`chat.source.${chat.nluSource ?? 'none'}`)],
  ]
  return (
    <details
      className="chat-analysis"
      onToggle={(e) => {
        const el = e.currentTarget
        if (el.open) window.setTimeout(() => el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 0)
      }}
    >
      <summary>{t('chat.analysis.title')}</summary>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{t(k)}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        {chat.matches?.length ? (
          <div>
            <dt>{t('chat.analysis.reasons')}</dt>
            <dd>
              {chat.matches.map((m) => (
                <span key={m.id} className="chat-analysis-reason">
                  {m.name}：{m.match_reasons.join('；')}
                </span>
              ))}
            </dd>
          </div>
        ) : null}
      </dl>
    </details>
  )
}

export function ChatPanel({ chat, setChat, headingRef, onBack, onRestart, variant = 'dialog', welcome, prompts = [] }: Props) {
  const isPage = variant === 'page'
  const scrollRef = useRef<HTMLDivElement>(null)
  const [slow, setSlow] = useState(false)
  const [agree, setAgree] = useState(false)
  /** 伺服器要求 Demo 存取碼、但目前沒有或不正確時，在同意卡片裡讓使用者輸入 */
  const [code, setCode] = useState('')
  const [codeState, setCodeState] = useState<'idle' | 'checking' | 'wrong'>('idle')
  /** undefined = 還在確認；null = 連不上後端 */
  const [health, setHealth] = useState<Health | null | undefined>(undefined)
  const [apiError, setApiError] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const refocus = useRef(false)
  const { pending, status, bubbles, draft } = chat

  useEffect(() => {
    let live = true
    void warmUp().then((h) => live && setHealth(h))
    return () => {
      live = false
    }
  }, [])
  /**
   * 依實際執行狀態顯示 AI 模式。示範（規則式）回覆一律顯示 Demo Mode，不會顯示成 AI Connected：
   * 前端示範模式、後端 MOCK_LLM=1，或最近一次回覆來自規則（nlu_source = mock）都算 Demo。
   */
  const mode: 'checking' | 'demo' | 'ai' | 'error' = isMockMode
    ? 'demo'
    : health === undefined
      ? 'checking'
      : health?.mock || chat.nluSource === 'mock'
        ? 'demo'
        : apiError || health === null || health.llm_ready === false
          ? 'error'
          : 'ai'
  const demoReplies = mode === 'demo'
  const needCode = !isMockMode && health?.access_ok === false
  /** 伺服器設定為 BCACC 名錄模式時，同意文字與卡片顯示對應說明 */
  const research = health?.dataset === 'bcacc_research'

  const start = () => {
    update(chat.id, (c) => ({ ...c, consented: true }))
    refocus.current = true
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  /** 先用 /health 確認存取碼（不呼叫 AI），正確才開始。 */
  const startWithCode = async () => {
    setCodeState('checking')
    saveAccessCode(code)
    const h = await warmUp()
    setHealth(h)
    if (h?.access_ok === false) {
      saveAccessCode(null)
      setCodeState('wrong')
      return
    }
    setCodeState('idle')
    if (h?.dataset === 'bcacc_research' && !research) {
      // 內部展示的資料說明不同：換成對應的同意文字，請使用者重新閱讀並勾選
      setAgree(false)
      return
    }
    start()
  }

  useEffect(() => {
    // 對話框：只捲對話紀錄；全頁：整個訊息區一起捲（含推薦卡片）
    const el = isPage ? scrollRef.current : logRef.current
    el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [bubbles, pending, status, isPage])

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
      setApiError(res.status === 'error')
      update(snapshot.id, (c) => applyResponse(c, text, res))
    } catch (err) {
      if (!(err instanceof ChatNetworkError)) throw err
      const denied = err instanceof ChatAccessError
      if (denied) {
        // 存取碼失效：清掉，按「重新開始」時同意卡片會再出現輸入欄
        saveAccessCode(null)
        setCode('')
        setHealth((h) => (h ? { ...h, access_ok: false } : h))
      }
      // 存取碼失效由同意卡片處理，不算服務錯誤
      setApiError(!denied)
      update(snapshot.id, (c) => ({
        ...c,
        status: 'error',
        failed: text,
        pending: false,
        bubbles: [
          ...c.bubbles,
          { role: 'assistant', content: t(denied ? 'chat.access.expired' : 'chat.netError'), isError: true },
        ],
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

  const started = pending || bubbles.some((b) => b.role === 'user')

  const backButton = isPage ? null : (
    <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
      {t('chat.back')}
    </button>
  )

  return (
    <div className={isPage ? 'chat chat-page-body' : 'demo-body chat'}>
      <h2 id="demo-heading" className={isPage ? 'sr-only' : 'demo-q'} tabIndex={-1} ref={headingRef}>
        {t('chat.title')}
      </h2>

      <div className="chat-scroll" ref={scrollRef}>
        <div className="chat-column">
          <p className={`chat-status is-${mode}`} role="status">
            <span className="chat-status-dot" aria-hidden="true" />
            <strong>{copy(`chat.mode.${mode}`)}</strong>
            <span>{copy(`chat.mode.${mode}.desc`)}</span>
          </p>
          {isPage && !started && welcome}

          {!chat.consented ? (
            <div className="chat-consent">
              <p className="chat-card-title">{t('chat.consent.title')}</p>
              <p>
                {t(
                  research
                    ? demoReplies
                      ? 'chat.consent.bodyResearchMock'
                      : 'chat.consent.bodyResearch'
                    : demoReplies
                      ? 'chat.consent.bodyMock'
                      : 'chat.consent.body',
                )}
              </p>
              <label className="chat-consent-check">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>{t('chat.consent.agree')}</span>
              </label>
              {needCode && (
                <label className="chat-access">
                  <span className="chat-access-label">{t('chat.access.label')}</span>
                  <input
                    type="password"
                    className="chat-access-input"
                    value={code}
                    autoComplete="off"
                    aria-invalid={codeState === 'wrong'}
                    aria-describedby="chat-access-msg"
                    onChange={(e) => {
                      setCode(e.target.value)
                      if (codeState === 'wrong') setCodeState('idle')
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && agree && code.trim() && codeState !== 'checking') void startWithCode()
                    }}
                  />
                  <small id="chat-access-msg" className={codeState === 'wrong' ? 'is-wrong' : undefined} role={codeState === 'wrong' ? 'alert' : undefined}>
                    {t(codeState === 'wrong' ? 'chat.access.wrong' : 'chat.access.hint')}
                  </small>
                </label>
              )}
              <div className="demo-actions">
                {backButton}
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!agree || (needCode && (!code.trim() || codeState === 'checking'))}
                  onClick={() => (needCode ? void startWithCode() : start())}
                >
                  {t('chat.consent.start')}
                </button>
              </div>
            </div>
          ) : (
            <>
              {isPage && !started && prompts.length > 0 && (
                <ul className="chat-prompts" aria-label={t('chat.page.promptsLabel')}>
                  {prompts.map((p) => (
                    <li key={p}>
                      <button type="button" className="chat-prompt" onClick={() => void send(p)}>
                        {p}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {(!isPage || started || bubbles.length > 0) && (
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
              )}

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
                  <>
                    {chat.matchStatus === 'alternatives_available' && (
                      <p className="chat-mode">{t('chat.alternatives')}</p>
                    )}
                    <ul className="chat-matches">
                      {chat.matches.map((m) => (
                        <li key={m.id} className="chat-card">
                          <p className="chat-card-title">
                            {m.name}
                            {m.research_only ? (
                              <span className="chat-card-badge">{t('chat.researchBadge')}</span>
                            ) : (
                              m.is_demo && <span className="chat-card-badge">{t('chat.demoBadge')}</span>
                            )}
                          </p>
                          <p className="chat-card-meta">
                            {t('chat.card.languages')}：{m.languages.join('・')}
                            {m.code_switch && `・${t('chat.card.codeSwitch')}`}
                          </p>
                          <p className="chat-card-meta">
                            {t('chat.card.specialties')}：{m.specialties.join('、')}
                          </p>
                          {!m.research_only && (
                            <p className="chat-card-meta">
                              {t('chat.card.fee')}：
                              {m.rate_per_session !== null
                                ? `${fmtCad(m.rate_per_session)} / ${t('chat.perSession')}`
                                : t('chat.card.feeUnknown')}
                              {m.free_intake && `・${t('chat.freeIntake')}`}
                            </p>
                          )}
                          {m.research_only && (
                            <>
                              <p className="chat-card-meta">
                                {t('chat.card.location')}：{m.location}
                              </p>
                              <p className="chat-card-meta">
                                {t('chat.card.credential')}：{m.credential}
                              </p>
                              <p className="chat-card-meta">{t('chat.card.unconfirmed')}</p>
                            </>
                          )}
                          <ul className="chat-reasons" aria-label={t('chat.card.reasons')}>
                            {m.match_reasons.map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                          {m.research_only && m.source_url?.startsWith('https://bcacc.ca/') && (
                            <p className="chat-card-meta">
                              <a href={m.source_url} target="_blank" rel="noopener noreferrer">
                                {t('chat.card.source')}
                              </a>
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                    {chat.matches.some((m) => m.is_demo) && <p className="chat-note">{t('chat.demoDataNote')}</p>}
                    {chat.matches.some((m) => m.research_only) && (
                      <p className="chat-note">{t('chat.researchNote')}</p>
                    )}
                  </>
                ) : (
                  <div className="chat-card chat-pending-card">{t('chat.noMatch')}</div>
                ))}

              {flags.show_ai_analysis && chat.turn > 0 && <Analysis chat={chat} />}
            </>
          )}
        </div>
      </div>

      {chat.consented && (
        <div className="chat-dock">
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
                rows={isPage ? 1 : 2}
                placeholder={t(isPage ? 'chat.page.placeholder' : 'chat.placeholder')}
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
          {isPage && <p className="chat-footnote">{t('chat.page.footnote')}</p>}
        </div>
      )}
    </div>
  )
}

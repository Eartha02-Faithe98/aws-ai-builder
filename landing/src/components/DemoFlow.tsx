import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { flags } from '../config/flags'
import { t, type CopyKey } from '../content/i18n'
import { hasUnsureAnswer } from '../lib/answerMapping'
import { resumeOrStart, type ChatState } from '../lib/chatSession'
import { ChatPanel } from './ChatPanel'
import { EASE } from './motion'

/**
 * 「花 2 分鐘，找到懂你的人」Demo Flow
 *
 * - 問卷進度與 AI 對話存在 DemoFlowProvider 的記憶體（React state）：關閉對話框再打開會接著進行，
 *   按「重新開始」或重新整理網頁才清除；不寫入 localStorage／cookie。
 * - 問卷本身不呼叫網路 API，不收集姓名、聯絡方式、病史或保單資料。
 * - AI 對話（flags.show_ai_chat，B 方案）：問卷選了「不確定」或在結果頁點「跟 AI 聊聊」
 *   才會進入；只有這一步會把對話送到後端（見 ChatPanel、lib/chatApi.ts）。
 */
interface Question {
  q: CopyKey
  options: CopyKey[]
}

const QUESTIONS: Question[] = [
  { q: 'demo.q1', options: ['demo.q1.o1', 'demo.q1.o2', 'demo.q1.o3', 'demo.q1.o4'] },
  { q: 'demo.q2', options: ['demo.q2.o1', 'demo.q2.o2', 'demo.q2.o3', 'demo.q2.o4'] },
  { q: 'demo.q3', options: ['demo.q3.o1', 'demo.q3.o2', 'demo.q3.o3'] },
]

const DemoContext = createContext<{ open: () => void }>({ open: () => {} })
export const useDemoFlow = () => useContext(DemoContext)

type Phase = 'ask' | 'matching' | 'done' | 'chat'

/** 存在 Provider，關閉對話框不會消失。 */
interface Session {
  step: number
  setStep: Dispatch<SetStateAction<number>>
  answers: (CopyKey | null)[]
  setAnswers: Dispatch<SetStateAction<(CopyKey | null)[]>>
  phase: Phase
  setPhase: Dispatch<SetStateAction<Phase>>
  chat: ChatState | null
  setChat: Dispatch<SetStateAction<ChatState | null>>
  chatFrom: 'ask' | 'done'
  setChatFrom: Dispatch<SetStateAction<'ask' | 'done'>>
}

export function DemoFlowProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<(CopyKey | null)[]>(QUESTIONS.map(() => null))
  const [phase, setPhase] = useState<Phase>('ask')
  const [chat, setChat] = useState<ChatState | null>(null)
  const [chatFrom, setChatFrom] = useState<'ask' | 'done'>('ask')
  const session: Session = {
    step, setStep, answers, setAnswers, phase, setPhase, chat, setChat, chatFrom, setChatFrom,
  }
  const returnFocus = useRef<HTMLElement | null>(null)
  const open = useCallback(() => {
    returnFocus.current = document.activeElement as HTMLElement | null
    setOpen(true)
  }, [])
  const close = useCallback(() => {
    setOpen(false)
    returnFocus.current?.focus()
  }, [])

  return (
    <DemoContext.Provider value={{ open }}>
      {children}
      <AnimatePresence>{isOpen && <DemoDialog onClose={close} session={session} />}</AnimatePresence>
    </DemoContext.Provider>
  )
}

function DemoDialog({ onClose, session }: { onClose: () => void; session: Session }) {
  const reduce = useReducedMotion()
  const { step, setStep, answers, setAnswers, phase, setPhase, chat, setChat, chatFrom, setChatFrom } = session
  const dialogRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  // 鎖定捲動、Esc 關閉、焦點留在對話框內
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && dialogRef.current) {
        const nodes = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )
        if (!nodes.length) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  useEffect(() => {
    headingRef.current?.focus()
  }, [step, phase])

  useEffect(() => {
    if (phase !== 'matching') return
    const id = window.setTimeout(() => setPhase('done'), reduce ? 200 : 1600)
    return () => window.clearTimeout(id)
  }, [phase, reduce, setPhase])

  const current = QUESTIONS[step]
  const chosen = answers[step]
  const isLast = step === QUESTIONS.length - 1

  const choose = (key: CopyKey) =>
    setAnswers((prev) => prev.map((v, i) => (i === step ? key : v)))

  const enterChat = (from: 'ask' | 'done') => {
    setChatFrom(from)
    setChat((c) => resumeOrStart(c, answers))
    setPhase('chat')
  }

  const finishQuestions = () =>
    flags.show_ai_chat && hasUnsureAnswer(answers) ? enterChat('ask') : setPhase('matching')

  // 從對話回上一頁：回到進來的地方（問卷最後一題，或示範結束畫面）；對話進度保留
  const leaveChat = () => setPhase(chatFrom === 'done' ? 'done' : 'ask')

  const restart = () => {
    setAnswers(QUESTIONS.map(() => null))
    setStep(0)
    setPhase('ask')
    setChat(null)
  }

  return (
    <motion.div
      className="demo-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        ref={dialogRef}
        className="demo-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-heading"
        initial={reduce ? false : { opacity: 0, y: 40, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.5, ease: EASE }}
      >
        <header className="demo-head">
          <span className="demo-tag">{t('demo.tag')}</span>
          <button className="demo-close" onClick={onClose} aria-label={t('a11y.close')}>
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <p className="demo-disclaimer">{t(phase === 'chat' ? 'chat.disclaimer' : 'demo.disclaimer')}</p>

        {phase === 'ask' && (
          <div className="demo-body" key={step}>
            <div className="demo-progress" aria-hidden="true">
              {QUESTIONS.map((_, i) => (
                <span key={i} className={i <= step ? 'on' : ''} />
              ))}
            </div>
            <p className="demo-step">
              {t('demo.stepOf')} {step + 1} / {QUESTIONS.length}
            </p>
            <h2 id="demo-heading" className="demo-q" tabIndex={-1} ref={headingRef}>
              {t(current.q)}
            </h2>
            <div className="demo-options" role="radiogroup" aria-labelledby="demo-heading">
              {current.options.map((key) => (
                <button
                  key={key}
                  role="radio"
                  aria-checked={chosen === key}
                  className={`demo-option ${chosen === key ? 'is-chosen' : ''}`}
                  onClick={() => choose(key)}
                >
                  <span className="demo-radio" aria-hidden="true" />
                  {t(key)}
                </button>
              ))}
            </div>
            <div className="demo-actions">
              {step > 0 ? (
                <button className="btn btn-ghost" onClick={() => setStep((s) => s - 1)}>
                  {t('demo.back')}
                </button>
              ) : (
                <span />
              )}
              <button
                className="btn btn-primary"
                disabled={!chosen}
                onClick={() => (isLast ? finishQuestions() : setStep((s) => s + 1))}
              >
                {isLast ? t('demo.submit') : t('demo.next')}
              </button>
            </div>
          </div>
        )}

        {phase === 'matching' && (
          <div className="demo-body demo-center" aria-live="polite">
            <div className="demo-pulse" aria-hidden="true">
              <span />
              <span />
            </div>
            <h2 id="demo-heading" className="demo-q" tabIndex={-1} ref={headingRef}>
              {t('demo.matching')}
            </h2>
          </div>
        )}

        {phase === 'done' && (
          <div className="demo-body" aria-live="polite">
            <h2 id="demo-heading" className="demo-q" tabIndex={-1} ref={headingRef}>
              {t('demo.doneTitle')}
            </h2>
            <p className="demo-text">{t('demo.doneBody')}</p>
            <p className="demo-summary-label">{t('demo.summary')}</p>
            <ul className="demo-summary">
              {answers.map((a, i) => a && <li key={i}>{t(a)}</li>)}
            </ul>
            {flags.show_ai_chat && (
              <button className="btn btn-primary chat-open" onClick={() => enterChat('done')}>
                {t('chat.open')}
              </button>
            )}
            <div className="demo-actions">
              <button className="btn btn-ghost" onClick={restart}>
                {t('demo.restart')}
              </button>
              <button className="btn btn-primary" onClick={onClose}>
                {t('demo.close')}
              </button>
            </div>
          </div>
        )}

        {phase === 'chat' && chat && (
          <ChatPanel chat={chat} setChat={setChat} headingRef={headingRef} onBack={leaveChat} onRestart={restart} />
        )}
      </motion.div>
    </motion.div>
  )
}

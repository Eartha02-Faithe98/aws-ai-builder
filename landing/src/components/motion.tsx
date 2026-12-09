import { useEffect, useRef, useState, type ReactNode } from 'react'
import { animate, motion, useInView, useReducedMotion } from 'motion/react'
import { phrases } from './segment'
import { Phrases } from './Phrases'

export const EASE = [0.22, 1, 0.36, 1] as const

const HEADINGS = { h1: motion.h1, h2: motion.h2, h3: motion.h3, p: motion.p }

/** 逐行由遮罩中升起（編輯式標題）。 */
export function RevealLines({
  lines,
  as: Tag = 'h2',
  className,
  delay = 0,
  id,
}: {
  lines: string[]
  as?: keyof typeof HEADINGS
  className?: string
  delay?: number
  id?: string
}) {
  const reduce = useReducedMotion()
  const M = HEADINGS[Tag]
  // 觸發點放在可見的父層：子層一開始被遮罩裁切，IntersectionObserver 看不到它。
  return (
    <M
      className={className}
      id={id}
      initial={reduce ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, amount: 0.4 }}
    >
      {lines.map((line, i) => (
        <span className="line-mask" key={i}>
          <motion.span
            className="line-inner"
            custom={i}
            variants={{
              hidden: { y: '105%', opacity: 0 },
              show: (n: number) => ({
                y: '0%',
                opacity: 1,
                transition: { duration: 1.05, ease: EASE, delay: delay + n * 0.12 },
              }),
            }}
          >
            <Phrases text={line} />
          </motion.span>
        </span>
      ))}
    </M>
  )
}

/** 逐字淡入，帶一點失焦到清晰（Hero 主標）。 */
export function RevealChars({
  lines,
  className,
  delay = 0,
  id,
  hints,
}: {
  lines: string[]
  className?: string
  delay?: number
  id?: string
  /** 每一行的手動斷點，見 segment.ts */
  hints?: (string[] | undefined)[]
}) {
  const reduce = useReducedMotion()
  let n = 0
  return (
    <h1 className={className} id={id}>
      {lines.map((line, li) => (
        <span className="char-line" key={li}>
          {phrases(line, hints?.[li]).map((phrase, pi) => (
            <span className="phrase" key={pi}>
              {Array.from(phrase).map((ch, ci) => {
                const i = n++
                return (
                  <motion.span
                    key={ci}
                    className="char"
                    aria-hidden="true"
                    initial={reduce ? false : { opacity: 0, y: '0.35em', filter: 'blur(8px)' }}
                    animate={{ opacity: 1, y: '0em', filter: 'blur(0px)' }}
                    transition={{ duration: 0.8, ease: EASE, delay: delay + i * 0.035 }}
                  >
                    {ch}
                  </motion.span>
                )
              })}
            </span>
          ))}
        </span>
      ))}
      <span className="sr-only">{lines.join('')}</span>
    </h1>
  )
}

export function FadeIn({
  children,
  className,
  delay = 0,
  y = 24,
  as = 'div',
}: {
  children: ReactNode
  className?: string
  delay?: number
  y?: number
  as?: 'div' | 'p' | 'li' | 'article' | 'section' | 'footer'
}) {
  const reduce = useReducedMotion()
  const M = motion[as]
  return (
    <M
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </M>
  )
}

const NUM = /(\$?\d[\d,]*(?:\.\d+)?%?)/g
const PUNCT = /^[。，、；：！？）」』,.;:!?)]+/

/** 將原文中的數字放大並計數，不改動文字本身。 */
export function StatSentence({ text, className }: { text: string; className?: string }) {
  const parts = text.split(NUM)
  // 數字後緊接的標點與數字綁在一起，避免「。」被擠到行首
  return (
    <p className={className}>
      {parts.map((part, i) => {
        if (i % 2 === 1) {
          const punct = PUNCT.exec(parts[i + 1] ?? '')?.[0] ?? ''
          return (
            <span key={i} className="nowrap">
              <CountUp token={part} />
              {punct}
            </span>
          )
        }
        const lead = i > 0 ? (PUNCT.exec(part)?.[0] ?? '') : ''
        return <span key={i}>{part.slice(lead.length)}</span>
      })}
    </p>
  )
}

function CountUp({ token }: { token: string }) {
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.8 })
  const reduce = useReducedMotion()
  const prefix = token.startsWith('$') ? '$' : ''
  const suffix = token.endsWith('%') ? '%' : ''
  const raw = token.replace(/[$%,]/g, '')
  const target = Number(raw)
  const decimals = raw.includes('.') ? raw.split('.')[1].length : 0
  const comma = token.includes(',')
  const format = (v: number) => {
    const s = v.toFixed(decimals)
    const [int, dec] = s.split('.')
    const withComma = comma ? int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : int
    return prefix + withComma + (dec ? '.' + dec : '') + suffix
  }
  const [value, setValue] = useState(() => (reduce ? token : format(0)))

  useEffect(() => {
    if (!inView || reduce) return
    const controls = animate(0, target, {
      duration: 1.6,
      ease: EASE,
      onUpdate: (v) => setValue(format(v)),
    })
    return () => controls.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView])

  return (
    <em ref={ref} className="stat-num" aria-label={token}>
      <span aria-hidden="true">{value}</span>
    </em>
  )
}

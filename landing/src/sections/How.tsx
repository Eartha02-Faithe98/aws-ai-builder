import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { lines, t, type CopyKey } from '../content/i18n'
import { FadeIn, RevealLines } from '../components/motion'
import { ReviewTag } from '../components/Review'

const STEPS: CopyKey[] = ['how.step1', 'how.step2', 'how.step3']

/** 原文每一步的第一句是標題，其餘是說明；只做顯示上的拆分，不改字。 */
function splitStep(text: string) {
  const i = text.indexOf('。')
  return i === -1 ? { head: text, rest: '' } : { head: text.slice(0, i + 1), rest: text.slice(i + 1) }
}

export function How() {
  const ref = useRef<HTMLOListElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 80%', 'end 60%'] })
  const line = useTransform(scrollYProgress, [0, 1], [reduce ? 1 : 0, 1])

  return (
    <section id="how" className="how" aria-labelledby="how-title">
      <div className="container">
        <div className="how-panel">
        <FadeIn className="section-head on-dark">
          <p className="section-index">02</p>
          <p className="section-label">{t('how.section')}</p>
        </FadeIn>
        <RevealLines lines={lines('how.title')} id="how-title" className="section-title" />

        <ol className="how-steps" ref={ref}>
          <motion.span className="how-line" style={{ scaleX: line }} aria-hidden="true" />
          {STEPS.map((key, i) => {
            const { head, rest } = splitStep(t(key))
            return (
              <FadeIn as="li" className="how-step" key={key} delay={i * 0.15}>
                <span className="how-num">{i + 1}</span>
                <h3 className="how-head">
                  {head}
                  {i === 2 && <ReviewTag kind="confirm" note={t('review.howFree')} />}
                </h3>
                <p className="how-rest">{rest}</p>
              </FadeIn>
            )
          })}
        </ol>

        <FadeIn as="p" className="how-conclusion">
          <span className="how-conclusion-mark" aria-hidden="true" />
          {t('how.conclusion')}
        </FadeIn>
        </div>
      </div>
    </section>
  )
}

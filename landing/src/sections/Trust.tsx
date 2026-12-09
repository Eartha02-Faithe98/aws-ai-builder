import { motion, useReducedMotion } from 'motion/react'
import { lines, t, type CopyKey } from '../content/i18n'
import { EASE, FadeIn, RevealLines } from '../components/motion'
import { ReviewNote, WithBlanks } from '../components/Review'

const ITEMS: { key: CopyKey; review?: CopyKey; kind?: 'confirm' | 'fill' }[] = [
  { key: 'trust.item1', review: 'review.trust1', kind: 'confirm' },
  { key: 'trust.item2' },
  { key: 'trust.item3', review: 'review.trust3', kind: 'fill' },
]

function Check() {
  const reduce = useReducedMotion()
  return (
    <svg className="check" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="19" className="check-ring" />
      <motion.path
        d="M12 20.5 L18 26 L29 14"
        className="check-path"
        initial={reduce ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 1 }}
        transition={{ duration: 0.8, ease: EASE, delay: 0.3 }}
      />
    </svg>
  )
}

export function Trust() {
  return (
    <section id="trust" className="trust" aria-labelledby="trust-title">
      <div className="container trust-grid">
        <div>
          <FadeIn className="section-head">
            <p className="section-index">04</p>
            <p className="section-label">{t('trust.section')}</p>
          </FadeIn>
          <RevealLines lines={lines('trust.title')} id="trust-title" className="section-title" />
        </div>
        <ul className="trust-list">
          {ITEMS.map((item, i) => (
            <FadeIn as="li" className="trust-item" key={item.key} delay={i * 0.12}>
              <Check />
              <div>
                <p className="trust-text">
                  <WithBlanks text={t(item.key)} />
                </p>
                {item.review && item.kind && <ReviewNote kind={item.kind}>{t(item.review)}</ReviewNote>}
              </div>
            </FadeIn>
          ))}
        </ul>
      </div>
    </section>
  )
}

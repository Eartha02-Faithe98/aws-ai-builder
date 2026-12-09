import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { Halftone } from '../halftone/Halftone'
import { doorArt, meterArt, searchArt, swallowArt } from '../halftone/illustrations'
import type { Painter } from '../halftone/engine'
import { lines, t, type CopyKey } from '../content/i18n'
import { EASE, FadeIn, RevealLines, StatSentence } from '../components/motion'
import { ReviewNote } from '../components/Review'

type N = 1 | 2 | 3 | 4

interface Scene {
  n: N
  art: Painter
  artLabel: CopyKey
  origin: [number, number]
}

const SCENES: Scene[] = [
  { n: 1, art: doorArt, artLabel: 'a11y.scene1Art', origin: [0.65, 0.9] },
  { n: 2, art: swallowArt, artLabel: 'a11y.scene2Art', origin: [0.35, 0.4] },
  { n: 3, art: searchArt, artLabel: 'a11y.scene3Art', origin: [0.5, 0.15] },
  { n: 4, art: meterArt, artLabel: 'a11y.scene4Art', origin: [0.2, 0.3] },
]

const k = (n: N, field: string) => `scenes.${n}.${field}` as CopyKey
/** 並非每個場景都有副標、數字、來源或註記。 */
const has = (n: N, field: string) => Boolean(t(k(n, field)))

/**
 * S2 四個場景：緊湊的編輯式敘事。
 * 每個場景一列（插畫＋文字，左右交錯），左側時間軸隨捲動畫出。
 */
export function Scenes() {
  const listRef = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: listRef, offset: ['start 70%', 'end 70%'] })
  const rail = useTransform(scrollYProgress, [0, 1], [reduce ? 1 : 0, 1])

  return (
    <section id="scenes" className="scenes" aria-labelledby="scenes-label">
      <div className="container">
        <FadeIn className="section-head">
          <p className="section-index">01</p>
          <p className="section-label" id="scenes-label">
            {t('scenes.section')}
          </p>
        </FadeIn>

        <div className="scenes-list" ref={listRef}>
          <div className="scenes-rail" aria-hidden="true">
            <motion.span style={{ scaleY: rail }} />
          </div>
          {SCENES.map((s, i) => (
            <SceneRow key={s.n} scene={s} flip={i % 2 === 1} />
          ))}
        </div>
      </div>
    </section>
  )
}

function SceneRow({ scene, flip }: { scene: Scene; flip: boolean }) {
  const reduce = useReducedMotion()
  const { n } = scene

  return (
    <article className={`scene ${flip ? 'is-flip' : ''}`} aria-labelledby={`scene-${n}-title`}>
      <span className="scene-dot" aria-hidden="true" />
      <motion.div
        className="scene-art"
        initial={reduce ? false : { opacity: 0, scale: 0.96 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 1.1, ease: EASE }}
      >
        <Halftone painter={scene.art} label={t(scene.artLabel)} className="halftone" origin={scene.origin} step={6} />
      </motion.div>

      <div className="scene-copy">
        <FadeIn className="scene-meta">
          <span className="scene-num">0{n}</span>
          <span className="scene-index">{t(k(n, 'index'))}</span>
          <span className="scene-sep" aria-hidden="true" />
          <span className="scene-label">{t(k(n, 'label'))}</span>
        </FadeIn>

        <RevealLines lines={lines(k(n, 'title'))} as="h3" id={`scene-${n}-title`} className="scene-title" />

        {has(n, 'subtitle') && (
          <FadeIn as="p" className="scene-subtitle" delay={0.08}>
            {t(k(n, 'subtitle'))}
          </FadeIn>
        )}

        {has(n, 'stat') && (
          <FadeIn className="scene-stat" delay={0.08}>
            <StatSentence text={t(k(n, 'stat'))} />
            {n === 3 && <ReviewNote kind="verify">{t('review.scene3')}</ReviewNote>}
            {n === 4 && <ReviewNote kind="verify">{t('review.scene4')}</ReviewNote>}
          </FadeIn>
        )}

        <FadeIn as="p" className="scene-body" delay={0.12}>
          {t(k(n, 'body'))}
        </FadeIn>

        <FadeIn as="p" className="scene-conclusion" delay={0.16}>
          <strong>{t(k(n, 'conclusion'))}</strong>
        </FadeIn>

        {has(n, 'source') && (
          <p className="scene-source">
            <span className="scene-source-label">Source</span>
            {t(k(n, 'source'))}
          </p>
        )}

        {has(n, 'note') && <ReviewNote kind="remove">{t(k(n, 'note'))}</ReviewNote>}
      </div>
    </article>
  )
}

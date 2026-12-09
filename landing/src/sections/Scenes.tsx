import { useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import photo from '../assets/photos/scene1-chat.webp'
import photoSm from '../assets/photos/scene1-chat-sm.webp'
import { Halftone } from '../halftone/Halftone'
import { meterArt, searchArt, swallowArt } from '../halftone/illustrations'
import type { Painter } from '../halftone/engine'
import { Phrases } from '../components/Phrases'
import { lines, t, type CopyKey } from '../content/i18n'
import { EASE, FadeIn, RevealLines, StatSentence } from '../components/motion'
import { ReviewNote } from '../components/Review'

type N = 1 | 2 | 3 | 4

const k = (n: N, field: string) => `scenes.${n}.${field}` as CopyKey
/** 並非每個場景都有副標、數字、來源或註記。 */
const has = (n: N, field: string) => Boolean(t(k(n, field)))

/* ═════════════ 場景一：首頁第一個、也最重要的內容段落 ═════════════ */

export function SceneFeature() {
  const reduce = useReducedMotion()
  return (
    <section id="scene-1" className="feature" aria-labelledby="scene-1-title">
      <div className="container feature-grid">
        <motion.figure
          className="feature-media"
          initial={reduce ? false : { opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 1.1, ease: EASE }}
        >
          <span className="feature-sun" aria-hidden="true" />
          <span className="feature-frame" aria-hidden="true" />
          <div className="feature-photo">
            <img
              src={photo}
              srcSet={`${photoSm} 576w, ${photo} 769w`}
              sizes="(max-width: 959px) 88vw, 460px"
              width={769}
              height={1024}
              alt={t('a11y.scene1Photo')}
              loading="lazy"
              decoding="async"
            />
          </div>
          <motion.figcaption
            className="feature-bubble"
            initial={reduce ? false : { opacity: 0, y: 12, scale: 0.96 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}
          >
            {t('scenes.1.subtitle')}
          </motion.figcaption>
        </motion.figure>

        <div className="feature-copy">
          <FadeIn className="scene-meta">
            <span className="scene-num">01</span>
            <span className="scene-index">{t('scenes.1.index')}</span>
            <span className="scene-sep" aria-hidden="true" />
            <span className="scene-label">{t('scenes.1.label')}</span>
          </FadeIn>

          <RevealLines lines={lines('scenes.1.title')} id="scene-1-title" className="feature-title" />

          <FadeIn as="p" className="scene-body" delay={0.1}>
            {t('scenes.1.body')}
          </FadeIn>

          <FadeIn as="p" className="scene-conclusion" delay={0.18}>
            {t('scenes.1.conclusion')}
          </FadeIn>

          <ReviewNote kind="remove">{t('scenes.1.note')}</ReviewNote>
        </div>
      </div>
    </section>
  )
}

/* ═════════════ 場景二～四：同一區塊內切換 ═════════════ */

interface Slide {
  n: N
  art: Painter
  artLabel: CopyKey
  origin: [number, number]
}

const SLIDES: Slide[] = [
  { n: 2, art: swallowArt, artLabel: 'a11y.scene2Art', origin: [0.35, 0.4] },
  { n: 3, art: searchArt, artLabel: 'a11y.scene3Art', origin: [0.5, 0.15] },
  { n: 4, art: meterArt, artLabel: 'a11y.scene4Art', origin: [0.2, 0.3] },
]

const SWIPE = 60

export function SceneShowcase() {
  const [active, setActive] = useState(0)
  const [dir, setDir] = useState(1)
  const reduce = useReducedMotion()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  const go = (i: number, focus = false) => {
    const next = (i + SLIDES.length) % SLIDES.length
    if (next === active) return
    setDir(next > active ? 1 : -1)
    setActive(next)
    if (focus) tabs.current[next]?.focus()
  }

  const onTabKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(active + 1, true)
    else if (e.key === 'ArrowLeft') go(active - 1, true)
    else if (e.key === 'Home') go(0, true)
    else if (e.key === 'End') go(SLIDES.length - 1, true)
    else return
    e.preventDefault()
  }

  const slide = SLIDES[active]
  const { n } = slide

  return (
    <section id="scenes" className="showcase" aria-labelledby="showcase-title">
      <div className="container">
        <div className="showcase-head">
          <FadeIn className="section-head">
            <p className="section-label">{t('scenes.section')}</p>
          </FadeIn>
          <RevealLines lines={[t('showcase.title')]} id="showcase-title" className="section-title" />
        </div>

        <div className="showcase-tabs" role="tablist" aria-label={t('showcase.tabs')} onKeyDown={onTabKey}>
          {SLIDES.map((s, i) => (
            <button
              key={s.n}
              ref={(el) => {
                tabs.current[i] = el
              }}
              role="tab"
              id={`scene-tab-${s.n}`}
              aria-selected={i === active}
              aria-controls="scene-panel"
              tabIndex={i === active ? 0 : -1}
              className={`showcase-tab ${i === active ? 'is-active' : ''}`}
              onClick={() => go(i)}
            >
              <span className="showcase-tab-num">0{s.n}</span>
              <span className="showcase-tab-label">
                <Phrases text={t(k(s.n, 'label'))} />
              </span>
              {i === active && <motion.span layoutId="tab-bar" className="showcase-tab-bar" transition={{ duration: 0.5, ease: EASE }} />}
            </button>
          ))}
        </div>

        <motion.div
          className="showcase-stage"
          onPanEnd={(_, info) => {
            if (Math.abs(info.offset.x) < SWIPE || Math.abs(info.offset.x) < Math.abs(info.offset.y)) return
            go(active + (info.offset.x < 0 ? 1 : -1))
          }}
          style={{ touchAction: 'pan-y' }}
        >
          <div className="showcase-art">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={n}
                className="showcase-art-inner"
                initial={reduce ? false : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? undefined : { opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                <Halftone painter={slide.art} label={t(slide.artLabel)} className="halftone" origin={slide.origin} step={6} />
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="showcase-panel" role="tabpanel" id="scene-panel" aria-labelledby={`scene-tab-${n}`}>
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.article
                key={n}
                className="showcase-copy"
                custom={dir}
                initial={reduce ? false : { opacity: 0, x: dir * 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? undefined : { opacity: 0, x: dir * -20 }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                <p className="scene-meta">
                  <span className="scene-num">0{n}</span>
                  <span className="scene-index">{t(k(n, 'index'))}</span>
                  <span className="scene-sep" aria-hidden="true" />
                  <span className="scene-label">{t(k(n, 'label'))}</span>
                </p>

                <h3 className="scene-title">
                  {lines(k(n, 'title')).map((l, i) => (
                    <span className="line-block" key={i}>
                      <Phrases text={l} />
                    </span>
                  ))}
                </h3>

                {has(n, 'subtitle') && <p className="scene-subtitle">{t(k(n, 'subtitle'))}</p>}

                {has(n, 'stat') && (
                  <div className="scene-stat">
                    <StatSentence text={t(k(n, 'stat'))} />
                    {n === 3 && <ReviewNote kind="verify">{t('review.scene3')}</ReviewNote>}
                    {n === 4 && <ReviewNote kind="verify">{t('review.scene4')}</ReviewNote>}
                  </div>
                )}

                <p className="scene-body">{t(k(n, 'body'))}</p>
                <p className="scene-conclusion">{t(k(n, 'conclusion'))}</p>

                {has(n, 'source') && (
                  <p className="scene-source">
                    <span className="scene-source-label">Source</span>
                    {t(k(n, 'source'))}
                  </p>
                )}
              </motion.article>
            </AnimatePresence>

            <div className="showcase-controls">
              <span className="showcase-count" aria-hidden="true">
                <strong>0{n}</strong> / 04
              </span>
              <div className="showcase-dots" aria-hidden="true">
                {SLIDES.map((s, i) => (
                  <span key={s.n} className={i === active ? 'is-active' : ''} />
                ))}
              </div>
              <div className="showcase-arrows">
                <button className="icon-btn" onClick={() => go(active - 1)} aria-label={t('showcase.prev')}>
                  <span aria-hidden="true">←</span>
                </button>
                <button className="icon-btn" onClick={() => go(active + 1)} aria-label={t('showcase.next')}>
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

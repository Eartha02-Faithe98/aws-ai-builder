import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Halftone } from '../halftone/Halftone'
import { handLeftArt, handRightArt, handsSparkArt } from '../halftone/illustrations'
import type { Painter } from '../halftone/engine'
import { lines, t } from '../content/i18n'
import { EASE, RevealChars } from '../components/motion'
import { Phrases } from '../components/Phrases'
import { ReviewTag } from '../components/Review'
import { useDemoFlow } from '../components/DemoFlow'

/** 主標第二行的語意斷點（只影響換行位置，不改字；文案變動時自動失效、改用自動斷詞）。 */
const HERO_HINTS = [undefined, ['你有多久沒', '好好說過', '一句心裡話了？']]

/**
 * 主視覺放大：雙手在 1000×1000 畫稿上再放大 ZOOM 倍、整體右移 SHIFT，
 * 右手手腕自然延伸出畫面右緣（像從畫外伸進來），指尖暖光落在偏右的中央。
 * 三層各自是一張點陣畫布，才能分別做「緩慢靠近」。
 */
const ZOOM = 1.32
const SHIFT = 70
const zoomed =
  (paint: Painter): Painter =>
  (ctx) => {
    ctx.save()
    ctx.translate(500 + SHIFT, 500)
    ctx.scale(ZOOM, ZOOM)
    ctx.translate(-500, -500)
    paint(ctx)
    ctx.restore()
  }
const LEFT = zoomed(handLeftArt)
const RIGHT = zoomed(handRightArt)
const SPARK = zoomed(handsSparkArt)
/** 指尖暖光在畫面中的位置（%），由上面的放大參數換算。 */
const GLOW = { left: `${(500 + SHIFT) / 10}%`, top: `${(500 + (482 - 500) * ZOOM) / 10}%` }

/** 在指尖之間緩緩上飄的暖橘微粒（純 CSS 動畫）。 */
const MOTES = [
  { x: -4, y: 6, s: 6, d: 0 },
  { x: 5, y: -3, s: 4, d: 1.6 },
  { x: -8, y: -6, s: 3, d: 3.1 },
  { x: 9, y: 7, s: 5, d: 4.4 },
  { x: 1, y: 11, s: 3, d: 2.3 },
  { x: -2, y: -10, s: 4, d: 5.2 },
]

/**
 * Hero：大字主標（粉圓）＋ 橘色重點句 ＋ 右側放大的點陣雙手。
 * 主視覺不再裝在圓框裡，而是貼齊畫面右緣、以柔和遮罩淡出。
 */
export function Hero() {
  const reduce = useReducedMotion()
  const { open } = useDemoFlow()

  const fade = (delay: number, y = 16) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.9, ease: EASE, delay },
        }

  return (
    <section id="top" className="hero" aria-labelledby="hero-title">
      <div className="container hero-grid">
        <div className="hero-copy">
          <motion.p className="eyebrow" {...fade(0.05)}>
            <span className="eyebrow-rule" aria-hidden="true" />
            {t('meta.brand')}
          </motion.p>

          <RevealChars
            lines={lines('hero.h1')}
            hints={HERO_HINTS}
            className="hero-h1"
            delay={0.15}
            id="hero-title"
          />

          <motion.p className="hero-accent" {...fade(1.1)}>
            <span className="hero-accent-text">
              <Phrases text={t('hero.h2')} />
            </span>
            <svg className="hero-accent-swash" viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true">
              <motion.path
                d="M3 11 C 60 3, 140 3, 200 8 S 280 13, 297 6"
                initial={reduce ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.1, ease: EASE, delay: 1.5 }}
              />
            </svg>
          </motion.p>

          <motion.p className="hero-sub" {...fade(1.3)}>
            {t('hero.sub')} <ReviewTag kind="confirm" note={t('review.heroFree')} />
          </motion.p>

          <motion.div className="hero-ctas" {...fade(1.45)}>
            <button className="btn btn-primary btn-lg" onClick={open}>
              {t('hero.cta')}
              <span className="btn-arrow" aria-hidden="true">
                →
              </span>
            </button>
            <a className="btn btn-link" href="#scene-1">
              {t('hero.cta2')}
            </a>
          </motion.div>

          <motion.p className="hero-micro" {...fade(1.6)}>
            <span className="micro-dot" aria-hidden="true" />
            {t('hero.micro')}
          </motion.p>
        </div>

        <div className="hero-visual">
          <div className="hero-stage" role="img" aria-label={t('a11y.heroArt')}>
            <span className="hero-glow" aria-hidden="true" style={GLOW} />
            <Drift from={-7} sway={-1.2} reduce={!!reduce}>
              <Halftone painter={LEFT} label="" className="halftone" step={6} mode="form" />
            </Drift>
            <Drift from={7} sway={1.2} reduce={!!reduce}>
              <Halftone painter={RIGHT} label="" className="halftone" step={6} mode="form" />
            </Drift>
            <div className="hero-layer" aria-hidden="true">
              <Halftone painter={SPARK} label="" className="halftone" step={5} mode="spread" origin={[0.57, 0.48]} />
            </div>
            <span className="hero-motes" aria-hidden="true" style={GLOW}>
              {MOTES.map((m, i) => (
                <span
                  key={i}
                  style={{
                    left: `${m.x}%`,
                    top: `${m.y}%`,
                    width: m.s,
                    height: m.s,
                    animationDelay: `${m.d}s`,
                  }}
                />
              ))}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}

/** 一隻手的圖層：進場時由外側緩緩靠近（from，單位 %），之後以極小幅度來回呼吸（sway）。 */
function Drift({
  from,
  sway,
  reduce,
  children,
}: {
  from: number
  sway: number
  reduce: boolean
  children: ReactNode
}) {
  return (
    <motion.div
      className="hero-layer"
      initial={reduce ? false : { x: `${from}%`, opacity: 0 }}
      animate={{ x: '0%', opacity: 1 }}
      transition={{ duration: 2.8, ease: EASE, delay: 0.2 }}
    >
      <motion.div
        className="hero-layer"
        animate={reduce ? undefined : { x: ['0%', `${sway}%`] }}
        transition={{ duration: 5.5, ease: 'easeInOut', repeat: Infinity, repeatType: 'mirror', delay: 3 }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

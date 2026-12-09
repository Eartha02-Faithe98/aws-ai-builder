import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { Halftone } from '../halftone/Halftone'
import { handsArt } from '../halftone/illustrations'
import { lines, t } from '../content/i18n'
import { EASE, RevealChars } from '../components/motion'
import { ReviewTag } from '../components/Review'
import { useDemoFlow } from '../components/DemoFlow'

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { open } = useDemoFlow()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const artY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 140])
  const artScale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.08])
  const copyY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -60])
  const copyOpacity = useTransform(scrollYProgress, [0, 0.8], [1, reduce ? 1 : 0.15])

  const fade = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 18 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 1, ease: EASE, delay },
        }

  return (
    <section id="top" className="hero" ref={ref}>
      <div className="container hero-grid">
        <motion.div className="hero-copy" style={{ y: copyY, opacity: copyOpacity }}>
          <motion.p className="eyebrow" {...fade(0.1)}>
            <span className="eyebrow-rule" aria-hidden="true" />
            {t('meta.brand')}
          </motion.p>
          <RevealChars lines={lines('hero.h1')} className="hero-h1" delay={0.25} />
          <motion.p className="hero-h2" {...fade(1.5)}>
            {t('hero.h2')}
          </motion.p>
          <motion.p className="hero-sub" {...fade(1.7)}>
            {t('hero.sub')} <ReviewTag kind="confirm" note={t('review.heroFree')} />
          </motion.p>
          <motion.div className="hero-ctas" {...fade(1.9)}>
            <button className="btn btn-primary btn-lg" onClick={open}>
              {t('hero.cta')}
              <span className="btn-arrow" aria-hidden="true">
                →
              </span>
            </button>
            <a className="btn btn-link" href="#how">
              {t('hero.cta2')}
            </a>
          </motion.div>
          <motion.p className="hero-micro" {...fade(2.05)}>
            <span className="micro-dot" aria-hidden="true" />
            {t('hero.micro')} <ReviewTag kind="confirm" note={t('review.heroFree')} />
          </motion.p>
        </motion.div>

        <motion.div className="hero-art" style={{ y: artY, scale: artScale }}>
          <Halftone
            painter={handsArt}
            label={t('a11y.heroArt')}
            className="halftone"
            step={6}
            mode="form"
            fit="cover"
            interactive
          />
        </motion.div>
      </div>
      <div className="hero-cue" aria-hidden="true">
        <span />
      </div>
    </section>
  )
}

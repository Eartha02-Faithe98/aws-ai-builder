import logo from '../assets/brand/newpage-logo-sm.webp'
import { t } from '../content/i18n'
import { FadeIn, RevealLines } from '../components/motion'
import { ReviewNote, ReviewTag } from '../components/Review'
import { useDemoFlow } from '../components/DemoFlow'

export function Closing() {
  const { open } = useDemoFlow()
  return (
    <>
      <section className="closing" aria-labelledby="closing-title">
        <div className="container closing-inner">
          <RevealLines lines={[t('hero.h2')]} id="closing-title" className="closing-title" />
          <FadeIn className="closing-ctas" delay={0.2}>
            <button className="btn btn-primary btn-lg" onClick={open}>
              {t('hero.cta')}
              <span className="btn-arrow" aria-hidden="true">
                →
              </span>
            </button>
            <p className="hero-micro">
              <span className="micro-dot" aria-hidden="true" />
              {t('hero.micro')} <ReviewTag kind="confirm" note={t('review.heroFree')} />
            </p>
          </FadeIn>
        </div>
      </section>

      <footer className="footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <img src={logo} alt={t('meta.brand')} width={120} height={151} loading="lazy" />
            <p className="footer-tagline">{t('footer.tagline')}</p>
          </div>
          <div className="footer-notes">
            <p className="footer-emergency">{t('footer.emergency')}</p>
            <ReviewNote kind="confirm">{t('review.emergency')}</ReviewNote>
            <p className="footer-demo">{t('footer.demo')}</p>
            <p className="footer-copy">{t('footer.copyright')}</p>
          </div>
        </div>
      </footer>
    </>
  )
}

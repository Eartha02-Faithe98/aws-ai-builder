import { Halftone } from '../halftone/Halftone'
import { bookArt } from '../halftone/illustrations'
import { t } from '../content/i18n'
import { FadeIn, RevealLines } from '../components/motion'
import { ReviewNote } from '../components/Review'

const ORIGIN: [number, number] = [0.5, 0.75]

/** S7 關於新頁（show_about_story）。創辦人故事未取得前不撰寫。 */
export function About() {
  return (
    <section id="about" className="about" aria-labelledby="about-title">
      <div className="container about-grid">
        <div className="about-art">
          <Halftone painter={bookArt} label={t('a11y.aboutArt')} className="halftone" origin={ORIGIN} step={7} />
        </div>
        <div className="about-copy">
          <FadeIn className="section-head">
            <p className="section-index">06</p>
            <p className="section-label">{t('about.section')}</p>
          </FadeIn>
          <RevealLines lines={[t('about.title')]} id="about-title" className="section-title" />
          <FadeIn as="p" className="about-body" delay={0.15}>
            {t('about.body')}
          </FadeIn>
          <ReviewNote kind="fill">{`${t('review.about')}${t('about.pending')}`}</ReviewNote>
        </div>
      </div>
    </section>
  )
}

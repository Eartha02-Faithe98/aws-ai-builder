import { t } from '../content/i18n'
import { testimonials } from '../content/testimonials'
import { FadeIn, RevealLines } from '../components/motion'
import { ReviewNote } from '../components/Review'

/**
 * S6 見證（show_testimonials，預設關閉）
 * 有真實資料時顯示資料；沒有時只顯示原文的「卡片格式」範本，
 * 並明確標示為範本，絕不填入虛構內容。
 */
export function Testimonials() {
  return (
    <section id="testimonials" className="testimonials" aria-labelledby="testimonials-title">
      <div className="container">
        <FadeIn className="section-head">
          <p className="section-index">05</p>
          <p className="section-label">{t('testimonials.section')}</p>
        </FadeIn>
        <RevealLines lines={[t('testimonials.title')]} id="testimonials-title" className="section-title" />

        <div className="testimonial-grid">
          {testimonials.length > 0 ? (
            testimonials.map((item) => (
              <FadeIn as="article" className="testimonial-card" key={item.consentRef}>
                <blockquote>「{item.quote}」</blockquote>
                <p className="testimonial-by">——{item.attribution}</p>
              </FadeIn>
            ))
          ) : (
            <FadeIn as="article" className="testimonial-card is-template">
              <blockquote>{t('testimonials.template')}</blockquote>
              <ReviewNote kind="fill">{t('testimonials.rule')}</ReviewNote>
            </FadeIn>
          )}
        </div>
      </div>
    </section>
  )
}

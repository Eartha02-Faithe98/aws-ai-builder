import logo from '../assets/brand/newpage-logo-sm.webp'
import { flags } from '../config/flags'
import { t } from '../content/i18n'
import { Phrases } from '../components/Phrases'
import { ReviewNote } from '../components/Review'

/**
 * Footer（V2）：純白、精簡留白。
 * 原本頁尾的大型深藍 CTA 已整合進「怎麼運作」區塊（Value.tsx），這裡不再重複。
 * 「關於新頁」（show_about_story）收在 Footer 中欄。
 */
export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <img src={logo} alt={t('meta.brand')} width={120} height={151} loading="lazy" />
          <p className="footer-tagline">
            <Phrases text={t('footer.tagline')} hints={['在這裡，', '話說一半，', '就被懂。']} />
          </p>
        </div>

        {flags.show_about_story && (
          <div id="about" className="footer-about">
            <h2 className="footer-about-title">{t('about.title')}</h2>
            <p>{t('about.body')}</p>
            <ReviewNote kind="fill">{`${t('review.about')}${t('about.pending')}`}</ReviewNote>
          </div>
        )}

        <div className="footer-notes">
          <p className="footer-emergency">{t('footer.emergency')}</p>
          <ReviewNote kind="confirm">{t('review.emergency')}</ReviewNote>
          <p className="footer-demo">{t('footer.demo')}</p>
          <p className="footer-copy">{t('footer.copyright')}</p>
        </div>
      </div>
    </footer>
  )
}

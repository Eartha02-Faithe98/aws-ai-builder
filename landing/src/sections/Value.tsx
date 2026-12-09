import { flags } from '../config/flags'
import { lines, t, type CopyKey } from '../content/i18n'
import { FadeIn, RevealLines } from '../components/motion'
import { Phrases } from '../components/Phrases'
import { ReviewNote, ReviewTag, WithBlanks } from '../components/Review'
import { useDemoFlow } from '../components/DemoFlow'

/**
 * 服務流程 × 信任 × CTA（V2：整合成同一個 Section）
 *
 *   1. 標題：怎麼運作
 *   2. 三步驟：大型編號 01／02／03，以細線串接（不用卡片）
 *   3. 下半部左右兩欄：
 *      左：信任條列（純白、簡潔）
 *      右：全區唯一的深藍 Highlight，內含橘色主要 CTA、免費初談資訊與輔助文字
 *   4. 先來聽聽（show_events）：精簡一列，不加背景或卡片
 *
 * 文案全部沿用原始 key；待確認標示原樣保留。
 */
/** CTA 標題只在逗號後換行（不改字；文案變動時自動失效）。 */
const CTA_HINTS = ['在這裡，', '話說一半，', '就被懂。']

const STEPS: CopyKey[] = ['how.step1', 'how.step2', 'how.step3']

const TRUST: { key: CopyKey; review?: CopyKey; kind?: 'confirm' | 'fill' }[] = [
  { key: 'trust.item1', review: 'review.trust1', kind: 'confirm' },
  { key: 'trust.item2' },
  { key: 'trust.item3', review: 'review.trust3', kind: 'fill' },
]

const EVENTS: { title: CopyKey; body: CopyKey }[] = [
  { title: 'events.card1.title', body: 'events.card1.body' },
  { title: 'events.card2.title', body: 'events.card2.body' },
  { title: 'events.card3.title', body: 'events.card3.body' },
]

/** 原文每一步的第一句是標題，其餘是說明；只做顯示上的拆分，不改字。 */
function splitStep(text: string) {
  const i = text.indexOf('。')
  return i === -1 ? { head: text, rest: '' } : { head: text.slice(0, i + 1), rest: text.slice(i + 1) }
}

export function Value() {
  const { open } = useDemoFlow()

  return (
    <section id="how" className="journey" aria-labelledby="how-title">
      <div className="container">
        <div className="journey-head">
          <FadeIn className="section-head">
            <p className="section-label">{t('how.section')}</p>
          </FadeIn>
          <RevealLines lines={lines('how.title')} id="how-title" className="section-title" />
        </div>

        <ol className="flow">
          {STEPS.map((key, i) => {
            const { head, rest } = splitStep(t(key))
            return (
              <FadeIn as="li" className="flow-step" key={key} delay={i * 0.12}>
                <span className="flow-num" aria-hidden="true">
                  0{i + 1}
                </span>
                <span className="flow-node" aria-hidden="true" />
                <h3 className="flow-head">
                  {head}
                  {i === 2 && <ReviewTag kind="confirm" note={t('review.howFree')} />}
                </h3>
                <p className="flow-rest">{rest}</p>
              </FadeIn>
            )
          })}
        </ol>

        <div className="journey-grid">
          <FadeIn className="trust" delay={0.05}>
            <h3 id="trust" className="trust-title">
              {lines('trust.title').map((l, i) => (
                <span className="line-block" key={i}>
                  <Phrases text={l} />
                </span>
              ))}
            </h3>
            <ul className="trust-list">
              {TRUST.map((item) => (
                <li className="trust-item" key={item.key}>
                  <svg className="check" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12.5 L10 17 L19 7.5" />
                  </svg>
                  <div>
                    <p className="trust-text">
                      <WithBlanks text={t(item.key)} />
                    </p>
                    {item.review && item.kind && <ReviewNote kind={item.kind}>{t(item.review)}</ReviewNote>}
                  </div>
                </li>
              ))}
            </ul>
          </FadeIn>

          <FadeIn className="cta-panel" delay={0.15}>
            <span className="cta-glow" aria-hidden="true" />
            <p className="cta-title">
              <Phrases text={t('hero.h2')} hints={CTA_HINTS} />
            </p>
            <button className="btn btn-accent btn-lg" onClick={open}>
              {t('hero.cta')}
              <span className="btn-arrow" aria-hidden="true">
                →
              </span>
            </button>
            <p className="hero-micro">
              <span className="micro-dot" aria-hidden="true" />
              {t('hero.micro')} <ReviewTag kind="confirm" note={t('review.heroFree')} />
            </p>
            <p className="cta-note">{t('how.conclusion')}</p>
          </FadeIn>
        </div>

        {flags.show_events && (
          <div id="events" className="events">
            <div className="events-head">
              <p className="section-label">{t('events.section')}</p>
              <h3 className="events-title">
                <Phrases text={t('events.title').replace('／', '')} />
              </h3>
            </div>
            <ul className="events-list">
              {EVENTS.map((e, i) => (
                <FadeIn as="li" className="event" key={e.title} delay={i * 0.08}>
                  <h4 className="event-title">{t(e.title)}</h4>
                  <p className="event-body">{t(e.body)}</p>
                </FadeIn>
              ))}
            </ul>
            <ReviewNote kind="confirm">{t('review.events')}</ReviewNote>
          </div>
        )}
      </div>
    </section>
  )
}

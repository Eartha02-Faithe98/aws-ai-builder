import { lines, t, type CopyKey } from '../content/i18n'
import { FadeIn, RevealLines } from '../components/motion'
import { ReviewNote } from '../components/Review'

const CARDS: { title: CopyKey; body: CopyKey; icon: 'talk' | 'read' | 'receipt' }[] = [
  { title: 'events.card1.title', body: 'events.card1.body', icon: 'talk' },
  { title: 'events.card2.title', body: 'events.card2.body', icon: 'read' },
  { title: 'events.card3.title', body: 'events.card3.body', icon: 'receipt' },
]

/**
 * 小型點陣圖示（純 SVG，原創）。
 * N／O = 深藍／暖橘大點，n／o = 小點，. = 留白。
 */
const GLYPHS: Record<'talk' | 'read' | 'receipt', string[]> = {
  talk: [
    'NNNNN....',
    'NNNNNN...',
    'NNNNNN...',
    'NNNNOOOO.',
    '.n.OOOOOO',
    '...OOOOOO',
    '....OOOO.',
    '......o..',
  ],
  read: [
    '.........',
    'nN.....Oo',
    'NNNn.oOOO',
    'NNNN.OOOO',
    'NNNN.OOOO',
    'NNNN.OOOO',
    '.nNNnOOo.',
    '....n....',
  ],
  receipt: [
    '.NNNNNNN.',
    '.N.....N.',
    '.N.nnn.N.',
    '.N.....N.',
    '.N.nnnnN.',
    '.N.....N.',
    '.N..OOON.',
    '.NoNoNoN.',
  ],
}

function DotIcon({ kind }: { kind: keyof typeof GLYPHS }) {
  const rows = GLYPHS[kind]
  return (
    <svg className="dot-icon" viewBox={`0 0 ${rows[0].length * 10} ${rows.length * 10}`} aria-hidden="true">
      {rows.flatMap((row, y) =>
        Array.from(row).map((ch, x) =>
          ch === '.' ? null : (
            <circle
              key={`${x}-${y}`}
              cx={x * 10 + 5}
              cy={y * 10 + 5}
              r={ch === ch.toUpperCase() ? 4.3 : 2.4}
              className={ch.toLowerCase() === 'o' ? 'fill-o' : 'fill-n'}
            />
          ),
        ),
      )}
    </svg>
  )
}

export function Events() {
  return (
    <section id="events" className="events" aria-labelledby="events-title">
      <div className="container">
        <FadeIn className="section-head">
          <p className="section-index">03</p>
          <p className="section-label">{t('events.section')}</p>
        </FadeIn>
        <RevealLines lines={lines('events.title')} id="events-title" className="section-title" />
        <ReviewNote kind="confirm">{t('review.events')}</ReviewNote>

        <div className="events-grid">
          {CARDS.map((c, i) => (
            <FadeIn as="article" className="event-card" key={c.title} delay={i * 0.12}>
              <div className="event-top">
                <span className="event-num">0{i + 1}</span>
                <DotIcon kind={c.icon} />
              </div>
              <h3 className="event-title">{t(c.title)}</h3>
              <p className="event-body">{t(c.body)}</p>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

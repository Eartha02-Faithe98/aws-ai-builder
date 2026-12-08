import { Fragment, useState } from 'react'
import { flags } from '../config/flags'
import { t, type CopyKey } from '../content/i18n'

type Kind = 'verify' | 'confirm' | 'fill' | 'remove'

const label: Record<Kind, CopyKey> = {
  verify: 'review.verify',
  confirm: 'review.confirm',
  fill: 'review.fill',
  remove: 'review.remove',
}

/** 上線前審閱標記。show_review_notes = false 時完全不渲染。 */
export function ReviewTag({ kind, note }: { kind: Kind; note?: string }) {
  if (!flags.show_review_notes) return null
  return (
    <span className={`review-tag review-${kind}`} title={note}>
      {t(label[kind])}
    </span>
  )
}

export function ReviewNote({ kind, children }: { kind: Kind; children: string }) {
  if (!flags.show_review_notes) return null
  return (
    <p className={`review-note review-${kind}`}>
      <span className="review-tag">{t(label[kind])}</span>
      <span>{children}</span>
    </p>
  )
}

/** 把原文中的「【】」換成可辨識的待補欄位，不填任何假數字。 */
export function WithBlanks({ text }: { text: string }) {
  const parts = text.split('【】')
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {p}
          {i < parts.length - 1 && (
            <span className="blank" aria-label={t('review.fill')}>
              【{flags.show_review_notes ? t('review.fill') : '　'}】
            </span>
          )}
        </Fragment>
      ))}
    </>
  )
}

export function ReviewBadge() {
  const [open, setOpen] = useState(true)
  if (!flags.show_review_notes || !open) return null
  return (
    <aside className="review-badge" aria-label={t('review.badge')}>
      <span className="review-badge-dot" aria-hidden="true" />
      <strong>{t('review.badge')}</strong>
      <span className="review-badge-hint">{t('review.badgeHint')}</span>
      <button className="review-badge-close" onClick={() => setOpen(false)} aria-label={t('a11y.close')}>
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  )
}

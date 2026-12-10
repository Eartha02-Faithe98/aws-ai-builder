import { useState } from 'react'
import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import mark from '../assets/brand/newpage-mark-sm.webp'
import { flags } from '../config/flags'
import { t, type CopyKey } from '../content/i18n'
import { useDemoFlow } from '../components/DemoFlow'

const links: { href: string; key: CopyKey; show: boolean }[] = [
  { href: '#scene-1', key: 'nav.scenes', show: true },
  { href: '#how', key: 'nav.how', show: true },
  { href: '#events', key: 'nav.events', show: flags.show_events },
  { href: '#trust', key: 'nav.trust', show: true },
  { href: '#about', key: 'nav.about', show: flags.show_about_story },
]

export function Nav() {
  const { scrollY, scrollYProgress } = useScroll()
  const [solid, setSolid] = useState(false)
  const { open } = useDemoFlow()
  useMotionValueEvent(scrollY, 'change', (v) => setSolid(v > 24))

  return (
    <header className={`nav ${solid ? 'is-solid' : ''}`}>
      <motion.div className="nav-progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" />
      <div className="container nav-inner">
        <a href="#top" className="nav-brand" aria-label={t('nav.home')}>
          <img src={mark} alt="" width={44} height={35} />
          <span className="nav-brand-text">
            <span className="nav-brand-zh">{t('meta.brandZh')}</span>
            <span className="nav-brand-en">{t('meta.brandEn')}</span>
          </span>
        </a>
        <nav aria-label="primary">
          <ul className="nav-links">
            {links
              .filter((l) => l.show)
              .map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{t(l.key)}</a>
                </li>
              ))}
          </ul>
        </nav>
        <button className="btn btn-primary btn-sm" onClick={open}>
          {t('nav.cta')}
        </button>
      </div>
    </header>
  )
}

import { MotionConfig } from 'motion/react'
import { flags } from './config/flags'
import { DemoFlowProvider } from './components/DemoFlow'
import { ReviewBadge } from './components/Review'
import { ChatLauncher } from './components/ChatLauncher'
import { Nav } from './sections/Nav'
import { Hero } from './sections/Hero'
import { SceneFeature, SceneShowcase } from './sections/Scenes'
import { Value } from './sections/Value'
import { Testimonials } from './sections/Testimonials'
import { Footer } from './sections/Footer'

/**
 * 首頁資訊架構（v1 改版）
 * Hero → 場景一（照片）→ 場景二～四（同區塊切換）→ 服務流程＋信任＋CTA（同一區塊）→ Footer
 */
export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <DemoFlowProvider>
        <Nav />
        <main>
          <Hero />
          <SceneFeature />
          <SceneShowcase />
          <Value />
          {flags.show_testimonials && <Testimonials />}
        </main>
        <Footer />
        <ReviewBadge />
        {flags.show_ai_chat && <ChatLauncher />}
      </DemoFlowProvider>
    </MotionConfig>
  )
}

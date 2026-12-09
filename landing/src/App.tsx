import { MotionConfig } from 'motion/react'
import { flags } from './config/flags'
import { DemoFlowProvider } from './components/DemoFlow'
import { ReviewBadge } from './components/Review'
import { Nav } from './sections/Nav'
import { Hero } from './sections/Hero'
import { Scenes } from './sections/Scenes'
import { How } from './sections/How'
import { Events } from './sections/Events'
import { Trust } from './sections/Trust'
import { Testimonials } from './sections/Testimonials'
import { About } from './sections/About'
import { Closing } from './sections/Closing'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <DemoFlowProvider>
        <Nav />
        <main>
          <Hero />
          <Scenes />
          <How />
          {flags.show_events && <Events />}
          <Trust />
          {flags.show_testimonials && <Testimonials />}
          {flags.show_about_story && <About />}
        </main>
        <Closing />
        <ReviewBadge />
      </DemoFlowProvider>
    </MotionConfig>
  )
}

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// 自行託管標題字型（不向第三方字型服務發出請求）；內文使用系統繁中無襯線字
import '@fontsource/noto-serif-tc/500.css'
import '@fontsource/noto-serif-tc/700.css'
import '@fontsource/fraunces/400.css'
import '@fontsource/fraunces/400-italic.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

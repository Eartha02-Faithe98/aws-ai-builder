import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig, type Connect, type Plugin } from 'vite'

// 開發時把 chatbot API 轉給本機後端（backend/main.py），前端不用處理 CORS。
// 後端不在 :8000 時：BACKEND_URL=http://localhost:9000 npm run dev
const backend = process.env.BACKEND_URL ?? 'http://localhost:8000'

// 本機 dev／preview 也比照 netlify.toml：/chat、/chat/任何子路徑 → chat/index.html
const chatRewrite: Connect.NextHandleFunction = (req, _res, next) => {
  const path = req.url?.split('?')[0] ?? ''
  if (path === '/chat' || (path.startsWith('/chat/') && !path.includes('.'))) req.url = '/chat/index.html'
  next()
}
const chatRoute = (): Plugin => ({
  name: 'chat-route',
  configureServer: (server) => void server.middlewares.use(chatRewrite),
  configurePreviewServer: (server) => void server.middlewares.use(chatRewrite),
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), chatRoute()],
  // 兩個頁面：首頁 index.html、獨立 AI 助手 chat/index.html（輸出成 dist/chat/index.html，
  // 靜態主機直接以 /chat/ 提供，重新整理也不需要前端路由）
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        chat: resolve(import.meta.dirname, 'chat/index.html'),
      },
    },
  },
  server: {
    // 示範模式的標籤與諮商師資料和後端共用 backend/data（見 src/lib/matching.ts）
    fs: { allow: ['.', '../backend/data', '../backend/chatbot/crisis_keywords.txt'] },
    proxy: {
      '/api': backend,
      '/health': backend,
    },
  },
})

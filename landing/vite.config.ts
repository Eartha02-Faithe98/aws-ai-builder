import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// 開發時把 chatbot API 轉給本機後端（backend/main.py），前端不用處理 CORS。
// 後端不在 :8000 時：BACKEND_URL=http://localhost:9000 npm run dev
const backend = process.env.BACKEND_URL ?? 'http://localhost:8000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // 示範模式的標籤與諮商師資料和後端共用 backend/data（見 src/lib/matching.ts）
    fs: { allow: ['.', '../backend/data', '../backend/chatbot/crisis_keywords.txt'] },
    proxy: {
      '/api': backend,
      '/health': backend,
    },
  },
})

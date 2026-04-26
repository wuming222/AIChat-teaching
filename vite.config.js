import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // 预构建高频依赖，减少 dev 首次启动和热更新抖动
    include: ['react', 'react-dom', 'react-virtuoso'],
  },
  build: {
    target: 'es2020',
    // 适度放宽告警阈值，避免中等体积 chunk 频繁噪音
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          markdown: [
            'react-markdown',
            'remark-gfm',
            'remark-math',
            'rehype-raw',
            'rehype-highlight',
            'rehype-katex',
            'katex',
          ],
        },
      },
    },
  },
})

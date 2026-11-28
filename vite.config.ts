import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' — приложение работает из любой подпапки (GitHub Pages, Netlify и т.п.)
export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    // Метка сборки: по ней видно, какая версия открыта на телефоне.
    __BUILD_ID__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    target: 'es2020',
    cssCodeSplit: false,
  },
})

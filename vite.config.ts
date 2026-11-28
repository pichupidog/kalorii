import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' — приложение работает из любой подпапки (GitHub Pages, Netlify и т.п.)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
  },
})

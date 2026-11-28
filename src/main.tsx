import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'

const container = document.getElementById('root')
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      // updateViaCache: 'none' — сам service worker всегда проверяется по сети,
      // иначе кеш GitHub Pages может держать старую версию до 10 минут.
      .register('./sw.js', { updateViaCache: 'none' })
      .catch((error) => {
        console.warn('Service worker не зарегистрирован', error)
      })
  })
}

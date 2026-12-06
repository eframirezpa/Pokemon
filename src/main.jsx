import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// Idiomas: tiene que estar listo antes del primer render
import './i18n'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext'

// Vite avisa cuando falla la precarga de un chunk (típico tras un despliegue con
// la pestaña abierta): se recarga una vez para traer la versión nueva.
window.addEventListener('vite:preloadError', () => {
  try {
    if (sessionStorage.getItem('eb-recarga-por-chunk')) return
    sessionStorage.setItem('eb-recarga-por-chunk', '1')
  } catch { return }
  window.location.reload()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)

// Si la app arrancó bien, el próximo fallo de chunk vuelve a poder recargar.
setTimeout(() => { try { sessionStorage.removeItem('eb-recarga-por-chunk') } catch { /* noop */ } }, 10000)

// Service worker (public/sw.js): guarda el cascarón y los sprites para que la
// sala abra rápido con mala señal. Solo en producción: en desarrollo estorba
// a la recarga en caliente de Vite.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })
}

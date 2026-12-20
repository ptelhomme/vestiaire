import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts/instrument-sans.css'
import './index.css'
import App from './App.jsx'
import { registerSW } from 'virtual:pwa-register'

if (window.Capacitor?.isNativePlatform?.()) {
  // Dans l'APK, les fichiers sont déjà sur le téléphone : pas de cache hors ligne,
  // sinon une ancienne version resterait affichée après une mise à jour de l'APK.
  navigator.serviceWorker?.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()))
  caches?.keys().then((keys) => keys.forEach((k) => caches.delete(k)))
} else {
  // Sur PC : la nouvelle version s'installe et la page se recharge d'elle-même
  registerSW({ immediate: true })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

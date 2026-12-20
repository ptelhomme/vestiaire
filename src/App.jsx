import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_SETTINGS, setLogMode } from './lib/db'
import { detectPlatform, MODULES, rightFor } from './lib/access'
import { seedIfEmpty } from './lib/seed'
import { pushWidgetSummary } from './lib/widget'
import { AppCtx, Locked, Btn, Modal } from './ui/kit'
import { log } from './lib/db'
import { Icon } from './ui/icons'
import Accueil from './modules/Accueil'
import Referentiels from './modules/Referentiels'
import Collaborateurs from './modules/Collaborateurs'
import Imports from './modules/Imports'
import Dotations from './modules/Dotations'
import Stock from './modules/Stock'
import Restitutions from './modules/Restitutions'
import Rapports from './modules/Rapports'
import Administration from './modules/Administration'
import Parametres from './modules/Parametres'
import Manuel from './modules/Manuel'
import APropos from './modules/APropos'

const VIEWS = {
  accueil: Accueil, referentiels: Referentiels, collaborateurs: Collaborateurs, imports: Imports,
  dotations: Dotations, stock: Stock, restitutions: Restitutions, rapports: Rapports,
  administration: Administration, parametres: Parametres, manuel: Manuel, apropos: APropos,
}

// Barre du bas sur téléphone : 4 modules + « Plus »
const MOBILE_BAR = ['accueil', 'collaborateurs', 'dotations', 'stock']

function parseHash() {
  const [, mod = 'accueil', ...rest] = (window.location.hash || '#/accueil').split('/')
  return { mod: VIEWS[mod] ? mod : 'accueil', param: rest.join('/') }
}

export default function App() {
  const [route, setRoute] = useState(parseHash)
  const [mode, setModeState] = useState('simple')
  const [platform, setPlatform] = useState(detectPlatform)
  const [toast, setToast] = useState(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [quitAsk, setQuitAsk] = useState(false)
  const [closed, setClosed] = useState(false)

  const settingsRows = useLiveQuery(() => db.settings.toArray(), [])
  const settings = useMemo(() => {
    const s = { ...DEFAULT_SETTINGS }
    for (const r of settingsRows || []) s[r.key] = r.value
    return s
  }, [settingsRows])

  useEffect(() => { seedIfEmpty().then(() => setReady(true)) }, [])
  // Tient à jour le widget Android dès que collaborateurs, dotations ou stock changent
  const widgetTick = useLiveQuery(async () => [await db.collaborateurs.count(), await db.dotations.toArray(), await db.stock.toArray()], [])
  useEffect(() => { if (ready && widgetTick) pushWidgetSummary(settings) }, [ready, widgetTick, settings])
  useEffect(() => {
    const on = () => { setRoute(parseHash()); setMoreOpen(false); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)')
    const on = () => setPlatform(detectPlatform())
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])

  const setMode = useCallback((m) => { setModeState(m); setLogMode(m) }, [])
  const notify = useCallback((text, tone = 'ok') => {
    setToast({ text, tone, id: Date.now() })
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3600)
    return () => clearTimeout(t)
  }, [toast])

  // Quitter proprement : retour en Utilisateur simple, journal, puis fermeture de l'application
  const quitter = async () => {
    setQuitAsk(false)
    await log('Sortie de l’application')
    setMode('simple')
    if (window.Capacitor?.isNativePlatform?.()) {
      const { App: CapApp } = await import('@capacitor/app')
      await CapApp.exitApp()
      return
    }
    window.close()
    // Un navigateur refuse parfois de fermer la fenêtre : on affiche alors l'écran de fin de session
    setTimeout(() => setClosed(true), 300)
  }

  const can = useCallback((moduleId, level = 'view') => {
    const r = rightFor(mode, platform, moduleId)
    if (level === 'view') return r !== 'none'
    return r === 'edit'
  }, [mode, platform])
  const isAdmin = mode === 'admin'

  const ctx = { mode, setMode, platform, settings, notify, can, isAdmin, go: (h) => { window.location.hash = h } }
  const visible = MODULES.filter((m) => can(m.id))
  const View = VIEWS[route.mod]
  const allowed = can(route.mod)

  return (
    <AppCtx.Provider value={ctx}>
      <div className={`shell shell-${platform}`}>
        <aside className="side" aria-label="Navigation principale">
          <a href="#/accueil" className="brand">
            <img src="./logo.png" alt="" width="52" height="52" />
            <span>
              <b>Vestiaire</b>
              <small>{settings.hotelName}</small>
            </span>
          </a>
          <nav>
            {visible.map((m) => (
              <a key={m.id} href={`#/${m.id}`} className={route.mod === m.id ? 'on' : ''}
                aria-current={route.mod === m.id ? 'page' : undefined}>
                <Icon name={m.id} /> {m.label}
              </a>
            ))}
          </nav>
          <button type="button" className="quit-btn" onClick={() => setQuitAsk(true)}>
            <Icon name="quitter" /> Quitter
          </button>
          <ModeBadge mode={mode} platform={platform} />
        </aside>

        <main className="main" id="contenu">
          <div className="topbar">
            <a href="#/accueil" className="brand brand-sm">
              <img src="./logo.png" alt="" width="36" height="36" /> <b>Vestiaire</b>
            </a>
            <ModeBadge mode={mode} platform={platform} compact />
          </div>
          {!ready ? <p className="muted pad">Chargement…</p> : allowed ? <View param={route.param} /> : <Locked />}
        </main>

        <nav className="bottombar" aria-label="Navigation mobile">
          {MOBILE_BAR.filter((id) => can(id)).map((id) => (
            <a key={id} href={`#/${id}`} className={route.mod === id ? 'on' : ''}>
              <Icon name={id} /><span>{MODULES.find((m) => m.id === id).label}</span>
            </a>
          ))}
          <button type="button" className={moreOpen ? 'on' : ''} onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen}>
            <Icon name="plus" /><span>Plus</span>
          </button>
        </nav>
        {moreOpen && (
          <div className="sheet" role="dialog" aria-label="Autres modules">
            <div className="sheet-backdrop" onClick={() => setMoreOpen(false)} />
            <div className="sheet-panel">
              {visible.filter((m) => !MOBILE_BAR.includes(m.id)).map((m) => (
                <a key={m.id} href={`#/${m.id}`}><Icon name={m.id} /> {m.label}</a>
              ))}
              <button type="button" className="sheet-quit" onClick={() => { setMoreOpen(false); setQuitAsk(true) }}><Icon name="quitter" /> Quitter</button>
            </div>
          </div>
        )}
        <Modal open={quitAsk} title="Quitter Vestiaire" onClose={() => setQuitAsk(false)}
          footer={<><Btn onClick={() => setQuitAsk(false)}>Annuler</Btn><Btn kind="primary" onClick={quitter}>Quitter</Btn></>}>
          <p>Toutes les saisies sont déjà enregistrées sur cet appareil. {mode === 'admin' ? 'Le mode Administrateur sera fermé.' : ''}</p>
        </Modal>
        {closed && (
          <div className="closed-screen" role="dialog" aria-label="Session fermée">
            <img src="./logo.png" alt="" width="96" height="96" />
            <h1>Session fermée</h1>
            <p>Vous pouvez fermer cette fenêtre.</p>
            <Btn kind="accent" onClick={() => { setClosed(false); window.location.hash = '#/accueil' }}>Rouvrir Vestiaire</Btn>
          </div>
        )}
        {toast && <div key={toast.id} className={`toast toast-${toast.tone}`} role="status">{toast.text}</div>}
      </div>
    </AppCtx.Provider>
  )
}

function ModeBadge({ mode, platform, compact }) {
  const plat = platform === 'mobile' ? 'Mobile' : 'Windows'
  return (
    <a href="#/parametres" className={`mode-badge mode-${mode}${compact ? ' compact' : ''}`} title="Changer de mode dans Paramètres">
      <span className="dot" aria-hidden="true" />
      <span>{mode === 'admin' ? 'Administrateur' : 'Utilisateur simple'}{!compact && <small> · {plat}</small>}</span>
    </a>
  )
}

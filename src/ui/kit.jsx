import { createContext, useContext, useEffect, useRef, useState } from 'react'

export const AppCtx = createContext(null)
export const useApp = () => useContext(AppCtx)

export function PageHead({ title, lead, actions }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}

export function Btn({ kind = 'default', small, className = '', ...p }) {
  return <button type="button" className={`btn btn-${kind}${small ? ' btn-sm' : ''} ${className}`} {...p} />
}

export function Field({ label, hint, children, wide }) {
  return (
    <label className={`field${wide ? ' field-wide' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export function Select({ value, onChange, options, placeholder = '—', ...p }) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...p}>
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  )
}

export function Modal({ open, title, onClose, children, footer, size }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className={`modal ${size === 'lg' ? 'modal-lg' : ''}`} onClose={onClose} onCancel={onClose}>
      {open && (
        <>
          <div className="modal-head">
            <h2>{title}</h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">×</button>
          </div>
          <div className="modal-body">{children}</div>
          {footer && <div className="modal-foot">{footer}</div>}
        </>
      )}
    </dialog>
  )
}

export function useConfirm() {
  const [state, setState] = useState(null)
  const ask = (message, { confirmLabel = 'Confirmer', danger = false } = {}) =>
    new Promise((resolve) => setState({ message, confirmLabel, danger, resolve }))
  const close = (v) => { state?.resolve(v); setState(null) }
  const node = (
    <Modal open={!!state} title="Confirmation" onClose={() => close(false)}
      footer={<>
        <Btn onClick={() => close(false)}>Annuler</Btn>
        <Btn kind={state?.danger ? 'danger' : 'primary'} onClick={() => close(true)}>{state?.confirmLabel}</Btn>
      </>}>
      <p>{state?.message}</p>
    </Modal>
  )
  return [ask, node]
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <div className="empty-body">{children}</div>}
    </div>
  )
}

export function Locked({ what = 'ce module' }) {
  return (
    <div className="locked">
      <p className="empty-title">Accès réservé à l’Administrateur</p>
      <p>Votre mode actuel ne permet pas d’ouvrir {what}. Passez en mode Administrateur dans <a href="#/parametres">Paramètres</a>.</p>
    </div>
  )
}

/* Affichage d'une taille.
   Hors cuisine : chiffre seul, équivalence lettre en discret, aucune couleur.
   Cuisine : pastille de couleur + chiffre + nom de la couleur. */
export function Size({ value, cuisine, typeTaille }) {
  const { settings } = useApp()
  if (!value) return <span className="muted">—</span>
  if (value === 'TU') return <span className="size">Taille unique</span>
  if (typeTaille === 'chaussure') return <span className="size">{value}</span>
  const g = settings.grilleVetements.find((x) => x.num === String(value))
  if (cuisine && g) {
    return (
      <span className="size size-color">
        <i className="swatch" style={{ background: g.couleur }} aria-hidden="true" />
        <b>{value}</b> <span className="size-name">{g.nomCouleur}</span>
      </span>
    )
  }
  return (
    <span className="size">
      <b>{value}</b>{g?.lettre && <span className="size-eq"> ({g.lettre})</span>}
    </span>
  )
}

export function SizeSelect({ value, onChange, typeTaille, cuisine, ...p }) {
  const { settings } = useApp()
  if (typeTaille === 'unique') return <input value="Taille unique" disabled />
  const opts = typeTaille === 'chaussure'
    ? settings.grilleChaussures.map((n) => ({ value: n, label: n }))
    : settings.grilleVetements.map((g) => ({
        value: g.num,
        label: cuisine ? `${g.num} · ${g.nomCouleur}` : `${g.num}  (équiv. ${g.lettre})`,
      }))
  return <Select value={value} onChange={onChange} options={opts} {...p} />
}

export function Stat({ label, value, tone, href }) {
  const body = (
    <>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </>
  )
  return href
    ? <a className={`stat stat-${tone || 'plain'}`} href={href}>{body}</a>
    : <div className={`stat stat-${tone || 'plain'}`}>{body}</div>
}

export function Tag({ tone = 'plain', children }) {
  return <span className={`tag tag-${tone}`}>{children}</span>
}

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR') : '—')
export const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—')

export function Search({ value, onChange, placeholder = 'Rechercher…' }) {
  return (
    <input type="search" className="search" value={value} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)} aria-label={placeholder} />
  )
}

export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

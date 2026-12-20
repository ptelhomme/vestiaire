// Modes d'accès : Utilisateur simple / Administrateur, selon la plateforme.
// mobile  = application Android (ou navigateur de téléphone)
// windows = interface Web installée sur ordinateur

export function detectPlatform() {
  if (window.Capacitor?.isNativePlatform?.()) return 'mobile'
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const ua = navigator.userAgent || ''
  if (/Android|iPhone|iPad|Mobile/i.test(ua) && coarse) return 'mobile'
  return 'windows'
}

export const MODULES = [
  { id: 'accueil', label: 'Accueil' },
  { id: 'referentiels', label: 'Référentiels' },
  { id: 'collaborateurs', label: 'Collaborateurs' },
  { id: 'imports', label: 'Imports' },
  { id: 'dotations', label: 'Dotations' },
  { id: 'stock', label: 'Stock' },
  { id: 'restitutions', label: 'Restitutions' },
  { id: 'rapports', label: 'Requêtes & Rapports' },
  { id: 'administration', label: 'Administration' },
  { id: 'parametres', label: 'Paramètres' },
  { id: 'manuel', label: 'Manuel d\u2019utilisation' },
  { id: 'apropos', label: 'À propos' },
]

// Droits : 'none' | 'view' | 'edit'
// Administrateur : accès complet sur les deux plateformes.
const SIMPLE = {
  mobile: {
    accueil: 'view', referentiels: 'view', collaborateurs: 'view', imports: 'none',
    dotations: 'edit', stock: 'view', restitutions: 'edit', rapports: 'view',
    administration: 'none', parametres: 'view', manuel: 'view', apropos: 'view',
  },
  windows: {
    accueil: 'view', referentiels: 'none', collaborateurs: 'view', imports: 'none',
    dotations: 'view', stock: 'view', restitutions: 'none', rapports: 'view',
    administration: 'none', parametres: 'view', manuel: 'view', apropos: 'view',
  },
}

export function rightFor(mode, platform, moduleId) {
  if (mode === 'admin') return 'edit'
  return SIMPLE[platform]?.[moduleId] ?? 'none'
}

// Actions réservées à l'Administrateur, quelle que soit la plateforme
export const ADMIN_ONLY = {
  validerDotation: 'Valider une dotation complète et attribuer le code',
  modifierCollaborateur: 'Créer ou modifier un collaborateur',
  entreeStock: 'Saisir une entrée ou un ajustement de stock',
}

export function rightsTable() {
  return MODULES.map((m) => ({
    ...m,
    mobileSimple: SIMPLE.mobile[m.id],
    windowsSimple: SIMPLE.windows[m.id],
    admin: 'edit',
  }))
}

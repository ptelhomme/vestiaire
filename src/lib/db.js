import Dexie from 'dexie'

export const db = new Dexie('vestiaire-uniformes')

db.version(1).stores({
  services: '++id, nom',
  postes: '++id, nom, serviceId',
  articles: '++id, nom, typeTaille',
  catalogue: '++id, posteId, articleId, [posteId+articleId]',
  collaborateurs: '++id, nom, serviceId, posteId, code, actif',
  stock: '++id, articleId, [articleId+taille]',
  mouvements: '++id, date, type, articleId, collaborateurId',
  dotations: '++id, collaborateurId, statut, date',
  restitutions: '++id, collaborateurId, date',
  journal: '++id, date',
  settings: 'key',
})

/* ---------- Grilles de tailles ---------- */

// Hors cuisine : la taille stockée est toujours numérique. La lettre n'est qu'un affichage.
// Cuisine : chaque taille a une couleur (règles métier, modifiables dans Référentiels > Tailles).
export const DEFAULT_GRILLE_VETEMENTS = [
  { num: '34', lettre: 'XXS', couleur: '#e9e4d8', nomCouleur: 'Écru' },
  { num: '36', lettre: 'XS', couleur: '#8a9099', nomCouleur: 'Gris' },
  { num: '38', lettre: 'S', couleur: '#2f8a4c', nomCouleur: 'Vert' },
  { num: '40', lettre: 'M', couleur: '#2a5fae', nomCouleur: 'Bleu' },
  { num: '42', lettre: 'L', couleur: '#c0392b', nomCouleur: 'Rouge' },
  { num: '44', lettre: 'XL', couleur: '#1f1f1f', nomCouleur: 'Noir' },
  { num: '46', lettre: 'XXL', couleur: '#e08a1e', nomCouleur: 'Orange' },
  { num: '48', lettre: '3XL', couleur: '#6d3fa0', nomCouleur: 'Violet' },
  { num: '50', lettre: '4XL', couleur: '#7a4a2a', nomCouleur: 'Marron' },
  { num: '52', lettre: '5XL', couleur: '#d4b000', nomCouleur: 'Jaune' },
]

export const DEFAULT_GRILLE_CHAUSSURES = Array.from({ length: 13 }, (_, i) => String(35 + i))

export const TYPES_TAILLE = {
  haut: 'Haut (veste, chemise, tunique)',
  bas: 'Bas (pantalon, jupe)',
  chaussure: 'Chaussures (pointure)',
  unique: 'Taille unique',
}

export const DEFAULT_SETTINGS = {
  hotelName: 'Hôtel Palais de la Méditerranée',
  // SHA-256 de « 1234 », à changer à la première connexion Administrateur
  adminPinHash: '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4',
  pinIsDefault: true,
  grilleVetements: DEFAULT_GRILLE_VETEMENTS,
  grilleChaussures: DEFAULT_GRILLE_CHAUSSURES,
  couleursConfirmees: false,
  seuilDefaut: 3,
}

export async function getSettings() {
  const rows = await db.settings.toArray()
  const s = { ...DEFAULT_SETTINGS }
  for (const r of rows) s[r.key] = r.value
  return s
}

export async function setSetting(key, value) {
  await db.settings.put({ key, value })
}

let currentMode = 'simple'
export function setLogMode(m) { currentMode = m }

export async function log(action, detail = '') {
  const mode = currentMode
  await db.journal.add({ date: new Date().toISOString(), mode, action, detail })
}

/* ---------- Stock ---------- */

export const TAILLE_UNIQUE = 'TU'

export async function stockQty(articleId, taille) {
  const row = await db.stock.where('[articleId+taille]').equals([articleId, taille]).first()
  return row?.quantite ?? 0
}

export async function moveStock({ articleId, taille, delta, type, collaborateurId = null, ref = '', note = '' }) {
  const row = await db.stock.where('[articleId+taille]').equals([articleId, taille]).first()
  const next = (row?.quantite ?? 0) + delta
  if (next < 0) throw new Error('Stock insuffisant')
  if (row) await db.stock.update(row.id, { quantite: next })
  else await db.stock.add({ articleId, taille, quantite: next })
  await db.mouvements.add({
    date: new Date().toISOString(), type, articleId, taille, quantite: delta, collaborateurId, ref, note,
  })
  return next
}

/* ---------- Taille d'un collaborateur pour un article ---------- */

export function tailleFor(collab, article) {
  if (!article || article.typeTaille === 'unique') return TAILLE_UNIQUE
  if (article.typeTaille === 'haut') return collab?.tailleHaut || ''
  if (article.typeTaille === 'bas') return collab?.tailleBas || ''
  if (article.typeTaille === 'chaussure') return collab?.pointure || ''
  return ''
}

/* ---------- Code collaborateur à 3 chiffres ---------- */

export async function nextFreeCode() {
  const used = new Set((await db.collaborateurs.toArray()).map((c) => c.code).filter(Boolean))
  for (let n = 1; n <= 999; n++) {
    const code = String(n).padStart(3, '0')
    if (!used.has(code)) return code
  }
  throw new Error('Plus aucun code disponible (001 à 999 tous attribués)')
}

/* ---------- Sauvegarde ---------- */

const TABLES = ['services', 'postes', 'articles', 'catalogue', 'collaborateurs', 'stock', 'mouvements', 'dotations', 'restitutions', 'journal', 'settings']

export async function exportAll() {
  const out = { app: 'vestiaire-uniformes', version: 1, exportedAt: new Date().toISOString(), data: {} }
  for (const t of TABLES) out.data[t] = await db[t].toArray()
  return out
}

export async function importAll(json) {
  if (json?.app !== 'vestiaire-uniformes' || !json.data) throw new Error('Ce fichier n\u2019est pas une sauvegarde Vestiaire.')
  await db.transaction('rw', TABLES.map((t) => db[t]), async () => {
    for (const t of TABLES) {
      await db[t].clear()
      if (json.data[t]?.length) await db[t].bulkAdd(json.data[t])
    }
  })
}

export async function wipeAll() {
  await db.transaction('rw', TABLES.map((t) => db[t]), async () => {
    for (const t of TABLES) await db[t].clear()
  })
}

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

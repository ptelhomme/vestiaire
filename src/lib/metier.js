import { db, moveStock, nextFreeCode, log, tailleFor } from './db.js'

export const fullName = (c) => (c ? `${c.prenom ?? ''} ${c.nom ?? ''}`.trim() : '')

export async function isCuisine(collab) {
  if (!collab?.serviceId) return false
  return !!(await db.services.get(collab.serviceId))?.cuisine
}

// Articles détenus par un collaborateur = remis en dotation − restitués
export async function possessions(collabId) {
  const dots = await db.dotations.where('collaborateurId').equals(collabId).toArray()
  const rests = await db.restitutions.where('collaborateurId').equals(collabId).toArray()
  const map = new Map()
  const k = (a, t) => `${a}|${t}`
  for (const d of dots) for (const l of d.lignes) {
    if (!l.remise) continue
    const key = k(l.articleId, l.taille)
    map.set(key, (map.get(key) || 0) + l.remise)
  }
  for (const r of rests) for (const l of r.lignes) {
    const key = k(l.articleId, l.taille)
    map.set(key, (map.get(key) || 0) - l.quantite)
  }
  return [...map.entries()].filter(([, q]) => q > 0).map(([key, q]) => {
    const [a, t] = key.split('|')
    return { articleId: Number(a), taille: t, quantite: q }
  })
}

// Lignes d'une nouvelle dotation à partir du catalogue du poste et des tailles du collaborateur
export async function lignesDepuisCatalogue(collab) {
  const cat = await db.catalogue.where('posteId').equals(Number(collab.posteId)).toArray()
  const lignes = []
  for (const c of cat) {
    const a = await db.articles.get(c.articleId)
    if (!a || a.actif === false) continue
    lignes.push({ articleId: a.id, taille: tailleFor(collab, a), prevue: c.quantite, remise: 0 })
  }
  return lignes
}

export const dotationComplete = (d) => d.lignes.length > 0 && d.lignes.every((l) => (l.remise || 0) >= l.prevue)
export const dotationProgress = (d) => {
  const p = d.lignes.reduce((n, l) => n + l.prevue, 0)
  const r = d.lignes.reduce((n, l) => n + Math.min(l.remise || 0, l.prevue), 0)
  return p ? r / p : 0
}

// Remet des pièces : sort du stock et met à jour la ligne
export async function remettre(dotationId, index, qty) {
  return db.transaction('rw', [db.dotations, db.stock, db.mouvements, db.journal, db.settings, db.articles], async () => {
    const d = await db.dotations.get(dotationId)
    const l = d.lignes[index]
    if (!l.taille) throw new Error('Taille manquante pour cet article : complétez la fiche du collaborateur.')
    await moveStock({ articleId: l.articleId, taille: l.taille, delta: -qty, type: 'dotation', collaborateurId: d.collaborateurId, ref: `D${d.id}` })
    l.remise = (l.remise || 0) + qty
    await db.dotations.update(d.id, { lignes: d.lignes })
    const a = await db.articles.get(l.articleId)
    await log('Remise en dotation', `${a?.nom} ${l.taille} × ${qty} (dotation n° ${d.id})`)
  })
}

// Valide la dotation complète et attribue le code à 3 chiffres si le collaborateur n'en a pas
export async function validerDotation(dotationId) {
  return db.transaction('rw', db.dotations, db.collaborateurs, db.journal, db.settings, async () => {
    const d = await db.dotations.get(dotationId)
    if (!dotationComplete(d)) throw new Error('Toutes les pièces prévues n’ont pas été remises.')
    const c = await db.collaborateurs.get(d.collaborateurId)
    let code = c.code
    if (!code) {
      code = await nextFreeCode()
      await db.collaborateurs.update(c.id, { code })
    }
    await db.dotations.update(d.id, { statut: 'complete', validatedAt: new Date().toISOString() })
    await log('Dotation complète validée', `${fullName(c)} · code ${code}`)
    return code
  })
}

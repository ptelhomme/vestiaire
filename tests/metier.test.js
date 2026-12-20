// Contrôle des règles métier à risque : remise / stock, code à 3 chiffres, articles détenus.
import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { db, moveStock, stockQty, sha256 } from '../src/lib/db.js'
import { remettre, validerDotation, possessions, dotationComplete } from '../src/lib/metier.js'

test('dotation complète : stock déduit, code 001 puis 002, possessions', async () => {
  const sid = await db.services.add({ nom: 'Cuisine', cuisine: true })
  const pid = await db.postes.add({ nom: 'Commis', serviceId: sid })
  const aid = await db.articles.add({ nom: 'Veste', typeTaille: 'haut', seuil: 1, actif: true })
  await moveStock({ articleId: aid, taille: '40', delta: 3, type: 'entree' })
  const mk = async (nom) => {
    const cid = await db.collaborateurs.add({ nom, prenom: 'X', serviceId: sid, posteId: pid, tailleHaut: '40', code: null, actif: true })
    const did = await db.dotations.add({ collaborateurId: cid, date: new Date().toISOString(), statut: 'en-cours', lignes: [{ articleId: aid, taille: '40', prevue: 2, remise: 0 }] })
    return { cid, did }
  }
  const a = await mk('A')
  await assert.rejects(validerDotation(a.did), /pièces/)          // incomplète : refusée
  await remettre(a.did, 0, 2)
  assert.equal(await stockQty(aid, '40'), 1)
  assert.ok(dotationComplete(await db.dotations.get(a.did)))
  assert.equal(await validerDotation(a.did), '001')
  const b = await mk('B')
  await assert.rejects(remettre(b.did, 0, 2), /Stock insuffisant/) // pas de stock négatif
  assert.equal(await stockQty(aid, '40'), 1)
  await moveStock({ articleId: aid, taille: '40', delta: 5, type: 'entree' })
  await remettre(b.did, 0, 2)
  assert.equal(await validerDotation(b.did), '002')
  await db.restitutions.add({ collaborateurId: a.cid, date: new Date().toISOString(), motif: 'x', lignes: [{ articleId: aid, taille: '40', quantite: 1, etat: 'rebut' }] })
  assert.deepEqual(await possessions(a.cid), [{ articleId: aid, taille: '40', quantite: 1 }])
})

test('PIN par défaut = 1234', async () => {
  assert.equal(await sha256('1234'), '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4')
})

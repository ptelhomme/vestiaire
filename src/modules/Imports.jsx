import { useState } from 'react'
import { db, log, moveStock, TAILLE_UNIQUE, stockQty } from '../lib/db'
import { readTable, exportXlsx } from '../lib/files'
import { PageHead, Btn, Tag, useApp, norm } from '../ui/kit'

const TYPES = {
  collaborateurs: {
    label: 'Collaborateurs',
    cols: ['Nom', 'Prénom', 'Service', 'Poste', 'Taille haut', 'Taille bas', 'Pointure', 'Remarques'],
    exemple: [['MARTIN', 'Camille', 'Réception', 'Réceptionniste', '38', '40', '39', ''], ['DIALLO', 'Karim', 'Cuisine', 'Commis de cuisine', '42', '42', '43', '']],
    aide: 'Une ligne par collaborateur. Les tailles sont numériques ; une lettre (S, M, L…) est convertie avec la grille des tailles. Aucune date d’entrée ni de sortie, aucun code : le code est attribué à la validation de la dotation complète.',
  },
  stock: {
    label: 'Stock',
    cols: ['Article', 'Taille', 'Quantité'],
    exemple: [['Veste de cuisine', '40', '12'], ['Tablier de cuisine', 'TU', '30'], ['Chaussures de sécurité', '42', '4']],
    aide: 'Une ligne par article et par taille. « TU » pour une taille unique. Choisissez d’ajouter les quantités au stock (réception) ou de les remplacer (inventaire).',
  },
  catalogue: {
    label: 'Catalogue par poste',
    cols: ['Service', 'Cuisine (oui/non)', 'Poste', 'Article', 'Catégorie', 'Type de taille (haut/bas/chaussure/unique)', 'Quantité'],
    exemple: [['Cuisine', 'oui', 'Commis de cuisine', 'Veste de cuisine', 'Tenue cuisine', 'haut', '3'], ['Réception', 'non', 'Réceptionniste', 'Chemise blanche', 'Tenue salle', 'haut', '4']],
    aide: 'Une ligne par article de chaque poste. Les services, postes et articles absents sont créés. Une quantité existante pour le même poste et le même article est remplacée.',
  },
}

const pick = (row, ...names) => {
  for (const n of names) {
    const k = Object.keys(row).find((x) => norm(x).startsWith(norm(n)))
    if (k && row[k] !== undefined) return String(row[k]).trim()
  }
  return ''
}

export default function Imports() {
  const { notify, settings } = useApp()
  const [type, setType] = useState('collaborateurs')
  const [rows, setRows] = useState(null)
  const [fileName, setFileName] = useState('')
  const [opt, setOpt] = useState({ creerRefs: true, stockMode: 'ajouter' })
  const [busy, setBusy] = useState(false)
  const T = TYPES[type]

  const modele = () => exportXlsx(`modele-import-${type}.xlsx`, [{
    name: T.label, columns: T.cols.map((c, i) => ({ key: String(i), label: c, width: Math.max(14, c.length + 2) })),
    rows: T.exemple.map((r) => Object.fromEntries(r.map((v, i) => [String(i), v]))),
  }])

  const toNum = (v, kind) => {
    const s = String(v || '').trim().toUpperCase()
    if (!s) return { v: '' }
    if (kind === 'chaussure') return settings.grilleChaussures.includes(s) ? { v: s } : { v: s, err: `pointure ${s} absente de la grille` }
    if (settings.grilleVetements.some((g) => g.num === s)) return { v: s }
    const g = settings.grilleVetements.find((x) => x.lettre.toUpperCase() === s)
    if (g) return { v: g.num, warn: `${s} converti en ${g.num}` }
    return { v: s, err: `taille ${s} inconnue` }
  }

  const analyser = async (file) => {
    try {
      setFileName(file.name)
      const raw = await readTable(file)
      const [services, postes, articles, collabs] = await Promise.all([db.services.toArray(), db.postes.toArray(), db.articles.toArray(), db.collaborateurs.toArray()])
      const vus = new Set(collabs.map((c) => norm(`${c.nom}|${c.prenom}`)))
      const findBy = (list, name) => list.find((x) => norm(x.nom) === norm(name))
      const out = raw.map((r) => {
        const msgs = []; const errs = []
        if (type === 'collaborateurs') {
          const d = { nom: pick(r, 'nom'), prenom: pick(r, 'prénom', 'prenom'), service: pick(r, 'service'), poste: pick(r, 'poste'), remarques: pick(r, 'remarque') }
          if (!d.nom || !d.prenom) errs.push('nom ou prénom manquant')
          else if (vus.has(norm(`${d.nom}|${d.prenom}`))) errs.push('déjà présent (même nom et prénom)')
          else vus.add(norm(`${d.nom}|${d.prenom}`))
          if (!d.service) errs.push('service manquant'); else if (!findBy(services, d.service)) (opt.creerRefs ? msgs : errs).push(`service « ${d.service} » ${opt.creerRefs ? 'sera créé' : 'inconnu'}`)
          if (!d.poste) errs.push('poste manquant'); else if (!findBy(postes, d.poste)) (opt.creerRefs ? msgs : errs).push(`poste « ${d.poste} » ${opt.creerRefs ? 'sera créé' : 'inconnu'}`)
          for (const [k, col, kind] of [['tailleHaut', 'taille haut', 'v'], ['tailleBas', 'taille bas', 'v'], ['pointure', 'pointure', 'chaussure']]) {
            const t = toNum(pick(r, col), kind); d[k] = t.v
            if (t.err) errs.push(t.err); if (t.warn) msgs.push(t.warn)
          }
          return { d, msgs, errs }
        }
        if (type === 'stock') {
          const d = { article: pick(r, 'article'), taille: pick(r, 'taille').toUpperCase(), quantite: Number(pick(r, 'quantité', 'quantite')) }
          const a = findBy(articles, d.article)
          if (!a) errs.push(`article « ${d.article} » inconnu`)
          else if (a.typeTaille === 'unique') d.taille = TAILLE_UNIQUE
          else {
            const t = toNum(d.taille, a.typeTaille === 'chaussure' ? 'chaussure' : 'v'); d.taille = t.v
            if (!t.v) errs.push('taille manquante'); if (t.err) errs.push(t.err); if (t.warn) msgs.push(t.warn)
          }
          if (!Number.isFinite(d.quantite) || d.quantite < 0) errs.push('quantité invalide')
          d.articleId = a?.id
          return { d, msgs, errs }
        }
        const d = {
          service: pick(r, 'service'), cuisine: /^(o|y|1|v)/i.test(pick(r, 'cuisine')), poste: pick(r, 'poste'), article: pick(r, 'article'),
          categorie: pick(r, 'catégorie', 'categorie'), typeTaille: norm(pick(r, 'type')).split(/[\s(]/)[0], quantite: Number(pick(r, 'quantité', 'quantite')) || 1,
        }
        if (!d.service || !d.poste || !d.article) errs.push('service, poste ou article manquant')
        if (!findBy(articles, d.article) && !['haut', 'bas', 'chaussure', 'unique'].includes(d.typeTaille)) errs.push('type de taille invalide (haut, bas, chaussure ou unique)')
        if (!findBy(postes, d.poste)) msgs.push('poste créé')
        if (!findBy(articles, d.article)) msgs.push('article créé')
        return { d, msgs, errs }
      })
      setRows(out)
    } catch (e) { notify(e.message, 'bad'); setRows(null) }
  }

  const importer = async () => {
    const ok = rows.filter((r) => !r.errs.length)
    if (!ok.length) return
    setBusy(true)
    try {
      const ensureService = async (nom, cuisine = false) => {
        const ex = (await db.services.toArray()).find((s) => norm(s.nom) === norm(nom))
        return ex ? ex.id : db.services.add({ nom, cuisine })
      }
      const ensurePoste = async (nom, serviceId) => {
        const ex = (await db.postes.toArray()).find((p) => norm(p.nom) === norm(nom))
        return ex ? ex.id : db.postes.add({ nom, serviceId })
      }
      let n = 0
      for (const { d } of ok) {
        if (type === 'collaborateurs') {
          const serviceId = await ensureService(d.service)
          const posteId = await ensurePoste(d.poste, serviceId)
          await db.collaborateurs.add({ nom: d.nom, prenom: d.prenom, serviceId, posteId, tailleHaut: d.tailleHaut, tailleBas: d.tailleBas, pointure: d.pointure, remarques: d.remarques, actif: true, code: null })
        } else if (type === 'stock') {
          if (opt.stockMode === 'ajouter') { if (d.quantite > 0) await moveStock({ articleId: d.articleId, taille: d.taille, delta: d.quantite, type: 'entree', note: `Import ${fileName}` }) }
          else {
            const delta = d.quantite - (await stockQty(d.articleId, d.taille))
            if (delta) await moveStock({ articleId: d.articleId, taille: d.taille, delta, type: 'ajustement', note: `Import inventaire ${fileName}` })
          }
        } else {
          const serviceId = await ensureService(d.service, d.cuisine)
          const posteId = await ensurePoste(d.poste, serviceId)
          const exA = (await db.articles.toArray()).find((a) => norm(a.nom) === norm(d.article))
          const articleId = exA ? exA.id : await db.articles.add({ nom: d.article, categorie: d.categorie, typeTaille: d.typeTaille, seuil: null, actif: true })
          const exC = await db.catalogue.where('[posteId+articleId]').equals([posteId, articleId]).first()
          if (exC) await db.catalogue.update(exC.id, { quantite: d.quantite }); else await db.catalogue.add({ posteId, articleId, quantite: d.quantite })
        }
        n++
      }
      await log(`Import ${T.label.toLowerCase()}`, `${n} ligne(s) depuis ${fileName}`)
      notify(`${n} ligne(s) importée(s)`)
      setRows(null); setFileName('')
    } catch (e) { notify(e.message, 'bad') } finally { setBusy(false) }
  }

  const nbErr = rows?.filter((r) => r.errs.length).length ?? 0
  return (
    <>
      <PageHead title="Imports" lead="Chargez vos listes depuis Excel (.xlsx) ou CSV. Un aperçu signale les erreurs avant tout enregistrement." />
      <div className="tabs" role="tablist">
        {Object.entries(TYPES).map(([k, t]) => <button key={k} role="tab" aria-selected={type === k} className={type === k ? 'on' : ''} onClick={() => { setType(k); setRows(null) }}>{t.label}</button>)}
      </div>
      <section className="panel">
        <div className="panel-body">
          <p>{T.aide}</p>
          <p className="muted" style={{ fontSize: '.88rem' }}>Colonnes attendues : {T.cols.join(' · ')}</p>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <Btn onClick={modele}>Télécharger le modèle Excel</Btn>
            <label className="btn btn-primary">
              Choisir un fichier…
              <input type="file" accept=".xlsx,.csv,.txt" hidden onChange={(e) => { if (e.target.files[0]) analyser(e.target.files[0]); e.target.value = '' }} />
            </label>
            {type === 'collaborateurs' && <label className="check"><input type="checkbox" checked={opt.creerRefs} onChange={(e) => setOpt({ ...opt, creerRefs: e.target.checked })} /> Créer les services et postes absents</label>}
            {type === 'stock' && (
              <select value={opt.stockMode} onChange={(e) => setOpt({ ...opt, stockMode: e.target.value })} aria-label="Mode d’import du stock">
                <option value="ajouter">Ajouter au stock (réception)</option>
                <option value="remplacer">Remplacer le stock (inventaire)</option>
              </select>
            )}
          </div>
        </div>
      </section>
      {rows && (
        <section className="section">
          <div className="toolbar">
            <h2>Aperçu · {fileName}</h2><span className="spacer" />
            <Tag tone="ok">{rows.length - nbErr} prêtes</Tag>{nbErr > 0 && <Tag tone="bad">{nbErr} en erreur, ignorées</Tag>}
            <Btn onClick={() => setRows(null)}>Annuler</Btn>
            <Btn kind="primary" onClick={importer} disabled={busy || rows.length === nbErr}>Importer {rows.length - nbErr} ligne(s)</Btn>
          </div>
          <div className="table-wrap"><table>
            <thead><tr><th>#</th><th>Données</th><th>Contrôle</th></tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={i}>
                <td className="num muted">{i + 2}</td>
                <td>{Object.entries(r.d).filter(([k]) => k !== 'articleId').map(([, v]) => (v === true ? 'cuisine' : v === false ? '' : v)).filter((v) => v !== '').join(' · ')}</td>
                <td>{r.errs.length ? <Tag tone="bad">{r.errs.join(', ')}</Tag> : r.msgs.length ? <Tag tone="warn">{r.msgs.join(', ')}</Tag> : <Tag tone="ok">OK</Tag>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>
      )}
    </>
  )
}

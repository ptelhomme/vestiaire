import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, TYPES_TAILLE } from '../lib/db'
import { possessions, fullName, dotationProgress } from '../lib/metier'
import { exportXlsx, exportCsv, stamp } from '../lib/files'
import { PageHead, Btn, Field, Select, Empty, useApp, fmtDate, fmtDateTime } from '../ui/kit'
import { TYPE_MVT } from './Stock'

const REPORTS = {
  stock: { label: 'État du stock par taille', periode: false },
  reassort: { label: 'Besoins de réassort', periode: false },
  incompletes: { label: 'Collaborateurs sans dotation complète', periode: false },
  completes: { label: 'Collaborateurs avec dotation complète', periode: false },
  detention: { label: 'Uniformes détenus par collaborateur', periode: false },
  codes: { label: 'Liste des codes vestiaire', periode: false },
  catalogue: { label: 'Catalogue par poste', periode: false },
  mouvements: { label: 'Mouvements de stock sur une période', periode: true },
  restitutions: { label: 'Restitutions sur une période', periode: true },
}

const firstOfMonth = () => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10) }

export default function Rapports() {
  const { settings, notify } = useApp()
  const [rep, setRep] = useState('stock')
  const [du, setDu] = useState(firstOfMonth())
  const [au, setAu] = useState(new Date().toISOString().slice(0, 10))
  const [service, setService] = useState('')

  const data = useLiveQuery(async () => {
    const [articles, stock, collabs, services, postes, dots, rests, catalogue] = await Promise.all([
      db.articles.toArray(), db.stock.toArray(), db.collaborateurs.toArray(), db.services.toArray(), db.postes.toArray(),
      db.dotations.toArray(), db.restitutions.toArray(), db.catalogue.toArray(),
    ])
    const art = (id) => articles.find((a) => a.id === id)
    const svc = (id) => services.find((s) => s.id === id)
    const pst = (id) => postes.find((p) => p.id === id)
    const inSvc = (c) => !service || c?.serviceId === Number(service)
    const from = new Date(du + 'T00:00:00').toISOString(); const to = new Date(au + 'T23:59:59').toISOString()
    let columns = []; let rows = []
    if (rep === 'stock') {
      columns = [{ key: 'article', label: 'Article', width: 28 }, { key: 'categorie', label: 'Catégorie', width: 18 }, { key: 'taille', label: 'Taille' }, { key: 'quantite', label: 'Quantité' }, { key: 'seuil', label: 'Seuil article' }]
      rows = stock.map((s) => ({ a: art(s.articleId), s })).filter((x) => x.a && x.a.actif !== false)
        .sort((x, y) => x.a.nom.localeCompare(y.a.nom) || (Number(x.s.taille) || 0) - (Number(y.s.taille) || 0))
        .map(({ a, s }) => ({ article: a.nom, categorie: a.categorie, taille: s.taille, quantite: s.quantite, seuil: a.seuil ?? settings.seuilDefaut }))
    } else if (rep === 'reassort') {
      const besoin = {}
      for (const d of dots.filter((x) => x.statut === 'en-cours')) for (const l of d.lignes) {
        const r = l.prevue - (l.remise || 0); if (r > 0 && l.taille) besoin[`${l.articleId}|${l.taille}`] = (besoin[`${l.articleId}|${l.taille}`] || 0) + r
      }
      columns = [{ key: 'article', label: 'Article', width: 28 }, { key: 'taille', label: 'Taille' }, { key: 'stock', label: 'En stock' }, { key: 'besoin', label: 'Dotations en cours' }, { key: 'commander', label: 'À commander' }, { key: 'motif', label: 'Motif', width: 30 }]
      for (const [k, b] of Object.entries(besoin)) {
        const [aid, t] = k.split('|'); const st = stock.find((s) => s.articleId === Number(aid) && s.taille === t)?.quantite ?? 0
        if (st < b) rows.push({ article: art(Number(aid))?.nom, taille: t, stock: st, besoin: b, commander: b - st, motif: 'Dotations en cours non couvertes' })
      }
      for (const a of articles.filter((x) => x.actif !== false)) {
        const tot = stock.filter((s) => s.articleId === a.id).reduce((n, s) => n + s.quantite, 0)
        const seuil = a.seuil ?? settings.seuilDefaut
        if (tot <= seuil) rows.push({ article: a.nom, taille: 'toutes', stock: tot, besoin: '', commander: Math.max(1, seuil * 2 - tot), motif: `Sous le seuil d’alerte (${seuil})` })
      }
    } else if (rep === 'incompletes') {
      columns = [{ key: 'nom', label: 'Nom', width: 24 }, { key: 'service', label: 'Service', width: 16 }, { key: 'poste', label: 'Poste', width: 22 }, { key: 'etat', label: 'Dotation', width: 22 }, { key: 'avancement', label: 'Avancement' }]
      rows = collabs.filter((c) => c.actif !== false && !c.code && inSvc(c)).map((c) => {
        const d = dots.filter((x) => x.collaborateurId === c.id && x.statut === 'en-cours')[0]
        return { nom: `${c.nom?.toUpperCase()} ${c.prenom}`, service: svc(c.serviceId)?.nom, poste: pst(c.posteId)?.nom, etat: d ? `En cours (n° ${d.id})` : 'Aucune dotation', avancement: d ? `${Math.round(dotationProgress(d) * 100)} %` : '0 %' }
      }).sort((a, b) => a.nom.localeCompare(b.nom))
    } else if (rep === 'completes') {
      columns = [{ key: 'code', label: 'Code' }, { key: 'nom', label: 'Nom', width: 24 }, { key: 'service', label: 'Service', width: 16 }, { key: 'poste', label: 'Poste', width: 22 }, { key: 'validee', label: 'Dotation validée le', width: 18 }, { key: 'pieces', label: 'Pièces remises' }]
      rows = collabs.filter((c) => c.actif !== false && inSvc(c)).map((c) => {
        const done = dots.filter((x) => x.collaborateurId === c.id && x.statut === 'complete').sort((a, b) => (a.validatedAt || '').localeCompare(b.validatedAt || ''))
        if (!done.length) return null
        return {
          code: c.code ?? '', nom: `${c.nom?.toUpperCase()} ${c.prenom}`, service: svc(c.serviceId)?.nom, poste: pst(c.posteId)?.nom,
          validee: fmtDate(done[0].validatedAt), pieces: done.reduce((n, d) => n + d.lignes.reduce((m, l) => m + (l.remise || 0), 0), 0),
        }
      }).filter(Boolean).sort((a, b) => a.code.localeCompare(b.code))
    } else if (rep === 'detention') {
      columns = [{ key: 'code', label: 'Code' }, { key: 'nom', label: 'Collaborateur', width: 24 }, { key: 'service', label: 'Service', width: 16 }, { key: 'article', label: 'Article', width: 26 }, { key: 'taille', label: 'Taille' }, { key: 'quantite', label: 'Quantité' }]
      for (const c of collabs.filter((x) => inSvc(x)).sort((a, b) => a.nom.localeCompare(b.nom))) {
        for (const p of await possessions(c.id)) rows.push({ code: c.code ?? '', nom: `${c.nom?.toUpperCase()} ${c.prenom}`, service: svc(c.serviceId)?.nom, article: art(p.articleId)?.nom, taille: p.taille, quantite: p.quantite })
      }
    } else if (rep === 'codes') {
      columns = [{ key: 'code', label: 'Code' }, { key: 'nom', label: 'Nom', width: 24 }, { key: 'service', label: 'Service', width: 16 }, { key: 'poste', label: 'Poste', width: 22 }, { key: 'haut', label: 'Taille haut' }, { key: 'bas', label: 'Taille bas' }, { key: 'pointure', label: 'Pointure' }]
      rows = collabs.filter((c) => c.code && inSvc(c)).sort((a, b) => a.code.localeCompare(b.code)).map((c) => {
        const cu = !!svc(c.serviceId)?.cuisine
        const fmt = (t) => { const g = settings.grilleVetements.find((x) => x.num === t); return !t ? '' : cu && g ? `${t} ${g.nomCouleur}` : g ? `${t} (${g.lettre})` : t }
        return { code: c.code, nom: `${c.nom?.toUpperCase()} ${c.prenom}`, service: svc(c.serviceId)?.nom, poste: pst(c.posteId)?.nom, haut: fmt(c.tailleHaut), bas: fmt(c.tailleBas), pointure: c.pointure }
      })
    } else if (rep === 'catalogue') {
      columns = [{ key: 'service', label: 'Service', width: 16 }, { key: 'poste', label: 'Poste', width: 24 }, { key: 'article', label: 'Article', width: 26 }, { key: 'type', label: 'Type de taille', width: 26 }, { key: 'quantite', label: 'Quantité due' }]
      rows = catalogue.map((c) => { const p = pst(c.posteId); const a = art(c.articleId); return { service: svc(p?.serviceId)?.nom, sid: p?.serviceId, poste: p?.nom, article: a?.nom, type: TYPES_TAILLE[a?.typeTaille], quantite: c.quantite } })
        .filter((r) => !service || r.sid === Number(service)).sort((a, b) => `${a.service}${a.poste}${a.article}`.localeCompare(`${b.service}${b.poste}${b.article}`))
    } else if (rep === 'mouvements') {
      columns = [{ key: 'date', label: 'Date', width: 18 }, { key: 'type', label: 'Type', width: 26 }, { key: 'article', label: 'Article', width: 26 }, { key: 'taille', label: 'Taille' }, { key: 'quantite', label: 'Quantité' }, { key: 'collab', label: 'Collaborateur', width: 22 }, { key: 'note', label: 'Note', width: 24 }]
      const mv = await db.mouvements.where('date').between(from, to, true, true).toArray()
      rows = mv.reverse().map((m) => ({ date: fmtDateTime(m.date), type: TYPE_MVT[m.type] ?? m.type, article: art(m.articleId)?.nom, taille: m.taille, quantite: m.quantite, collab: fullName(collabs.find((c) => c.id === m.collaborateurId)), note: m.note }))
    } else if (rep === 'restitutions') {
      columns = [{ key: 'date', label: 'Date' }, { key: 'collab', label: 'Collaborateur', width: 24 }, { key: 'motif', label: 'Motif', width: 24 }, { key: 'article', label: 'Article', width: 26 }, { key: 'taille', label: 'Taille' }, { key: 'quantite', label: 'Quantité' }, { key: 'etat', label: 'État', width: 16 }]
      for (const r of rests.filter((x) => x.date >= from && x.date <= to)) {
        const c = collabs.find((x) => x.id === r.collaborateurId)
        if (!inSvc(c)) continue
        for (const l of r.lignes) rows.push({ date: fmtDate(r.date), collab: fullName(c), motif: r.motif, article: art(l.articleId)?.nom, taille: l.taille, quantite: l.quantite, etat: l.etat === 'rebut' ? 'Au rebut' : 'Retour en stock' })
      }
    }
    return { columns, rows, services }
  }, [rep, du, au, service, settings])

  const R = REPORTS[rep]
  const title = `${R.label}${R.periode ? ` du ${fmtDate(du)} au ${fmtDate(au)}` : ''}`
  const doExport = async (fmt) => {
    try {
      const fn = `vestiaire-${rep}-${stamp()}`
      if (fmt === 'xlsx') await exportXlsx(`${fn}.xlsx`, [{ name: R.label, columns: data.columns, rows: data.rows }])
      else await exportCsv(`${fn}.csv`, data.columns, data.rows)
    } catch (e) { notify(e.message, 'bad') }
  }
  const showService = ['incompletes', 'completes', 'detention', 'codes', 'catalogue', 'restitutions'].includes(rep)
  return (
    <>
      <PageHead title="Requêtes & Rapports" lead="Choisissez un rapport, filtrez, puis exportez-le en Excel ou CSV, ou imprimez-le."
        actions={data && <>
          <Btn onClick={() => doExport('xlsx')} disabled={!data.rows.length}>Excel</Btn>
          <Btn onClick={() => doExport('csv')} disabled={!data.rows.length}>CSV</Btn>
          <Btn onClick={() => window.print()} disabled={!data.rows.length}>Imprimer</Btn>
        </>} />
      <div className="form-grid no-print" style={{ marginBottom: 18 }}>
        <Field label="Rapport"><Select value={rep} onChange={(v) => setRep(v || 'stock')} options={Object.entries(REPORTS).map(([value, r]) => ({ value, label: r.label }))} /></Field>
        {R.periode && <><Field label="Du"><input type="date" value={du} onChange={(e) => setDu(e.target.value)} /></Field><Field label="Au"><input type="date" value={au} onChange={(e) => setAu(e.target.value)} /></Field></>}
        {showService && data && <Field label="Service"><Select value={service} onChange={setService} placeholder="Tous les services" options={data.services.map((s) => ({ value: s.id, label: s.nom }))} /></Field>}
      </div>
      <h2 style={{ marginBottom: 4 }}>{title}</h2>
      <p className="muted" style={{ fontSize: '.86rem' }}>{settings.hotelName} · édité le {fmtDateTime(new Date().toISOString())} · {data?.rows.length ?? 0} ligne(s)</p>
      {!data ? null : data.rows.length === 0 ? <div className="table-wrap"><Empty title="Aucune donnée pour ce rapport" /></div> : (
        <div className="table-wrap"><table>
          <thead><tr>{data.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
          <tbody>{data.rows.map((r, i) => <tr key={i}>{data.columns.map((c) => <td key={c.key} className={typeof r[c.key] === 'number' ? 'right num' : ''}>{r[c.key]}</td>)}</tr>)}</tbody>
        </table></div>
      )}
    </>
  )
}

import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, moveStock, log, TAILLE_UNIQUE } from '../lib/db'
import { fullName } from '../lib/metier'
import { PageHead, Btn, Field, Select, Tag, Empty, Search, Size, SizeSelect, useApp, fmtDateTime, norm } from '../ui/kit'

export const TYPE_MVT = {
  entree: 'Entrée en stock',
  dotation: 'Remise en dotation',
  retour: 'Retour en stock (restitution)',
  'restitution-rebut': 'Restitution mise au rebut',
  rebut: 'Sortie au rebut',
  ajustement: 'Ajustement d’inventaire',
}

const TABS = [['etat', 'État du stock'], ['alertes', 'Alertes'], ['entree', 'Entrée'], ['ajustement', 'Inventaire / rebut'], ['mouvements', 'Mouvements']]

export default function Stock({ param }) {
  const { isAdmin } = useApp()
  const tabs = TABS.filter(([k]) => isAdmin || !['entree', 'ajustement'].includes(k))
  const [tab, setTab] = useState(tabs.some(([k]) => k === param) ? param : 'etat')
  return (
    <>
      <PageHead title="Stock" lead="Quantités par article et par taille, alertes de réassort et historique des mouvements." />
      <div className="tabs" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === 'etat' && <Etat />}
      {tab === 'alertes' && <Alertes />}
      {tab === 'entree' && isAdmin && <Mouvement kind="entree" />}
      {tab === 'ajustement' && isAdmin && <Mouvement kind="ajustement" />}
      {tab === 'mouvements' && <Mouvements />}
    </>
  )
}

function useStockData() {
  return useLiveQuery(async () => ({
    articles: (await db.articles.orderBy('nom').toArray()),
    stock: await db.stock.toArray(),
  }), [])
}

function Etat() {
  const d = useStockData()
  const { settings } = useApp()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  if (!d) return null
  const cats = [...new Set(d.articles.map((a) => a.categorie).filter(Boolean))].sort()
  const list = d.articles.filter((a) => a.actif !== false && (!cat || a.categorie === cat) && (!q || norm(a.nom).includes(norm(q))))
  return (
    <>
      <div className="toolbar">
        <Search value={q} onChange={setQ} placeholder="Rechercher un article" />
        <Select value={cat} onChange={setCat} placeholder="Toutes catégories" options={cats.map((c) => ({ value: c, label: c }))} aria-label="Catégorie" />
      </div>
      {list.length === 0 ? <div className="table-wrap"><Empty title="Aucun article" /></div> : list.map((a) => {
        const rows = d.stock.filter((s) => s.articleId === a.id).sort((x, y) => (Number(x.taille) || 0) - (Number(y.taille) || 0))
        const total = rows.reduce((n, s) => n + s.quantite, 0)
        const seuil = a.seuil ?? settings.seuilDefaut
        return (
          <section key={a.id} className="panel" style={{ marginBottom: 12 }}>
            <div className="panel-head">
              <div><h2 style={{ fontSize: "1rem", fontFamily: "var(--font)" }}>{a.nom}</h2><span className="muted" style={{ fontSize: '.84rem' }}>{a.categorie}</span></div>
              <Tag tone={total === 0 ? 'bad' : total <= seuil ? 'warn' : 'ok'}>{total} pièce{total > 1 ? 's' : ''} · seuil {seuil}</Tag>
            </div>
            <div className="panel-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {rows.length === 0 ? <span className="muted">Aucune pièce enregistrée.</span> : rows.map((s) => (
                <span key={s.id} className={`tag ${s.quantite === 0 ? 'tag-bad' : ''}`} style={{ fontSize: '.86rem', padding: '4px 10px' }}>
                  <Size value={s.taille} typeTaille={a.typeTaille} /> : <b className="num">{s.quantite}</b>
                </span>
              ))}
            </div>
          </section>
        )
      })}
      <p className="muted" style={{ fontSize: '.84rem' }}>Le stock est affiché en tailles numériques. Les couleurs de taille ne concernent que l’affichage pour les collaborateurs de cuisine.</p>
    </>
  )
}

function Alertes() {
  const d = useStockData()
  const { settings } = useApp()
  const besoins = useLiveQuery(async () => {
    const dots = await db.dotations.where('statut').equals('en-cours').toArray()
    const m = {}
    for (const x of dots) for (const l of x.lignes) {
      const r = l.prevue - (l.remise || 0)
      if (r > 0 && l.taille) m[`${l.articleId}|${l.taille}`] = (m[`${l.articleId}|${l.taille}`] || 0) + r
    }
    return m
  }, [])
  if (!d || !besoins) return null
  const rows = d.articles.filter((a) => a.actif !== false).map((a) => {
    const total = d.stock.filter((s) => s.articleId === a.id).reduce((n, s) => n + s.quantite, 0)
    return { a, total, seuil: a.seuil ?? settings.seuilDefaut }
  }).filter((r) => r.total <= r.seuil)
  const manques = Object.entries(besoins).map(([k, besoin]) => {
    const [aid, t] = k.split('|')
    const st = d.stock.find((s) => s.articleId === Number(aid) && s.taille === t)?.quantite ?? 0
    return { a: d.articles.find((x) => x.id === Number(aid)), taille: t, besoin, st }
  }).filter((x) => x.st < x.besoin)
  return (
    <>
      <h2 style={{ marginBottom: 10 }}>Articles sous le seuil d’alerte</h2>
      {rows.length === 0 ? <p className="muted">Aucun article sous son seuil.</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Article</th><th className="right">En stock</th><th className="right">Seuil</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.a.id}><td><b>{r.a.nom}</b></td><td className="right"><Tag tone={r.total === 0 ? 'bad' : 'warn'}>{r.total}</Tag></td><td className="right num">{r.seuil}</td></tr>
          ))}</tbody>
        </table></div>
      )}
      <h2 className="section" style={{ marginBottom: 10 }}>Pièces manquantes pour les dotations en cours</h2>
      {manques.length === 0 ? <p className="muted">Le stock couvre toutes les dotations en cours.</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Article</th><th>Taille</th><th className="right">À remettre</th><th className="right">En stock</th><th className="right">À commander</th></tr></thead>
          <tbody>{manques.map((m, i) => (
            <tr key={i}><td><b>{m.a?.nom}</b></td><td><Size value={m.taille} typeTaille={m.a?.typeTaille} /></td><td className="right num">{m.besoin}</td><td className="right num">{m.st}</td><td className="right"><Tag tone="bad">{m.besoin - m.st}</Tag></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  )
}

function Mouvement({ kind }) {
  const d = useStockData()
  const { notify } = useApp()
  const [f, setF] = useState({ articleId: '', taille: '', quantite: '', note: '', sens: 'inventaire' })
  if (!d) return null
  const a = d.articles.find((x) => x.id === Number(f.articleId))
  const taille = a?.typeTaille === 'unique' ? TAILLE_UNIQUE : f.taille
  const actuel = a && taille ? d.stock.find((s) => s.articleId === a.id && s.taille === taille)?.quantite ?? 0 : null
  const submit = async (e) => {
    e.preventDefault()
    if (!a || !taille) return notify('Choisissez l’article et la taille.', 'bad')
    const q = Number(f.quantite)
    if (!Number.isFinite(q) || q < 0 || (kind === 'entree' && q === 0)) return notify('Quantité invalide.', 'bad')
    try {
      if (kind === 'entree') {
        await moveStock({ articleId: a.id, taille, delta: q, type: 'entree', note: f.note })
        await log('Entrée en stock', `${a.nom} ${taille} +${q}${f.note ? ` (${f.note})` : ''}`)
        notify(`${q} pièce(s) ajoutée(s)`)
      } else if (f.sens === 'inventaire') {
        const delta = q - actuel
        if (delta === 0) return notify('Le stock compté est identique au stock enregistré.')
        await moveStock({ articleId: a.id, taille, delta, type: 'ajustement', note: f.note })
        await log('Ajustement d’inventaire', `${a.nom} ${taille} : ${actuel} → ${q}`)
        notify(`Stock corrigé : ${actuel} → ${q}`)
      } else {
        if (q === 0) return notify('Quantité invalide.', 'bad')
        await moveStock({ articleId: a.id, taille, delta: -q, type: 'rebut', note: f.note })
        await log('Sortie au rebut', `${a.nom} ${taille} −${q}`)
        notify(`${q} pièce(s) sortie(s) au rebut`)
      }
      setF({ ...f, quantite: '', note: '' })
    } catch (err) { notify(err.message, 'bad') }
  }
  return (
    <form className="panel" onSubmit={submit} style={{ maxWidth: 720 }}>
      <div className="panel-head"><h2>{kind === 'entree' ? 'Entrée en stock (réception)' : 'Inventaire ou sortie au rebut'}</h2></div>
      <div className="panel-body form-grid">
        {kind === 'ajustement' && (
          <Field label="Opération" wide>
            <select value={f.sens} onChange={(e) => setF({ ...f, sens: e.target.value })}>
              <option value="inventaire">Corriger avec le stock compté (inventaire)</option>
              <option value="rebut">Sortir des pièces abîmées au rebut</option>
            </select>
          </Field>
        )}
        <Field label="Article"><Select value={f.articleId} onChange={(v) => setF({ ...f, articleId: v, taille: '' })} options={d.articles.filter((x) => x.actif !== false).map((x) => ({ value: x.id, label: x.nom }))} /></Field>
        <Field label="Taille">{a ? <SizeSelect typeTaille={a.typeTaille} value={f.taille} onChange={(v) => setF({ ...f, taille: v })} /> : <input disabled placeholder="Choisir l’article" />}</Field>
        <Field label={kind === 'ajustement' && f.sens === 'inventaire' ? 'Stock compté' : 'Quantité'} hint={actuel != null ? `Stock enregistré : ${actuel}` : undefined}>
          <input type="number" min="0" inputMode="numeric" value={f.quantite} onChange={(e) => setF({ ...f, quantite: e.target.value })} />
        </Field>
        <Field label="Note" hint={kind === 'entree' ? 'Fournisseur, n° de bon…' : 'Motif'}><input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        <div className="field-wide"><Btn kind="primary" type="submit">Enregistrer</Btn></div>
      </div>
    </form>
  )
}

function Mouvements() {
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const d = useLiveQuery(async () => ({
    mvts: await db.mouvements.orderBy('date').reverse().limit(500).toArray(),
    articles: await db.articles.toArray(),
    collabs: await db.collaborateurs.toArray(),
  }), [])
  if (!d) return null
  const art = (id) => d.articles.find((a) => a.id === id)
  const col = (id) => d.collabs.find((c) => c.id === id)
  const list = d.mvts.filter((m) => (!type || m.type === type) && (!q || norm(`${art(m.articleId)?.nom} ${fullName(col(m.collaborateurId))} ${m.note}`).includes(norm(q))))
  return (
    <>
      <div className="toolbar">
        <Search value={q} onChange={setQ} placeholder="Article, collaborateur, note" />
        <Select value={type} onChange={setType} placeholder="Tous les types" options={Object.entries(TYPE_MVT).map(([value, label]) => ({ value, label }))} aria-label="Type" />
        <span className="spacer" /><span className="muted">500 derniers mouvements</span>
      </div>
      {list.length === 0 ? <div className="table-wrap"><Empty title="Aucun mouvement" /></div> : (
        <div className="table-wrap"><table className="mobile-cards">
          <thead><tr><th>Date</th><th>Type</th><th>Article</th><th>Taille</th><th className="right">Qté</th><th className="hide-m">Collaborateur / note</th></tr></thead>
          <tbody>{list.map((m) => (
            <tr key={m.id}>
              <td className="hide-m">{fmtDateTime(m.date)}</td>
              <td className="hide-m">{TYPE_MVT[m.type] ?? m.type}</td>
              <td><b>{art(m.articleId)?.nom}</b><div className="muted show-m" style={{ fontSize: '.82rem' }}>{TYPE_MVT[m.type]} · {fmtDateTime(m.date)}</div></td>
              <td className="hide-m"><Size value={m.taille} typeTaille={art(m.articleId)?.typeTaille} /></td>
              <td className="right num"><b>{m.quantite > 0 ? `+${m.quantite}` : m.quantite}</b></td>
              <td className="hide-m muted">{[fullName(col(m.collaborateurId)), m.note].filter(Boolean).join(' · ')}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  )
}

import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, moveStock, log } from '../lib/db'
import { possessions, fullName } from '../lib/metier'
import { PageHead, Btn, Field, Select, Tag, Empty, Search, Size, useApp, fmtDate, norm } from '../ui/kit'

const MOTIFS = ['Départ du collaborateur', 'Échange de taille', 'Usure ou dégradation', 'Changement de poste', 'Autre']

export default function Restitutions({ param = '' }) {
  if (param.startsWith('nouvelle')) return <Nouvelle collabId={Number(param.split('/')[1]) || ''} />
  return <Liste />
}

function Liste() {
  const { can, go } = useApp()
  const [q, setQ] = useState('')
  const d = useLiveQuery(async () => ({
    rests: await db.restitutions.orderBy('date').reverse().toArray(),
    collabs: await db.collaborateurs.toArray(),
    articles: await db.articles.toArray(),
  }), [])
  if (!d) return null
  const col = (id) => d.collabs.find((c) => c.id === id)
  const art = (id) => d.articles.find((a) => a.id === id)
  const list = d.rests.filter((r) => !q || norm(fullName(col(r.collaborateurId)) + ' ' + r.motif).includes(norm(q)))
  return (
    <>
      <PageHead title="Restitutions" lead="Retour des uniformes : les pièces réutilisables reviennent en stock, les autres partent au rebut."
        actions={can('restitutions', 'edit') && <Btn kind="primary" onClick={() => go('#/restitutions/nouvelle')}>Nouvelle restitution</Btn>} />
      <div className="toolbar"><Search value={q} onChange={setQ} placeholder="Collaborateur ou motif" /><span className="spacer" /><span className="muted">{list.length} restitutions</span></div>
      {list.length === 0 ? <div className="table-wrap"><Empty title="Aucune restitution" /></div> : (
        <div className="table-wrap"><table className="mobile-cards">
          <thead><tr><th>Date</th><th>Collaborateur</th><th>Motif</th><th className="hide-m">Articles</th><th className="right">Pièces</th></tr></thead>
          <tbody>{list.map((r) => (
            <tr key={r.id}>
              <td className="hide-m">{fmtDate(r.date)}</td>
              <td><a href={`#/collaborateurs/${r.collaborateurId}`}><b>{fullName(col(r.collaborateurId))}</b></a><div className="muted show-m" style={{ fontSize: '.82rem' }}>{fmtDate(r.date)} · {r.motif}</div></td>
              <td className="hide-m">{r.motif}</td>
              <td className="hide-m muted">{r.lignes.map((l) => `${art(l.articleId)?.nom} ${l.taille} × ${l.quantite}${l.etat === 'rebut' ? ' (rebut)' : ''}`).join(' · ')}</td>
              <td className="right num"><b>{r.lignes.reduce((n, l) => n + l.quantite, 0)}</b></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  )
}

function Nouvelle({ collabId }) {
  const { can, isAdmin, notify, go } = useApp()
  const [cid, setCid] = useState(collabId)
  const [motif, setMotif] = useState(MOTIFS[0])
  const [lignes, setLignes] = useState([])
  const [inactif, setInactif] = useState(false)
  const base = useLiveQuery(async () => ({
    collabs: await db.collaborateurs.orderBy('nom').toArray(),
    articles: await db.articles.toArray(),
    services: await db.services.toArray(),
  }), [])
  useEffect(() => {
    if (!cid) { setLignes([]); return }
    possessions(Number(cid)).then((p) => setLignes(p.map((x) => ({ ...x, max: x.quantite, quantite: 0, etat: 'reutilisable' }))))
  }, [cid])
  useEffect(() => { setInactif(motif === 'Départ du collaborateur') }, [motif])
  if (!can('restitutions', 'edit')) return <Empty title="Consultation seule">Les restitutions ne sont pas ouvertes dans ce mode.</Empty>
  if (!base) return null
  const collab = base.collabs.find((c) => c.id === Number(cid))
  const cu = !!base.services.find((s) => s.id === collab?.serviceId)?.cuisine
  const art = (id) => base.articles.find((a) => a.id === id)
  const upd = (i, k, v) => setLignes(lignes.map((l, j) => (j === i ? { ...l, [k]: v } : l)))
  const total = lignes.reduce((n, l) => n + (Number(l.quantite) || 0), 0)
  const enregistrer = async () => {
    const sel = lignes.filter((l) => Number(l.quantite) > 0).map((l) => ({ articleId: l.articleId, taille: l.taille, quantite: Math.min(Number(l.quantite), l.max), etat: l.etat }))
    if (!sel.length) return notify('Indiquez au moins une pièce restituée.', 'bad')
    try {
      await db.transaction('rw', [db.restitutions, db.stock, db.mouvements, db.collaborateurs, db.journal], async () => {
        const id = await db.restitutions.add({ collaborateurId: collab.id, date: new Date().toISOString(), motif, lignes: sel })
        for (const l of sel) {
          if (l.etat === 'reutilisable') await moveStock({ articleId: l.articleId, taille: l.taille, delta: l.quantite, type: 'retour', collaborateurId: collab.id, ref: `R${id}` })
        }
        if (isAdmin && inactif) await db.collaborateurs.update(collab.id, { actif: false })
        await log('Restitution enregistrée', `${fullName(collab)} · ${sel.reduce((n, l) => n + l.quantite, 0)} pièce(s) · ${motif}`)
      })
      notify('Restitution enregistrée')
      go(`#/collaborateurs/${collab.id}`)
    } catch (e) { notify(e.message, 'bad') }
  }
  return (
    <>
      <p><a href="#/restitutions">← Restitutions</a></p>
      <PageHead title="Nouvelle restitution" lead="Indiquez les pièces rendues et leur état." />
      <div className="form-grid" style={{ maxWidth: 720, marginBottom: 18 }}>
        <Field label="Collaborateur"><Select value={cid} onChange={setCid} placeholder="Choisir…" options={base.collabs.map((c) => ({ value: c.id, label: `${c.nom?.toUpperCase()} ${c.prenom}${c.code ? ` · ${c.code}` : ''}` }))} /></Field>
        <Field label="Motif"><Select value={motif} onChange={setMotif} options={MOTIFS.map((m) => ({ value: m, label: m }))} /></Field>
      </div>
      {collab && (lignes.length === 0 ? <div className="table-wrap"><Empty title="Aucun article détenu">Ce collaborateur n’a aucune pièce à restituer.</Empty></div> : (
        <>
          <div className="table-wrap"><table>
            <thead><tr><th>Article</th><th>Taille</th><th className="right">Détenu</th><th>Rendu</th><th>État</th></tr></thead>
            <tbody>{lignes.map((l, i) => (
              <tr key={i}>
                <td><b>{art(l.articleId)?.nom}</b></td>
                <td><Size value={l.taille} cuisine={cu} typeTaille={art(l.articleId)?.typeTaille} /></td>
                <td className="right num">{l.max}</td>
                <td style={{ width: 150 }}>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <input type="number" min="0" max={l.max} value={l.quantite} onChange={(e) => upd(i, 'quantite', Math.max(0, Math.min(l.max, Number(e.target.value) || 0)))} aria-label="Quantité rendue" style={{ width: 70 }} />
                    <Btn small kind="ghost" onClick={() => upd(i, 'quantite', l.max)}>Tout</Btn>
                  </div>
                </td>
                <td style={{ minWidth: 170 }}>
                  <select value={l.etat} onChange={(e) => upd(i, 'etat', e.target.value)} aria-label="État">
                    <option value="reutilisable">Réutilisable · retour en stock</option>
                    <option value="rebut">Au rebut</option>
                  </select>
                </td>
              </tr>
            ))}</tbody>
          </table></div>
          <div className="toolbar" style={{ marginTop: 14 }}>
            <Btn onClick={() => setLignes(lignes.map((l) => ({ ...l, quantite: l.max })))}>Tout est rendu</Btn>
            {isAdmin && <label className="check"><input type="checkbox" checked={inactif} onChange={(e) => setInactif(e.target.checked)} /> Passer le collaborateur en inactif</label>}
            <span className="spacer" />
            <Tag>{total} pièce(s)</Tag>
            <Btn kind="primary" onClick={enregistrer} disabled={!total}>Enregistrer la restitution</Btn>
          </div>
        </>
      ))}
    </>
  )
}

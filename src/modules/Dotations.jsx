import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, log } from '../lib/db'
import { lignesDepuisCatalogue, remettre, validerDotation, dotationComplete, dotationProgress, fullName } from '../lib/metier'
import { PageHead, Btn, Field, Select, Tag, Empty, Search, Size, SizeSelect, useApp, useConfirm, fmtDate, norm } from '../ui/kit'

export default function Dotations({ param = '' }) {
  if (param.startsWith('nouvelle')) return <Nouvelle collabId={Number(param.split('/')[1]) || ''} />
  if (/^\d+$/.test(param)) return <Detail id={Number(param)} />
  return <Liste />
}

function Liste() {
  const { can, go } = useApp()
  const [q, setQ] = useState('')
  const [statut, setStatut] = useState('en-cours')
  const d = useLiveQuery(async () => ({
    dots: await db.dotations.orderBy('date').reverse().toArray(),
    collabs: await db.collaborateurs.toArray(),
  }), [])
  if (!d) return null
  const col = (id) => d.collabs.find((c) => c.id === id)
  const list = d.dots.filter((x) => (statut ? x.statut === statut : true) && (!q || norm(fullName(col(x.collaborateurId)) + ' ' + (col(x.collaborateurId)?.code ?? '')).includes(norm(q))))
  return (
    <>
      <PageHead title="Dotations" lead="Remise des uniformes prévus au catalogue du poste. La dotation complète validée attribue le code à 3 chiffres."
        actions={can('dotations', 'edit') && <Btn kind="primary" onClick={() => go('#/dotations/nouvelle')}>Nouvelle dotation</Btn>} />
      <div className="toolbar">
        <Search value={q} onChange={setQ} placeholder="Collaborateur ou code" />
        <select value={statut} onChange={(e) => setStatut(e.target.value)} aria-label="Statut">
          <option value="en-cours">En cours</option><option value="complete">Complètes</option><option value="">Toutes</option>
        </select>
        <span className="spacer" /><span className="muted">{list.length} dotations</span>
      </div>
      {list.length === 0 ? <div className="table-wrap"><Empty title="Aucune dotation">{statut === 'en-cours' ? 'Aucune dotation en cours.' : 'Rien à afficher.'}</Empty></div> : (
        <div className="table-wrap"><table className="mobile-cards">
          <thead><tr><th>N°</th><th>Collaborateur</th><th className="hide-m">Date</th><th>Avancement</th><th>Statut</th></tr></thead>
          <tbody>{list.map((x) => {
            const c = col(x.collaborateurId)
            return (
              <tr key={x.id} className="clickable" onClick={() => go(`#/dotations/${x.id}`)}>
                <td className="num hide-m">{x.id}</td>
                <td><a href={`#/dotations/${x.id}`} onClick={(e) => e.stopPropagation()}><b>{fullName(c)}</b></a>{c?.code && <span className="muted"> · {c.code}</span>}</td>
                <td className="hide-m">{fmtDate(x.date)}</td>
                <td className="hide-m"><div className="progress"><i style={{ width: `${Math.round(dotationProgress(x) * 100)}%` }} /></div></td>
                <td>{x.statut === 'complete' ? <Tag tone="ok">Complète</Tag> : <Tag tone="warn">{Math.round(dotationProgress(x) * 100)} %</Tag>}</td>
              </tr>
            )
          })}</tbody>
        </table></div>
      )}
    </>
  )
}

function Nouvelle({ collabId }) {
  const { can, notify, go } = useApp()
  const [cid, setCid] = useState(collabId)
  const [lignes, setLignes] = useState(null)
  const base = useLiveQuery(async () => ({
    collabs: (await db.collaborateurs.orderBy('nom').toArray()).filter((c) => c.actif !== false),
    articles: await db.articles.toArray(),
    services: await db.services.toArray(),
    stock: await db.stock.toArray(),
    enCours: await db.dotations.where('statut').equals('en-cours').toArray(),
  }), [])
  const collab = base?.collabs.find((c) => c.id === Number(cid))
  useEffect(() => {
    if (collab) lignesDepuisCatalogue(collab).then(setLignes); else setLignes(null)
  }, [collab?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!can('dotations', 'edit')) return <Empty title="Consultation seule">La création de dotations n’est pas ouverte dans ce mode.</Empty>
  if (!base) return null
  const cu = !!base.services.find((s) => s.id === collab?.serviceId)?.cuisine
  const art = (id) => base.articles.find((a) => a.id === id)
  const dispo = (aid, t) => base.stock.find((s) => s.articleId === aid && s.taille === t)?.quantite ?? 0
  const dejaEnCours = collab && base.enCours.find((d) => d.collaborateurId === collab.id)
  const creer = async () => {
    if (!lignes?.length) return notify('Le catalogue de ce poste est vide : complétez-le dans Référentiels.', 'bad')
    const id = await db.dotations.add({ collaborateurId: collab.id, date: new Date().toISOString(), statut: 'en-cours', lignes })
    await log('Dotation créée', `${fullName(collab)} (n° ${id})`)
    go(`#/dotations/${id}`)
  }
  return (
    <>
      <p><a href="#/dotations">← Dotations</a></p>
      <PageHead title="Nouvelle dotation" lead="La liste est préparée à partir du catalogue du poste et des tailles du collaborateur." />
      <div className="form-grid" style={{ maxWidth: 520, marginBottom: 18 }}>
        <Field label="Collaborateur">
          <Select value={cid} onChange={setCid} placeholder="Choisir…" options={base.collabs.map((c) => ({ value: c.id, label: `${c.nom?.toUpperCase()} ${c.prenom}${c.code ? ` · ${c.code}` : ''}` }))} />
        </Field>
      </div>
      {dejaEnCours && <div className="notice">Une dotation est déjà en cours pour ce collaborateur. <a href={`#/dotations/${dejaEnCours.id}`}>Ouvrir la dotation n° {dejaEnCours.id}</a>.</div>}
      {collab && lignes && (
        <>
          <div className="table-wrap"><table>
            <thead><tr><th>Article</th><th>Taille</th><th className="right">Prévu</th><th className="right">En stock</th></tr></thead>
            <tbody>
              {lignes.length === 0 && <tr><td colSpan={4} className="muted">Aucun article au catalogue de ce poste.</td></tr>}
              {lignes.map((l, i) => {
                const a = art(l.articleId)
                const st = dispo(l.articleId, l.taille)
                return (
                  <tr key={i}>
                    <td><b>{a?.nom}</b></td>
                    <td style={{ minWidth: 170 }}>{a?.typeTaille === 'unique' ? <Size value="TU" /> : (
                      <SizeSelect typeTaille={a?.typeTaille} cuisine={cu} value={l.taille} aria-label="Taille"
                        onChange={(v) => setLignes(lignes.map((x, j) => (j === i ? { ...x, taille: v } : x)))} placeholder="Taille à choisir" />
                    )}</td>
                    <td className="right num">{l.prevue}</td>
                    <td className="right">{!l.taille ? <Tag tone="warn">Taille ?</Tag> : <Tag tone={st >= l.prevue ? 'ok' : st > 0 ? 'warn' : 'bad'}>{st}</Tag>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table></div>
          <div className="toolbar" style={{ marginTop: 14 }}>
            <Btn kind="primary" onClick={creer} disabled={!lignes.length}>Créer la dotation</Btn>
            <span className="muted">Le stock n’est déduit qu’au moment de la remise des pièces.</span>
          </div>
        </>
      )}
    </>
  )
}

function Detail({ id }) {
  const { can, isAdmin, notify, go } = useApp()
  const [ask, confirmNode] = useConfirm()
  const [busy, setBusy] = useState(false)
  const d = useLiveQuery(async () => {
    const dot = await db.dotations.get(id)
    if (!dot) return { dot: null }
    const collab = await db.collaborateurs.get(dot.collaborateurId)
    const svc = collab ? await db.services.get(collab.serviceId) : null
    return { dot, collab, cu: !!svc?.cuisine, articles: await db.articles.toArray(), stock: await db.stock.toArray() }
  }, [id])
  if (!d) return null
  if (!d.dot) return <Empty title="Dotation introuvable"><a href="#/dotations">Retour</a></Empty>
  const { dot, collab, cu } = d
  const edit = can('dotations', 'edit') && dot.statut !== 'complete'
  const art = (aid) => d.articles.find((a) => a.id === aid)
  const dispo = (aid, t) => d.stock.find((s) => s.articleId === aid && s.taille === t)?.quantite ?? 0
  const complete = dotationComplete(dot)

  const run = async (fn) => {
    setBusy(true)
    try { await fn() } catch (e) { notify(e.message, 'bad') } finally { setBusy(false) }
  }
  const remettreLigne = (i, n) => run(async () => { await remettre(dot.id, i, n); notify('Remise enregistrée') })
  const remettreTout = () => run(async () => {
    let n = 0
    for (let i = 0; i < dot.lignes.length; i++) {
      const l = dot.lignes[i]
      const reste = l.prevue - (l.remise || 0)
      const q = Math.min(reste, dispo(l.articleId, l.taille))
      if (q > 0 && l.taille) { await remettre(dot.id, i, q); n += q }
    }
    notify(n ? `${n} pièce(s) remise(s)` : 'Rien à remettre avec le stock actuel', n ? 'ok' : 'bad')
  })
  const changerTaille = async (i, v) => {
    const lignes = dot.lignes.map((l, j) => (j === i ? { ...l, taille: v } : l))
    await db.dotations.update(dot.id, { lignes })
  }
  const valider = () => run(async () => {
    const code = await validerDotation(dot.id)
    notify(`Dotation complète validée · code ${code}`)
  })
  const supprimer = async () => {
    if (dot.lignes.some((l) => l.remise > 0)) return notify('Des pièces ont déjà été remises : enregistrez une restitution plutôt que de supprimer.', 'bad')
    if (await ask('Supprimer cette dotation vide ?', { confirmLabel: 'Supprimer', danger: true })) {
      await db.dotations.delete(dot.id); await log('Dotation supprimée', `n° ${dot.id}`); go('#/dotations')
    }
  }

  return (
    <>
      <p className="no-print"><a href="#/dotations">← Dotations</a></p>
      <PageHead title={`Dotation n° ${dot.id}`}
        lead={<>{collab ? <a href={`#/collaborateurs/${collab.id}`}>{fullName(collab)}</a> : '—'} · créée le {fmtDate(dot.date)}{dot.validatedAt && ` · validée le ${fmtDate(dot.validatedAt)}`}</>}
        actions={<>
          <Btn onClick={() => window.print()}>Imprimer le bon</Btn>
          {isAdmin && dot.statut !== 'complete' && <Btn kind="ghost" onClick={supprimer}>Supprimer</Btn>}
        </>} />

      {dot.statut === 'complete' ? (
        <div className="notice notice-ok">Dotation complète validée. Code vestiaire du collaborateur : <b className="code">{collab?.code}</b></div>
      ) : complete ? (
        isAdmin
          ? <div className="notice notice-info">Toutes les pièces sont remises. Validez la dotation complète pour attribuer le code.</div>
          : <div className="notice notice-info">Toutes les pièces sont remises. Un Administrateur doit valider la dotation complète pour attribuer le code.</div>
      ) : null}

      <div className="table-wrap"><table>
        <thead><tr><th>Article</th><th>Taille</th><th className="right">Prévu</th><th className="right">Remis</th><th className="right no-print">En stock</th>{edit && <th className="no-print" />}</tr></thead>
        <tbody>{dot.lignes.map((l, i) => {
          const a = art(l.articleId)
          const reste = l.prevue - (l.remise || 0)
          const st = dispo(l.articleId, l.taille)
          return (
            <tr key={i}>
              <td><b>{a?.nom}</b></td>
              <td style={{ minWidth: 150 }}>
                {edit && !l.remise && a?.typeTaille !== 'unique'
                  ? <SizeSelect typeTaille={a?.typeTaille} cuisine={cu} value={l.taille} onChange={(v) => changerTaille(i, v)} aria-label="Taille" placeholder="Taille ?" />
                  : <Size value={l.taille} cuisine={cu} typeTaille={a?.typeTaille} />}
              </td>
              <td className="right num">{l.prevue}</td>
              <td className="right num">{reste <= 0 ? <Tag tone="ok">{l.remise}</Tag> : <b>{l.remise || 0}</b>}</td>
              <td className="right num no-print">{st}</td>
              {edit && (
                <td className="actions no-print">
                  {reste > 0 && <>
                    <Btn small onClick={() => remettreLigne(i, 1)} disabled={busy || st < 1 || !l.taille}>Remettre 1</Btn>{' '}
                    {reste > 1 && <Btn small kind="ghost" onClick={() => remettreLigne(i, Math.min(reste, st))} disabled={busy || st < 1 || !l.taille}>Tout ({Math.min(reste, st)})</Btn>}
                  </>}
                </td>
              )}
            </tr>
          )
        })}</tbody>
      </table></div>

      <div className="toolbar no-print" style={{ marginTop: 14 }}>
        {edit && !complete && <Btn onClick={remettreTout} disabled={busy}>Remettre tout le disponible</Btn>}
        {isAdmin && dot.statut !== 'complete' && (
          <Btn kind="accent" onClick={valider} disabled={busy || !complete}>Valider la dotation complète</Btn>
        )}
        {!edit && dot.statut !== 'complete' && !isAdmin && <span className="muted">Consultation seule dans ce mode.</span>}
      </div>
      <div className="print-only" style={{ marginTop: 40, display: 'none' }}>Signature du collaborateur :</div>
      {confirmNode}
    </>
  )
}

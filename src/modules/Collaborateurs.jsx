import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, log } from '../lib/db'
import { possessions, fullName, dotationProgress } from '../lib/metier'
import { PageHead, Btn, Field, Select, Modal, Tag, Empty, Search, Size, SizeSelect, useApp, useConfirm, fmtDate, norm } from '../ui/kit'

export default function Collaborateurs({ param }) {
  if (param && /^\d+$/.test(param)) return <Fiche id={Number(param)} />
  return <Liste param={param} />
}

function useBase() {
  return useLiveQuery(async () => ({
    collabs: await db.collaborateurs.orderBy('nom').toArray(),
    services: await db.services.orderBy('nom').toArray(),
    postes: await db.postes.orderBy('nom').toArray(),
  }), [])
}

function Liste({ param }) {
  const b = useBase()
  const { isAdmin, go } = useApp()
  const [q, setQ] = useState('')
  const [service, setService] = useState('')
  const [etat, setEtat] = useState(param === 'sans-code' ? 'sans-code' : 'actifs')
  const [form, setForm] = useState(param === 'nouveau' && isAdmin ? {} : null)
  useEffect(() => { if (param === 'nouveau' && isAdmin) setForm({}) }, [param, isAdmin])
  if (!b) return null
  const svc = (id) => b.services.find((s) => s.id === id)
  const pst = (id) => b.postes.find((p) => p.id === id)
  const list = b.collabs.filter((c) => {
    if (etat === 'actifs' && c.actif === false) return false
    if (etat === 'inactifs' && c.actif !== false) return false
    if (etat === 'sans-code' && (c.code || c.actif === false)) return false
    if (etat === 'avec-code' && !c.code) return false
    if (service && c.serviceId !== Number(service)) return false
    if (q) {
      const hay = norm(`${c.nom} ${c.prenom} ${c.code ?? ''} ${pst(c.posteId)?.nom ?? ''}`)
      if (!hay.includes(norm(q))) return false
    }
    return true
  })
  return (
    <>
      <PageHead title="Collaborateurs" lead="Fiches des collaborateurs, leurs tailles et leur code vestiaire."
        actions={isAdmin && <Btn kind="primary" onClick={() => setForm({})}>Nouveau collaborateur</Btn>} />
      <div className="toolbar">
        <Search value={q} onChange={setQ} placeholder="Nom, prénom, code ou poste" />
        <Select value={service} onChange={setService} placeholder="Tous les services" options={b.services.map((s) => ({ value: s.id, label: s.nom }))} aria-label="Service" />
        <select value={etat} onChange={(e) => setEtat(e.target.value)} aria-label="État">
          <option value="actifs">Actifs</option>
          <option value="sans-code">Dotation incomplète (sans code)</option>
          <option value="avec-code">Dotation complète (avec code)</option>
          <option value="inactifs">Inactifs</option>
          <option value="tous">Tous</option>
        </select>
        <span className="spacer" />
        <span className="muted">{list.length} sur {b.collabs.length}</span>
      </div>
      {list.length === 0 ? (
        <div className="table-wrap"><Empty title="Aucun collaborateur">{b.collabs.length === 0 ? (isAdmin ? 'Ajoutez-en un ou importez une liste dans Imports.' : 'L’Administrateur doit d’abord créer ou importer les collaborateurs.') : 'Aucun résultat pour ces filtres.'}</Empty></div>
      ) : (
        <div className="table-wrap">
          <table className="mobile-cards">
            <thead><tr><th>Code</th><th>Nom</th><th>Service · poste</th><th className="hide-m">Haut</th><th className="hide-m">Bas</th><th className="hide-m">Pointure</th></tr></thead>
            <tbody>
              {list.map((c) => {
                const cu = !!svc(c.serviceId)?.cuisine
                return (
                  <tr key={c.id} className="clickable" onClick={() => go(`#/collaborateurs/${c.id}`)}>
                    <td>{c.code ? <span className="code">{c.code}</span> : <Tag tone="warn">À compléter</Tag>}</td>
                    <td><a href={`#/collaborateurs/${c.id}`} onClick={(e) => e.stopPropagation()}><b>{c.nom?.toUpperCase()}</b> {c.prenom}</a>{c.actif === false && <> <Tag>Inactif</Tag></>}</td>
                    <td className="muted">{svc(c.serviceId)?.nom ?? '—'} · {pst(c.posteId)?.nom ?? '—'}</td>
                    <td className="hide-m"><Size value={c.tailleHaut} cuisine={cu} /></td>
                    <td className="hide-m"><Size value={c.tailleBas} cuisine={cu} /></td>
                    <td className="hide-m"><Size value={c.pointure} typeTaille="chaussure" /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <CollabForm form={form} setForm={setForm} base={b} />
    </>
  )
}

export function CollabForm({ form, setForm, base }) {
  const { notify, go } = useApp()
  if (!base) return null
  const cuisine = !!base.services.find((s) => s.id === Number(form?.serviceId))?.cuisine
  const postes = base.postes.filter((p) => !form?.serviceId || p.serviceId === Number(form.serviceId))
  const save = async () => {
    if (!form.nom?.trim() || !form.prenom?.trim()) return notify('Nom et prénom sont obligatoires.', 'bad')
    if (!form.serviceId || !form.posteId) return notify('Choisissez le service et le poste.', 'bad')
    const v = {
      nom: form.nom.trim(), prenom: form.prenom.trim(), serviceId: Number(form.serviceId), posteId: Number(form.posteId),
      tailleHaut: form.tailleHaut || '', tailleBas: form.tailleBas || '', pointure: form.pointure || '',
      remarques: form.remarques || '', actif: form.actif !== false,
    }
    let id = form.id
    if (id) await db.collaborateurs.update(id, v)
    else id = await db.collaborateurs.add({ ...v, code: null })
    await log(form.id ? 'Collaborateur modifié' : 'Collaborateur créé', fullName(v))
    setForm(null); notify('Fiche enregistrée')
    if (!form.id) go(`#/collaborateurs/${id}`)
  }
  return (
    <Modal open={!!form} title={form?.id ? 'Modifier la fiche' : 'Nouveau collaborateur'} onClose={() => setForm(null)}
      footer={<><Btn onClick={() => setForm(null)}>Annuler</Btn><Btn kind="primary" onClick={save}>Enregistrer</Btn></>}>
      {form && (
        <div className="form-grid">
          <Field label="Nom"><input autoFocus value={form.nom ?? ''} onChange={(e) => setForm({ ...form, nom: e.target.value })} /></Field>
          <Field label="Prénom"><input value={form.prenom ?? ''} onChange={(e) => setForm({ ...form, prenom: e.target.value })} /></Field>
          <Field label="Service"><Select value={form.serviceId} onChange={(v) => setForm({ ...form, serviceId: v, posteId: '' })} options={base.services.map((s) => ({ value: s.id, label: s.nom + (s.cuisine ? ' (cuisine)' : '') }))} /></Field>
          <Field label="Poste"><Select value={form.posteId} onChange={(v) => setForm({ ...form, posteId: v })} options={postes.map((p) => ({ value: p.id, label: p.nom }))} /></Field>
          <Field label="Taille haut" hint={cuisine ? 'Service cuisine : couleur de taille' : 'Taille numérique'}><SizeSelect typeTaille="haut" cuisine={cuisine} value={form.tailleHaut} onChange={(v) => setForm({ ...form, tailleHaut: v })} /></Field>
          <Field label="Taille bas"><SizeSelect typeTaille="bas" cuisine={cuisine} value={form.tailleBas} onChange={(v) => setForm({ ...form, tailleBas: v })} /></Field>
          <Field label="Pointure"><SizeSelect typeTaille="chaussure" value={form.pointure} onChange={(v) => setForm({ ...form, pointure: v })} /></Field>
          <Field label="Code vestiaire" hint="Attribué automatiquement à la validation de la dotation complète"><input value={form.code ?? 'Non attribué'} disabled /></Field>
          <Field label="Remarques" wide><textarea rows={2} value={form.remarques ?? ''} onChange={(e) => setForm({ ...form, remarques: e.target.value })} /></Field>
          {form.id && <label className="check field-wide"><input type="checkbox" checked={form.actif !== false} onChange={(e) => setForm({ ...form, actif: e.target.checked })} /> Collaborateur actif</label>}
        </div>
      )}
    </Modal>
  )
}

function Fiche({ id }) {
  const b = useBase()
  const { isAdmin, can, go, notify } = useApp()
  const [form, setForm] = useState(null)
  const [ask, confirmNode] = useConfirm()
  const extra = useLiveQuery(async () => ({
    dots: await db.dotations.where('collaborateurId').equals(id).reverse().sortBy('date'),
    rests: await db.restitutions.where('collaborateurId').equals(id).reverse().sortBy('date'),
    poss: await possessions(id),
    articles: await db.articles.toArray(),
  }), [id])
  if (!b || !extra) return null
  const c = b.collabs.find((x) => x.id === id)
  if (!c) return <Empty title="Collaborateur introuvable"><a href="#/collaborateurs">Retour à la liste</a></Empty>
  const s = b.services.find((x) => x.id === c.serviceId)
  const p = b.postes.find((x) => x.id === c.posteId)
  const cu = !!s?.cuisine
  const art = (aid) => extra.articles.find((a) => a.id === aid)
  const retirerCode = async () => {
    if (await ask(`Retirer le code ${c.code} de ${fullName(c)} ? Le code redeviendra disponible.`, { confirmLabel: 'Retirer le code', danger: true })) {
      await db.collaborateurs.update(c.id, { code: null }); await log('Code retiré', `${fullName(c)} · ${c.code}`); notify('Code retiré')
    }
  }
  const supprimer = async () => {
    if (extra.dots.length || extra.rests.length) return notify('Ce collaborateur a un historique : passez-le en inactif plutôt que de le supprimer.', 'bad')
    if (await ask(`Supprimer définitivement la fiche de ${fullName(c)} ?`, { confirmLabel: 'Supprimer', danger: true })) {
      await db.collaborateurs.delete(c.id); await log('Collaborateur supprimé', fullName(c)); go('#/collaborateurs')
    }
  }
  return (
    <>
      <p className="no-print"><a href="#/collaborateurs">← Collaborateurs</a></p>
      <PageHead title={`${c.prenom} ${c.nom?.toUpperCase()}`} lead={`${s?.nom ?? '—'} · ${p?.nom ?? '—'}${c.actif === false ? ' · inactif' : ''}`}
        actions={<>
          {can('dotations', 'edit') && c.actif !== false && <Btn kind="primary" onClick={() => go(`#/dotations/nouvelle/${c.id}`)}>Nouvelle dotation</Btn>}
          {can('restitutions', 'edit') && extra.poss.length > 0 && <Btn onClick={() => go(`#/restitutions/nouvelle/${c.id}`)}>Restitution</Btn>}
          {isAdmin && <Btn onClick={() => setForm(c)}>Modifier</Btn>}
        </>} />
      <div className="split" style={{ marginTop: 0 }}>
        <section className="panel">
          <div className="panel-head"><h2>Fiche</h2></div>
          <div className="panel-body">
            <dl className="kv">
              <dt>Code vestiaire</dt>
              <dd>{c.code ? <span className="code code-big">{c.code}</span> : <><Tag tone="warn">Non attribué</Tag> <span className="muted">— attribué à la validation de la dotation complète</span></>}</dd>
              <dt>Taille haut</dt><dd><Size value={c.tailleHaut} cuisine={cu} /></dd>
              <dt>Taille bas</dt><dd><Size value={c.tailleBas} cuisine={cu} /></dd>
              <dt>Pointure</dt><dd><Size value={c.pointure} typeTaille="chaussure" /></dd>
              {c.remarques && <><dt>Remarques</dt><dd>{c.remarques}</dd></>}
            </dl>
            {isAdmin && (
              <div className="toolbar" style={{ marginTop: 16, marginBottom: 0 }}>
                {c.code && <Btn small kind="ghost" onClick={retirerCode}>Retirer le code</Btn>}
                <Btn small kind="ghost" onClick={supprimer}>Supprimer la fiche</Btn>
              </div>
            )}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>Articles détenus</h2><span className="muted num">{extra.poss.reduce((n, x) => n + x.quantite, 0)} pièces</span></div>
          {extra.poss.length === 0 ? <p className="muted pad">Aucun article remis.</p> : (
            <table><tbody>
              {extra.poss.map((x) => (
                <tr key={`${x.articleId}-${x.taille}`}>
                  <td>{art(x.articleId)?.nom}</td>
                  <td><Size value={x.taille} cuisine={cu} typeTaille={art(x.articleId)?.typeTaille} /></td>
                  <td className="right num"><b>× {x.quantite}</b></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </section>
      </div>
      <section className="section">
        <h2>Dotations</h2>
        {extra.dots.length === 0 ? <p className="muted">Aucune dotation.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>N°</th><th>Date</th><th>Avancement</th><th>Statut</th></tr></thead>
            <tbody>{extra.dots.map((d) => (
              <tr key={d.id} className="clickable" onClick={() => go(`#/dotations/${d.id}`)}>
                <td className="num"><a href={`#/dotations/${d.id}`}>{d.id}</a></td><td>{fmtDate(d.date)}</td>
                <td><div className="progress"><i style={{ width: `${Math.round(dotationProgress(d) * 100)}%` }} /></div></td>
                <td>{d.statut === 'complete' ? <Tag tone="ok">Complète</Tag> : <Tag tone="warn">En cours</Tag>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      <section className="section">
        <h2>Restitutions</h2>
        {extra.rests.length === 0 ? <p className="muted">Aucune restitution.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th>Date</th><th>Motif</th><th>Articles</th></tr></thead>
            <tbody>{extra.rests.map((r) => (
              <tr key={r.id}><td>{fmtDate(r.date)}</td><td>{r.motif}</td>
                <td>{r.lignes.map((l) => `${art(l.articleId)?.nom} ${l.taille} × ${l.quantite}${l.etat === 'rebut' ? ' (rebut)' : ''}`).join(' · ')}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      <CollabForm form={form} setForm={setForm} base={b} />
      {confirmNode}
    </>
  )
}

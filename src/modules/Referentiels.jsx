import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, log, setSetting, TYPES_TAILLE, DEFAULT_GRILLE_VETEMENTS } from '../lib/db'
import { PageHead, Btn, Field, Select, Modal, Tag, Empty, useApp, useConfirm, Size } from '../ui/kit'

const TABS = [
  ['services', 'Services'], ['postes', 'Postes'], ['articles', 'Articles'], ['catalogue', 'Catalogue par poste'], ['tailles', 'Tailles'],
]

export default function Referentiels({ param }) {
  const [tab, setTab] = useState(TABS.some(([k]) => k === param) ? param : 'services')
  const { can } = useApp()
  const edit = can('referentiels', 'edit')
  return (
    <>
      <PageHead title="Référentiels" lead="Services, postes, articles d’uniforme, catalogue par poste et grille des tailles." />
      {!edit && <div className="notice notice-info">Consultation seule. Les modifications demandent le mode Administrateur.</div>}
      <div className="tabs" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'services' && <Services edit={edit} />}
      {tab === 'postes' && <Postes edit={edit} />}
      {tab === 'articles' && <Articles edit={edit} />}
      {tab === 'catalogue' && <Catalogue edit={edit} />}
      {tab === 'tailles' && <Tailles edit={edit} />}
    </>
  )
}

function useRefs() {
  return useLiveQuery(async () => ({
    services: await db.services.orderBy('nom').toArray(),
    postes: await db.postes.orderBy('nom').toArray(),
    articles: await db.articles.orderBy('nom').toArray(),
    catalogue: await db.catalogue.toArray(),
    collabs: await db.collaborateurs.toArray(),
  }), [])
}

/* ---------- Services ---------- */
function Services({ edit }) {
  const r = useRefs()
  const { notify } = useApp()
  const [form, setForm] = useState(null)
  const [ask, confirmNode] = useConfirm()
  if (!r) return null
  const save = async () => {
    if (!form.nom?.trim()) return notify('Indiquez un nom de service.', 'bad')
    const v = { nom: form.nom.trim(), cuisine: !!form.cuisine }
    if (form.id) await db.services.update(form.id, v); else await db.services.add(v)
    await log(form.id ? 'Service modifié' : 'Service créé', v.nom)
    setForm(null); notify('Service enregistré')
  }
  const del = async (s) => {
    if (r.postes.some((p) => p.serviceId === s.id)) return notify('Ce service a encore des postes : supprimez-les ou déplacez-les d’abord.', 'bad')
    if (await ask(`Supprimer le service « ${s.nom} » ?`, { confirmLabel: 'Supprimer', danger: true })) {
      await db.services.delete(s.id); await log('Service supprimé', s.nom); notify('Service supprimé')
    }
  }
  return (
    <>
      <div className="toolbar"><span className="muted">{r.services.length} services</span><span className="spacer" />{edit && <Btn kind="primary" onClick={() => setForm({ nom: '', cuisine: false })}>Ajouter un service</Btn>}</div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Service</th><th>Type de tailles</th><th className="right">Postes</th><th className="right">Collaborateurs</th>{edit && <th />}</tr></thead>
          <tbody>
            {r.services.map((s) => (
              <tr key={s.id}>
                <td><b>{s.nom}</b></td>
                <td>{s.cuisine ? <Tag tone="brass">Cuisine · tailles en couleur</Tag> : <Tag>Numérique</Tag>}</td>
                <td className="right num">{r.postes.filter((p) => p.serviceId === s.id).length}</td>
                <td className="right num">{r.collabs.filter((c) => c.serviceId === s.id).length}</td>
                {edit && <td className="actions"><Btn small kind="ghost" onClick={() => setForm(s)}>Modifier</Btn><Btn small kind="ghost" onClick={() => del(s)}>Supprimer</Btn></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!form} title={form?.id ? 'Modifier le service' : 'Nouveau service'} onClose={() => setForm(null)}
        footer={<><Btn onClick={() => setForm(null)}>Annuler</Btn><Btn kind="primary" onClick={save}>Enregistrer</Btn></>}>
        {form && (
          <div className="form-grid">
            <Field label="Nom du service" wide><input autoFocus value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} /></Field>
            <label className="check field-wide"><input type="checkbox" checked={!!form.cuisine} onChange={(e) => setForm({ ...form, cuisine: e.target.checked })} /> Service cuisine : les tailles s’affichent avec leur couleur</label>
          </div>
        )}
      </Modal>
      {confirmNode}
    </>
  )
}

/* ---------- Postes ---------- */
function Postes({ edit }) {
  const r = useRefs()
  const { notify } = useApp()
  const [form, setForm] = useState(null)
  const [ask, confirmNode] = useConfirm()
  if (!r) return null
  const svc = (id) => r.services.find((s) => s.id === id)
  const save = async () => {
    if (!form.nom?.trim() || !form.serviceId) return notify('Indiquez le nom et le service du poste.', 'bad')
    const v = { nom: form.nom.trim(), serviceId: Number(form.serviceId) }
    if (form.id) await db.postes.update(form.id, v); else await db.postes.add(v)
    await log(form.id ? 'Poste modifié' : 'Poste créé', v.nom)
    setForm(null); notify('Poste enregistré')
  }
  const del = async (p) => {
    if (r.collabs.some((c) => c.posteId === p.id)) return notify('Des collaborateurs occupent ce poste : changez leur poste d’abord.', 'bad')
    if (await ask(`Supprimer le poste « ${p.nom} » et son catalogue ?`, { confirmLabel: 'Supprimer', danger: true })) {
      await db.catalogue.where('posteId').equals(p.id).delete()
      await db.postes.delete(p.id); await log('Poste supprimé', p.nom); notify('Poste supprimé')
    }
  }
  return (
    <>
      <div className="toolbar"><span className="muted">{r.postes.length} postes</span><span className="spacer" />{edit && <Btn kind="primary" onClick={() => setForm({ nom: '', serviceId: '' })}>Ajouter un poste</Btn>}</div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Poste</th><th>Service</th><th className="right">Articles au catalogue</th><th className="right">Collaborateurs</th>{edit && <th />}</tr></thead>
          <tbody>
            {r.postes.map((p) => (
              <tr key={p.id}>
                <td><b>{p.nom}</b></td>
                <td>{svc(p.serviceId)?.nom ?? '—'}</td>
                <td className="right num">{r.catalogue.filter((c) => c.posteId === p.id).length}</td>
                <td className="right num">{r.collabs.filter((c) => c.posteId === p.id).length}</td>
                {edit && <td className="actions"><Btn small kind="ghost" onClick={() => setForm(p)}>Modifier</Btn><Btn small kind="ghost" onClick={() => del(p)}>Supprimer</Btn></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!form} title={form?.id ? 'Modifier le poste' : 'Nouveau poste'} onClose={() => setForm(null)}
        footer={<><Btn onClick={() => setForm(null)}>Annuler</Btn><Btn kind="primary" onClick={save}>Enregistrer</Btn></>}>
        {form && (
          <div className="form-grid">
            <Field label="Nom du poste"><input autoFocus value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} /></Field>
            <Field label="Service"><Select value={form.serviceId} onChange={(v) => setForm({ ...form, serviceId: v })} options={r.services.map((s) => ({ value: s.id, label: s.nom }))} /></Field>
          </div>
        )}
      </Modal>
      {confirmNode}
    </>
  )
}

/* ---------- Articles ---------- */
function Articles({ edit }) {
  const r = useRefs()
  const { notify, settings } = useApp()
  const [form, setForm] = useState(null)
  const [ask, confirmNode] = useConfirm()
  if (!r) return null
  const save = async () => {
    if (!form.nom?.trim() || !form.typeTaille) return notify('Indiquez le nom et le type de taille.', 'bad')
    const v = { nom: form.nom.trim(), categorie: form.categorie?.trim() || '', typeTaille: form.typeTaille, seuil: form.seuil === '' || form.seuil == null ? null : Number(form.seuil), actif: form.actif !== false }
    if (form.id) await db.articles.update(form.id, v); else await db.articles.add(v)
    await log(form.id ? 'Article modifié' : 'Article créé', v.nom)
    setForm(null); notify('Article enregistré')
  }
  const del = async (a) => {
    const used = (await db.stock.where('articleId').equals(a.id).toArray()).some((s) => s.quantite > 0) || (await db.mouvements.where('articleId').equals(a.id).count()) > 0
    if (used) {
      if (await ask(`« ${a.nom} » a du stock ou un historique. Le désactiver plutôt que le supprimer ?`, { confirmLabel: 'Désactiver' })) {
        await db.articles.update(a.id, { actif: false }); await log('Article désactivé', a.nom); notify('Article désactivé')
      }
      return
    }
    if (await ask(`Supprimer l’article « ${a.nom} » ?`, { confirmLabel: 'Supprimer', danger: true })) {
      await db.catalogue.where('articleId').equals(a.id).delete()
      await db.articles.delete(a.id); await log('Article supprimé', a.nom); notify('Article supprimé')
    }
  }
  return (
    <>
      <div className="toolbar"><span className="muted">{r.articles.length} articles</span><span className="spacer" />{edit && <Btn kind="primary" onClick={() => setForm({ nom: '', categorie: '', typeTaille: 'haut', seuil: '' })}>Ajouter un article</Btn>}</div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Article</th><th>Catégorie</th><th>Type de taille</th><th className="right">Seuil d’alerte</th><th>État</th>{edit && <th />}</tr></thead>
          <tbody>
            {r.articles.map((a) => (
              <tr key={a.id}>
                <td><b>{a.nom}</b></td>
                <td>{a.categorie || '—'}</td>
                <td>{TYPES_TAILLE[a.typeTaille]}</td>
                <td className="right num">{a.seuil ?? <span className="muted">{settings.seuilDefaut} (défaut)</span>}</td>
                <td>{a.actif === false ? <Tag>Inactif</Tag> : <Tag tone="ok">Actif</Tag>}</td>
                {edit && <td className="actions"><Btn small kind="ghost" onClick={() => setForm({ ...a, seuil: a.seuil ?? '' })}>Modifier</Btn><Btn small kind="ghost" onClick={() => del(a)}>Supprimer</Btn></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!form} title={form?.id ? 'Modifier l’article' : 'Nouvel article'} onClose={() => setForm(null)}
        footer={<><Btn onClick={() => setForm(null)}>Annuler</Btn><Btn kind="primary" onClick={save}>Enregistrer</Btn></>}>
        {form && (
          <div className="form-grid">
            <Field label="Nom de l’article"><input autoFocus value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} /></Field>
            <Field label="Catégorie"><input value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value })} placeholder="Tenue cuisine, Chaussures…" /></Field>
            <Field label="Type de taille"><Select value={form.typeTaille} onChange={(v) => setForm({ ...form, typeTaille: v })} options={Object.entries(TYPES_TAILLE).map(([value, label]) => ({ value, label }))} /></Field>
            <Field label="Seuil d’alerte" hint="Vide = seuil par défaut"><input type="number" min="0" value={form.seuil} onChange={(e) => setForm({ ...form, seuil: e.target.value })} /></Field>
            {form.id && <label className="check field-wide"><input type="checkbox" checked={form.actif !== false} onChange={(e) => setForm({ ...form, actif: e.target.checked })} /> Article actif</label>}
          </div>
        )}
      </Modal>
      {confirmNode}
    </>
  )
}

/* ---------- Catalogue par poste ---------- */
function Catalogue({ edit }) {
  const r = useRefs()
  const { notify } = useApp()
  const [posteId, setPosteId] = useState('')
  const [add, setAdd] = useState({ articleId: '', quantite: 1 })
  if (!r) return null
  const pid = Number(posteId) || r.postes[0]?.id
  const poste = r.postes.find((p) => p.id === pid)
  const lignes = r.catalogue.filter((c) => c.posteId === pid)
  const art = (id) => r.articles.find((a) => a.id === id)
  const addLine = async () => {
    if (!add.articleId) return
    const aid = Number(add.articleId)
    const q = Math.max(1, Number(add.quantite) || 1)
    const ex = lignes.find((l) => l.articleId === aid)
    if (ex) await db.catalogue.update(ex.id, { quantite: q }); else await db.catalogue.add({ posteId: pid, articleId: aid, quantite: q })
    await log('Catalogue modifié', `${poste.nom} : ${art(aid)?.nom} × ${q}`)
    setAdd({ articleId: '', quantite: 1 }); notify('Catalogue mis à jour')
  }
  const setQ = async (l, q) => { await db.catalogue.update(l.id, { quantite: Math.max(1, Number(q) || 1) }) }
  const remove = async (l) => { await db.catalogue.delete(l.id); await log('Catalogue modifié', `${poste.nom} : retrait ${art(l.articleId)?.nom}`) }
  const svc = r.services.find((s) => s.id === poste?.serviceId)
  return (
    <>
      <div className="toolbar">
        <Select value={pid} onChange={setPosteId} placeholder="Choisir un poste" options={r.postes.map((p) => ({ value: p.id, label: p.nom }))} aria-label="Poste" />
        {svc && <span className="muted">Service {svc.nom}{svc.cuisine ? ' · cuisine' : ''}</span>}
      </div>
      {!poste ? <Empty title="Aucun poste">Créez d’abord des postes.</Empty> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Article</th><th>Type de taille</th><th className="right">Quantité due</th>{edit && <th />}</tr></thead>
            <tbody>
              {lignes.length === 0 && <tr><td colSpan={4} className="muted">Aucun article pour ce poste.</td></tr>}
              {lignes.map((l) => (
                <tr key={l.id}>
                  <td><b>{art(l.articleId)?.nom}</b></td>
                  <td>{TYPES_TAILLE[art(l.articleId)?.typeTaille]}</td>
                  <td className="right num">{edit ? <input type="number" min="1" style={{ width: 80 }} defaultValue={l.quantite} onBlur={(e) => setQ(l, e.target.value)} aria-label="Quantité" /> : l.quantite}</td>
                  {edit && <td className="actions"><Btn small kind="ghost" onClick={() => remove(l)}>Retirer</Btn></td>}
                </tr>
              ))}
              {edit && (
                <tr>
                  <td colSpan={2}><Select value={add.articleId} onChange={(v) => setAdd({ ...add, articleId: v })} placeholder="Ajouter un article…" options={r.articles.filter((a) => a.actif !== false).map((a) => ({ value: a.id, label: a.nom }))} aria-label="Article à ajouter" /></td>
                  <td className="right"><input type="number" min="1" style={{ width: 80 }} value={add.quantite} onChange={(e) => setAdd({ ...add, quantite: e.target.value })} aria-label="Quantité à ajouter" /></td>
                  <td className="actions"><Btn small kind="primary" onClick={addLine} disabled={!add.articleId}>Ajouter</Btn></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

/* ---------- Tailles ---------- */
function Tailles({ edit }) {
  const { settings, notify } = useApp()
  const [grille, setGrille] = useState(settings.grilleVetements)
  const [chaussures, setChaussures] = useState(settings.grilleChaussures.join(', '))
  const upd = (i, k, v) => setGrille(grille.map((g, j) => (j === i ? { ...g, [k]: v } : g)))
  const save = async () => {
    const clean = grille.filter((g) => /^\d+$/.test(String(g.num).trim())).map((g) => ({ ...g, num: String(g.num).trim() }))
    clean.sort((a, b) => Number(a.num) - Number(b.num))
    const ch = chaussures.split(/[,;\s]+/).filter((x) => /^\d+$/.test(x))
    await setSetting('grilleVetements', clean)
    await setSetting('grilleChaussures', ch)
    await setSetting('couleursConfirmees', true)
    await log('Grille des tailles modifiée')
    setGrille(clean); notify('Grille des tailles enregistrée')
  }
  return (
    <>
      {!settings.couleursConfirmees && <div className="notice">Les couleurs cuisine ci-dessous sont provisoires. Remplacez-les par vos règles métier puis enregistrez.</div>}
      <p className="muted">Hors cuisine, la taille est uniquement numérique ; la lettre s’affiche seulement comme équivalence, sans couleur. En cuisine, chaque taille porte sa couleur.</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Taille (chiffre)</th><th>Équivalence affichée</th><th>Couleur cuisine</th><th>Nom de la couleur</th><th>Aperçu hors cuisine</th><th>Aperçu cuisine</th>{edit && <th />}</tr></thead>
          <tbody>
            {grille.map((g, i) => (
              <tr key={i}>
                <td>{edit ? <input value={g.num} inputMode="numeric" style={{ width: 80 }} onChange={(e) => upd(i, 'num', e.target.value)} aria-label="Taille" /> : <b>{g.num}</b>}</td>
                <td>{edit ? <input value={g.lettre} style={{ width: 80 }} onChange={(e) => upd(i, 'lettre', e.target.value)} aria-label="Équivalence" /> : g.lettre}</td>
                <td>{edit ? <input type="color" value={g.couleur} onChange={(e) => upd(i, 'couleur', e.target.value)} style={{ width: 56, padding: 2 }} aria-label="Couleur" /> : <i className="swatch" style={{ background: g.couleur }} />}</td>
                <td>{edit ? <input value={g.nomCouleur} style={{ width: 120 }} onChange={(e) => upd(i, 'nomCouleur', e.target.value)} aria-label="Nom de la couleur" /> : g.nomCouleur}</td>
                <td><SizePreview g={g} /></td>
                <td><SizePreview g={g} cuisine /></td>
                {edit && <td className="actions"><Btn small kind="ghost" onClick={() => setGrille(grille.filter((_, j) => j !== i))}>Retirer</Btn></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <div className="toolbar" style={{ marginTop: 12 }}>
          <Btn onClick={() => setGrille([...grille, { num: '', lettre: '', couleur: '#888888', nomCouleur: '' }])}>Ajouter une taille</Btn>
          <Btn kind="ghost" onClick={() => setGrille(DEFAULT_GRILLE_VETEMENTS)}>Revenir à la grille d’origine</Btn>
        </div>
      )}
      <div className="section">
        <h2>Pointures</h2>
        {edit
          ? <Field label="Pointures disponibles, séparées par des virgules"><input value={chaussures} onChange={(e) => setChaussures(e.target.value)} /></Field>
          : <p>{settings.grilleChaussures.join(', ')}</p>}
      </div>
      {edit && <div style={{ marginTop: 16 }}><Btn kind="primary" onClick={save}>Enregistrer la grille</Btn></div>}
    </>
  )
}

function SizePreview({ g, cuisine }) {
  if (!g.num) return <span className="muted">—</span>
  if (cuisine) return <span className="size size-color"><i className="swatch" style={{ background: g.couleur }} /><b>{g.num}</b> <span className="size-name">{g.nomCouleur}</span></span>
  return <span className="size"><b>{g.num}</b>{g.lettre && <span className="size-eq"> ({g.lettre})</span>}</span>
}

export { Size }

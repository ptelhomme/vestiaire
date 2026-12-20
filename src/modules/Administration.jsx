import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, exportAll, importAll, wipeAll, log } from '../lib/db'
import { seedDemo, seedReferentiels } from '../lib/seed'
import { saveFile, stamp, exportXlsx } from '../lib/files'
import { PageHead, Btn, Tag, useApp, useConfirm, fmtDateTime } from '../ui/kit'

export default function Administration() {
  const { notify, setMode } = useApp()
  const [ask, confirmNode] = useConfirm()
  const [busy, setBusy] = useState(false)
  const d = useLiveQuery(async () => ({
    journal: await db.journal.orderBy('date').reverse().limit(200).toArray(),
    counts: {
      Collaborateurs: await db.collaborateurs.count(), Articles: await db.articles.count(), Postes: await db.postes.count(),
      Dotations: await db.dotations.count(), Restitutions: await db.restitutions.count(), Mouvements: await db.mouvements.count(),
    },
    lastBackup: (await db.settings.get('lastBackup'))?.value,
  }), [])
  if (!d) return null

  const sauvegarder = async () => {
    const json = await exportAll()
    await saveFile(new Blob([JSON.stringify(json)], { type: 'application/json' }), `vestiaire-sauvegarde-${stamp()}.json`)
    await db.settings.put({ key: 'lastBackup', value: new Date().toISOString() })
    await log('Sauvegarde exportée')
    notify('Sauvegarde créée')
  }
  const restaurer = async (file) => {
    try {
      const json = JSON.parse(await file.text())
      if (!(await ask(`Remplacer toutes les données de cet appareil par la sauvegarde du ${fmtDateTime(json.exportedAt)} ? Les données actuelles seront perdues.`, { confirmLabel: 'Restaurer', danger: true }))) return
      setBusy(true)
      await importAll(json)
      await log('Sauvegarde restaurée', file.name)
      setMode('simple')
      notify('Données restaurées. Le mode Utilisateur simple est réactivé.')
    } catch (e) { notify(e.message || 'Fichier illisible', 'bad') } finally { setBusy(false) }
  }
  const demo = async () => {
    if (!(await ask('Ajouter 16 collaborateurs fictifs et un stock d’exemple ? Utile pour découvrir l’application.'))) return
    await seedDemo(); await log('Données de démonstration ajoutées'); notify('Données de démonstration ajoutées')
  }
  const reset = async () => {
    if (!(await ask('Effacer toutes les données de cet appareil (collaborateurs, stock, dotations, référentiels, paramètres) ? Faites une sauvegarde avant. Cette action est définitive.', { confirmLabel: 'Tout effacer', danger: true }))) return
    await wipeAll(); await seedReferentiels(); await db.settings.put({ key: 'initialized', value: new Date().toISOString() })
    setMode('simple'); notify('Données effacées. Référentiels d’exemple rechargés.')
  }
  const exportJournal = () => exportXlsx(`vestiaire-journal-${stamp()}.xlsx`, [{
    name: 'Journal', columns: [{ key: 'date', label: 'Date', width: 20 }, { key: 'mode', label: 'Mode', width: 18 }, { key: 'action', label: 'Action', width: 34 }, { key: 'detail', label: 'Détail', width: 50 }],
    rows: d.journal.map((j) => ({ ...j, date: fmtDateTime(j.date), mode: j.mode === 'admin' ? 'Administrateur' : 'Utilisateur simple' })),
  }])

  return (
    <>
      <PageHead title="Administration" lead="Sauvegarde, transfert des données entre appareils et journal des actions." />
      <section className="panel">
        <div className="panel-head"><h2>Sauvegarde et transfert</h2>{d.lastBackup ? <span className="muted">Dernière sauvegarde : {fmtDateTime(d.lastBackup)}</span> : <Tag tone="warn">Aucune sauvegarde</Tag>}</div>
        <div className="panel-body">
          <p>Les données sont enregistrées sur cet appareil uniquement. Pour passer du PC au téléphone (ou l’inverse), créez une sauvegarde ici puis restaurez-la sur l’autre appareil. Faites une sauvegarde au moins une fois par semaine.</p>
          <div className="toolbar" style={{ marginBottom: 0 }}>
            <Btn kind="primary" onClick={sauvegarder}>Créer une sauvegarde</Btn>
            <label className={`btn${busy ? ' disabled' : ''}`}>
              Restaurer une sauvegarde…
              <input type="file" accept=".json,application/json" hidden onChange={(e) => { if (e.target.files[0]) restaurer(e.target.files[0]); e.target.value = '' }} />
            </label>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Contenu de la base</h2>
        <div className="stats">
          {Object.entries(d.counts).map(([k, v]) => <div key={k} className="stat"><span className="stat-value">{v}</span><span className="stat-label">{k}</span></div>)}
        </div>
      </section>

      <section className="section">
        <div className="toolbar"><h2>Journal des actions</h2><span className="spacer" /><Btn small onClick={exportJournal} disabled={!d.journal.length}>Exporter en Excel</Btn></div>
        <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}><table className="mobile-cards">
          <thead><tr><th>Date</th><th>Mode</th><th>Action</th><th>Détail</th></tr></thead>
          <tbody>
            {d.journal.length === 0 && <tr><td colSpan={4} className="muted">Journal vide.</td></tr>}
            {d.journal.map((j) => (
              <tr key={j.id}>
                <td className="hide-m">{fmtDateTime(j.date)}</td>
                <td className="hide-m"><Tag tone={j.mode === 'admin' ? 'brass' : 'plain'}>{j.mode === 'admin' ? 'Admin' : 'Simple'}</Tag></td>
                <td><b>{j.action}</b><div className="muted show-m" style={{ fontSize: '.82rem' }}>{fmtDateTime(j.date)} · {j.mode === 'admin' ? 'Administrateur' : 'Utilisateur simple'}</div></td>
                <td className="muted">{j.detail}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>

      <section className="section">
        <h2>Démonstration et remise à zéro</h2>
        <div className="toolbar">
          <Btn onClick={demo}>Ajouter des données de démonstration</Btn>
          <Btn kind="danger" onClick={reset}>Tout effacer</Btn>
        </div>
      </section>
      {confirmNode}
    </>
  )
}

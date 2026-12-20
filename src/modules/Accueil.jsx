import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { Stat, Tag, fmtDateTime, useApp, Btn } from '../ui/kit'
import { TYPE_MVT } from './Stock'
import { VERSION } from './APropos'

export default function Accueil() {
  const { settings, can, isAdmin, platform, go } = useApp()
  const data = useLiveQuery(async () => {
    const [collabs, dotations, stock, articles, mvts] = await Promise.all([
      db.collaborateurs.toArray(), db.dotations.toArray(), db.stock.toArray(), db.articles.toArray(),
      db.mouvements.orderBy('date').reverse().limit(8).toArray(),
    ])
    const actifs = collabs.filter((c) => c.actif !== false)
    const sansCode = actifs.filter((c) => !c.code)
    const enCours = dotations.filter((d) => d.statut === 'en-cours')
    const totalByArticle = {}
    for (const s of stock) totalByArticle[s.articleId] = (totalByArticle[s.articleId] || 0) + s.quantite
    const alertes = articles.filter((a) => a.actif !== false && (totalByArticle[a.id] || 0) <= (a.seuil ?? settings.seuilDefaut))
    const pieces = stock.reduce((n, s) => n + s.quantite, 0)
    return { actifs, sansCode, enCours, alertes, pieces, mvts, articles, collabs, totalByArticle }
  }, [settings.seuilDefaut])

  if (!data) return null
  const jour = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  const aujourdhui = jour.charAt(0).toUpperCase() + jour.slice(1)
  const artName = (id) => data.articles.find((a) => a.id === id)?.nom ?? '?'
  const collabName = (id) => { const c = data.collabs.find((x) => x.id === id); return c ? `${c.prenom} ${c.nom}` : '' }

  return (
    <>
      <header className="welcome">
        <img src="./logo.png" alt="" className="welcome-logo" width="84" height="84" />
        <div className="welcome-text">
          <h1>{settings.hotelName}</h1>
          <p>Vestiaire des uniformes · <span>{aujourdhui}</span></p>
        </div>
        <div className="welcome-actions">
          {can('dotations', 'edit') && <Btn kind="accent" onClick={() => go('#/dotations/nouvelle')}>Nouvelle dotation</Btn>}
          {can('restitutions', 'edit') && <Btn kind="onink" onClick={() => go('#/restitutions/nouvelle')}>Enregistrer une restitution</Btn>}
          {isAdmin && <Btn kind="onink" onClick={() => go('#/stock/entree')}>Entrée en stock</Btn>}
          {isAdmin && <Btn kind="onink" onClick={() => go('#/collaborateurs/nouveau')}>Nouveau collaborateur</Btn>}
          {can('rapports') && <Btn kind="onink" onClick={() => go('#/rapports')}>Voir les rapports</Btn>}
        </div>
      </header>
      {isAdmin && settings.pinIsDefault && (
        <div className="notice">Le code PIN Administrateur est encore celui d’origine (1234). <a href="#/parametres">Changez-le dans Paramètres</a>.</div>
      )}
      {data.collabs.length === 0 && (
        <div className="notice notice-info">
          Pour commencer : passez en mode Administrateur dans <a href="#/parametres">Paramètres</a>, vérifiez les <a href="#/referentiels">Référentiels</a>, puis ajoutez vos collaborateurs et votre stock. Le <a href="#/manuel">Manuel d’utilisation</a> détaille chaque étape.
        </div>
      )}
      <div className="stats">
        <Stat label="Collaborateurs actifs" value={data.actifs.length} href={can('collaborateurs') ? '#/collaborateurs' : undefined} />
        <Stat label="Sans dotation complète" value={data.sansCode.length} tone={data.sansCode.length ? 'warn' : ''} href={can('collaborateurs') ? '#/collaborateurs/sans-code' : undefined} />
        <Stat label="Dotations en cours" value={data.enCours.length} href={can('dotations') ? '#/dotations' : undefined} />
        <Stat label="Articles sous le seuil" value={data.alertes.length} tone={data.alertes.length ? 'bad' : ''} href={can('stock') ? '#/stock/alertes' : undefined} />
        <Stat label="Pièces en stock" value={data.pieces} />
      </div>

      <div className="split">
        <section className="panel">
          <div className="panel-head"><h2>Derniers mouvements de stock</h2></div>
          {data.mvts.length === 0 ? <p className="muted pad">Aucun mouvement pour l’instant.</p> : (
            <table className="mobile-cards">
              <tbody>
                {data.mvts.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <b>{artName(m.articleId)}</b> <span className="muted">· {m.taille === 'TU' ? 'TU' : m.taille}</span>
                      <div className="muted" style={{ fontSize: '.84rem' }}>{TYPE_MVT[m.type] ?? m.type}{m.collaborateurId ? ` · ${collabName(m.collaborateurId)}` : ''} · {fmtDateTime(m.date)}</div>
                    </td>
                    <td className="right num"><b>{m.quantite > 0 ? `+${m.quantite}` : m.quantite}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="panel">
          <div className="panel-head"><h2>À réapprovisionner</h2>{can('stock') && <a href="#/stock/alertes" className="btn btn-sm btn-ghost">Tout voir</a>}</div>
          {data.alertes.length === 0 ? <p className="muted pad">Aucun article sous son seuil d’alerte.</p> : (
            <table>
              <tbody>
                {data.alertes.slice(0, 8).map((a) => (
                  <tr key={a.id}>
                    <td>{a.nom}</td>
                    <td className="right"><Tag tone={(data.totalByArticle[a.id] || 0) === 0 ? 'bad' : 'warn'}>{data.totalByArticle[a.id] || 0} / seuil {a.seuil ?? settings.seuilDefaut}</Tag></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
      <p className="muted" style={{ marginTop: 24, fontSize: '.84rem' }}>
        Version {VERSION} · Mode {isAdmin ? 'Administrateur' : 'Utilisateur simple'} sur {platform === 'mobile' ? 'mobile' : 'Windows'}.
        {!isAdmin && ' Certaines actions demandent le mode Administrateur (Paramètres).'}
      </p>
    </>
  )
}

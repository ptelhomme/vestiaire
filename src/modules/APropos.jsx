import { PageHead, useApp } from '../ui/kit'

export const VERSION = '1.3.1'

export default function APropos() {
  const { platform, settings } = useApp()
  return (
    <>
      <PageHead title="À propos" />
      <section className="panel" style={{ maxWidth: 640 }}>
        <div className="panel-body">
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16 }}>
            <img src="./logo.png" alt="Logo de l’Hôtel Palais de la Méditerranée" width="72" height="72" />
            <div><h2>Vestiaire</h2><p className="muted" style={{ margin: 0 }}>Gestion des uniformes de l’hôtel · version {VERSION}</p></div>
          </div>
          <dl className="kv">
            <dt>Établissement</dt><dd>{settings.hotelName}</dd>
            <dt>Plateforme</dt><dd>{platform === 'mobile' ? 'Mobile (Android)' : 'Ordinateur Windows (application Web installée)'}</dd>
            <dt>Données</dt><dd>Enregistrées sur cet appareil, sans serveur ni compte. Transfert par sauvegarde (Administration).</dd>
            <dt>Hors connexion</dt><dd>Oui, après la première ouverture.</dd>
            <dt>Conception</dt><dd>Application réalisée avec Claude (Anthropic) pour {settings.hotelName}.</dd>
            <dt>Composants</dt><dd>React, Vite, Dexie (IndexedDB), ExcelJS, Papa Parse, Capacitor. Polices Public Sans et Bricolage Grotesque (licence SIL OFL).</dd>
          </dl>
        </div>
      </section>
    </>
  )
}

import { useState } from 'react'
import { setSetting, sha256, log } from '../lib/db'
import { rightsTable } from '../lib/access'
import { PageHead, Btn, Field, Tag, useApp } from '../ui/kit'

const LABEL = { none: 'Masqué', view: 'Consultation', edit: 'Complet' }

export default function Parametres() {
  const { mode, setMode, settings, notify, platform, isAdmin } = useApp()
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  const [newPin, setNewPin] = useState('')
  const [newPin2, setNewPin2] = useState('')
  const [hotel, setHotel] = useState(settings.hotelName)
  const [seuil, setSeuil] = useState(settings.seuilDefaut)

  const enterAdmin = async (e) => {
    e.preventDefault()
    if ((await sha256(pin)) === settings.adminPinHash) {
      setMode('admin'); setPin(''); setErr('')
      await log('Passage en mode Administrateur')
      notify('Mode Administrateur activé')
    } else {
      setErr('Code PIN incorrect.')
    }
  }
  const leaveAdmin = async () => {
    await log('Retour en mode Utilisateur simple')
    setMode('simple'); notify('Mode Utilisateur simple activé')
  }
  const changePin = async (e) => {
    e.preventDefault()
    if (!/^\d{4,8}$/.test(newPin)) return notify('Le code PIN doit comporter 4 à 8 chiffres.', 'bad')
    if (newPin !== newPin2) return notify('Les deux codes saisis sont différents.', 'bad')
    await setSetting('adminPinHash', await sha256(newPin))
    await setSetting('pinIsDefault', false)
    await log('Code PIN Administrateur modifié')
    setNewPin(''); setNewPin2(''); notify('Code PIN modifié')
  }
  const saveGeneral = async (e) => {
    e.preventDefault()
    await setSetting('hotelName', hotel.trim() || 'Hôtel Palais de la Méditerranée')
    await setSetting('seuilDefaut', Math.max(0, Number(seuil) || 0))
    await log('Paramètres généraux modifiés')
    notify('Paramètres enregistrés')
  }

  const col = platform === 'mobile' ? 'mobileSimple' : 'windowsSimple'

  return (
    <>
      <PageHead title="Paramètres" lead="Choisissez le mode d’accès. L’application revient en Utilisateur simple à chaque redémarrage." />

      <section className="panel">
        <div className="panel-head">
          <h2>Mode d’accès</h2>
          <Tag tone={isAdmin ? 'brass' : 'ok'}>{isAdmin ? 'Administrateur' : 'Utilisateur simple'} · {platform === 'mobile' ? 'Mobile' : 'Windows'}</Tag>
        </div>
        <div className="panel-body">
          {isAdmin ? (
            <>
              <p>Vous avez accès à tous les modules et à toutes les actions.</p>
              <Btn onClick={leaveAdmin}>Repasser en Utilisateur simple</Btn>
            </>
          ) : (
            <form onSubmit={enterAdmin} className="form-grid" style={{ alignItems: 'end', maxWidth: 520 }}>
              <Field label="Code PIN Administrateur" hint={err || undefined}>
                <input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} aria-invalid={!!err} />
              </Field>
              <div><Btn kind="primary" type="submit">Passer en Administrateur</Btn></div>
            </form>
          )}
        </div>
      </section>

      <section className="section">
        <h2>Droits par mode</h2>
        <p className="muted">Votre appareil est reconnu comme <b>{platform === 'mobile' ? 'mobile' : 'ordinateur Windows'}</b> : la colonne correspondante s’applique à l’Utilisateur simple.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Module</th><th>Mobile · Utilisateur simple</th><th>Windows · Utilisateur simple</th><th>Administrateur</th></tr></thead>
            <tbody>
              {rightsTable().map((r) => (
                <tr key={r.id}>
                  <td><b>{r.label}</b></td>
                  {['mobileSimple', 'windowsSimple', 'admin'].map((k) => (
                    <td key={k} style={k === col && !isAdmin ? { background: '#faf3e3' } : undefined}>
                      <Tag tone={r[k] === 'edit' ? 'ok' : r[k] === 'view' ? 'plain' : 'bad'}>{LABEL[r[k]]}</Tag>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ fontSize: '.86rem', marginTop: 8 }}>
          Sur mobile, l’Utilisateur simple peut saisir les remises de dotation et les restitutions. Valider une dotation complète, attribuer un code, créer un collaborateur et saisir une entrée de stock restent réservés à l’Administrateur.
        </p>
      </section>

      {isAdmin && (
        <>
          <section className="panel section">
            <div className="panel-head"><h2>Général</h2></div>
            <form className="panel-body form-grid" onSubmit={saveGeneral}>
              <Field label="Nom de l’hôtel"><input value={hotel} onChange={(e) => setHotel(e.target.value)} /></Field>
              <Field label="Seuil d’alerte par défaut" hint="Utilisé pour les articles sans seuil propre"><input type="number" min="0" value={seuil} onChange={(e) => setSeuil(e.target.value)} /></Field>
              <div className="field-wide"><Btn kind="primary" type="submit">Enregistrer</Btn></div>
            </form>
          </section>
          <section className="panel section">
            <div className="panel-head"><h2>Code PIN Administrateur</h2>{settings.pinIsDefault && <Tag tone="warn">PIN d’origine</Tag>}</div>
            <form className="panel-body form-grid" onSubmit={changePin}>
              <Field label="Nouveau code (4 à 8 chiffres)"><input type="password" inputMode="numeric" autoComplete="new-password" value={newPin} onChange={(e) => setNewPin(e.target.value)} /></Field>
              <Field label="Confirmer le code"><input type="password" inputMode="numeric" autoComplete="new-password" value={newPin2} onChange={(e) => setNewPin2(e.target.value)} /></Field>
              <div className="field-wide"><Btn kind="primary" type="submit">Changer le code</Btn></div>
            </form>
          </section>
        </>
      )}
    </>
  )
}

# Vestiaire · Gestion des uniformes de l'hôtel

Application de gestion de la dotation en uniformes des collaborateurs et du stock.
Une seule base de code :

- **Windows** : application Web installable (PWA) depuis Edge ou Chrome.
- **Android** : application native (APK) emballée avec Capacitor.

Les données restent sur chaque appareil (IndexedDB). Transfert entre appareils :
Administration > Créer une sauvegarde, puis Restaurer sur l'autre appareil.

## Modes d'accès

Utilisateur simple et Administrateur (PIN, 1234 au départ, à changer). Le tableau des
droits par plateforme est dans `src/lib/access.js` et dans l'écran Paramètres.

## Développer

```bash
npm install
npm run dev        # serveur de développement
npm test           # règles métier (stock, code à 3 chiffres, articles détenus)
npm run build      # version Web dans dist/
```

## Construire l'APK Android

Prérequis : Node 24, JDK 21, Android SDK (plateforme 36).

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleRelease   # app/build/outputs/apk/release/app-release.apk
```

La signature utilise `android/keystore.properties` et `android/vestiaire-release.jks`
(non versionnés). **Gardez ces deux fichiers en lieu sûr** : sans eux, impossible de
publier une mise à jour installable par-dessus l'application existante.

## Structure

- `src/lib/db.js` : base de données, stock, code à 3 chiffres, sauvegarde
- `src/lib/metier.js` : dotations, remises, validation, articles détenus
- `src/lib/access.js` : modes et droits
- `src/modules/` : les 12 modules (Accueil … À propos)

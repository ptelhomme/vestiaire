import { PageHead } from '../ui/kit'

const S = [
  ['demarrer', 'Premiers pas'], ['modes', 'Modes d’accès'], ['referentiels', 'Référentiels'], ['collaborateurs', 'Collaborateurs'],
  ['dotations', 'Dotations et code'], ['stock', 'Stock'], ['restitutions', 'Restitutions'], ['imports', 'Imports'],
  ['rapports', 'Rapports'], ['sauvegarde', 'Sauvegarde et transfert'], ['quitter', 'Quitter'], ['installer', 'Installation'],
]

export default function Manuel() {
  return (
    <>
      <div className="manual-cover"><img src="./logo.png" alt="Logo de l’Hôtel Palais de la Méditerranée" width="88" height="88" /><PageHead title="Manuel d’utilisation" lead="Vestiaire, l’application des uniformes de l’Hôtel Palais de la Méditerranée. Les tâches courantes, pas à pas." /></div>
      <nav className="toc no-print" aria-label="Sommaire">
        {S.map(([id, l]) => <a key={id} className="btn btn-sm" href={`#/manuel`} onClick={(e) => { e.preventDefault(); document.getElementById(`m-${id}`)?.scrollIntoView({ behavior: 'smooth' }) }}>{l}</a>)}
      </nav>
      <article className="prose">
        <h2 id="m-demarrer">Premiers pas</h2>
        <ol>
          <li>Ouvrez <b>Paramètres</b> et passez en mode <b>Administrateur</b> avec le code PIN (1234 à la première utilisation).</li>
          <li>Changez tout de suite le code PIN dans Paramètres.</li>
          <li>Indiquez le nom de l’hôtel dans Paramètres &gt; Général.</li>
          <li>Vérifiez les <b>Référentiels</b> : services, postes, articles, catalogue par poste et grille des tailles. Un exemple d’hôtel type est déjà chargé.</li>
          <li>Ajoutez vos collaborateurs (un par un ou par <b>Imports</b>), puis votre stock (Stock &gt; Entrée ou Imports).</li>
        </ol>

        <h2 id="m-modes">Modes d’accès</h2>
        <p>Deux modes : <b>Utilisateur simple</b> et <b>Administrateur</b>. On change de mode dans Paramètres. L’application redémarre toujours en Utilisateur simple.</p>
        <ul>
          <li><b>Sur téléphone</b>, l’Utilisateur simple consulte les fiches et le stock, saisit les remises de dotation et les restitutions.</li>
          <li><b>Sur ordinateur Windows</b>, l’Utilisateur simple a un accès limité : consultation de l’accueil, des collaborateurs, des dotations, du stock et des rapports.</li>
          <li><b>L’Administrateur</b> a accès à tout, sur les deux plateformes. Lui seul peut créer ou modifier un collaborateur, valider une dotation complète, saisir une entrée ou un ajustement de stock, importer et sauvegarder.</li>
        </ul>
        <p>Le tableau complet des droits est dans Paramètres. Chaque action est notée dans le journal (Administration) avec le mode utilisé.</p>

        <h2 id="m-referentiels">Référentiels</h2>
        <ul>
          <li><b>Services</b> : cochez « cuisine » pour les services dont les tailles s’affichent en couleur.</li>
          <li><b>Postes</b> : chaque poste appartient à un service.</li>
          <li><b>Articles</b> : nom, catégorie, type de taille (haut, bas, chaussures, taille unique) et seuil d’alerte de stock.</li>
          <li><b>Catalogue par poste</b> : la liste des articles et la quantité due pour chaque poste. C’est elle qui prépare les dotations.</li>
          <li><b>Tailles</b> : hors cuisine, la taille est uniquement un chiffre (36, 38, 40…). La lettre (S, M, L…) n’est qu’une équivalence affichée, sans couleur. En cuisine, chaque taille a sa couleur, à régler selon vos règles métier.</li>
        </ul>

        <h2 id="m-collaborateurs">Collaborateurs</h2>
        <p>La fiche contient nom, prénom, service, poste, taille haut, taille bas et pointure. Elle n’a ni date d’entrée ni date de sortie. Un collaborateur qui quitte l’hôtel passe en <b>inactif</b> (il garde son historique).</p>
        <p>Le <b>code vestiaire à 3 chiffres</b> reste vide tant que la dotation n’est pas complète.</p>

        <h2 id="m-dotations">Dotations et code à 3 chiffres</h2>
        <ol>
          <li>Dotations &gt; <b>Nouvelle dotation</b>, choisissez le collaborateur. La liste se remplit avec le catalogue de son poste et ses tailles.</li>
          <li>Corrigez une taille si besoin, puis <b>Créer la dotation</b>.</li>
          <li>Remettez les pièces : « Remettre 1 », « Tout » sur une ligne, ou « Remettre tout le disponible ». Chaque remise sort la pièce du stock.</li>
          <li>Une dotation peut rester partielle si une taille manque : elle reste « en cours ».</li>
          <li>Quand tout est remis, l’Administrateur clique <b>Valider la dotation complète</b>. Le code à 3 chiffres (premier numéro libre de 001 à 999) est alors attribué au collaborateur.</li>
        </ol>
        <p>« Imprimer le bon » produit une fiche à faire signer.</p>

        <h2 id="m-stock">Stock</h2>
        <ul>
          <li><b>État du stock</b> : quantités par article et par taille.</li>
          <li><b>Détenus</b> : les pièces actuellement chez les collaborateurs (remises et non restituées), ventilées par service ou par collaborateur, avec filtres par article.</li>
          <li><b>Alertes</b> : articles sous leur seuil, et pièces manquantes pour les dotations en cours.</li>
          <li><b>Entrée</b> (Administrateur) : réception fournisseur.</li>
          <li><b>Inventaire / rebut</b> (Administrateur) : saisissez le stock compté pour corriger, ou sortez des pièces abîmées.</li>
          <li><b>Mouvements</b> : l’historique de chaque entrée et sortie.</li>
        </ul>

        <h2 id="m-restitutions">Restitutions</h2>
        <p>Choisissez le collaborateur : les articles qu’il détient s’affichent. Indiquez la quantité rendue et l’état. « Réutilisable » remet la pièce en stock, « Au rebut » ne la remet pas. Pour un départ, l’Administrateur peut passer le collaborateur en inactif dans le même écran.</p>

        <h2 id="m-imports">Imports</h2>
        <p>Téléchargez le modèle Excel, remplissez-le, puis choisissez le fichier. Un aperçu signale chaque erreur ligne par ligne ; seules les lignes correctes sont importées. Formats acceptés : .xlsx et .csv (séparateur point-virgule ou virgule).</p>

        <h2 id="m-rapports">Requêtes & Rapports</h2>
        <p>Neuf rapports : état du stock, besoins de réassort, collaborateurs sans dotation complète, collaborateurs avec dotation complète, uniformes détenus, codes vestiaire, catalogue par poste, mouvements et restitutions sur une période. Chacun s’exporte en Excel ou CSV et s’imprime.</p>

        <h2 id="m-sauvegarde">Sauvegarde et transfert entre appareils</h2>
        <p>Les données sont stockées sur l’appareil, sans serveur. Dans Administration, <b>Créer une sauvegarde</b> produit un fichier .json. Sur l’autre appareil, <b>Restaurer une sauvegarde</b> remplace ses données par celles du fichier. Faites une sauvegarde chaque semaine et conservez-la en lieu sûr.</p>

        <h2 id="m-quitter">Quitter l’application</h2>
        <p>Le bouton <b>Quitter</b> (en bas du menu sur PC, dans « Plus » sur téléphone) ferme proprement Vestiaire : le mode Administrateur est refermé, la sortie est notée au journal, puis l’application se ferme. Les saisies sont enregistrées au fur et à mesure, rien n’est perdu.</p>

        <h2 id="m-installer">Installation</h2>
        <h3>Sur PC Windows</h3>
        <ol>
          <li>Ouvrez l’adresse de l’application dans Microsoft Edge ou Google Chrome.</li>
          <li>Cliquez sur l’icône « Installer » à droite de la barre d’adresse (ou menu ⋯ &gt; Applications &gt; Installer Vestiaire).</li>
          <li>L’application apparaît dans le menu Démarrer et fonctionne même sans Internet.</li>
        </ol>
        <h3>Sur téléphone Android</h3>
        <ol>
          <li>Copiez le fichier <b>Vestiaire.apk</b> sur le téléphone.</li>
          <li>Ouvrez-le et autorisez l’installation depuis cette source si Android le demande.</li>
        </ol>
      </article>
    </>
  )
}

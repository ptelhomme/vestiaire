import { db } from './db.js'

// Référentiels d'exemple pour un hôtel type. Modifiables ou remplaçables par import.
export const EXEMPLE = {
  services: [
    { nom: 'Réception', cuisine: false },
    { nom: 'Étages', cuisine: false },
    { nom: 'Restaurant', cuisine: false },
    { nom: 'Bar', cuisine: false },
    { nom: 'Cuisine', cuisine: true },
    { nom: 'Plonge', cuisine: true },
    { nom: 'Technique', cuisine: false },
  ],
  postes: [
    ['Réceptionniste', 'Réception'], ['Concierge', 'Réception'], ['Bagagiste', 'Réception'],
    ['Femme / valet de chambre', 'Étages'], ['Gouvernante', 'Étages'],
    ['Serveur / serveuse', 'Restaurant'], ['Maître d\u2019hôtel', 'Restaurant'],
    ['Barman / barmaid', 'Bar'],
    ['Chef de partie', 'Cuisine'], ['Commis de cuisine', 'Cuisine'], ['Pâtissier', 'Cuisine'],
    ['Plongeur', 'Plonge'],
    ['Agent de maintenance', 'Technique'],
  ],
  articles: [
    ['Veste de costume', 'Tenue salle', 'haut', 4], ['Pantalon de costume', 'Tenue salle', 'bas', 4],
    ['Chemise blanche', 'Tenue salle', 'haut', 6], ['Gilet', 'Tenue salle', 'haut', 3],
    ['Cravate / foulard', 'Accessoires', 'unique', 5], ['Tablier de salle', 'Tenue salle', 'unique', 5],
    ['Tunique d\u2019étage', 'Tenue étages', 'haut', 5], ['Pantalon d\u2019étage', 'Tenue étages', 'bas', 5],
    ['Veste de cuisine', 'Tenue cuisine', 'haut', 8], ['Pantalon de cuisine', 'Tenue cuisine', 'bas', 8],
    ['Tablier de cuisine', 'Tenue cuisine', 'unique', 10], ['Calot / toque', 'Tenue cuisine', 'unique', 10],
    ['Chaussures de sécurité', 'Chaussures', 'chaussure', 2], ['Chaussures de service', 'Chaussures', 'chaussure', 2],
    ['Polo technique', 'Tenue technique', 'haut', 3], ['Pantalon de travail', 'Tenue technique', 'bas', 3],
  ],
  catalogue: {
    'Réceptionniste': [['Veste de costume', 2], ['Pantalon de costume', 2], ['Chemise blanche', 4], ['Cravate / foulard', 1], ['Chaussures de service', 1]],
    'Concierge': [['Veste de costume', 2], ['Pantalon de costume', 2], ['Chemise blanche', 4], ['Cravate / foulard', 1], ['Chaussures de service', 1]],
    'Bagagiste': [['Gilet', 2], ['Pantalon de costume', 2], ['Chemise blanche', 4], ['Chaussures de service', 1]],
    'Femme / valet de chambre': [['Tunique d\u2019étage', 3], ['Pantalon d\u2019étage', 3], ['Chaussures de sécurité', 1]],
    'Gouvernante': [['Veste de costume', 2], ['Pantalon de costume', 2], ['Chemise blanche', 3], ['Chaussures de service', 1]],
    'Serveur / serveuse': [['Gilet', 2], ['Pantalon de costume', 2], ['Chemise blanche', 4], ['Tablier de salle', 2], ['Chaussures de service', 1]],
    'Maître d\u2019hôtel': [['Veste de costume', 2], ['Pantalon de costume', 2], ['Chemise blanche', 4], ['Cravate / foulard', 1], ['Chaussures de service', 1]],
    'Barman / barmaid': [['Gilet', 2], ['Pantalon de costume', 2], ['Chemise blanche', 4], ['Tablier de salle', 2], ['Chaussures de service', 1]],
    'Chef de partie': [['Veste de cuisine', 4], ['Pantalon de cuisine', 4], ['Tablier de cuisine', 4], ['Calot / toque', 2], ['Chaussures de sécurité', 1]],
    'Commis de cuisine': [['Veste de cuisine', 3], ['Pantalon de cuisine', 3], ['Tablier de cuisine', 3], ['Calot / toque', 2], ['Chaussures de sécurité', 1]],
    'Pâtissier': [['Veste de cuisine', 3], ['Pantalon de cuisine', 3], ['Tablier de cuisine', 3], ['Calot / toque', 2], ['Chaussures de sécurité', 1]],
    'Plongeur': [['Veste de cuisine', 3], ['Pantalon de cuisine', 3], ['Tablier de cuisine', 3], ['Chaussures de sécurité', 1]],
    'Agent de maintenance': [['Polo technique', 3], ['Pantalon de travail', 3], ['Chaussures de sécurité', 1]],
  },
}

export async function seedReferentiels() {
  await db.transaction('rw', db.services, db.postes, db.articles, db.catalogue, async () => {
    const svc = {}
    for (const s of EXEMPLE.services) svc[s.nom] = await db.services.add(s)
    const pst = {}
    for (const [nom, s] of EXEMPLE.postes) pst[nom] = await db.postes.add({ nom, serviceId: svc[s] })
    const art = {}
    for (const [nom, categorie, typeTaille, seuil] of EXEMPLE.articles) art[nom] = await db.articles.add({ nom, categorie, typeTaille, seuil, actif: true })
    for (const [poste, lignes] of Object.entries(EXEMPLE.catalogue)) {
      for (const [a, q] of lignes) await db.catalogue.add({ posteId: pst[poste], articleId: art[a], quantite: q })
    }
  })
}

export async function seedIfEmpty() {
  if ((await db.services.count()) === 0 && (await db.settings.count()) === 0) {
    await seedReferentiels()
    await db.settings.put({ key: 'initialized', value: new Date().toISOString() })
  }
}

// Données de démonstration : collaborateurs et stock fictifs (Administration)
const PRENOMS = ['Camille', 'Léa', 'Hugo', 'Inès', 'Lucas', 'Manon', 'Nathan', 'Chloé', 'Yanis', 'Sarah', 'Théo', 'Amina', 'Louis', 'Jade', 'Karim', 'Emma']
const NOMS = ['Martin', 'Bernard', 'Durand', 'Petit', 'Robert', 'Moreau', 'Laurent', 'Garcia', 'Faure', 'Roux', 'Fournier', 'Girard', 'Mercier', 'Blanc', 'Henry', 'Diallo']

export async function seedDemo() {
  const postes = await db.postes.toArray()
  const articles = await db.articles.toArray()
  const tailles = ['36', '38', '40', '42', '44', '46']
  for (let i = 0; i < 16; i++) {
    const p = postes[i % postes.length]
    await db.collaborateurs.add({
      nom: NOMS[i], prenom: PRENOMS[i], serviceId: p.serviceId, posteId: p.id,
      tailleHaut: tailles[i % 6], tailleBas: tailles[(i + 1) % 6], pointure: String(37 + (i % 8)),
      code: null, actif: true, remarques: '',
    })
  }
  for (const a of articles) {
    const list = a.typeTaille === 'unique' ? ['TU'] : a.typeTaille === 'chaussure' ? ['37', '38', '39', '40', '41', '42', '43', '44'] : tailles
    for (const t of list) {
      const q = (a.id * 7 + Number(t === 'TU' ? 5 : t)) % 9
      await db.stock.add({ articleId: a.id, taille: t, quantite: q })
    }
  }
}

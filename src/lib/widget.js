import { registerPlugin } from '@capacitor/core'
import { db } from './db.js'

// Widget d'écran d'accueil Android : on lui transmet un résumé à chaque changement de données
const WidgetBridge = registerPlugin('WidgetBridge')

export async function pushWidgetSummary(settings) {
  if (!window.Capacitor?.isNativePlatform?.()) return
  const [collabs, dotations, stock, articles] = await Promise.all([
    db.collaborateurs.toArray(), db.dotations.where('statut').equals('en-cours').count(), db.stock.toArray(), db.articles.toArray(),
  ])
  const total = {}
  for (const s of stock) total[s.articleId] = (total[s.articleId] || 0) + s.quantite
  const actifs = collabs.filter((c) => c.actif !== false)
  await WidgetBridge.update({
    hotel: settings.hotelName,
    actifs: actifs.length,
    sansCode: actifs.filter((c) => !c.code).length,
    enCours: dotations,
    alertes: articles.filter((a) => a.actif !== false && (total[a.id] || 0) <= (a.seuil ?? settings.seuilDefaut)).length,
  }).catch(() => {})
}

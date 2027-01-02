// Le calcul, dans un ouvrier : la page lui parle par questions et réponses.
const ouvrier = new Worker(new URL('./ouvrier.mjs', import.meta.url), { type: 'module' }), attentes = new Map()
let numero = 0, resoudre, refuser, ebaucher
/** Sur un réseau lent, ce qu'il faut pour une première réponse (voir ebauche.mjs) : comme `pret`, sans les gares ; null si tout arrive d'un coup. */
export const ebauche = new Promise(ok => { ebaucher = ok })
/** Données prêtes : { date, gares, communes, codes, postaux, lieux, commune, coins } ; refusée si elles ne se chargent pas. */
export const pret = new Promise((ok, non) => { resoudre = ok; refuser = non })
pret.catch(() => {})
/** Part des données reçues, de 0 à 1. */
export const suivi = { part: 0, change() {} }
ouvrier.onerror = () => { ebaucher(null); refuser(new Error('navigateur')) }
ouvrier.onmessage = ({ data }) => {
  if (data.type === 'reponse') { const { ok, non } = attentes.get(data.id); attentes.delete(data.id); data.erreur ? non(new Error(data.erreur)) : ok(data.r) }
  else if (data.type === 'progres') { if (!data.soir) { suivi.part = data.part; suivi.change() } }
  else if (data.type === 'panne') { ebaucher(null); refuser(new Error(data.message)) }
  else if (data.type === 'ebauche') ebaucher(data)
  else if (data.type === 'pret') { ebaucher(null); resoudre(data) }
}
export const demander = (type, d) => new Promise((ok, non) => { attentes.set(++numero, { ok, non }); ouvrier.postMessage({ type, id: numero, ...d }) })
/** Ce que la page a déjà reçu dit le débit, en octets par milliseconde ; null si presque tout vient de l'appareil. */
function debit() {
  const L = performance.getEntriesByType('resource').filter(e => e.transferSize > 0 && e.responseEnd), octets = L.reduce((s, e) => s + e.encodedBodySize, 0)
  return octets < 3e4 ? null : octets / (Math.max(...L.map(e => e.responseEnd)) - Math.min(...L.map(e => e.responseStart)))
}
const LENT = 700 // octets par ms : au-dessous, tout charger prend plus de trois secondes
/** L'ébauche est-elle bonne autour de ces adresses ? L'outil l'a mesuré carré par carré (outils/ebauche.mjs) : loin des grandes lignes, il lui manque des bus. */
const bonne = points => fetch('donnees/ebauche/ou.json').then(r => r.json()).then(({ pas: [a, b], carres }) => points.every(p => carres[Math.floor(p.la * a)]?.includes(Math.floor(p.lo * b)))).catch(() => false)
/** À appeler une fois : les rues autour de ces adresses arrivent avec le reste. Si le réseau est lent, une ébauche passe d'abord, là où elle est bonne. */
export async function prevenir(points) {
  const v = points.length && !navigator.serviceWorker?.controller ? debit() : null
  ouvrier.postMessage({ type: 'adresses', points, lente: v !== null && v < LENT && await bonne(points) })
}
let situees = null
/** Écrit sur chaque gare sa `commune`, au premier besoin : « Montreuil » est aussi un arrêt de Versailles. Un échec n'est pas retenu. */
export const situer = gares => situees ??= fetch('donnees/communes-gares.json', { priority: 'low' }).then(r => r.json())
  .then(T => { for (const g of gares) g.commune = T[g.nom]?.find(([, la, lo]) => Math.abs(la - g.la) < .02 && Math.abs(lo - g.lo) < .03)?.[0] })
  .catch(e => { situees = null; throw e })
let soir = null
/** Horaires du soir, chargés au premier besoin ; un échec n'est pas retenu. */
export const preparerSoir = () => soir ??= demander('soir', {}).catch(e => { soir = null; throw e })

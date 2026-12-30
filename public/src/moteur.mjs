// Le calcul, dans un ouvrier : la page lui parle par questions et réponses.
const ouvrier = new Worker(new URL('./ouvrier.mjs', import.meta.url), { type: 'module' }), attentes = new Map()
let numero = 0, resoudre, refuser
/** Données prêtes : { date, gares, communes, codes, lieux, commune, coins } ; refusée si elles ne se chargent pas. */
export const pret = new Promise((ok, non) => { resoudre = ok; refuser = non })
pret.catch(() => {})
/** Part des données reçues, de 0 à 1. */
export const suivi = { part: 0, change() {} }
ouvrier.onerror = () => refuser(new Error('navigateur'))
ouvrier.onmessage = ({ data }) => {
  if (data.type === 'reponse') { const { ok, non } = attentes.get(data.id); attentes.delete(data.id); data.erreur ? non(new Error(data.erreur)) : ok(data.r) }
  else if (data.type === 'progres') { if (!data.soir) { suivi.part = data.part; suivi.change() } }
  else if (data.type === 'panne') refuser(new Error(data.message))
  else if (data.type === 'pret') resoudre(data)
}
export const demander = (type, d) => new Promise((ok, non) => { attentes.set(++numero, { ok, non }); ouvrier.postMessage({ type, id: numero, ...d }) })
/** À appeler une fois : les rues autour de ces adresses arrivent avec le reste. */
export const prevenir = points => ouvrier.postMessage({ type: 'adresses', points })
let situees = null
/** Écrit sur chaque gare sa `commune`, au premier besoin : « Montreuil » est aussi un arrêt de Versailles. Un échec n'est pas retenu. */
export const situer = gares => situees ??= fetch('donnees/communes-gares.json', { priority: 'low' }).then(r => r.json())
  .then(T => { for (const g of gares) g.commune = T[g.nom]?.find(([, la, lo]) => Math.abs(la - g.la) < .02 && Math.abs(lo - g.lo) < .03)?.[0] })
  .catch(e => { situees = null; throw e })
let soir = null
/** Horaires du soir, chargés au premier besoin ; un échec n'est pas retenu. */
export const preparerSoir = () => soir ??= demander('soir', {}).catch(e => { soir = null; throw e })

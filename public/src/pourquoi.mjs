// Pourquoi le premier endroit de la liste est premier, et ce qu'on y aurait à pied : deux phrases tirées des mêmes chiffres que le reste.
import { PLEIN, inegaux } from './classement.mjs'
import { titre } from './quotidien.mjs'
import { duree } from './trace.mjs'

const euros = v => `${new Intl.NumberFormat('fr-FR').format(v).replace(/\s/g, '\u00a0')}\u00a0€`
const long = p => Math.max(p.a, p.b)
/**
 * Pourquoi le lieu `i` est premier dans l'ordre `tri` ; null si un autre lieu de `lice` contredit ce qu'on en dirait. `lice` : tous les lieux { i, a, b, loyer, hors } que l'on peut proposer, `hors` : au-delà des temps de trajet choisis.
 * `seul` : une seule personne ; `limite`, `temps` : un loyer, un temps de trajet au plus est fixé ; `ecartes` : des endroits ont été écartés, on parle alors de ce qui reste. `jours` : les jours de bureau de chacun. Un lieu trop loin pour l'un compte pour « plus près des deux ».
 */
export function raison(i, tri, lice, { seul = false, limite = true, temps = true, ecartes = false, budget = Infinity, jours = PLEIN } = {}) {
  const total = p => jours.a * p.a + jours.b * p.b
  const p = lice.find(q => q.i === i); if (!p) return null
  const rien = ecartes ? 'il ne reste rien' : 'nous n’avons rien trouvé', mieux = seul ? 'de plus près de votre boulot' : inegaux(jours) ? 'avec moins de trajet par semaine' : 'de plus près de vos deux boulots', aucun = f => !lice.some(f), prix = `pour ${euros(p.loyer)} ou moins` // « à ce prix » se lirait comme le budget
  if (tri === 'moins') return aucun(q => !q.hors && q.loyer < p.loyer) ? `${temps ? 'avec vos temps de trajet, ' : ''}${rien} sous ${euros(p.loyer)}.` : null
  if (tri === 'pres') return aucun(q => q.loyer <= budget && total(q) < total(p)) ? `${limite ? 'dans votre budget, ' : ''}${rien} ${mieux}.` : null
  if (aucun(q => q.loyer <= p.loyer && total(q) < total(p))) return `${prix}, ${rien} ${mieux}.`
  return !seul && aucun(q => q.loyer <= p.loyer && long(q) < long(p)) ? `${prix}, ${ecartes ? 'dans tout ce qui reste' : 'partout ailleurs'}, l’un de vous aurait ${duree(long(p))} de trajet ou plus.` : null
}

/** « À pied, vous auriez les bords de Marne à 6 min et un marché à 4 min. » ; null s'il n'y a rien à en dire. `autour` : voir alentours.mjs, `q` : voir quotidien.mjs. */
export function vie(autour, q) {
  const { tables = 0, proches: P = {} } = q ?? {}, a = (nom, m) => `${nom} à ${m}\u00a0min`, dit = m => autour.some(o => m.test(o.nom))
  const L = [...autour.map(o => a(o.nom, o.m)), P.marche <= 10 && !dit(/marché/i) && a('un marché', P.marche), P.vert <= 10 && !dit(/parc|jardin|bois|forêt/i) && a('un parc ou un jardin', P.vert), P.pain <= 5 && a('une boulangerie', P.pain)].filter(Boolean)
  const cafes = tables >= 20 && titre(tables).replace(/^A/, 'a').replace(/ à pied$/, ''), D = cafes ? [...L.slice(0, 1), cafes] : L.slice(0, 2)
  return D.length ? `À pied, vous auriez ${D.join(' et ')}.` : null
}

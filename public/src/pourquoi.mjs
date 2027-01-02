// Pourquoi le premier endroit de la liste est premier : une phrase tirée des mêmes chiffres que le reste.
import { PLEIN, inegaux } from './classement.mjs'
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
  const fin = `${ecartes ? ', sans les endroits écartés' : ''}.`, peu = seul ? 'le trajet le plus court' : `le moins de trajet ${inegaux(jours) ? 'par semaine' : 'à deux'}`, aucun = f => !lice.some(f), prix = `jusqu’à ${euros(p.loyer)} de loyer` // « à ce prix » se lirait comme le budget
  if (tri === 'moins') return aucun(q => !q.hors && q.loyer < p.loyer) ? `le loyer le plus bas${temps ? ' avec ces temps de trajet' : ''}${fin}` : null
  if (tri === 'pres') return aucun(q => q.loyer <= budget && total(q) < total(p)) ? `${peu}${limite ? ' dans votre budget' : ''}${fin}` : null
  if (aucun(q => q.loyer <= p.loyer && total(q) < total(p))) return `${peu} ${prix}${fin}`
  return !seul && aucun(q => q.loyer <= p.loyer && long(q) < long(p)) ? `${duree(long(p))} de trajet au plus pour chacun, le mieux possible ${prix}${fin}` : null
}

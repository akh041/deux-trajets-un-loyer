// De la réponse du moteur aux cartes de la liste : une par commune, dans l'ordre choisi, avec au plus une étiquette chacune.
import { MINUTE, reunis } from './compromis.mjs'

const total = p => p.a + p.b, melange = p => reunis({ a: p.a, b: p.b, l: p.loyer }, { a: MINUTE, b: MINUTE })
const ORDRES = { moins: [p => p.loyer, total], equilibre: [melange, total], pres: [total, p => p.loyer] }
const MOTS = { moins: 'Le moins cher', equilibre: 'Le plus équilibré', pres: 'Le plus près' }
export const ordre = tri => (p, q) => { const [f, g] = ORDRES[tri]; return f(p) - f(q) || g(p) - g(q) }

/**
 * `P` : propositions du moteur { i, code, a, b, loyer }, qui contiennent toujours le moins cher, le plus équilibré et le plus près de tous les lieux possibles.
 * Une commune n'a qu'une carte, celle de son meilleur lieu pour ce `tri`. Une étiquette n'est posée que si elle est vraie de tous les lieux, pas seulement des cartes ; celle du tri choisi passe d'abord.
 */
export function cartes(P, tri) {
  const L = [...P].sort(ordre(tri)), vues = new Set(), C = L.filter(p => !vues.has(p.code) && vues.add(p.code)).map(p => ({ ...p, mot: null }))
  for (const t of [tri, 'equilibre', 'moins', 'pres']) {
    const premier = [...P].sort(ordre(t))[0], c = C.find(p => p.i === premier.i)
    if (c && !C.some(p => p.mot === MOTS[t])) c.mot ??= MOTS[t]
  }
  return C
}

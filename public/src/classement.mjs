// De la réponse du moteur aux cartes de la liste : une par commune, dans l'ordre choisi, avec au plus une étiquette chacune.
import { MINUTE, cout } from './compromis.mjs'

const total = p => p.a + p.b, melange = p => cout({ a: p.a, b: p.b, l: p.loyer }, { va: MINUTE, vb: MINUTE, forme: 'equite' }), // le loyer, les deux trajets, et en plus le plus long des deux : l'équilibre est aussi entre les deux personnes
  simple = p => p.loyer + MINUTE * p.a // une seule personne : personne avec qui être à égalité
const ORDRES = { moins: [p => p.loyer, total], equilibre: [melange, total], pres: [total, p => p.loyer] }
const MOTS = { moins: 'Le moins cher', equilibre: 'Le plus équilibré', pres: 'Le plus près' }
/** `seul` : la recherche d'une seule personne, dont `b` vaut toujours 0. */
export const ordre = (tri, seul = false) => (p, q) => { const [f, g] = seul && tri === 'equilibre' ? [simple, total] : ORDRES[tri]; return f(p) - f(q) || g(p) - g(q) }

/** Rangs dans le front `F` du meilleur lieu de chaque commune, pour chacun des ordres. */
export function parCommune(F, code, seul) {
  const L = F.map((p, j) => ({ j, c: code(p), a: p.a, b: p.b, loyer: p.l })), R = new Set()
  for (const tri in ORDRES) { const vues = new Set(); for (const p of [...L].sort(ordre(tri, seul))) if (!vues.has(p.c)) { vues.add(p.c); R.add(p.j) } }
  return [...R]
}

/**
 * `P` : propositions du moteur { i, code, a, b, loyer }, qui contiennent, pour chaque commune que rien ne bat, son meilleur lieu dans chacun des ordres.
 * Une commune n'a qu'une carte, celle de son meilleur lieu pour ce `tri`. Une étiquette n'est posée que si elle est vraie de tous les lieux, pas seulement des cartes ; celle du tri choisi passe d'abord.
 */
export function cartes(P, tri, seul) {
  const mot = t => seul && t === 'equilibre' ? 'Le meilleur compromis' : MOTS[t], L = [...P].sort(ordre(tri, seul)), vues = new Set(), C = L.filter(p => !vues.has(p.code) && vues.add(p.code)).map(p => ({ ...p, mot: null }))
  for (const t of [tri, 'equilibre', 'moins', 'pres']) {
    const premier = [...P].sort(ordre(t, seul))[0], c = C.find(p => p.i === premier.i)
    if (c && !C.some(p => p.mot === mot(t))) c.mot ??= mot(t)
  }
  return C
}

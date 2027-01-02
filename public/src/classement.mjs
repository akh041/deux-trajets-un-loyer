// De la réponse du moteur aux cartes de la liste : une par commune, dans l'ordre choisi, avec au plus une étiquette chacune.
import { MINUTE, cout } from './compromis.mjs'

/** Jours de bureau par semaine de chacun, tant qu'on ne les a pas dits. */
export const PLEIN = { a: 5, b: 5 }
export const inegaux = J => J.a !== J.b
/** Minutes de trajet par semaine, aller et retour : { a, b }. */
export const semaine = (p, J = PLEIN) => ({ a: 2 * J.a * p.a, b: 2 * J.b * p.b })
// Un trajet pèse autant que ses jours. Tout est compté en cinquièmes, donc en nombres entiers : les égalités restent exactes, et à cinq jours chacun l'ordre est celui de `cout`.
const total = J => p => J.a * p.a + J.b * p.b
const melange = J => p => cout({ a: J.a * p.a, b: J.b * p.b, l: 5 * p.loyer }, { va: MINUTE, vb: MINUTE, forme: 'equite' }) // le loyer, les deux trajets, et en plus le plus long des deux : l'équilibre est aussi entre les deux personnes
const simple = J => p => 5 * p.loyer + MINUTE * J.a * p.a // une seule personne : personne avec qui être à égalité
const prix = () => p => p.loyer
const ORDRES = { moins: [prix, total], equilibre: [melange, total], pres: [total, prix] }
const MOTS = { moins: 'Le moins cher', equilibre: 'Loyer et trajets au mieux', pres: 'Le plus près' }
const mot = (t, seul, J) => seul && t === 'equilibre' ? 'Loyer et trajet au mieux' : t === 'pres' && !seul && inegaux(J) ? 'Le moins de trajet' : MOTS[t] // l'un compte plus que l'autre : ce n'est plus une affaire de distance
/** `seul` : la recherche d'une seule personne, dont `b` vaut toujours 0. `J` : les jours de bureau de chacun. */
export const ordre = (tri, seul = false, J = PLEIN) => { const [f, g] = (seul && tri === 'equilibre' ? [simple, total] : ORDRES[tri]).map(x => x(J)); return (p, q) => f(p) - f(q) || g(p) - g(q) }

/** Rangs dans le front `F` du meilleur lieu de chaque commune, pour chacun des ordres. */
export function parCommune(F, code, seul, J) {
  const L = F.map((p, j) => ({ j, c: code(p), a: p.a, b: p.b, loyer: p.l })), R = new Set()
  for (const tri in ORDRES) { const vues = new Set(); for (const p of [...L].sort(ordre(tri, seul, J))) if (!vues.has(p.c)) { vues.add(p.c); R.add(p.j) } }
  return [...R]
}

/**
 * `P` : propositions du moteur { i, code, a, b, loyer }, qui contiennent, pour chaque commune que rien ne bat, son meilleur lieu dans chacun des ordres.
 * Une commune n'a qu'une carte, celle de son meilleur lieu pour ce `tri`. Un lieu qui a plus d'`envies` qu'un autre (voir envies.mjs) passe avant lui ; sans envie, seul l'ordre compte. Une étiquette n'est posée que si elle est vraie de tous les lieux, pas seulement des cartes ; celle du tri choisi passe d'abord.
 */
export function cartes(P, tri, seul, J = PLEIN) {
  const n = p => p.envies?.length ?? 0, avant = ordre(tri, seul, J), envies = P.some(n), L = [...P].sort((p, q) => n(q) - n(p) || avant(p, q)), vues = new Set(), C = L.filter(p => !vues.has(p.code) && vues.add(p.code)).map(p => ({ ...p, mot: null }))
  for (const t of [tri, 'equilibre', 'moins', 'pres']) {
    const o = ordre(t, seul, J), premier = [...P].sort(o)[0], c = C.find(p => p.i === premier.i) ?? (envies ? C.find(p => o(p, premier) === 0) : null)
    if (envies && t === 'equilibre' && c !== C[0]) continue // « au mieux » au milieu de la liste contredirait l'ordre
    if (c && !C.some(p => p.mot === mot(t, seul, J))) c.mot ??= mot(t, seul, J)
  }
  return C
}

const PRESQUE = 2, GAGNE = 10 // minutes : plus près ou plus loin de si peu, nos durées ne le disent pas ; ce qu'il faut gagner à deux pour que cela compte
/**
 * Les `cartes` d'une recherche à deux, sans celles qu'une autre bat presque partout : pas plus chère, 2 min de plus au maximum pour chacun, et 10 min de moins au total, avec autant d'envies.
 * La première de la liste et celles qui ont une étiquette restent toujours.
 */
export function nettes(C, seul) {
  if (seul) return C // la liste d'une seule personne garde exprès des endroits battus, et le dit
  const n = p => p.envies?.length ?? 0, tenue = p => p === C[0] || p.mot, G = []
  for (const p of [...C].sort((p, q) => p.a + p.b - q.a - q.b)) if (tenue(p) || !G.some(q => q.loyer <= p.loyer && q.a <= p.a + PRESQUE && q.b <= p.b + PRESQUE && p.a + p.b - q.a - q.b >= GAGNE && n(q) >= n(p))) G.push(p)
  return C.filter(p => G.includes(p))
}

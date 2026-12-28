// Des annonces dont certaines n'ont pas d'adresse : ce que l'on sait de leur ordre où qu'elles soient, sinon à quels endroits.
const EGAL = 1e-6, plusBas = (L, f) => L.reduce((m, x, k) => m < 0 || f(x) < f(L[m]) ? k : m, -1)

/**
 * La marche jusqu'à une gare suffit-elle à trancher ? { sur, jamais, tranches } : en tête à tous les endroits à moins de `sur` minutes, jamais en tête à plus de `jamais` minutes ; null pour une borne qui ne dirait rien. `tranches` : nombre d'endroits ainsi réglés.
 * `P` : [{ pied (secondes), sur, jamais }].
 */
export function selonMarche(P) {
  const min = Math.floor(Math.min(Infinity, ...P.filter(p => !p.sur).map(p => p.pied)) / 60), max = Math.ceil(Math.max(0, ...P.filter(p => !p.jamais).map(p => p.pied)) / 60)
  const pres = P.filter(p => p.pied < 60 * min).length, loin = P.filter(p => p.pied > 60 * max).length
  return { sur: pres ? min : null, jamais: loin ? max : null, tranches: pres + loin }
}

/**
 * Situe chaque annonce de `L` face à toutes les autres. Annonce : { m2, points: [{ a, b, l, hors, pied }] }, un point par endroit possible (un seul si l'adresse est connue) ;
 * `hors` : cet endroit dépasse les limites, elle n'y est donc pas candidate ; `pied` : secondes de marche jusqu'aux gares citées, { nom: s }. Chaque annonce a au moins un endroit dans les limites.
 * `cout(point, m2)` : €/mois, trajets compris ; le plus bas est en tête. Les adresses inconnues sont indépendantes les unes des autres.
 * Pour chacune, null si elle est seule, sinon :
 * - `battu` : rang d'une autre au moins aussi bonne sur les deux trajets, le loyer et la surface, et meilleure sur l'un des quatre, où qu'elles soient l'une et l'autre ; null si aucune ;
 * - `place` : 'toujours' en tête, 'jamais', ou 'selon' les adresses, sur ses `tient` endroits dans les limites ;
 * - `chance` : part des placements possibles (un endroit par annonce, tous aussi probables) où elle est en tête ; `avec` : rangs des autres dont l'adresse y change quelque chose ;
 * - `rival`, `ecart` : 'toujours', la plus menaçante et l'avance minimale ; 'jamais', celle qui passe devant à coup sûr et son avance minimale ; 'selon', la plus menaçante, `ecart` null ;
 * - `marche` : { gare, sur, jamais } quand la marche jusqu'à une gare citée règle au moins la moitié des endroits (voir `selonMarche`), sinon null.
 */
export function situer(L, cout) {
  const T = L.map(({ m2, points }) => {
    const V = points.filter(p => !p.hors), C = V.map(p => cout(p, m2)), borne = (f, k) => f(...V.map(p => p[k]))
    return { m2, V, C, sur: points.length, min: Math.min(...C), max: Math.max(...C), pire: V.length < points.length ? Infinity : Math.max(...C), bas: ['a', 'b', 'l'].map(k => borne(Math.min, k)), haut: ['a', 'b', 'l'].map(k => borne(Math.max, k)) }
  })
  /** `y` bat-elle `x` à tous les couples d'endroits ? Un seul couple identique suffit à dire non. */
  const bat = (y, x) => {
    if (y.pire === Infinity || y.m2 < x.m2 || !y.haut.every((v, k) => v <= x.bas[k])) return false
    const touche = (z, B) => z.V.some(p => p.a === B[0] && p.b === B[1] && p.l === B[2])
    return y.m2 > x.m2 || y.haut.some((v, k) => v < x.bas[k]) || !(touche(y, y.haut) && touche(x, x.bas))
  }
  return L.map(({ m2, points }, i) => {
    if (L.length < 2) return null
    const autres = T.map((_, k) => k).filter(k => k !== i), x = T[i]
    const menace = autres[plusBas(autres, k => T[k].min)], sure = autres[plusBas(autres, k => T[k].pire)], devant = autres.filter(k => bat(T[k], x))
    const P = points.map(p => { const c = p.hors ? Infinity : cout(p, m2); return { p, sur: c < T[menace].min - EGAL, jamais: p.hors || c > T[sure].pire + EGAL } }), avec = new Set()
    let chance = 0
    for (const c of x.C) {
      const parts = autres.map(k => 1 - T[k].C.filter(d => d <= c + EGAL).length / T[k].sur), produit = parts.reduce((s, f) => s * f, 1)
      chance += produit / points.length; if (produit) parts.forEach((f, n) => f < 1 && avec.add(autres[n]))
    }
    const place = x.max < T[menace].min - EGAL ? 'toujours' : x.min > T[sure].pire + EGAL ? 'jamais' : 'selon'
    const M = place === 'selon' ? Object.keys(points[0].pied ?? {}).map(gare => ({ gare, ...selonMarche(P.map(({ p, ...x }) => ({ ...x, pied: p.pied[gare] }))) })).sort((p, q) => q.tranches - p.tranches)[0] : null
    return {
      battu: devant[plusBas(devant, k => T[k].pire)] ?? null, place, rival: place === 'jamais' ? sure : menace, ecart: place === 'selon' ? null : place === 'jamais' ? x.min - T[sure].pire : T[menace].min - x.max,
      tient: x.V.length, chance, avec: [...avec].sort((p, q) => T[p].min - T[q].min), marche: M && 2 * M.tranches >= points.length ? { gare: M.gare, sur: M.sur, jamais: M.jamais } : null
    }
  })
}

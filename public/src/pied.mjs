// La marche dite par une annonce, face à la marche calculée. Seuils choisis en comparant nos temps aux itinéraires piétons de l'IGN : voir methode.html#coller.

/** Minutes que dit l'annonce ; { m }, une distance, vaut 1 min pour 75 m (4,5 km/h). */
const dites = x => x.min ?? x.m / 75
/** Minutes au-delà desquelles l'annonce { min } ou { m } ne se défend plus, même pour un bon marcheur (6 km/h) ou une distance à vol d'oiseau. */
export const auPlus = x => 3 + (x.min ? 1.5 : 1.6) * dites(x)
/** Minutes de marche calculée où chercher un logement dont l'annonce dit { min } ou { m } : 10 au plus, comme sans temps annoncé. */
export const rayon = x => Math.min(10, 2 + (x.min ? 1.4 : 1.5) * dites(x))

/** Pour chaque marche `x` ({ gare } ou { type, lignes }, voir coller.mjs) : la gare la plus proche qui y répond, { nom, secondes, trop }, `secondes` valant Infinity au-delà de 30 min, `trop` si c'est plus que l'annonce ne le permet ; null si le réseau n'en a aucune. */
export async function marches(R, { la, lo }, X) {
  const A = await R.autour({ la, lo }), temps = new Map(), loin = g => Math.hypot(g.la - la, (g.lo - lo) * .66)
  const vers = g => temps.get(g.s) ?? (temps.set(g.s, loin(g) < .035 ? A.acces(new Set(R.quais(g.s))) : Infinity), temps.get(g.s))
  return X.map(x => {
    const G = R.gares().filter(g => x.gare ? g.nom === x.gare : g.lignes.some(([l, type]) => type === x.type && (x.lignes.length ? x.lignes.includes(l) : x.nom !== 'RER' || /^[A-E]$/.test(l))))
    if (!G.length) return null
    const g = G.reduce((p, q) => vers(q) < vers(p) || vers(q) === vers(p) && loin(q) < loin(p) ? q : p), secondes = vers(g)
    return { nom: g.nom, secondes, trop: Math.min(secondes / 60, 30) > auPlus(x) }
  })
}

// Calage : de combien les loyers demandés dans les annonces collées s'écartent de nos estimations, et la part de cet écart à reporter sur tous les loyers.

/**
 * Erreur attendue de nos loyers (écarts-types du logarithme), mesurée sur les villes de réglage face à deux sites de location (voir la méthode) :
 * `niveau` : celle commune à toute la région ; `ville` : celle propre à une commune, qu'une annonce d'ailleurs n'apprend pas.
 * `tri` est supposé, pas mesuré : on colle surtout les annonces qui plaisent ou tiennent dans le budget, et en coller plus n'efface pas ce biais.
 */
export const ERREUR = { niveau: .08, ville: .065, tri: .06 }
export const ANNONCES_MIN = 3
/** Ajustement le plus fort, en %, et le plus petit qui vaille d'être proposé. */
export const AJUSTEMENT = { max: 25, min: 2 }
const L = Math.log, carre = x => x * x

/**
 * Une annonce face à l'estimation non ajustée : { d (logarithme de loyer demandé / estimé), v (variance de d d'une annonce à l'autre) }.
 * `D` : le loyer estimé à chacun des endroits possibles (voir `loyer` de compromis.mjs), un seul si l'adresse est connue.
 */
export function residu(prix, D, ajustement = 1) {
  const logs = D.map(({ mois }) => L(mois / ajustement)), m = logs.reduce((s, x) => s + x, 0) / logs.length
  const { ecart, melange } = D[0].loi, milieu = melange.reduce((s, [p, x]) => s + p * L(x), 0)
  return { d: L(prix) - m, v: carre(ecart) + melange.reduce((s, [p, x]) => s + p * carre(L(x) - milieu), 0) + logs.reduce((s, x) => s + carre(x - m), 0) / logs.length }
}

/**
 * Ajustement proposé d'après des annonces [{ d, v, ville }] : { nombre, exclues, ecart, ajustement }, les deux derniers en % ; null s'il en reste moins de trois.
 * `ecart` : écart moyen observé. `ajustement` : ce qu'il faut en croire, c'est-à-dire la moyenne a posteriori du niveau, chaque terme d'erreur étant normal.
 * Les annonces d'une même `ville` partagent son erreur : dix annonces au même endroit n'apprennent pas autant que dix ailleurs.
 * `exclues` : annonces à plus de trois écarts-types de l'estimation (surface ou charges mal lues, logement à part).
 */
export function caler(annonces) {
  const { niveau, ville, tri } = ERREUR, X = annonces.filter(({ d, v }) => Math.abs(d) <= 3 * Math.sqrt(v + carre(niveau) + carre(ville)))
  if (X.length < ANNONCES_MIN) return null
  const villes = new Map()
  for (const { d, v, ville: c } of X) { const s = villes.get(c) ?? { poids: 0, somme: 0 }; s.poids += 1 / v; s.somme += d / v; villes.set(c, s) }
  let poids = 0, somme = 0
  for (const s of villes.values()) { const p = 1 / (carre(ville) + 1 / s.poids); poids += p; somme += p * s.somme / s.poids }
  const pc = x => Math.round(100 * (Math.exp(x) - 1)), borne = Math.max(-AJUSTEMENT.max, Math.min(AJUSTEMENT.max, pc(somme / poids * carre(niveau) / (carre(niveau) + carre(tri) + 1 / poids))))
  return { nombre: X.length, exclues: annonces.length - X.length, ecart: pc(somme / poids), ajustement: Math.abs(borne) < AJUSTEMENT.min ? 0 : borne }
}

/** Ajustement lu dans un lien, en % entier ; 0 sans lui, null s'il est illisible ou trop fort. */
export const lireAjustement = t => t === null ? 0 : /^-?\d{1,2}$/.test(t) && Math.abs(+t) <= AJUSTEMENT.max ? +t || 0 : null

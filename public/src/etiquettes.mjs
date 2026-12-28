// Où poser les étiquettes d'adresses sur la carte : près de leur point, sans couvrir une autre étiquette ni la barrer de leur trait.
const HAUT = 17 // demi-hauteur en px d'une étiquette, marge comprise
const PLACES = [32, 46, 60, 78].flatMap(d => [-90, 90, 0, 180, -45, -135, 45, 135].map(angle => ({ d, angle, x: d * Math.cos(angle * Math.PI / 180), y: d * Math.sin(angle * Math.PI / 180) })))

/** Longueur en px du segment p -> q dans la boîte centrée en `b` (demi-tailles `large` et `haut`). */
export function traversee(p, q, b) {
  let t0 = 0, t1 = 1
  for (const [o, d, c, r] of [[p.x, q.x - p.x, b.x, b.large], [p.y, q.y - p.y, b.y, b.haut]]) {
    if (!d) { if (Math.abs(o - c) >= r) return 0; continue }
    const u = (c - r - o) / d, v = (c + r - o) / d
    t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v))
  }
  return t1 > t0 ? (t1 - t0) * Math.hypot(q.x - p.x, q.y - p.y) : 0
}
/** De combien de px les étiquettes `b` et `c` des points `p` et `q` se croisent : ce qui est à l’est ou au nord y reste. */
function inverse(p, q, b, c) { const x = p.x - q.x, y = p.y - q.y, d = Math.hypot(x, y); return d < 1 ? 0 : (Math.max(0, -(b.x - c.x) * x) + Math.max(0, -(b.y - c.y) * y)) / d }
/** `points` : { x, y, large } (demi-largeur) à étiqueter ; `reperes` : centres { x, y } déjà posés, de demi-taille `demi`, marge comprise ; `cadre` : { large, haut } de la carte, d’où l’étiquette d’un point visible ne doit pas sortir. Pour chacun, { x, y, d, angle } : décalage, longueur et angle du trait. */
export function placer(points, reperes, demi = 17, cadre = null) {
  const fixes = reperes.map(({ x, y }) => ({ x, y, large: demi, haut: demi })), choix = points.map(() => null)
  const boite = (k, c) => ({ x: points[k].x + c.x, y: points[k].y + c.y, large: points[k].large + 1, haut: HAUT })
  const dedans = o => cadre && o.x >= 0 && o.x <= cadre.large && o.y >= 0 && o.y <= cadre.haut
  const sort = b => Math.max(0, b.large - b.x) + Math.max(0, b.x + b.large - cadre.large) + Math.max(0, b.haut - b.y) + Math.max(0, b.y + b.haut - cadre.haut)
  for (let tour = 0; tour < 3; tour++) points.forEach((o, k) => { // les premières posées se replacent, une fois les autres connues
    const autres = choix.flatMap((c, j) => c && j !== k ? [{ o: points[j], b: boite(j, c) }] : [])
    let pire = Infinity
    for (const c of PLACES) {
      const b = boite(k, c), couvre = v => Math.max(0, Math.min(b.large + v.large - Math.abs(b.x - v.x), b.haut + v.haut - Math.abs(b.y - v.y)))
      let gene = c.d / 1000 + (dedans(o) ? 3 * sort(b) : 0) // à gêne égale, au plus près
      for (const v of fixes) gene += couvre(v) + traversee(o, b, v) / 4 // un repère reste au-dessus du trait
      for (const v of autres) gene += couvre(v.b) + traversee(o, b, v.b) + traversee(v.o, v.b, b) + inverse(o, v.o, b, v.b)
      if (gene < pire) { pire = gene; choix[k] = c }
    }
  })
  return choix
}

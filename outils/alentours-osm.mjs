// Tire d'un extrait OpenStreetMap ce qui sert aux alentours : eaux, parcs, bois, marchés, chemins de promenade, lus par alentours.mjs, et les services de tous les jours, lus par quotidien.mjs. usage : node alentours-osm.mjs <idf.osm.pbf>
import { mkdirSync, writeFileSync } from 'node:fs'
import { Lecteur, blocs } from './pietons.mjs'
import { ici } from './periode.mjs'
import { plan } from '../public/src/marche.mjs'
const PBF = process.argv[2], sortie = f => ici('construit/alentours/' + f); mkdirSync(sortie(''), { recursive: true })
const table = b => { const t = []; new Lecteur(b).champs((c, l) => c === 1 ? void t.push(l.octets().toString()) : false); return t }
function lire(b, f) { // f : { 2: noeuds denses, 3: voie, 4: relation }
  let mots, pas = 100, la0 = 0, lo0 = 0; const G = []
  new Lecteur(b).champs((c, l) => { if (c === 1) mots = table(l.octets()); else if (c === 2) G.push(l.octets()); else if (c === 17) pas = l.varint(); else if (c === 19) la0 = l.varint(); else if (c === 20) lo0 = l.varint(); else return false })
  for (const g of G) new Lecteur(g).champs((c, l) => f[c] ? void f[c](l.octets(), mots, pas, la0, lo0) : false)
}
const suite = (l, signe) => { const s = l.sous(), r = []; while (s.i < s.fin) r.push(signe ? s.signe() : s.varint()); return r }
const cumul = v => { let s = 0; return v.map(x => s += x) }
const etiquettes = (K, V, mots) => Object.fromEntries(K.map((k, i) => [mots[k], mots[V[i]]]))
const prive = t => ['private', 'no', 'customers', 'permit'].includes(t.access) || ['private', 'no'].includes(t.foot)
/** Genre de surface ou de ligne retenu. */
function genre(t) {
  if (t.disused === 'yes' || t.abandoned === 'yes') return null
  if (t.amenity === 'marketplace') return 'marche'
  if ((t.waterway === 'river' || t.waterway === 'canal') && t.name) return t.tunnel && t.tunnel !== 'no' || t.covered === 'yes' ? null : 'fil'
  if (t.natural === 'water' || t.waterway === 'riverbank') return 'eau'
  if (prive(t)) return null
  if ((t.landuse === 'forest' || t.natural === 'wood' || t.boundary === 'forest') && t.name) return 'bois'
  if ((t.leisure === 'park' || t.leisure === 'garden' || t.leisure === 'nature_reserve') && t.name) return 'parc'
  return null
}
const ENSEIGNES = /carrefour|franprix|monop|casino|vival|spar|proxi|intermarch|cocci|g ?20|\bu express|auchan|sitis|aldi|lidl|leader price|diagonal|marché d.à côté|match|naturalia|biocoop/i
/** Service de tous les jours. Une épicerie ne compte que si son enseigne est celle d'une chaîne de supérettes ; une école, que si elle est publique, maternelle ou élémentaire. */
function service(t) {
  if (t.disused === 'yes' || t.abandoned === 'yes' || ['private', 'no'].includes(t.access)) return null
  if (t.shop === 'bakery') return 'pain'
  if (t.shop === 'supermarket' || t.shop === 'convenience' && ENSEIGNES.test(`${t.brand ?? ''} ${t.name ?? ''}`)) return 'courses'
  if (t.amenity === 'pharmacy') return 'pharmacie'
  if (t.amenity === 'cafe' || t.amenity === 'restaurant' || t.amenity === 'bar' || t.amenity === 'pub') return 'table'
  if (t.amenity === 'school') return t['operator:type'] === 'private' || /priv[ée]/i.test(t['school:FR'] ?? t.name ?? '') || !/maternelle|[ée]l[ée]mentaire|primaire/i.test(`${t['school:FR'] ?? ''} ${t.name ?? ''}`) ? null : 'ecole'
  if (t.leisure === 'park' || t.leisure === 'garden' && t.name) return 'vert'
  return null
}
const PROMENADE = new Set(['footway', 'path', 'pedestrian', 'track', 'living_street', 'steps', 'cycleway'])
const promenade = t => PROMENADE.has(t.highway) && !(t.highway === 'cycleway' && !['yes', 'designated', 'permissive'].includes(t.foot)) && !['sidewalk', 'crossing', 'link', 'traffic_island'].includes(t.footway) && !prive(t) && !(t.tunnel && t.tunnel !== 'no') && !(t.bridge && t.bridge !== 'no') && t.indoor !== 'yes' && !t.level?.startsWith('-')
const debut = Date.now(), dire = m => console.log(((Date.now() - debut) / 1000).toFixed(0), 's', m)
const O = [], voulues = new Map // voies membres de relations
for (const b of blocs(PBF)) lire(b, { 4: (r, mots) => {
  let id, K = [], V = [], roles = [], ids = [], types = []
  new Lecteur(r).champs((c, l) => { if (c === 1) id = l.varint(); else if (c === 2) K = suite(l); else if (c === 3) V = suite(l); else if (c === 8) roles = suite(l); else if (c === 9) ids = cumul(suite(l, true)); else if (c === 10) types = suite(l); else return false })
  const t = etiquettes(K, V, mots); if (!['multipolygon', 'boundary'].includes(t.type)) return
  const g = genre(t), q = service(t); if ((!g || g === 'fil') && !q) return
  const o = { id: 'r' + id, g: g === 'fil' ? null : g, q, t, dehors: [], dedans: [] }
  ids.forEach((m, k) => { if (types[k] === 1) { (mots[roles[k]] === 'inner' ? o.dedans : o.dehors).push(m); voulues.set(m, null) } }); O.push(o)
} })
dire(`${O.length} relations`)
const promenades = []
for (const b of blocs(PBF)) lire(b, { 3: (v, mots) => {
  let id, K = [], V = [], R = []
  new Lecteur(v).champs((c, l) => { if (c === 1) id = l.varint(); else if (c === 2) K = suite(l); else if (c === 3) V = suite(l); else if (c === 8) R = suite(l, true); else return false })
  const t = etiquettes(K, V, mots), g = genre(t), q = service(t); R = cumul(R)
  if (voulues.has(id)) voulues.set(id, R)
  if (g === 'fil' || (g || q) && R[0] === R.at(-1)) O.push({ id: 'w' + id, g, q, t, refs: R })
  if (promenade(t)) promenades.push(R)
} })
dire(`${O.length} objets, ${promenades.length} chemins`)
let tous = []; for (const R of promenades) for (const r of R) tous.push(r)
for (const o of O) if (o.refs) for (const r of o.refs) tous.push(r)
for (const R of voulues.values()) if (R) for (const r of R) tous.push(r)
const ids = Float64Array.from(tous).sort(); tous = null; let N = 0; for (let i = 0; i < ids.length; i++) if (!i || ids[i] !== ids[i - 1]) ids[N++] = ids[i]
const rang = id => { let a = 0, b = N - 1; while (a <= b) { const m = a + b >> 1; if (ids[m] === id) return m; ids[m] < id ? a = m + 1 : b = m - 1 } return -1 }
const x = new Float32Array(N).fill(NaN), y = new Float32Array(N)
for (const b of blocs(PBF)) lire(b, { 2: (d, mots, pas, la0, lo0) => {
  let I, A, L, KV = []; new Lecteur(d).champs((c, l) => { if (c === 1) I = l.sous(); else if (c === 8) A = l.sous(); else if (c === 9) L = l.sous(); else if (c === 10) KV = suite(l); else return false })
  let id = 0, la = 0, lo = 0, k = 0
  while (I.i < I.fin) {
    id += I.signe(); la += A.signe(); lo += L.signe(); const n = rang(id), P = () => plan((la0 + pas * la) * 1e-9, (lo0 + pas * lo) * 1e-9)
    if (n >= 0) [x[n], y[n]] = P()
    let t = null; while (KV[k]) { (t ??= {})[mots[KV[k]]] = mots[KV[k + 1]]; k += 2 } k++
    if (t) { const g = genre(t) === 'marche' ? 'marche' : null, q = service(t); if (g || q && q !== 'vert') O.push({ id: 'n' + id, g, q, t, point: P() }) }
  }
} })
dire(`${N} noeuds`)
const points = R => R.map(rang).filter(n => n >= 0 && !isNaN(x[n])).map(n => [+x[n].toFixed(1), +y[n].toFixed(1)])
/** Recolle des bouts de contour en anneaux ; un contour coupé au bord de l'extrait est gardé ouvert. */
function anneaux(L) {
  const reste = L.map(m => voulues.get(m)).filter(R => R?.length > 1), A = []
  while (reste.length) {
    let a = reste.pop()
    while (a[0] !== a.at(-1)) { const f = a.at(-1), k = reste.findIndex(r => r[0] === f || r.at(-1) === f); if (k < 0) break; const r = reste.splice(k, 1)[0]; a = a.concat((r[0] === f ? r : r.toReversed()).slice(1)) }
    A.push({ ferme: a[0] === a.at(-1), p: points(a) })
  }
  return A
}
const G = O.map(({ id, g, q, t, refs, point, dehors, dedans }) => ({ id, g, q, t, point, ligne: refs && g === 'fil' ? points(refs) : undefined, dehors: refs && g !== 'fil' ? [{ ferme: true, p: points(refs) }] : dehors && anneaux(dehors), dedans: dedans && anneaux(dedans) }))
writeFileSync(sortie('objets.json'), JSON.stringify(G.filter(o => o.g).map(({ q, ...o }) => o)))
writeFileSync(sortie('services.json'), JSON.stringify(G.filter(o => o.q || o.g === 'marche').map(({ id, q, t, point, dehors }) => ({ id, q: q ?? 'marche', t, point, anneaux: dehors?.filter(a => a.ferme).map(a => a.p) }))))
const C = []; for (const R of promenades) { const P = points(R); if (P.length > 1) C.push(P.length, ...P.flat()) }
writeFileSync(sortie('chemins.bin'), Buffer.from(Float32Array.from(C).buffer))
const T = {}; for (const o of G) for (const k of [o.g, o.q]) if (k) T[k] = (T[k] ?? 0) + 1; dire(JSON.stringify(T))

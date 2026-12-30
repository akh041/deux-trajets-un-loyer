// Les services de tous les jours à pied de chaque carré proposé : minutes jusqu'au plus proche, et nombre de cafés et de restaurants à 10 min. Écrit public/donnees/quotidien.bin.gz.
// usage : node --max-old-space-size=3800 quotidien.mjs [detail.json], après alentours-osm.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { rues, enGraphe } from './pietons.mjs'
import { ici } from './periode.mjs'
import { lieux } from './publie.mjs'
import { conteneur } from './rues.mjs'
import { nomMarche } from './alentours-noms.mjs'
import { Marcheur, plan } from '../public/src/marche.mjs'
import { LOIN, SERVICES, TABLES } from '../public/src/quotidien.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'
const debut = Date.now(), dire = m => console.log(((Date.now() - debut) / 1000).toFixed(0), 's', m)
const O = JSON.parse(readFileSync(ici('construit/alentours/services.json'))), M = new Marcheur(enGraphe(rues('')))
const aire = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(s) / 2e4 }
const centre = P => [0, 1].map(k => P.reduce((s, q) => s + q[k], 0) / P.length)
/** Entrées possibles : le point, le milieu d'un bâtiment ou d'une cour, ou tout le tour d'un parc d'au moins 3 000 m². */
function* entrees({ q, t, point, anneaux }) {
  if (q === 'marche' && !nomMarche(t, point ?? anneaux[0]?.[0])) return
  if (point) return yield point
  if (q !== 'vert') { if (anneaux[0]?.length) yield centre(anneaux[0]); return }
  if (anneaux.reduce((s, a) => s + aire(a), 0) < .3) return
  for (const a of anneaux) for (let i = 1; i < a.length; i++) { const [p, r] = [a[i - 1], a[i]], n = Math.max(1, Math.ceil(Math.hypot(r[0] - p[0], r[1] - p[1]) / 25)); for (let k = 0; k < n; k++) yield [p[0] + (r[0] - p[0]) * k / n, p[1] + (r[1] - p[1]) * k / n] }
}
// Un point du tour d'un parc doit toucher une rue (20 m) ; un service, être à moins de 120 m d'une rue.
const G = Object.fromEntries([...SERVICES.map(s => s.cle), 'table'].map(k => [k, new Map])), vus = new Map; let perdus = 0, doubles = 0
O.forEach((o, j) => {
  let garde = false
  for (const [x, y] of entrees(o)) {
    if (o.q === 'table' && o.t.name) { const l = vus.get(o.t.name) ?? []; if (l.some(p => Math.hypot(p[0] - x, p[1] - y) < 40)) { doubles++; garde = true; break } vus.set(o.t.name, [...l, [x, y]]) }
    const A = M.accrocher(x, y); if (A.length < 2) continue
    const ecart = ((A[0].t + A[1].t) * 1.25 - Math.hypot(M.x[A[0].n] - M.x[A[1].n], M.y[A[0].n] - M.y[A[1].n])) / 2; if (ecart > (o.q === 'vert' ? 20 : 120)) continue
    garde = true; for (const d of A) { const l = G[o.q].get(d.n); l ? l.push([j, d]) : G[o.q].set(d.n, [[j, d]]) }
  }
  if (!garde) perdus++
})
dire(`${O.length} objets, ${perdus} écartés, ${doubles} doublons`)
const H = lieux(), I = [...H.locataires.keys()].filter(i => H.locataires[i] >= LOCATAIRES_MIN), T = SERVICES.map(() => new Uint8Array(I.length)), nb = new Uint16Array(I.length), detail = []
I.forEach((i, k) => {
  M.explorer(M.accrocher(...plan(H.la[i], H.lo[i])), LOIN * 60 + 30); const N = new Set(M.vus.map(e => e % M.N)), d = {}
  SERVICES.forEach(({ cle }, s) => {
    let t = Infinity, w = -1; for (const n of N) for (const [j, a] of G[cle].get(n) ?? []) { const v = M.temps(a); if (v < t) { t = v; w = j } }
    const m = Math.max(1, Math.round(t / 60)); if (m <= LOIN) { T[s][k] = m; d[cle] = [O[w].id, Math.round(t)] }
  })
  const pres = new Set; for (const n of N) for (const [j, a] of G.table.get(n) ?? []) if (M.temps(a) <= TABLES * 60) pres.add(j)
  nb[k] = pres.size; if (process.argv[2]) detail.push({ i, la: H.la[i], lo: H.lo[i], ...d, tables: pres.size })
})
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(detail))
const table = conteneur({}, [['ecart', 'uint16', Uint16Array.from(I, (i, k) => i - (k ? I[k - 1] : 0))], ['tables', 'uint16', nb], ...SERVICES.map((s, k) => [s.cle, 'uint8', T[k]])])
writeFileSync(ici('public/donnees/quotidien.bin.gz'), table)
dire(`${I.length} carrés, ${table.length} octets ; sans rien à ${LOIN} min : ${SERVICES.map((s, k) => `${s.cle} ${(100 * T[k].filter(v => !v).length / I.length).toFixed(1)} %`).join(', ')} ; tables, médiane ${[...nb].sort((a, b) => a - b)[I.length >> 1]}`)

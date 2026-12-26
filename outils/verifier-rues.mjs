// Les tuiles publiées donnent-elles la même marche que le graphe complet ? 200 adresses au hasard (graine fixe), tirées selon la population.
// usage : node verifier-rues.mjs voies.osm.pbf [nombre] [dossier des tuiles]
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { Pietons, chargerReseau } from './marche.mjs'
import { construit, tampon } from './periode.mjs'
import { plan } from '../public/src/marche.mjs'
import { lireLieux } from '../public/src/lieux.mjs'
import { ruesAutour, lirePortes } from '../public/src/rues.mjs'

const MAX = 1800, NB = +(process.argv[3] ?? 200)
const DOSSIER = process.argv[4] ?? 'public/donnees'
const brut = f => readFileSync(fileURLToPath(new URL(`../${f === 'lieux.bin.gz' ? 'public/donnees' : DOSSIER}/${f}`, import.meta.url)))
let octets = 0
const ouvrir = f => { const z = brut(f), b = gunzipSync(z); octets += z.length; return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }
const lieux = lireLieux(ouvrir('lieux.bin.gz')), portes = lirePortes(ouvrir('portes.bin.gz')), index = JSON.parse(brut('rues/index.json'))
const W = new Pietons(chargerReseau(null), process.argv[2])
let graine = 20270112; const hasard = () => { graine = (graine + 0x6D2B79F5) | 0; let t = Math.imul(graine ^ graine >>> 15, 1 | graine); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32 }
const cumul = []; let H = 0; for (const h of new Uint16Array(tampon(readFileSync(construit('habitants.bin'))))) cumul.push(H += h)

/** Écarts entre deux Map : trouvés d'un seul côté (loin de la limite MAX ou non) et différences. */
const bilan = () => ({ communs: 0, ecarts: [], absents: 0, limite: 0, pires: [] })
function comparer(r, A, B, ou) {
  for (const k of new Set([...A.keys(), ...B.keys()])) {
    const a = A.get(k), b = B.get(k)
    if (a !== undefined && b !== undefined) { r.communs++; r.ecarts.push(Math.abs(a - b)); if (Math.abs(a - b) > 5) r.pires.push([ou, k, a, b]) }
    else if ((a ?? b) > MAX - 5) r.limite++; else { r.absents++; r.pires.push([ou, k, a, b]) }
  }
}
const arrets = bilan(), directs = bilan(), poids = [], durees = []
for (let i = 0; i < NB; i++) {
  const h = hasard() * H, l = cumul.findIndex(c => c > h), la = lieux.la[l] + (hasard() - .5) * .0018, lo = lieux.lo[l] + (hasard() - .5) * .0027
  const ou = la.toFixed(5) + ',' + lo.toFixed(5); octets = 0
  const T = performance.now(), R = await ruesAutour(la, lo, MAX, { index, portes, ouvrir: n => ouvrir(`rues/${n}.bin.gz`) })
  const s0 = R.arrets(0); durees.push(performance.now() - T); poids.push(octets)
  comparer(arrets, new Map(W.autour(la, lo, MAX, 0)), new Map(s0), ou); comparer(arrets, new Map(W.autour(la, lo, MAX, 1)), new Map(R.arrets(1)), ou)
  const A = new Map(), B = new Map(), [x, y] = plan(la, lo)
  for (let j = 0; j < lieux.L; j++) {
    const [u, v] = plan(lieux.la[j], lieux.lo[j]); if (Math.hypot(u - x, v - y) > MAX * 1.25) continue
    const a = Math.min(...W.M.accrocher(u, v).map(d => W.M.temps(d))), b = R.vers(lieux.la[j], lieux.lo[j])
    if (a <= MAX) A.set(j, Math.round(a)); if (b <= MAX) B.set(j, b)
  }
  comparer(directs, A, B, ou)
}
const q = (t, p) => { t.sort((a, b) => a - b); return Math.round(t[Math.min(t.length - 1, Math.floor(t.length * p))]) }
for (const [nom, r] of Object.entries({ arrets, directs })) {
  console.log(`${nom} : ${r.communs} communs, écart médian ${q(r.ecarts, .5)} s, p99 ${q(r.ecarts, .99)} s, max ${q(r.ecarts, 1)} s, ${r.ecarts.filter(e => e > 5).length} au-delà de 5 s ; ${r.absents} d'un seul côté, ${r.limite} de plus à la limite des ${MAX} s`)
  for (const p of r.pires.sort((a, b) => Math.abs((b[2] ?? 9e3) - (b[3] ?? 0)) - Math.abs((a[2] ?? 9e3) - (a[3] ?? 0))).slice(0, 6)) console.log('  ', ...p)
}
console.log('octets par adresse : médiane', q(poids, .5), 'max', q(poids, 1), '; calcul : médiane', q(durees, .5), 'ms, max', q(durees, 1), 'ms')

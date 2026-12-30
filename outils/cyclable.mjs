// Graphe cyclable orienté tiré d'un .osm.pbf : on roule à VELO.roule, on pousse le vélo au pas là où il est interdit de rouler. Sans relief.
// Règles et pénalités reprises d'OpenTripPlanner 2.10 : feux 15 s, virages angle / 20 / vitesse, x5 à droite, x3 à gauche.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { ici } from './periode.mjs'
import { Lecteur, blocs, souterraine } from './pietons.mjs'
import { plan } from '../public/src/marche.mjs'

export const VELO = { roule: 15 / 3.6, pousse: 1.25, feu: 15 }
const ROULE = new Set('cycleway path living_street unclassified road byway track service residential residential_link tertiary tertiary_link secondary secondary_link primary primary_link'.split(' '))
const PIED = new Set('footway pedestrian steps corridor crossing platform'.split(' '))
const NON = new Set(['no', 'private', 'license', 'customers', 'delivery', 'residents', 'permit', 'employees', 'agricultural', 'forestry'])
const OUI = new Set(['yes', 'designated', 'permissive', 'official', 'destination'])

/** Secondes par mètre dans le sens de la voie puis à contresens ; 0 : interdit. null : voie inutilisable. */
export function cyclable(t) {
  const h = t.highway, quai = t.railway === 'platform' || t.public_transport === 'platform'
  if (!h && !quai || quai && souterraine(t) || h === 'construction' || h === 'proposed' || h === 'motorway' || h === 'motorway_link') return null
  const b = t.bicycle, acces = t.vehicle ?? t.access, trunk = h === 'trunk' || h === 'trunk_link'
  const roule = OUI.has(b) || b === undefined && ROULE.has(h) && !NON.has(acces) && t.motorroad !== 'yes'
  const pied = !NON.has(t.foot ?? t.access) && t.motorroad !== 'yes' && !trunk && (PIED.has(h) || quai || ROULE.has(h) && h !== 'cycleway' || OUI.has(t.foot))
  const p = pied ? (h === 'steps' ? 3 : 1) / VELO.pousse : 0, r = roule ? 1 / VELO.roule : p
  if (!r && !p) return null
  let sens = t['oneway:bicycle'] ?? (Object.keys(t).some(k => k.startsWith('cycleway') && String(t[k]).startsWith('opposite')) ? 'no' : t.oneway ?? (t.junction === 'roundabout' ? 'yes' : 'no'))
  return sens === '-1' ? [p, r] : sens === 'yes' || sens === 'true' || sens === '1' ? [r, p] : [r, r]
}

function lire(pbf) {
  const refs = [], fins = [], av = [], ar = []
  const lireBloc = (b, siNoeuds, siVoie) => {
    let mots, pas = 100, la0 = 0, lo0 = 0; const groupes = []
    new Lecteur(b).champs((c, l) => {
      if (c === 1) { mots = []; new Lecteur(l.octets()).champs((c, l) => c === 1 ? void mots.push(l.octets().toString()) : false) } else if (c === 2) groupes.push(l.octets())
      else if (c === 17) pas = l.varint(); else if (c === 19) la0 = l.varint(); else if (c === 20) lo0 = l.varint(); else return false
    })
    for (const g of groupes) new Lecteur(g).champs((c, l) => {
      if (c === 2 && siNoeuds) siNoeuds(l.octets(), mots, pas, la0, lo0); else if (c === 3 && siVoie) siVoie(l.octets(), mots); else return false
    })
  }
  for (const b of blocs(pbf)) lireBloc(b, null, (v, mots) => {
    const cles = [], vals = [], r = []
    new Lecteur(v).champs((c, l) => {
      if (c === 2 || c === 3) { const s = l.sous(); while (s.i < s.fin) (c === 2 ? cles : vals).push(s.varint()) }
      else if (c === 8) { const s = l.sous(); let id = 0; while (s.i < s.fin) r.push(id += s.signe()) } else return false
    })
    const p = r.length > 1 && cyclable(Object.fromEntries(cles.map((k, i) => [mots[k], mots[vals[i]]])))
    if (p) { for (const id of r) refs.push(id); fins.push(refs.length); av.push(p[0]); ar.push(p[1]) }
  })
  const ids = Float64Array.from(refs).sort(); let N = 0
  for (let i = 0; i < ids.length; i++) if (!i || ids[i] !== ids[i - 1]) ids[N++] = ids[i]
  const rang = id => { let a = 0, b = N - 1; while (a <= b) { const m = a + b >> 1; if (ids[m] === id) return m; ids[m] < id ? a = m + 1 : b = m - 1 } return -1 }
  const x = new Float32Array(N).fill(NaN), y = new Float32Array(N), feu = new Uint8Array(N)
  for (const b of blocs(pbf)) lireBloc(b, (d, mots, pas, la0, lo0) => {
    const s = {}; new Lecteur(d).champs((c, l) => c === 1 || c === 8 || c === 9 || c === 10 ? void (s[c] = l.sous()) : false)
    let id = 0, la = 0, lo = 0
    while (s[1].i < s[1].fin) {
      id += s[1].signe(); la += s[8].signe(); lo += s[9].signe(); let f = 0
      if (s[10]) for (let k; s[10].i < s[10].fin && (k = s[10].varint());) if (mots[s[10].varint()] === 'traffic_signals' && (mots[k] === 'crossing' || mots[k] === 'highway')) f = 1
      const n = rang(id); if (n >= 0) { [x[n], y[n]] = plan((la0 + pas * la) * 1e-9, (lo0 + pas * lo) * 1e-9); feu[n] = f }
    }
  })
  // arcs entrants (`tete`, `vers` : d'où l'on vient) : on explore à rebours depuis la gare ; `aller` / `retour` : s dans chaque sens, Infinity si interdit
  const E = []
  for (let v = 0, i = 0; v < fins.length; v++) for (let a = -1; i < fins[v]; i++) {
    const n = rang(refs[i]); if (isNaN(x[n])) { a = -1; continue }
    if (a >= 0 && a !== n) E.push(a, n, v); a = n
  }
  const tete = new Int32Array(N + 1); for (let i = 0; i < E.length; i += 3) { tete[E[i] + 1]++; tete[E[i + 1] + 1]++ }
  for (let n = 0; n < N; n++) tete[n + 1] += tete[n]
  const w = tete.slice(), vers = new Int32Array(tete[N]), sort = new Float32Array(tete[N]), entre = new Float32Array(tete[N]) // depuis le nœud, vers le nœud
  for (let i = 0; i < E.length; i += 3) {
    const a = E[i], b = E[i + 1], v = E[i + 2], d = Math.hypot(x[a] - x[b], y[a] - y[b]), f = av[v] ? av[v] * d : Infinity, r = ar[v] ? ar[v] * d : Infinity
    let j = w[a]++; vers[j] = b; sort[j] = f; entre[j] = r
    j = w[b]++; vers[j] = a; sort[j] = r; entre[j] = f
  }
  return { x, y, feu, tete, vers, sort, entre }
}

const T = { x: Float32Array, y: Float32Array, feu: Uint8Array, tete: Int32Array, vers: Int32Array, sort: Float32Array, entre: Float32Array }
export function graphe(pbf, cache = ici('construit/cyclable.bin')) {
  if (!existsSync(cache)) { const g = lire(pbf); writeFileSync(cache, Buffer.concat([Buffer.from(Float64Array.from(Object.keys(T), k => g[k].length).buffer), ...Object.keys(T).map(k => Buffer.from(g[k].buffer))])) }
  const b = readFileSync(cache), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), n = new Float64Array(ab, 0, 7), g = {}; let o = 56
  Object.entries(T).forEach(([k, C], i) => { const l = n[i] * C.BYTES_PER_ELEMENT; g[k] = new C(ab.slice(o, o + l)); o += l })
  return g
}

export class Cycliste {
  constructor(g) {
    Object.assign(this, g); const N = this.N = g.x.length
    this.cout = new Float32Array(N).fill(Infinity); this.pred = new Int32Array(N).fill(-1); this.vus = []; this.composantes()
    // grille de 100 m, comptée puis remplie : segments où l'on roule ou pousse, reliés au réseau
    const { x, y, tete, vers } = this; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (let i = 0; i < N; i++) if (x[i] === x[i]) { x0 = Math.min(x0, x[i]); x1 = Math.max(x1, x[i]); y0 = Math.min(y0, y[i]); y1 = Math.max(y1, y[i]) }
    const U = this.U = Math.floor((x1 - x0) / 100) + 1, V = this.V = Math.floor((y1 - y0) / 100) + 1; this.x0 = x0; this.y0 = y0
    const chaque = f => { for (let a = 0; a < N; a++) if (this.relie[a]) for (let j = tete[a]; j < tete[a + 1]; j++) { const b = vers[j]; if (b < a) continue
      for (let u = Math.floor((Math.min(x[a], x[b]) - x0) / 100); u <= (Math.max(x[a], x[b]) - x0) / 100; u++) for (let v = Math.floor((Math.min(y[a], y[b]) - y0) / 100); v <= (Math.max(y[a], y[b]) - y0) / 100; v++) f(u * V + v, a, j) } }
    const c0 = this.c0 = new Int32Array(U * V + 1); chaque(k => c0[k + 1]++); for (let k = 0; k < U * V; k++) c0[k + 1] += c0[k]
    const w = c0.slice(); this.seg = new Int32Array(2 * c0[U * V]); chaque((k, a, j) => { const i = w[k]++; this.seg[2 * i] = a; this.seg[2 * i + 1] = j })
  }
  /** Écarte les morceaux détachés (moins de 10 000 nœuds). */
  composantes() {
    const { N, tete, vers } = this, vu = new Uint8Array(N), ok = this.relie = new Uint8Array(N)
    for (let s = 0; s < N; s++) if (!vu[s]) {
      const m = [s]; vu[s] = 1
      for (let i = 0; i < m.length; i++) for (let j = tete[m[i]]; j < tete[m[i] + 1]; j++) if (!vu[vers[j]]) { vu[vers[j]] = 1; m.push(vers[j]) }
      if (m.length >= 10000) for (const a of m) ok[a] = 1
    }
  }
  /** Segment le plus proche de (x, y) : { a, j, f, d (s) } ou null au-delà de 1 km. */
  accrocher(X, Y) {
    const { x, y, x0, y0, U, V, c0, seg, vers } = this, u0 = Math.floor((X - x0) / 100), v0 = Math.floor((Y - y0) / 100); let best = 1000, r = null
    for (let n = 0; n <= 10 && (!r || best > (n - 1) * 100); n++) for (let u = u0 - n; u <= u0 + n; u++) for (let v = v0 - n; v <= v0 + n; v++) {
      if (Math.max(Math.abs(u - u0), Math.abs(v - v0)) !== n || u < 0 || v < 0 || u >= U || v >= V) continue
      for (let i = c0[u * V + v]; i < c0[u * V + v + 1]; i++) {
        const a = seg[2 * i], j = seg[2 * i + 1], b = vers[j], dx = x[b] - x[a], dy = y[b] - y[a], f = Math.max(0, Math.min(1, ((X - x[a]) * dx + (Y - y[a]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x[a] + f * dx - X, y[a] + f * dy - Y)
        if (d < best) { best = d; r = { a, j, f, d: d / VELO.pousse } }
      }
    }
    return r
  }
  /** Plus courts temps autour d'accroches [{ a, j, f, d }] (d compris). versGare : durée pour ARRIVER à ces points ; sinon pour en partir. */
  explorer(points, max, versGare = true) {
    const { x, y, feu, tete, vers, sort, entre, cout, pred, vus } = this, t = versGare ? entre : sort, tas = new Tas()
    for (const e of vus) { cout[e] = Infinity; pred[e] = -1 } vus.length = 0
    const poser = (e, c, p) => { if (!(c < cout[e]) || c > max) return; if (cout[e] === Infinity) vus.push(e); cout[e] = Math.fround(c); pred[e] = p; tas.pousser(cout[e], e) }
    for (const p of points) { const b = vers[p.j], o = versGare ? sort : entre; poser(p.a, p.d + (p.f && p.f * o[p.j]), -1); poser(b, p.d + (p.f < 1 && (1 - p.f) * t[p.j]), -1) }
    while (tas.n) {
      const c = tas.cle[0], a = tas.retirer(); if (c > cout[a]) continue
      const p = pred[a], u = p < 0 ? 0 : Math.atan2(y[a] - y[p], x[a] - x[p])
      for (let j = tete[a]; j < tete[a + 1]; j++) {
        const b = vers[j]; if (b === p || t[j] === Infinity) continue
        let plus = 0
        if (p >= 0) {
          let g = (Math.atan2(y[b] - y[a], x[b] - x[a]) - u) * 180 / Math.PI; if (g > 180) g -= 360; if (g < -180) g += 360
          const s = Math.abs(g), gauche = versGare ? g < 0 : g > 0 // à rebours, la gauche devient la droite
          plus = s / 20 / VELO.roule * (feu[a] || s < 45 ? 1 : gauche ? 3 : 5) + (feu[a] ? VELO.feu : 0)
        }
        poser(b, c + t[j] + plus, a)
      }
    }
  }
  /** Secondes entre un point accroché et les points de la dernière exploration. */
  temps(p, versGare = true) {
    if (!p) return Infinity
    const { cout, vers, sort, entre } = this, o = versGare ? entre : sort, t = versGare ? sort : entre
    return p.d + Math.min(cout[vers[p.j]] + (p.f < 1 && (1 - p.f) * t[p.j]), cout[p.a] + (p.f && p.f * o[p.j]))
  }
}
class Tas {
  cle = []; val = []; n = 0
  pousser(c, v) { const { cle, val } = this; let i = this.n++; while (i) { const p = i - 1 >> 1; if (cle[p] <= c) break; cle[i] = cle[p]; val[i] = val[p]; i = p } cle[i] = c; val[i] = v }
  retirer() { const { cle, val } = this, r = val[0], n = --this.n, c = cle[n], v = val[n]; let i = 0; for (;;) { let f = 2 * i + 1; if (f >= n) break; if (f + 1 < n && cle[f + 1] < cle[f]) f++; if (cle[f] >= c) break; cle[i] = cle[f]; val[i] = val[f]; i = f } cle[i] = c; val[i] = v; return r }
}

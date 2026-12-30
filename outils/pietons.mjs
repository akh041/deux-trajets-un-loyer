// Graphe piéton tiré d'OpenStreetMap : lecture du .osm.pbf en JavaScript pur, accrochage d'un point à la rue, plus courts temps de marche.
import { openSync, readSync, closeSync, fstatSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { PAS, plan, relier } from '../public/src/marche.mjs'

// --- protobuf minimal ---
export class Lecteur {
  constructor(b, i = 0, fin = b.length) { this.b = b; this.i = i; this.fin = fin }
  varint() { let r = 0, m = 1, x; do { x = this.b[this.i++]; r += (x & 127) * m; m *= 128 } while (x > 127); return r }
  signe() { const v = this.varint(); return v % 2 ? -(v + 1) / 2 : v / 2 }
  sous() { const n = this.varint(), l = new Lecteur(this.b, this.i, this.i + n); this.i += n; return l }
  octets() { const n = this.varint(); return this.b.subarray(this.i, this.i += n) }
  /** Parcourt les champs ; f(numero, lecteur) doit consommer la valeur ou renvoyer false pour la sauter. */
  champs(f) {
    while (this.i < this.fin) {
      const c = this.varint(), type = c & 7
      if (f(c >>> 3, this) === false) type === 0 ? this.varint() : type === 2 ? this.octets() : this.i += type === 1 ? 8 : 4
    }
  }
}

export function* blocs(chemin) {
  const fd = openSync(chemin), taille = fstatSync(fd).size
  const lire = (pos, n) => { const b = Buffer.alloc(n); readSync(fd, b, 0, n, pos); return b }
  try {
    for (let pos = 0; pos < taille;) {
      const n = lire(pos, 4).readUInt32BE(); let type, long, brut
      new Lecteur(lire(pos + 4, n)).champs((c, l) => c === 1 ? void (type = l.octets().toString()) : c === 3 ? void (long = l.varint()) : false)
      new Lecteur(lire(pos + 4 + n, long)).champs((c, l) => c === 1 ? void (brut = l.octets()) : c === 3 ? void (brut = inflateSync(l.octets())) : false)
      if (type === 'OSMData') yield brut
      pos += 4 + n + long
    }
  } finally { closeSync(fd) }
}

const VOIES = new Set('corridor steps crossing platform pedestrian footway path living_street unclassified road byway track service residential residential_link tertiary tertiary_link secondary secondary_link primary primary_link trunk trunk_link'.split(' '))
const NON = new Set(['no', 'license'])
const OUI = new Set(['yes', 'designated', 'permissive', 'official', 'unknown'])
const RIVERAINS = new Set(['private', 'customers', 'delivery', 'destination', 'residents', 'permit', 'employees', 'agricultural', 'forestry'])

/** Voie sous terre d'un bout à l'autre : tunnel, couche ou étage négatif. Un passage sous un immeuble n'en est pas une. */
export const souterraine = t => t.location === 'underground' || +t.layer < 0 || !!t.tunnel && !['no', 'building_passage', 'covered'].includes(t.tunnel) || !!t.level && t.level.split(';').every(n => +n < 0)

/** Un piéton peut-il emprunter cette voie ? 0 non ; sinon 1, + 2 pour un escalier, + 4 si elle est réservée aux riverains, + 8 si elle est sous terre. */
export function praticable(t) {
  const h = t.highway, quai = t.railway === 'platform' || t.public_transport === 'platform', droit = t.foot ?? t.access
  if (h === 'construction' || h === 'proposed' || h === 'motorway' || h === 'motorway_link' || NON.has(droit)) return 0
  if (!VOIES.has(h) && !quai && !(h && OUI.has(t.foot))) return 0
  return 1 + (h === 'steps' ? 2 : 0) + (RIVERAINS.has(droit) ? 4 : 0) + (souterraine(t) ? 8 : 0)
}

/** Lit le fichier OSM et renvoie { x, y (m), feu, tete, vers, t (s), prive }. */
function graphe(pbf) {
  const refs = [], fins = [], types = []
  const table = b => { const t = []; new Lecteur(b).champs((c, l) => c === 1 ? void t.push(l.octets().toString()) : false); return t }
  const lireBloc = (b, siNoeuds, siVoie) => {
    let mots, pas = 100, la0 = 0, lo0 = 0; const groupes = []
    new Lecteur(b).champs((c, l) => {
      if (c === 1) mots = table(l.octets()); else if (c === 2) groupes.push(l.octets())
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
    const p = praticable(Object.fromEntries(cles.map((k, i) => [mots[k], mots[vals[i]]])))
    if (p && r.length > 1) { for (const id of r) refs.push(id); fins.push(refs.length); types.push(p) }
  })
  const ids = Float64Array.from(refs).sort(); let N = 0
  for (let i = 0; i < ids.length; i++) if (!i || ids[i] !== ids[i - 1]) ids[N++] = ids[i]
  const rang = id => { let a = 0, b = N - 1; while (a <= b) { const m = a + b >> 1; if (ids[m] === id) return m; ids[m] < id ? a = m + 1 : b = m - 1 } return -1 }
  const x = new Float32Array(N).fill(NaN), y = new Float32Array(N), feu = new Uint8Array(N)
  for (const b of blocs(pbf)) lireBloc(b, (d, mots, pas, la0, lo0) => {
    const s = {}
    new Lecteur(d).champs((c, l) => c === 1 || c === 8 || c === 9 || c === 10 ? void (s[c] = l.sous()) : false)
    let id = 0, la = 0, lo = 0
    while (s[1].i < s[1].fin) {
      id += s[1].signe(); la += s[8].signe(); lo += s[9].signe()
      let f = 0
      if (s[10]) for (let k; s[10].i < s[10].fin && (k = s[10].varint());) if (mots[s[10].varint()] === 'traffic_signals' && (mots[k] === 'crossing' || mots[k] === 'highway')) f |= mots[k] === 'crossing' ? 1 : 2
      const n = rang(id)
      if (n >= 0) { [x[n], y[n]] = plan((la0 + pas * la) * 1e-9, (lo0 + pas * lo) * 1e-9); feu[n] = f & 1 }
    }
  })
  // arcs dans les deux sens, format « tête / vers »
  const A = []
  for (let v = 0, i = 0; v < fins.length; v++) for (let a = -1; i < fins[v]; i++) {
    const n = rang(refs[i])
    if (isNaN(x[n])) { a = -1; continue }
    if (a >= 0 && a !== n) A.push(a, n, Math.hypot(x[a] - x[n], y[a] - y[n]) / PAS.vitesse * (types[v] & 2 ? PAS.escalier : 1), types[v] >> 2)
    a = n
  }
  return { x, y, feu, ...relier(N, A) }
}

/** Écarte les morceaux de voirie détachés du réseau régional, et rattache aux enclaves les rues qu'on n'atteint que par une voie de riverains. */
function ilots({ tete, vers, prive }) {
  const N = tete.length - 1
  const grands = passe => {
    const vu = new Uint8Array(N), ok = new Uint8Array(N)
    for (let s = 0; s < N; s++) if (!vu[s]) {
      const membres = [s]; vu[s] = 1
      for (let i = 0; i < membres.length; i++) for (let a = membres[i], j = tete[a]; j < tete[a + 1]; j++) if (!vu[vers[j]] && passe(j)) { vu[vers[j]] = 1; membres.push(vers[j]) }
      if (membres.length >= 10000) for (const m of membres) ok[m] = 1
    }
    return ok
  }
  const relie = grands(() => true)
  const libre = grands(j => !prive[j])
  for (let a = 0; a < N; a++) for (let j = tete[a]; j < tete[a + 1]; j++) if (!libre[a] || !libre[vers[j]]) prive[j] = 1
  return relie
}

/** Rues atteignables, sans les nœuds qui s'écartent de moins de `tol` m d'une ligne droite, coordonnées arrondies à `quantum`. */
function simplifier(g, tol, quantum) {
  const relie = ilots(g), { x, y, feu, tete, vers, t, prive, sous } = g, N = x.length
  // voisins distincts : numéro * 8 + escalier + 2 * riverains + 4 * sous terre
  const n0 = new Int32Array(N + 1), vois = new Float64Array(vers.length); let k = 0
  for (let a = 0; a < N; a++) {
    n0[a] = k
    if (relie[a]) for (let j = tete[a]; j < tete[a + 1]; j++) {
      const b = vers[j], d = Math.hypot(x[a] - x[b], y[a] - y[b]), v = b * 8 + (d > 0 && t[j] * PAS.vitesse > 2 * d ? 1 : 0) + 2 * prive[j] + 4 * sous[j]
      let i = n0[a]; while (i < k && vois[i] !== v) i++
      if (i === k) vois[k++] = v
    }
  }
  n0[N] = k
  const voisin = i => Math.floor(vois[i] / 8), type = i => vois[i] % 8
  const fixe = a => feu[a] || n0[a + 1] - n0[a] !== 2 || type(n0[a]) !== type(n0[a] + 1) || voisin(n0[a]) === voisin(n0[a] + 1)
  const fait = new Uint8Array(k), E = []
  for (let s = 0; s < N; s++) if (n0[s + 1] > n0[s] && fixe(s)) for (let i = n0[s]; i < n0[s + 1]; i++) if (!fait[i]) {
    const ch = [s], ty = type(i); let a = s, e = i
    for (;;) {
      const b = voisin(e); fait[e] = 1
      let r = n0[b]; while (vois[r] !== a * 8 + ty) r++
      fait[r] = 1; ch.push(b)
      if (fixe(b)) break
      a = b; e = r === n0[b] ? r + 1 : n0[b]
    }
    // Douglas-Peucker
    const garde = new Uint8Array(ch.length), pile = [[0, ch.length - 1]]; garde[0] = garde[ch.length - 1] = 1
    while (pile.length) {
      const [i0, i1] = pile.pop(), p = ch[i0], q = ch[i1], dx = x[q] - x[p], dy = y[q] - y[p], l2 = dx * dx + dy * dy; let pire = tol, ou = -1
      for (let i = i0 + 1; i < i1; i++) {
        const f = l2 ? Math.max(0, Math.min(1, ((x[ch[i]] - x[p]) * dx + (y[ch[i]] - y[p]) * dy) / l2)) : 0
        const d = Math.hypot(x[p] + f * dx - x[ch[i]], y[p] + f * dy - y[ch[i]])
        if (d > pire) { pire = d; ou = i }
      }
      if (ou >= 0) { garde[ou] = 1; pile.push([i0, ou], [ou, i1]) }
    }
    for (let i = 1, p = s; i < ch.length; i++) if (garde[i]) { if (p !== ch[i]) E.push(p, ch[i], ty); p = ch[i] }
  }
  // renumérotation dans l'ordre d'apparition
  const num = new Int32Array(N).fill(-1), X = [], Y = [], F = []
  for (let i = 0; i < E.length; i++) if (i % 3 < 2) {
    const n = E[i]; if (num[n] < 0) { num[n] = X.length; X.push(Math.round(x[n] / quantum)); Y.push(Math.round(y[n] / quantum)); F.push(feu[n]) }
    E[i] = num[n]
  }
  // le navigateur recolle les tuiles par les coordonnées : deux nœuds superposés sont écartés d'un cran
  for (let doubles = 1; doubles;) {
    const cles = Float64Array.from(X, (v, i) => v * 2 ** 24 + Y[i]).sort(), deux = new Set(cles.filter((c, i) => c === cles[i + 1])), vus = new Set(); doubles = deux.size
    if (doubles) for (let i = 0; i < X.length; i++) { const c = X[i] * 2 ** 24 + Y[i]; if (deux.has(c)) vus.has(c) ? X[i]++ : vus.add(c) }
  }
  return { X: Int32Array.from(X), Y: Int32Array.from(Y), feu: Uint8Array.from(F), E: Int32Array.from(E), quantum }
}

/** Graphe pour `Marcheur`, le même que celui que le navigateur assemble à partir des tuiles. */
export function enGraphe({ X, Y, feu, E, quantum }) {
  const x = Float32Array.from(X, v => v * quantum), y = Float32Array.from(Y, v => v * quantum), A = []
  for (let i = 0; i < E.length; i += 3) A.push(E[i], E[i + 1], Math.hypot(X[E[i]] - X[E[i + 1]], Y[E[i]] - Y[E[i + 1]]) * quantum / PAS.vitesse * (E[i + 2] & 1 ? PAS.escalier : 1), E[i + 2] >> 1)
  return { x, y, feu, ...relier(X.length, A) }
}

/** Les rues de la région { X, Y (en `quantum` m), feu, E : [a, b, 1 escalier + 2 riverains + 4 sous terre, …], quantum }, mises en cache dans construit/. */
export function rues(pbf, { tol = .5, quantum = .2 } = {}) {
  const cache = fileURLToPath(new URL(`../construit/rues-${tol}-${quantum}.bin`, import.meta.url)), T = { X: Int32Array, Y: Int32Array, feu: Uint8Array, E: Int32Array }
  if (!existsSync(cache)) {
    const s = simplifier(graphe(pbf), tol, quantum)
    writeFileSync(cache, Buffer.concat([Buffer.from(Float64Array.of(...Object.keys(T).map(n => s[n].length)).buffer), ...Object.keys(T).map(n => Buffer.from(s[n].buffer))]))
    return s
  }
  const b = readFileSync(cache), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), n = new Float64Array(ab, 0, 4), s = { quantum }; let o = 32
  Object.entries(T).forEach(([nom, C], i) => { const l = n[i] * C.BYTES_PER_ELEMENT; s[nom] = new C(ab.slice(o, o + l)); o += l })
  return s
}

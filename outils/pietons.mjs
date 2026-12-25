// Graphe piéton tiré d'OpenStreetMap : lecture du .osm.pbf en JavaScript pur, accrochage d'un point à la rue, plus courts temps de marche.
import { openSync, readSync, closeSync, fstatSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

// Hypothèses de marche : 4,5 km/h ; un escalier prend 3 fois le temps du plat ; 15 s d'attente moyenne à un feu piéton ;
// ralentir dans un virage coûte 3,6 s par angle droit. Les trois dernières valeurs sont les valeurs par défaut d'OpenTripPlanner.
export const PAS = { vitesse: 1.25, escalier: 3, feu: 15, virage: 3.6 / 90 }

// --- protobuf minimal ---
class Lecteur {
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

function* blocs(chemin) {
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

/** Un piéton peut-il emprunter cette voie ? 0 non ; sinon 1, + 2 pour un escalier, + 4 si elle est réservée aux riverains. */
export function praticable(t) {
  const h = t.highway, quai = t.railway === 'platform' || t.public_transport === 'platform', droit = t.foot ?? t.access
  if (h === 'construction' || h === 'proposed' || h === 'motorway' || h === 'motorway_link' || NON.has(droit)) return 0
  if (!VOIES.has(h) && !quai && !(h && OUI.has(t.foot))) return 0
  return 1 + (h === 'steps' ? 2 : 0) + (RIVERAINS.has(droit) ? 4 : 0)
}

/** Lit le fichier OSM et renvoie { x, y (m), feu, tete, vers, t (s), prive } ; mis en cache dans `cache`. */
export function graphe(pbf, cache) {
  if (cache && existsSync(cache)) return relire(cache)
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
  const A = [], tete = new Int32Array(N + 1)
  for (let v = 0, i = 0; v < fins.length; v++) for (let a = -1; i < fins[v]; i++) {
    const n = rang(refs[i])
    if (isNaN(x[n])) { a = -1; continue }
    if (a >= 0 && a !== n) { A.push(a, n, Math.hypot(x[a] - x[n], y[a] - y[n]) / PAS.vitesse * (types[v] & 2 ? PAS.escalier : 1), types[v] >> 2); tete[a + 1]++; tete[n + 1]++ }
    a = n
  }
  for (let n = 0; n < N; n++) tete[n + 1] += tete[n]
  const w = tete.slice(), vers = new Int32Array(tete[N]), t = new Float32Array(tete[N]), prive = new Uint8Array(tete[N])
  for (let i = 0; i < A.length; i += 4) for (const [a, b] of [[A[i], A[i + 1]], [A[i + 1], A[i]]]) { const j = w[a]++; vers[j] = b; t[j] = A[i + 2]; prive[j] = A[i + 3] }
  const g = { x, y, feu, tete, vers, t, prive }
  if (cache) ecrire(cache, g)
  return g
}

const SECTIONS = [['x', Float32Array], ['y', Float32Array], ['feu', Uint8Array], ['tete', Int32Array], ['vers', Int32Array], ['t', Float32Array], ['prive', Uint8Array]]
function ecrire(f, g) {
  const tailles = Buffer.from(new Float64Array(SECTIONS.map(([n]) => g[n].length)).buffer)
  writeFileSync(f, Buffer.concat([tailles, ...SECTIONS.map(([n]) => Buffer.from(g[n].buffer, g[n].byteOffset, g[n].byteLength))]))
}
function relire(f) {
  const b = readFileSync(f), g = {}; let o = SECTIONS.length * 8
  const tailles = new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + o))
  SECTIONS.forEach(([n, T], i) => { const l = tailles[i] * T.BYTES_PER_ELEMENT; g[n] = new T(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l)); o += l })
  return g
}

/** Projection plane locale (m), centrée sur Paris : erreur de distance < 1 % dans toute la région. */
export const plan = (la, lo) => [(lo - 2.35) * 111195 * Math.cos(la * Math.PI / 180), (la - 48.85) * 111195]

export class Marcheur {
  constructor(g) {
    Object.assign(this, g)
    const N = this.N = g.x.length
    this.ilots()
    // grille de 100 m : segments (a, arc) à proximité, pour accrocher un point à la rue
    this.cases = new Map()
    for (let a = 0; a < N; a++) if (this.relie[a]) for (let j = g.tete[a]; j < g.tete[a + 1]; j++) {
      const b = g.vers[j]; if (b < a) continue
      const x0 = Math.min(g.x[a], g.x[b]), x1 = Math.max(g.x[a], g.x[b]), y0 = Math.min(g.y[a], g.y[b]), y1 = Math.max(g.y[a], g.y[b])
      for (let u = Math.floor(x0 / 100); u <= x1 / 100; u++) for (let v = Math.floor(y0 / 100); v <= y1 / 100; v++) {
        const k = u * 10000 + v, c = this.cases.get(k); c ? c.push(a, j) : this.cases.set(k, [a, j])
      }
    }
    // deux couches : n = trajet encore libre, n + N = entré dans une voie de riverains, d'où l'on ne ressort plus
    this.cout = new Float32Array(2 * N).fill(Infinity); this.pred = new Int32Array(2 * N).fill(-1); this.dedans = new Uint8Array(N); this.vus = []
  }

  /** Écarte les morceaux de voirie détachés du réseau régional, et rattache aux enclaves les rues qu'on n'atteint que par une voie de riverains. */
  ilots() {
    const { N, tete, vers, prive } = this
    const grands = passe => {
      const vu = new Uint8Array(N), ok = new Uint8Array(N)
      for (let s = 0; s < N; s++) if (!vu[s]) {
        const membres = [s]; vu[s] = 1
        for (let i = 0; i < membres.length; i++) for (let a = membres[i], j = tete[a]; j < tete[a + 1]; j++) if (!vu[vers[j]] && passe(j)) { vu[vers[j]] = 1; membres.push(vers[j]) }
        if (membres.length >= 10000) for (const m of membres) ok[m] = 1
      }
      return ok
    }
    this.relie = grands(() => true)
    const libre = grands(j => !prive[j])
    for (let a = 0; a < N; a++) for (let j = tete[a]; j < tete[a + 1]; j++) if (!libre[a] || !libre[vers[j]]) prive[j] = 1
  }

  /** Accroche (x, y) au segment le plus proche : [{ n, t, p }] vers ses deux bouts (p : voie de riverains), [] si aucune rue à 1 km. */
  accrocher(x, y) {
    let best = 1000 ** 2, r = null
    const U = Math.floor(x / 100), V = Math.floor(y / 100)
    for (let anneau = 0; anneau <= 10 && (!r || best > ((anneau - 1) * 100) ** 2); anneau++) for (let u = U - anneau; u <= U + anneau; u++) for (let v = V - anneau; v <= V + anneau; v++) {
      if (Math.max(Math.abs(u - U), Math.abs(v - V)) !== anneau) continue
      const c = this.cases.get(u * 10000 + v); if (!c) continue
      for (let i = 0; i < c.length; i += 2) {
        const a = c[i], b = this.vers[c[i + 1]], dx = this.x[b] - this.x[a], dy = this.y[b] - this.y[a]
        const f = Math.max(0, Math.min(1, ((x - this.x[a]) * dx + (y - this.y[a]) * dy) / (dx * dx + dy * dy || 1)))
        const d = (this.x[a] + f * dx - x) ** 2 + (this.y[a] + f * dy - y) ** 2
        if (d < best) { best = d; r = [a, b, f, this.t[c[i + 1]], this.prive[c[i + 1]]] }
      }
    }
    if (!r) return []
    const d = Math.sqrt(best) / PAS.vitesse
    return [{ n: r[0], t: d + r[2] * r[3], p: r[4] }, { n: r[1], t: d + (1 - r[2]) * r[3], p: r[4] }]
  }

  /**
   * Temps de marche depuis des départs [{ n, t, p }] jusqu'à `max` secondes ; à lire avec `temps` avant l'appel suivant.
   * Une voie de riverains ne sert qu'au début ou à la fin du trajet, jamais de raccourci : privé* public* privé*.
   */
  explorer(departs, max) {
    const { N, x, y, feu, tete, vers, t, prive, cout, pred, dedans, vus } = this, tas = new Tas()
    for (const e of vus) { cout[e] = Infinity; pred[e] = -1; dedans[e % N] = 0 }
    vus.length = 0
    const poser = (e, c, p) => { if (c >= cout[e] || c > max) return false; if (cout[e] === Infinity) vus.push(e); cout[e] = Math.fround(c); pred[e] = p; tas.pousser(cout[e], e); return true }
    for (const d of departs) if (poser(d.n, d.t, -1)) dedans[d.n] = d.p // parti d'une voie de riverains, pas encore sorti
    while (tas.n) {
      const c = tas.cle[0], e = tas.retirer()
      if (c > cout[e]) continue
      const fin = e >= N, a = fin ? e - N : e, p = pred[e], u = p < 0 ? 0 : Math.atan2(y[a] - y[p], x[a] - x[p])
      for (let j = tete[a]; j < tete[a + 1]; j++) {
        const b = vers[j]; if (b === p || fin && !prive[j]) continue
        let plus = 0
        if (p >= 0) {
          let angle = Math.abs(Math.atan2(y[b] - y[a], x[b] - x[a]) - u) * 180 / Math.PI
          if (angle > 180) angle = 360 - angle
          plus = angle * PAS.virage + (feu[a] ? PAS.feu : 0)
        }
        const depart = !fin && prive[j] && dedans[a]
        if (poser(fin || prive[j] && !depart ? b + N : b, c + t[j] + plus, a) && !fin && (depart || !prive[j])) dedans[b] = depart ? 1 : 0
      }
    }
  }

  /** Secondes jusqu'au bout de rue { n, t, p } après `explorer`. */
  temps(d) { return d.t + (d.p ? Math.min(this.cout[d.n], this.cout[d.n + this.N]) : this.cout[d.n]) }
}

class Tas {
  constructor() { this.cle = []; this.val = []; this.n = 0 }
  pousser(c, v) {
    const { cle, val } = this; let i = this.n++
    while (i) { const p = i - 1 >> 1; if (cle[p] <= c) break; cle[i] = cle[p]; val[i] = val[p]; i = p }
    cle[i] = c; val[i] = v
  }
  retirer() {
    const { cle, val } = this, r = val[0], n = --this.n, c = cle[n], v = val[n]; let i = 0
    for (;;) { let f = 2 * i + 1; if (f >= n) break; if (f + 1 < n && cle[f + 1] < cle[f]) f++; if (cle[f] >= c) break; cle[i] = cle[f]; val[i] = val[f]; i = f }
    cle[i] = c; val[i] = v
    return r
  }
}

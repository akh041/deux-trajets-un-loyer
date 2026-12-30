// Marche par les rues : accrochage d'un point à la rue la plus proche, plus courts temps de marche. Sert ici à l'avance et dans le navigateur.

// Hypothèses de marche : 4,5 km/h ; un escalier prend 3 fois le temps du plat ; 15 s d'attente moyenne à un feu piéton ;
// ralentir dans un virage coûte 3,6 s par angle droit. Les trois dernières valeurs sont les valeurs par défaut d'OpenTripPlanner.
export const PAS = { vitesse: 1.25, escalier: 3, feu: 15, virage: 3.6 / 90 }

/** Arcs [a, b, secondes, 1 riverains + 2 sous terre, …] mis dans les deux sens, au format « tête / vers ». */
export function relier(N, A) {
  const tete = new Int32Array(N + 1)
  for (let i = 0; i < A.length; i += 4) { tete[A[i] + 1]++; tete[A[i + 1] + 1]++ }
  for (let n = 0; n < N; n++) tete[n + 1] += tete[n]
  const w = tete.slice(), vers = new Int32Array(tete[N]), t = new Float32Array(tete[N]), prive = new Uint8Array(tete[N]), sous = new Uint8Array(tete[N])
  for (let i = 0; i < A.length; i += 4) for (const [a, b] of [[A[i], A[i + 1]], [A[i + 1], A[i]]]) { const j = w[a]++; vers[j] = b; t[j] = A[i + 2]; prive[j] = A[i + 3] & 1; sous[j] = A[i + 3] >> 1 }
  return { tete, vers, t, prive, sous }
}

/** Projection plane locale (m), centrée sur Paris : erreur de distance < 1 % dans toute la région. */
export const plan = (la, lo) => [(lo - 2.35) * 111195 * Math.cos(la * Math.PI / 180), (la - 48.85) * 111195]

export class Marcheur {
  constructor(g) {
    Object.assign(this, g)
    const N = this.N = g.x.length
    // grille de 100 m : segments (a, arc) à proximité, pour accrocher un point à la rue ; jamais sous terre, où un quai passe juste sous une sortie
    this.cases = new Map()
    for (let a = 0; a < N; a++) for (let j = g.tete[a]; j < g.tete[a + 1]; j++) {
      const b = g.vers[j]; if (b < a || g.sous[j]) continue
      const x0 = Math.min(g.x[a], g.x[b]), x1 = Math.max(g.x[a], g.x[b]), y0 = Math.min(g.y[a], g.y[b]), y1 = Math.max(g.y[a], g.y[b])
      for (let u = Math.floor(x0 / 100); u <= x1 / 100; u++) for (let v = Math.floor(y0 / 100); v <= y1 / 100; v++) {
        const k = u * 10000 + v, c = this.cases.get(k); c ? c.push(a, j) : this.cases.set(k, [a, j])
      }
    }
    // deux couches : n = trajet encore libre, n + N = entré dans une voie de riverains, d'où l'on ne ressort plus
    this.cout = new Float32Array(2 * N).fill(Infinity); this.pred = new Int32Array(2 * N).fill(-1); this.dedans = new Uint8Array(N); this.vus = []
  }

  /** Accroche (x, y) au segment le plus proche : [{ n, t, p }] vers ses deux bouts (p : voie de riverains), [] si aucune rue à 1 km. */
  accrocher(x, y) {
    let best = 1000, r = null // une voie de riverains compte 1 m de plus : à un carrefour, on part de la rue publique
    const U = Math.floor(x / 100), V = Math.floor(y / 100)
    for (let anneau = 0; anneau <= 10 && (!r || best > (anneau - 1) * 100); anneau++) for (let u = U - anneau; u <= U + anneau; u++) for (let v = V - anneau; v <= V + anneau; v++) {
      if (Math.max(Math.abs(u - U), Math.abs(v - V)) !== anneau) continue
      const c = this.cases.get(u * 10000 + v); if (!c) continue
      for (let i = 0; i < c.length; i += 2) {
        const a = c[i], b = this.vers[c[i + 1]], dx = this.x[b] - this.x[a], dy = this.y[b] - this.y[a]
        const f = Math.max(0, Math.min(1, ((x - this.x[a]) * dx + (y - this.y[a]) * dy) / (dx * dx + dy * dy || 1)))
        const d = Math.hypot(this.x[a] + f * dx - x, this.y[a] + f * dy - y), p = this.prive[c[i + 1]]
        if (d + p < best) { best = d + p; r = [a, b, f, this.t[c[i + 1]], p, d / PAS.vitesse] }
      }
    }
    if (!r) return []
    const [a, b, f, t, p, d] = r
    return [{ n: a, t: d + f * t, p }, { n: b, t: d + (1 - f) * t, p }]
  }

  /**
   * Temps de marche depuis des départs [{ n, t, p }] jusqu'à `max` secondes ; à lire avec `temps` avant l'appel suivant.
   * Une voie de riverains ne sert qu'au début ou à la fin du trajet, jamais de raccourci : privé* public* privé*.
   * Le virage et le feu du premier carrefour après un accrochage en pleine rue ne sont pas comptés (18 s au plus).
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

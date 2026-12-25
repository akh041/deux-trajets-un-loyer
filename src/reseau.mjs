// Réseau de transport compact : lecture, liens à pied et retournement du temps.
const TYPES = { int32: Int32Array, uint16: Uint16Array, uint8: Uint8Array }
export const MARCHE = { rayon: 400, detour: 1.3, vitesse: 1.25 } // m, sans unité, m/s
export const dureeMarche = metres => Math.round(metres * MARCHE.detour / MARCHE.vitesse)

/** Lit le fichier produit par outils/reseau.py (ArrayBuffer non compressé). */
export function lire(ab) {
  const n = new DataView(ab).getUint32(0, true)
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n)))
  const s = {}
  let o = 4 + n
  for (const [nom, type, taille] of meta.secs) {
    s[nom] = new TYPES[type](ab, o, taille)
    o += Math.ceil(taille * TYPES[type].BYTES_PER_ELEMENT / 4) * 4
  }
  const S = s.la.length, P = s.pr.length
  const { ps0, ev0, tr0 } = debuts(s.pn, s.pt)
  const arr = new Int32Array(ev0[P]), dep = new Int32Array(ev0[P])
  const profil0 = new Int32Array(s.ql.length + 1)
  for (let i = 0; i < s.ql.length; i++) profil0[i + 1] = profil0[i] + s.ql[i]
  for (let p = 0; p < P; p++) for (let c = 0; c < s.pt[p]; c++) {
    let e = ev0[p] + c * s.pn[p], t = s.ts[tr0[p] + c], q = profil0[s.tp[tr0[p] + c]]
    arr[e] = dep[e] = t
    for (let i = 1; i < s.pn[p]; i++, q++) { arr[++e] = t += s.qr[q]; dep[e] = t += s.qd[q] }
  }
  // ligne[p], n[p] arrêts, nc[p] courses ; arret/droits indexés par ps0 ; arr/dep par ev0 (course puis arrêt)
  const g = { meta, S, P, la: s.la, lo: s.lo, ligne: s.pr, n: s.pn, nc: s.pt, arret: s.ps, droits: s.pf, ps0, ev0, arr, dep }
  return Object.assign(g, passages(g), liens(g, s))
}

function debuts(pn, pt) {
  const P = pn.length, ps0 = new Int32Array(P + 1), ev0 = new Int32Array(P + 1), tr0 = new Int32Array(P + 1)
  for (let p = 0; p < P; p++) { ps0[p + 1] = ps0[p] + pn[p]; ev0[p + 1] = ev0[p] + pn[p] * pt[p]; tr0[p + 1] = tr0[p] + pt[p] }
  return { ps0, ev0, tr0 }
}

/** Index arrêt -> (motif, position). */
function passages({ S, P, n, arret, ps0 }) {
  const pas0 = new Int32Array(S + 1)
  for (const s of arret) pas0[s + 1]++
  for (let s = 0; s < S; s++) pas0[s + 1] += pas0[s]
  const pasMotif = new Int32Array(arret.length), pasPos = new Uint16Array(arret.length), w = pas0.slice()
  for (let p = 0; p < P; p++) for (let i = 0; i < n[p]; i++) { const j = w[arret[ps0[p] + i]]++; pasMotif[j] = p; pasPos[j] = i }
  return { pas0, pasMotif, pasPos }
}

/** Correspondances officielles, complétées par la marche à vol d'oiseau corrigée d'un détour. */
function liens(g, { xf, xt, xm }) {
  const { S, la, lo } = g, cases = new Map(), cle = (a, b) => a * 100000 + b
  const ca = s => Math.floor(la[s] / 400), co = s => Math.floor(lo[s] / 600)
  for (let s = 0; s < S; s++) { const k = cle(ca(s), co(s)); cases.has(k) ? cases.get(k).push(s) : cases.set(k, [s]) }
  const lien0 = new Int32Array(S + 1), vers = [], duree = []
  let x = 0
  for (let s = 0; s < S; s++) {
    const vus = new Set([s])
    for (; x < xf.length && xf[x] === s; x++) { vers.push(xt[x]); duree.push(xm[x]); vus.add(xt[x]) }
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const v of cases.get(cle(ca(s) + a, co(s) + b)) || []) {
      if (vus.has(v)) continue
      const d = distance(g, s, la[v] / 1e5, lo[v] / 1e5)
      if (d <= MARCHE.rayon) { vers.push(v); duree.push(dureeMarche(d)) }
    }
    lien0[s + 1] = vers.length
  }
  return { lien0, lienVers: Uint16Array.from(vers), lienDuree: Uint16Array.from(duree) }
}

export function distance(g, s, la, lo) {
  const y = (g.la[s] / 1e5 - la) * 111195, x = (g.lo[s] / 1e5 - lo) * 111195 * Math.cos(la * Math.PI / 180)
  return Math.hypot(x, y)
}

/** Arrêts joignables à pied depuis un point : [[arrêt, secondes], …]. */
export function acces(g, la, lo, rayon = 1000) {
  const r = []
  for (let s = 0; s < g.S; s++) { const d = distance(g, s, la, lo); if (d <= rayon) r.push([s, dureeMarche(d)]) }
  return r
}

/**
 * Réseau « à l'envers » : l'instant t devient -t, chaque course est parcourue de la fin vers le début.
 * Une arrivée au plus tôt y vaut, au signe près, un départ au plus tard dans le vrai réseau.
 */
export function retourner(g) {
  const { S, P, n, nc, ps0, ev0 } = g
  const arret = new Uint16Array(g.arret.length), droits = new Uint8Array(arret.length)
  const arr = new Int32Array(g.arr.length), dep = new Int32Array(arr.length)
  for (let p = 0; p < P; p++) {
    const N = n[p], C = nc[p], a = ps0[p], e0 = ev0[p]
    for (let i = 0; i < N; i++) {
      const j = a + N - 1 - i, f = g.droits[j]
      arret[a + i] = g.arret[j]
      droits[a + i] = (f & 1) << 1 | f >> 1 // monter <-> descendre
    }
    for (let e = 0, T = N * C; e < T; e++) { arr[e0 + e] = -g.dep[e0 + T - 1 - e]; dep[e0 + e] = -g.arr[e0 + T - 1 - e] }
  }
  const lien0 = new Int32Array(S + 1), L = g.lienVers.length, lienVers = new Uint16Array(L), lienDuree = new Uint16Array(L)
  for (const v of g.lienVers) lien0[v + 1]++
  for (let s = 0; s < S; s++) lien0[s + 1] += lien0[s]
  const w = lien0.slice()
  for (let s = 0; s < S; s++) for (let j = g.lien0[s]; j < g.lien0[s + 1]; j++) { const k = w[g.lienVers[j]]++; lienVers[k] = s; lienDuree[k] = g.lienDuree[j] }
  const r = { ...g, arret, droits, arr, dep, lien0, lienVers, lienDuree }
  return Object.assign(r, passages(r))
}

// RAPTOR (Delling, Pajor, Werneck 2012) : arrivée au plus tôt vers tous les arrêts, tour par tour (un tour = un véhicule).
export const INF = 1e9
const TOURS = 12
export const MARGE = 120 // secondes de sécurité à chaque changement de véhicule, en plus de la marche

export class Raptor {
  constructor(g, marge = MARGE) {
    this.g = g
    this.marge = marge
    this.best = Array.from({ length: TOURS + 1 }, () => new Int32Array(g.S)) // prêt à monter : marche et marge comprises
    this.quai = Array.from({ length: TOURS + 1 }, () => new Int32Array(g.S)) // en descendant d'un véhicule
    this.debut = new Int32Array(g.P)
  }

  /** acces : [[arrêt, secondes], …] ; t0 : heure de départ. Renvoie la descente de véhicule au plus tôt par arrêt. */
  lancer(acces, t0) {
    const { S, n, nc, ps0, ev0, arr, dep, arret, droits, pas0, pasMotif, pasPos, lien0, lienVers, lienDuree } = this.g
    const { best, quai, debut, marge } = this
    for (const x of best) x.fill(INF)
    for (const x of quai) x.fill(INF)
    let marque = new Uint8Array(S), liste = []
    for (const [s, w] of acces) if (t0 + w < best[0][s]) { best[0][s] = t0 + w; if (!marque[s]) { marque[s] = 1; liste.push(s) } }
    for (let k = 1; k <= TOURS; k++) {
      const avant = best[k - 1], B = best[k], Q = quai[k]
      B.set(avant); Q.set(quai[k - 1])
      if (!liste.length) continue
      debut.fill(-1)
      const motifs = []
      for (const s of liste) for (let j = pas0[s]; j < pas0[s + 1]; j++) {
        const p = pasMotif[j], i = pasPos[j]
        if (debut[p] < 0) { debut[p] = i; motifs.push(p) } else if (i < debut[p]) debut[p] = i
      }
      marque = new Uint8Array(S); liste = []
      const descendu = new Uint8Array(S), descentes = []
      const noter = s => { if (!marque[s]) { marque[s] = 1; liste.push(s) } }
      for (const p of motifs) {
        const N = n[p], C = nc[p], a = ps0[p], e0 = ev0[p]
        let c = C // aucune course prise
        for (let i = debut[p]; i < N; i++) {
          const s = arret[a + i], f = droits[a + i]
          if (c < C && f & 2) {
            const t = arr[e0 + c * N + i]
            if (t < Q[s]) { Q[s] = t; if (!descendu[s]) { descendu[s] = 1; descentes.push(s) } if (t + marge < B[s]) { B[s] = t + marge; noter(s) } }
          }
          if (f & 1 && c > 0 && avant[s] < INF && dep[e0 + (c - 1) * N + i] >= avant[s]) {
            let bas = 0, haut = c - 1
            while (bas < haut) { const m = bas + haut >> 1; dep[e0 + m * N + i] >= avant[s] ? haut = m : bas = m + 1 }
            c = bas
          }
        }
      }
      for (const s of descentes) for (let j = lien0[s]; j < lien0[s + 1]; j++) {
        const v = lienVers[j], t = Q[s] + lienDuree[j] + marge
        if (t < B[v]) { B[v] = t; noter(v) }
      }
    }
    return quai[TOURS]
  }
}

/** Dernière montée utile à chaque arrêt pour être au but à `limite` (secondes) ; -INF si impossible. `inverse` = retourner(réseau). */
export function departAuPlusTard(raptorInverse, sortie, limite) {
  const r = raptorInverse.lancer(sortie, -limite), d = new Int32Array(r.length)
  for (let s = 0; s < d.length; s++) d[s] = -r[s]
  return d
}

/** Étapes [{ motif, course, de, a, dep, arr }] du dernier `lancer`, en descendant à l'arrêt `s` ; indices et heures du réseau parcouru. */
export function remonter(raptor, s) {
  const { g, best, quai, marge } = raptor, etapes = []
  let k = TOURS
  for (let t = quai[k][s]; t < INF;) {
    while (k > 1 && quai[k - 1][s] === t) k--
    const avant = best[k - 1]; let e = null
    for (let j = g.pas0[s]; j < g.pas0[s + 1] && !e; j++) {
      const p = g.pasMotif[j], i = g.pasPos[j], a = g.ps0[p], N = g.n[p]
      if (!(g.droits[a + i] & 2)) continue
      for (let c = 0; c < g.nc[p] && !e; c++) if (g.arr[g.ev0[p] + c * N + i] === t) for (let h = i - 1; h >= 0; h--) {
        const d = g.dep[g.ev0[p] + c * N + h], b = g.arret[a + h]
        if (g.droits[a + h] & 1 && d >= avant[b]) { e = { motif: p, course: c, de: b, a: s, dep: d, arr: t }; break }
      }
    }
    if (!e) throw new Error('itinéraire introuvable')
    etapes.unshift(e)
    if (!--k || best[0][e.de] === best[k][e.de]) break // accès direct depuis le point de départ
    // correspondance : même arrêt, ou marche depuis un arrêt voisin
    const but = best[k][e.de]; let x = null
    if (quai[k][e.de] + marge === but) x = e.de
    else for (let v = 0; v < g.S && x === null; v++) for (let j = g.lien0[v]; j < g.lien0[v + 1]; j++) if (g.lienVers[j] === e.de && quai[k][v] + g.lienDuree[j] + marge === but) { x = v; break }
    s = x; t = quai[k][s]
  }
  return etapes
}

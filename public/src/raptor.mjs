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
    const { S, n, nc, ps0, ev0, arr, dep, arret, droits, pas0, pasMotif, pasPos, lien0, lienVers, lienDuree, melange } = this.g // melange[p] : dans ce motif, des courses se doublent (jours.mjs)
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
      const descendre = (s, t) => { if (t < Q[s]) { Q[s] = t; if (!descendu[s]) { descendu[s] = 1; descentes.push(s) } if (t + marge < B[s]) { B[s] = t + marge; noter(s) } } }
      for (const p of motifs) {
        const N = n[p], C = nc[p], a = ps0[p], e0 = ev0[p]
        if (melange?.[p]) { // la première à partir n'est pas toujours la première arrivée : on suit toutes les courses où l'on a pu monter
          const dans = new Uint8Array(C)
          for (let i = debut[p]; i < N; i++) {
            const s = arret[a + i], f = droits[a + i], pret = f & 1 ? avant[s] : INF
            let t = INF
            for (let c = 0, e = e0 + i; c < C; c++, e += N) { if (dans[c] && arr[e] < t) t = arr[e]; if (pret < INF && dep[e] >= pret) dans[c] = 1 }
            if (f & 2 && t < INF) descendre(s, t)
          }
          continue
        }
        let c = C // aucune course prise
        for (let i = debut[p]; i < N; i++) {
          const s = arret[a + i], f = droits[a + i]
          if (c < C && f & 2) descendre(s, arr[e0 + c * N + i])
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

export const CHANGEMENT = 300 // un changement pèse autant que 5 minutes à pied : autant de changements qu'OpenTripPlanner sur 496 trajets

/**
 * Le trajet le moins pénible (marche + `changement` secondes par changement) parmi tous ceux qui partent à `t0` au plus tôt et arrivent avant `limite` ;
 * à peine égale, celui qui arrive le plus tôt. `g` : réseau à l'endroit ; `montee` : departAuPlusTard(…, sortie, limite), qui écarte d'emblée
 * tout ce qui arriverait en retard ; `entree`, `sortie` : [[arrêt, secondes à pied], …].
 * Renvoie { depart, etapes: [{ motif, de, a, dep, arr }], marches: [début, fin], peine }, ou null.
 */
export function moinsPenible(g, montee, entree, sortie, t0, limite, marge = MARGE, changement = CHANGEMENT) {
  const fin = new Map(), parArret = new Map(); let file = [], but = null
  for (const [s, w] of sortie) if (!(fin.get(s) <= w)) fin.set(s, w)
  // un état = prêt à monter à l'arrêt `s` à l'instant `t` ; gardé s'il n'est ni en retard, ni moins bon en tout qu'un autre
  const noter = (s, t, peine, avant, etape) => {
    if (t > montee[s] || but && peine > but.peine) return
    const L = parArret.get(s) ?? []
    if (L.some(e => e.t <= t && e.peine <= peine)) return
    const e = { s, t, peine, avant, etape }
    parArret.set(s, [...L.filter(x => x.t < t || x.peine < peine), e]); file.push(e)
  }
  for (const [s, w] of entree) noter(s, t0 + w, w, null, null)
  while (file.length) {
    const tour = file; file = []
    for (const e of tour) for (let j = g.pas0[e.s]; j < g.pas0[e.s + 1]; j++) {
      const p = g.pasMotif[j], i = g.pasPos[j], a = g.ps0[p], N = g.n[p], C = g.nc[p]
      if (!(g.droits[a + i] & 1)) continue
      let c = 0, haut = C
      while (c < haut) { const m = c + haut >> 1; g.dep[g.ev0[p] + m * N + i] >= e.t ? haut = m : c = m + 1 }
      const h = g.ev0[p] + c * N
      if (c === C || g.dep[h + i] > montee[e.s]) continue
      for (let k = i + 1; k < N; k++) {
        if (!(g.droits[a + k] & 2)) continue
        const s = g.arret[a + k], arr = g.arr[h + k], etape = { motif: p, de: e.s, a: s, dep: g.dep[h + i], arr }
        const w = fin.get(s), peine = e.peine + w
        if (arr + w <= limite && (!but || peine < but.peine || peine === but.peine && arr + w < but.t)) but = { t: arr + w, peine, w, avant: e, etape }
        noter(s, arr + marge, e.peine + changement, e, etape)
        for (let l = g.lien0[s]; l < g.lien0[s + 1]; l++) noter(g.lienVers[l], arr + marge + g.lienDuree[l], e.peine + changement + g.lienDuree[l], e, etape)
      }
    }
  }
  if (!but) return null
  const etapes = []; let e = but
  for (; e.avant; e = e.avant) etapes.unshift(e.etape)
  return { depart: etapes[0].dep - e.peine, etapes, marches: [e.peine, but.w], peine: but.peine }
}

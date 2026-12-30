// Vrais jours de 2025 rejoués : l'horaire du site, chaque train décalé du retard observé ce jour-là (retards.mjs). Métro, tram et bus restent à l'heure prévue.
import { retourner } from './reseau.mjs'
import { Raptor, INF, departAuPlusTard } from './raptor.mjs'
import { INCONNU, TOLERANCE } from './retards.mjs'
import { minutes, quitter, resumer } from './trajets.mjs'

const AVANCE_MAX = 60 // minutes : au-delà, partir plus tôt ne suffit pas
/** Secondes de retard : les minutes du fichier sont arrondies en dessous, on se place au milieu ; un train inconnu est à l'heure. */
const secondes = m => m && m !== INCONNU ? m * 60 + 30 : 0

/** Les jours rejoués d'un `Trajets` (matin ou soir). Un seul jour est posé à la fois : `poser(j)`, puis les calculs de ce jour, sans rien d'asynchrone entre les deux. */
export class Jours {
  constructor(trajets, retards) {
    const { reseau: g, signe } = trajets, { evenement } = retards
    this.base = g; this.signe = signe; this.retards = retards; this.nombre = retards.jours.length
    this.reel = { ...g, arr: g.arr.slice(), dep: g.dep.slice(), melange: new Uint8Array(g.P) }
    this.calcul = signe > 0 ? { ...retourner(g), melange: this.reel.melange } : this.reel // le matin se calcule à l'envers
    this.raptor = new Raptor(this.calcul)
    this.endroit = signe > 0 ? new Raptor(this.reel) : this.raptor; this.reprises = new Map()
    this.motifs = []; this.liaisons = new Map()
    for (let k = 0, p = 0; k < evenement.length; k += g.n[p] * g.nc[p]) { while (g.ev0[p] !== evenement[k]) p++; this.motifs.push([p, k]) }
  }
  /** Décale tous les trains comme le jour `j`. Un train ne repart pas avant d'être arrivé, ni n'arrive avant d'être parti. */
  poser(j) {
    const { base: g, reel, calcul, retards: { minutes: m }, nombre: J, motifs } = this, { arr, dep, melange } = reel
    this.reprises.clear()
    for (const [p, debut] of motifs) {
      const N = g.n[p], e0 = g.ev0[p], T = N * g.nc[p]; let double = 0
      for (let x = 0, h = 0; x < T; x++) {
        const e = e0 + x, r = secondes(m[(debut + x) * J + j])
        if (x % N === 0) h = -INF
        arr[e] = h = Math.max(h, g.arr[e] + r); dep[e] = h = Math.max(h, g.dep[e] + r)
        if (x >= N && (arr[e] < arr[e - N] || dep[e] < dep[e - N])) double = 1
      }
      melange[p] = double
      if (calcul !== reel) for (let x = 0; x < T; x++) { calcul.arr[e0 + x] = -dep[e0 + T - 1 - x]; calcul.dep[e0 + x] = -arr[e0 + T - 1 - x] }
    }
  }
  /** Le jour posé, dernière montée à chaque arrêt pour respecter l'`heure`, en connaissant tous les retards d'avance ; `sortie` : arrêts autour de l'adresse. */
  montees(sortie, heure) { return departAuPlusTard(this.raptor, sortie, heure * this.signe) }
  /** Motifs qui vont sans changement de l'arrêt `de` à l'arrêt `a` : [motif, rang de montée, rang de descente]. */
  directs(de, a) {
    const cle = de * 65536 + a, { pas0, pasMotif, pasPos, ps0, n, arret, droits } = this.base; let r = this.liaisons.get(cle)
    if (r) return r
    r = []
    for (let j = pas0[de]; j < pas0[de + 1]; j++) {
      const p = pasMotif[j], i = pasPos[j]
      if (droits[ps0[p] + i] & 1) for (let k = i + 1; k < n[p]; k++) if (arret[ps0[p] + k] === a && droits[ps0[p] + k] & 2) r.push([p, i, k])
    }
    this.liaisons.set(cle, r)
    return r
  }
  /** Un trajet prend-il au moins un train dont les retards sont connus ? Sinon, il est toujours à l'heure par hypothèse. */
  connu({ etapes }) { const trains = this.trains ??= new Set(this.motifs.map(([p]) => p)); return etapes.some(({ arrets }) => this.directs(...arrets).some(([p]) => trains.has(p))) }
  reserves(trajet) { return { connu: this.connu(trajet), suppose: this.suppose(trajet) } }
  /** Ce qui n'est pas observé dans un trajet : `horaire`, les [ligne, type] comptées à l'heure (métro, tram, bus, TER) ; `estime`, les lignes prises ou quittées dans une gare sans observation. */
  suppose({ etapes }) {
    const { nonVues, lignes } = this.retards, horaire = new Map(), estime = new Set()
    for (const { ligne, type, de, a } of etapes) {
      if (type !== 2 || !lignes.has(ligne)) horaire.set(type + ligne, [ligne, type])
      else if (nonVues[ligne]?.some(g => g === de || g === a)) estime.add(ligne)
    }
    return { horaire: [...horaire.values()], estime: [...estime] }
  }
  /**
   * Heure d'arrivée, le jour posé, de qui part à `depart` et suit le trajet prévu (`itineraire`) : mêmes arrêts de montée et de descente et, à chacun,
   * le véhicule direct qui arrive le premier parmi ceux qui ne sont pas encore partis. Infinity si aucun n'est connu.
   * Avec `but` (arrêts autour de l'arrivée, [[arrêt, secondes à pied]]), qui manque un véhicule prévu prend s'il y gagne le meilleur trajet restant depuis la gare atteinte.
   */
  suivre({ etapes, marches }, depart, but = null) {
    const { reel: { arr, dep, melange }, base: { n, nc, ev0, lien0, lienVers, lienDuree } } = this
    let t = depart + marches[0], ici = null, reprise = Infinity
    for (const { arrets: [de, a], dep: prevu } of etapes) {
      const descendu = t
      if (ici !== null && ici !== de) { let j = lien0[ici]; while (lienVers[j] !== de) j++; t += lienDuree[j] }
      let mieux = Infinity
      for (const [p, i, k] of this.directs(de, a)) for (let c = 0, e = ev0[p]; c < nc[p]; c++, e += n[p]) if (dep[e + i] >= t) { if (arr[e + k] < mieux) mieux = arr[e + k]; if (!melange[p]) break }
      if (but && reprise === Infinity && this.manque(de, a, prevu, t)) reprise = this.reprendre(ici ?? de, descendu, but)
      if (mieux === Infinity) return reprise
      t = mieux; ici = a
    }
    return Math.min(t + marches[1], reprise)
  }
  /** Le jour posé, tous les véhicules prévus à `prevu` de l'arrêt `de` vers `a` sont-ils partis avant `t` ? */
  manque(de, a, prevu, t) {
    const { base: { dep, n, nc, ev0 }, reel } = this
    for (const [p, i] of this.directs(de, a)) for (let c = 0, e = ev0[p] + i; c < nc[p]; c++, e += n[p]) if (dep[e] === prevu && reel.dep[e] >= t) return false
    return true
  }
  /** Le jour posé, arrivée au plus tôt à `but` de qui est à l'arrêt `ici` à l'instant `t` : à pied, ou par n'importe quels véhicules, avec la marge habituelle aux changements suivants. */
  reprendre(ici, t, but) {
    const { lien0, lienVers, lienDuree } = this.base, cle = ici + ' ' + t; let quai = this.reprises.get(cle)
    if (!quai) {
      const entree = [[ici, 0]]
      for (let j = lien0[ici]; j < lien0[ici + 1]; j++) entree.push([lienVers[j], lienDuree[j]])
      this.reprises.set(cle, quai = this.endroit.lancer(entree, t).slice())
    }
    let mieux = Infinity
    for (const [s, w] of but) mieux = Math.min(mieux, (s === ici ? Math.min(t, quai[s]) : quai[s]) + w)
    return mieux < INF ? mieux : Infinity
  }
  /** Le jour posé : { retard, avance } en minutes. `retard` sur `limite` ; `avance` : de combien partir plus tôt pour ne pas en avoir, Infinity au-delà d'une heure. */
  suivi(trajet, limite, but) {
    const retard = d => Math.max(0, Math.ceil((this.suivre(trajet, trajet.depart - 60 * d, but) - limite) / 60)), r = retard(0)
    if (!r) return { retard: 0, avance: 0 }
    if (retard(AVANCE_MAX)) return { retard: r, avance: Infinity }
    let bas = 1, haut = AVANCE_MAX
    while (bas < haut) { const m = bas + haut >> 1; retard(m) ? bas = m + 1 : haut = m }
    return { retard: r, avance: bas }
  }
}

/**
 * Rejoue chaque jour pour des `domiciles` [{ chez, chezSoir, l, trajets, retours }] (voir `Recherche.itineraires`) face aux lieux possibles de `recherche`.
 * `J` : les `Jours` du matin ; `JS` : ceux du soir, si la recherche compte un retour. `pause` : attendue entre deux jours, pour laisser passer d'autres calculs.
 * Une seule personne (`b` null) : un second trajet nul partout, et `b` vide.
 * Renvoie pour chacun { battus, rival, a: [aller, retour], b } : `battus[j]` = 1 si, le jour j, un lieu possible faisait mieux (mêmes règles que le front, à l'heure choisie,
 * chacun prenant le meilleur trajet de ce jour-là) ; `rival` : { i, jours }, le lieu qui fait mieux le plus de jours (à égalité, le moins cher), null si aucun ; aller et retour : voir `bilan`, null sans trajet.
 */
export async function rejouer(R, J, JS, recherche, domiciles, pause = () => {}) {
  const { a, b, heure, retour, lieux, mois } = recherche, sens = [[R, J, heure, 'chez'], ...retour ? [[R.soir, JS, retour, 'chezSoir']] : []]
  // tout ce qui ne dépend pas du jour : arrêts autour des adresses, marche directe
  const cas = []
  for (const q of b ? [a, b] : [a]) { const c = []; cas.push(c); for (const [T, jours, h, cle] of sens) {
    const { rues, sortie } = await T.but(q, h), pied = T.aPied(q, rues)
    c.push({ T, jours, h, cle, sortie, pied: Float64Array.from(lieux, pied), chez: domiciles.map(d => rues.vers(d[cle].la, d[cle].lo)) })
  } }
  const n = lieux.length, D = domiciles.length, battus = domiciles.map(() => new Uint8Array(J.nombre)), fois = domiciles.map(() => new Uint8Array(n)), suivis = domiciles.map(() => cas.map(c => c.map(() => [])))
  for (let j = 0; j < J.nombre; j++) {
    await pause()
    for (const [, jours] of sens) jours.poser(j)
    const [A, B = new Uint8Array(n + D)] = cas.map((c, q) => {
      const parSens = c.map(({ T, jours, h, cle, sortie, pied, chez }, s) => {
        const { debut, arret, marche } = T.acces, montee = jours.montees(sortie, h), limite = h * T.signe, v = new Float64Array(n + D)
        for (let x = 0; x < n; x++) { let d = -Infinity; for (let y = debut[lieux[x]]; y < debut[lieux[x] + 1]; y++) { const t = montee[arret[y]] - marche[y]; if (t > d) d = t } v[x] = minutes(Math.min(limite - d, pied[x])) }
        domiciles.forEach((d, x) => {
          v[n + x] = minutes(Math.min(limite - quitter(montee, d[cle]), chez[x]))
          const t = (s ? d.retours : d.trajets)[q]
          if (t) suivis[x][q][s].push(jours.suivi(t, s ? t.arrivee : h, s ? d[cle].arrets : sortie))
        })
        return v
      })
      return retour ? parSens[0].map((x, i) => Math.ceil((x + parSens[1][i]) / 2)) : parSens[0]
    })
    domiciles.forEach(({ l }, x) => {
      const pa = A[n + x], pb = B[n + x]
      for (let y = 0; y < n; y++) { const m = mois[lieux[y]]; if (A[y] <= pa && B[y] <= pb && m <= l && (A[y] < pa || B[y] < pb || m < l)) { battus[x][j] = 1; fois[x][y]++ } }
    })
  }
  const rival = f => { let r = -1; f.forEach((v, y) => { if (v && (r < 0 || v > f[r] || v === f[r] && mois[lieux[y]] < mois[lieux[r]])) r = y }); return r < 0 ? null : { i: lieux[r], jours: f[r] } }
  return domiciles.map((_, x) => ({ battus: battus[x], rival: rival(fois[x]), ...Object.fromEntries(['a', 'b'].map((q, k) => [q, (suivis[x][k] ?? []).map((S, s) => S.length ? { ...bilan(S), ...sens[s][1].reserves((s ? domiciles[x].retours : domiciles[x].trajets)[k]) } : null)])) }))
}

/**
 * Bilan d'un trajet suivi chaque jour : { jours, aTemps, enRetard, souvent, parfois, avance } ; `rejouer` y ajoute `connu` et `suppose` (voir `Jours`). `aTemps` : jours à l'heure, à `TOLERANCE` près ; `enRetard` : retard médian des autres jours, 0 s'il n'y en a pas ; `souvent`, `parfois` : retard médian et 9e décile (minutes) ;
 * `avance` : minutes d'avance qui évitent tout retard neuf jours sur dix. Le retard se compte sur l'heure d'arrivée voulue le matin, sur l'arrivée prévue le soir.
 */
function bilan(S) {
  const tard = S.map(s => s.retard).filter(r => r > TOLERANCE)
  return { jours: S.length, aTemps: S.length - tard.length, enRetard: tard.length ? resumer(tard).souvent : 0, ...resumer(S.map(s => s.retard)), avance: resumer(S.map(s => s.avance)).parfois }
}

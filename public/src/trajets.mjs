// Trajets entre les lieux habités et une adresse : le matin pour y être à une heure donnée, le soir en la quittant à une heure donnée.
import { retourner } from './reseau.mjs'
import { CHANGEMENT, Raptor, departAuPlusTard, moinsPenible } from './raptor.mjs'
import { departs } from './lieux.mjs'
import { ruesAutour } from './rues.mjs'
import { plan } from './marche.mjs'

export const MARCHE_MAX = 1800 // secondes à pied au plus, à chaque bout du trajet
const TROP_LONG = 6 * 3600
export const PLAGE = { pas: 300, nombre: 13 } // une heure, de 5 en 5 minutes

const rang = (part, n) => Math.ceil(part * n) - 1, SOUVENT = .5, PARFOIS = .9
/** Durée habituelle (médiane) et mauvaise (9e décile : au moins neuf valeurs sur dix font aussi bien ou mieux). */
export function resumer(valeurs) {
  const v = Float64Array.from(valeurs).sort()
  return { souvent: v[rang(SOUVENT, v.length)], parfois: v[rang(PARFOIS, v.length)] }
}
export const minutes = s => s < TROP_LONG ? Math.ceil(s / 60) : Infinity
export const quitter = (montee, { arrets }) => arrets.reduce((d, [arret, marche]) => Math.max(d, montee[arret] - marche), -Infinity)
/** Marche directe entre un domicile et l'adresse au centre de `rues` ; jamais pour un départ à vélo (velo.mjs), qui passe par une gare. */
const aPiedDepuis = (chez, rues) => chez.velo ? Infinity : rues.vers(chez.la, chez.lo)
/** Range `v` dans `memoire`, qui ne garde que les huit derniers résultats demandés. */
function retenir(memoire, cle, v) {
  memoire.delete(cle); memoire.set(cle, v)
  if (memoire.size > 8) memoire.delete(memoire.keys().next().value)
  return v
}

/**
 * Le soir est le matin d'un monde où le temps va à l'envers : quitter l'adresse à 18 h y devient « y être avant -18 h ».
 * Tout se calcule donc une seule fois, sur le réseau retourné ; seul `itineraire` remet les heures et les étapes à l'endroit.
 */
export class Trajets {
  /** `reseau` : lire(...) avec ses liens à pied ; `rues` : { index, portes, ouvrir, max (secondes à pied, `MARCHE_MAX` par défaut) } ; `acces` et `portes` viennent du même réseau. */
  constructor({ reseau, lieux, acces, rues, soir = false }) {
    const envers = retourner(reseau)
    Object.assign(this, { reseau, lieux, acces, rues, signe: soir ? -1 : 1, calcul: soir ? envers : reseau, inverse: new Raptor(soir ? reseau : envers) })
    this.sens = soir ? { adresse: 0, chez: 1 } : { adresse: 1, chez: 0 } // 0 : on va prendre un véhicule, 1 : on en descend
    this.plages = new Map(); this.buts = new Map()
    this.plan = lieux.plan ??= Array.from({ length: lieux.L }, (_, i) => plan(lieux.la[i], lieux.lo[i]))
  }
  /** Rues et arrêts à portée de marche d'une adresse (rues.mjs). */
  autour({ la, lo }) { return ruesAutour(la, lo, this.rues.max ?? MARCHE_MAX, this.rues) }
  /** Minutes (arrondies au-dessus) entre l'adresse et chaque lieu, attente comprise ; Infinity si hors d'atteinte. `heure` en secondes : arrivée voulue le matin, départ le soir. */
  async trajets({ la, lo }, heure) {
    const limite = heure * this.signe, R = await this.autour({ la, lo }), t = departs(this.acces, departAuPlusTard(this.inverse, R.arrets(this.sens.adresse), limite)) // rien d'asynchrone après : `inverse` est partagé
    const pied = this.aPied({ la, lo }, R)
    return Float64Array.from(t, (d, i) => minutes(Math.min(limite - d, pied(i))))
  }
  /** Secondes de marche directe entre l'adresse et le lieu `i`, Infinity si c'est trop loin. */
  aPied({ la, lo }, rues) {
    const [x, y] = plan(la, lo), portee = MARCHE_MAX * 1.25
    return i => { const [u, v] = this.plan[i]; return Math.abs(u - x) < portee && Math.abs(v - y) < portee ? rues.vers(this.lieux.la[i], this.lieux.lo[i]) : Infinity }
  }
  /** Tout ce qu'un trajet détaillé demande à l'adresse, quel que soit le domicile : { rues, sortie, montee }. Gardé pour les huit dernières adresses. */
  async but({ la, lo }, heure) {
    const cle = [la, lo, heure].join(); let b = this.buts.get(cle)
    if (!b) { const rues = await this.autour({ la, lo }), sortie = rues.arrets(this.sens.adresse); b = { rues, sortie, montee: departAuPlusTard(this.inverse, sortie, heure * this.signe) } }
    return retenir(this.buts, cle, b)
  }
  /** Dernières montées pour chaque heure autour de `heure` : l'heure qui précède l'arrivée le matin, l'heure qui suit le départ le soir. Gardé pour les huit dernières adresses. */
  async plage({ la, lo }, heure) {
    const cle = [la, lo, heure].join(); let p = this.plages.get(cle)
    if (!p) {
      const rues = await this.autour({ la, lo }), sortie = rues.arrets(this.sens.adresse)
      const heures = Array.from({ length: PLAGE.nombre }, (_, k) => heure + PLAGE.pas * (this.signe > 0 ? k + 1 - PLAGE.nombre : k))
      p = { rues, heures, montees: heures.map(h => departAuPlusTard(this.inverse, sortie, h * this.signe)) }
    }
    return retenir(this.plages, cle, p)
  }
  /** Durées (minutes) entre un domicile (`lieu` ou `porte`) et l'adresse d'une `plage`, à chacune de ses heures : { heures, valeurs, souvent, parfois }. */
  selonHeure({ rues, heures, montees }, chez) {
    const pied = aPiedDepuis(chez, rues)
    const valeurs = heures.map((h, k) => minutes(Math.min(h * this.signe - quitter(montees[k], chez), pied)))
    return { heures, valeurs, ...resumer(valeurs) }
  }
  /** Le même résumé pour tous les lieux de `choix`, en un seul passage sur leurs accès : { souvent, parfois }, minutes par lieu, Infinity pour les autres lieux. */
  async resumes(adresse, heure, choix) {
    const { rues, heures, montees } = await this.plage(adresse, heure), { debut, arret, marche } = this.acces, K = heures.length, S = montees[0].length, pied = this.aPied(adresse, rues)
    const reste = new Float64Array(S * K), v = new Float64Array(K) // secondes entre la montée à chaque arrêt et l'heure voulue, les treize heures côte à côte
    montees.forEach((m, k) => { const h = heures[k] * this.signe; for (let s = 0; s < S; s++) reste[s * K + k] = h - m[s] })
    const r = { souvent: new Float64Array(this.lieux.L).fill(Infinity), parfois: new Float64Array(this.lieux.L).fill(Infinity) }
    for (const i of choix) {
      v.fill(pied(i))
      for (let j = debut[i]; j < debut[i + 1]; j++) for (let k = 0, o = arret[j] * K, w = marche[j]; k < K; k++) { const s = reste[o + k] + w; if (s < v[k]) v[k] = s }
      v.sort(); r.souvent[i] = minutes(v[rang(SOUVENT, K)]); r.parfois[i] = minutes(v[rang(PARFOIS, K)])
    }
    return r
  }
  /** Domicile { la, lo, arrets: [[arrêt, secondes à pied]] } : le centre du lieu `i`, ou une adresse exacte. */
  lieu(i) {
    const { debut, arret, marche } = this.acces, arrets = []
    for (let j = debut[i]; j < debut[i + 1]; j++) arrets.push([arret[j], marche[j]])
    return { la: this.lieux.la[i], lo: this.lieux.lo[i], arrets }
  }
  async porte({ la, lo }) { return { la, lo, arrets: (await this.autour({ la, lo })).arrets(this.sens.chez) } }
  /**
   * Trajet entre un domicile (`lieu` ou `porte`) et l'adresse, le moins pénible de ceux qui durent les minutes comptées par `trajets` : { depart, arrivee, minutes, etapes, marches } en secondes de la journée ; `points` d'une étape : les arrêts desservis.
   * marches : secondes à pied au début et à la fin ; etapes vides si tout se fait à pied ; null si hors d'atteinte.
   */
  async itineraire({ la, lo }, heure, chez) {
    const { signe, reseau } = this, limite = heure * signe
    const { rues, sortie, montee } = await this.but({ la, lo }, heure)
    const pied = aPiedDepuis(chez, rues)
    const depart = quitter(montee, chez)
    if (pied <= limite - depart) return pied < Infinity ? { ...signe > 0 ? { depart: heure - pied, arrivee: heure } : { depart: heure, arrivee: heure + pied }, minutes: Math.ceil(pied / 60), etapes: [], marches: [pied, 0] } : null
    if (limite - depart >= TROP_LONG) return null
    const minutes = Math.ceil((limite - depart) / 60), t = moinsPenible(this.calcul, montee, chez.arrets, sortie, limite - minutes * 60, limite)
    const { noms, routes } = reseau.meta, bout = m => reseau.arret[reseau.ps0[m] + reseau.n[m] - 1]
    const trains = t.etapes.map(e => ({ ...e, points: chemin(reseau, e) }))
    const etapes = (signe > 0 ? trains : trains.toReversed().map(e => ({ motif: e.motif, de: e.a, a: e.de, dep: -e.arr, arr: -e.dep, points: e.points.toReversed() })))
      .map(e => ({ ligne: routes[reseau.ligne[e.motif]][0], type: routes[reseau.ligne[e.motif]][1], vers: noms[bout(e.motif)], de: noms[e.de], a: noms[e.a], arrets: [e.de, e.a], points: e.points, dep: e.dep, arr: e.arr }))
    const marches = signe > 0 ? t.marches : t.marches.toReversed()
    return { depart: etapes[0].dep - marches[0], arrivee: etapes.at(-1).arr + marches[1], minutes, etapes, marches }
  }
  /** Le matin, le premier trajet à peine plus long que `t` (voir `itineraire`) où l'on change moins, à 5 min de plus au plus par changement évité : { minutes, lignes: [{ ligne, type }] }, sinon null. */
  async plusSimple({ la, lo }, heure, chez, t) {
    const n = t?.etapes.length ?? 0; if (n < 2) return null
    const { sortie, montee } = await this.but({ la, lo }, heure), { reseau } = this
    for (let d = 1; 60 * d <= CHANGEMENT * (n - 1); d++) {
      const { etapes } = moinsPenible(this.calcul, montee, chez.arrets, sortie, heure - (t.minutes + d) * 60, heure)
      if (60 * d <= CHANGEMENT * (n - etapes.length)) return { minutes: t.minutes + d, lignes: etapes.map(e => { const [ligne, type] = reseau.meta.routes[reseau.ligne[e.motif]]; return { ligne, type } }) }
    }
    return null
  }
}
/** [longitude, latitude] de chaque arrêt où passe l'étape `e`, de la montée à la descente. */
function chemin(g, { motif, de, a }) {
  const S = Array.from(g.arret.subarray(g.ps0[motif], g.ps0[motif] + g.n[motif]))
  let i = S.indexOf(de), j = S.indexOf(a, i + 1); for (let k = i + 1; k < j; k++) if (S[k] === de) i = k // une boucle repasse par la montée
  return (i < 0 || j < 0 ? [de, a] : S.slice(i, j + 1)).map(s => [g.lo[s] / 1e5, g.la[s] / 1e5])
}

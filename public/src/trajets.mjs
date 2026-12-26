// Trajets entre les lieux habités et une adresse : le matin pour y être à une heure donnée, le soir en la quittant à une heure donnée.
import { retourner } from './reseau.mjs'
import { Raptor, departAuPlusTard, moinsPenible } from './raptor.mjs'
import { departs } from './lieux.mjs'
import { ruesAutour } from './rues.mjs'
import { plan } from './marche.mjs'

export const MARCHE_MAX = 1800 // secondes à pied au plus, à chaque bout du trajet
const TROP_LONG = 6 * 3600
export const PLAGE = { pas: 300, nombre: 13 } // une heure, de 5 en 5 minutes

/** Durée habituelle (médiane) et mauvaise (9e décile : au moins neuf valeurs sur dix font aussi bien ou mieux). */
export function resumer(valeurs) {
  const v = Float64Array.from(valeurs).sort(), rang = p => v[Math.ceil(p * v.length) - 1]
  return { souvent: rang(.5), parfois: rang(.9) }
}
const quitter = (montee, { arrets }) => arrets.reduce((d, [arret, marche]) => Math.max(d, montee[arret] - marche), -Infinity)

/**
 * Le soir est le matin d'un monde où le temps va à l'envers : quitter l'adresse à 18 h y devient « y être avant -18 h ».
 * Tout se calcule donc une seule fois, sur le réseau retourné ; seul `itineraire` remet les heures et les étapes à l'endroit.
 */
export class Trajets {
  /** `reseau` : lire(...) avec ses liens à pied ; `rues` : { index, portes, ouvrir } ; `acces` et `portes` viennent du même réseau. */
  constructor({ reseau, lieux, acces, rues, soir = false }) {
    const envers = retourner(reseau)
    Object.assign(this, { reseau, lieux, acces, rues, signe: soir ? -1 : 1, calcul: soir ? envers : reseau, inverse: new Raptor(soir ? reseau : envers) })
    this.sens = soir ? { adresse: 0, chez: 1 } : { adresse: 1, chez: 0 } // 0 : on va prendre un véhicule, 1 : on en descend
    this.plages = new Map()
    this.plan = lieux.plan ??= Array.from({ length: lieux.L }, (_, i) => plan(lieux.la[i], lieux.lo[i]))
  }
  /** Minutes (arrondies au-dessus) entre l'adresse et chaque lieu, attente comprise ; Infinity si hors d'atteinte. `heure` en secondes : arrivée voulue le matin, départ le soir. */
  async trajets({ la, lo }, heure) {
    const limite = heure * this.signe, R = await ruesAutour(la, lo, MARCHE_MAX, this.rues), t = departs(this.acces, departAuPlusTard(this.inverse, R.arrets(this.sens.adresse), limite)) // rien d'asynchrone après : `inverse` est partagé
    const [x, y] = plan(la, lo), portee = MARCHE_MAX * 1.25
    return Float64Array.from(t, (d, i) => {
      const [u, v] = this.plan[i], pied = Math.abs(u - x) < portee && Math.abs(v - y) < portee ? R.vers(this.lieux.la[i], this.lieux.lo[i]) : Infinity
      const s = Math.min(limite - d, pied)
      return s < TROP_LONG ? Math.ceil(s / 60) : Infinity
    })
  }
  /** Dernières montées pour chaque heure autour de `heure` : l'heure qui précède l'arrivée le matin, l'heure qui suit le départ le soir. Gardé pour les huit dernières adresses. */
  async plage({ la, lo }, heure) {
    const cle = [la, lo, heure].join(); let p = this.plages.get(cle)
    if (!p) {
      const rues = await ruesAutour(la, lo, MARCHE_MAX, this.rues), sortie = rues.arrets(this.sens.adresse)
      const heures = Array.from({ length: PLAGE.nombre }, (_, k) => heure + PLAGE.pas * (this.signe > 0 ? k + 1 - PLAGE.nombre : k))
      p = { rues, heures, montees: heures.map(h => departAuPlusTard(this.inverse, sortie, h * this.signe)) }
    }
    this.plages.delete(cle); this.plages.set(cle, p)
    if (this.plages.size > 8) this.plages.delete(this.plages.keys().next().value)
    return p
  }
  /** Durées (minutes) entre un domicile (`lieu` ou `porte`) et l'adresse d'une `plage`, à chacune de ses heures : { heures, valeurs, souvent, parfois }. */
  selonHeure({ rues, heures, montees }, chez) {
    const pied = rues.vers(chez.la, chez.lo)
    const valeurs = heures.map((h, k) => { const s = Math.min(h * this.signe - quitter(montees[k], chez), pied); return s < TROP_LONG ? Math.ceil(s / 60) : Infinity })
    return { heures, valeurs, ...resumer(valeurs) }
  }
  /** Domicile { la, lo, arrets: [[arrêt, secondes à pied]] } : le centre du lieu `i`, ou une adresse exacte. */
  lieu(i) {
    const { debut, arret, marche } = this.acces, arrets = []
    for (let j = debut[i]; j < debut[i + 1]; j++) arrets.push([arret[j], marche[j]])
    return { la: this.lieux.la[i], lo: this.lieux.lo[i], arrets }
  }
  async porte({ la, lo }) { return { la, lo, arrets: (await ruesAutour(la, lo, MARCHE_MAX, this.rues)).arrets(this.sens.chez) } }
  /**
   * Trajet entre un domicile (`lieu` ou `porte`) et l'adresse, le moins pénible de ceux qui durent les minutes comptées par `trajets` : { depart, arrivee, minutes, etapes, marches } en secondes de la journée.
   * marches : secondes à pied au début et à la fin ; etapes vides si tout se fait à pied ; null si hors d'atteinte.
   */
  async itineraire({ la, lo }, heure, chez) {
    const { signe, reseau } = this, limite = heure * signe
    const R = await ruesAutour(la, lo, MARCHE_MAX, this.rues), sortie = R.arrets(this.sens.adresse), montee = departAuPlusTard(this.inverse, sortie, limite)
    const pied = R.vers(chez.la, chez.lo)
    const depart = quitter(montee, chez)
    if (pied <= limite - depart) return pied < Infinity ? { ...signe > 0 ? { depart: heure - pied, arrivee: heure } : { depart: heure, arrivee: heure + pied }, minutes: Math.ceil(pied / 60), etapes: [], marches: [pied, 0] } : null
    if (limite - depart >= TROP_LONG) return null
    const minutes = Math.ceil((limite - depart) / 60), t = moinsPenible(this.calcul, montee, chez.arrets, sortie, limite - minutes * 60, limite)
    const { noms, routes } = reseau.meta, bout = m => reseau.arret[reseau.ps0[m] + reseau.n[m] - 1]
    const etapes = (signe > 0 ? t.etapes : t.etapes.toReversed().map(e => ({ motif: e.motif, de: e.a, a: e.de, dep: -e.arr, arr: -e.dep })))
      .map(e => ({ ligne: routes[reseau.ligne[e.motif]][0], type: routes[reseau.ligne[e.motif]][1], vers: noms[bout(e.motif)], de: noms[e.de], a: noms[e.a], dep: e.dep, arr: e.arr }))
    const marches = signe > 0 ? t.marches : t.marches.toReversed()
    return { depart: etapes[0].dep - marches[0], arrivee: etapes.at(-1).arr + marches[1], minutes, etapes, marches }
  }
}

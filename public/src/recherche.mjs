// De deux adresses aux propositions : enchaîne marche, transports, loyers et compromis. Sans accès au réseau ni au DOM.
import { retourner } from './reseau.mjs'
import { Raptor, departAuPlusTard, remonter } from './raptor.mjs'
import { departs } from './lieux.mjs'
import { ruesAutour, tuilesAutour } from './rues.mjs'
import { PAS, plan } from './marche.mjs'
import { PAS_LOYER, choisir, extremes, front, loyer, prixMinute } from './compromis.mjs'

export const MARCHE_MAX = 1800 // secondes à pied au plus, à chaque bout du trajet
export const LOCATAIRES_MIN = 10 // ménages locataires du privé dans un carreau pour qu'il soit proposé

export class Recherche {
  /** `reseau` : lire(...) avec ses liens à pied ; `rues` : { index, portes, ouvrir }. */
  constructor({ reseau, lieux, acces, rues }) {
    Object.assign(this, { reseau, lieux, acces, rues, inverse: new Raptor(retourner(reseau)), rails: rails(reseau) })
    this.plan = Array.from({ length: lieux.L }, (_, i) => plan(lieux.la[i], lieux.lo[i]))
    this.louables = [...lieux.locataires.keys()].filter(i => lieux.locataires[i] >= LOCATAIRES_MIN)
  }
  /** L'adresse a-t-elle des rues connues à portée de marche ? Sinon, elle est hors d'Île-de-France. */
  couvre({ la, lo }) { const { index } = this.rues, connues = this.tuiles ??= new Set(index.tuiles); return tuilesAutour(...plan(la, lo), MARCHE_MAX * PAS.vitesse, index.cote).some(n => connues.has(n)) }
  /** Minutes (arrondies au-dessus, comme l'heure de départ l'est au-dessous) de chaque lieu à l'adresse, pour y être à `heure` (secondes) ; Infinity si hors d'atteinte. */
  async trajets({ la, lo }, heure) {
    const R = await ruesAutour(la, lo, MARCHE_MAX, this.rues), t = departs(this.acces, departAuPlusTard(this.inverse, R.arrets(1), heure)) // rien d'asynchrone après : `inverse` est partagé
    const [x, y] = plan(la, lo), portee = MARCHE_MAX * 1.25
    return Float64Array.from(t, (d, i) => {
      const [u, v] = this.plan[i], pied = Math.abs(u - x) < portee && Math.abs(v - y) < portee ? R.vers(this.lieux.la[i], this.lieux.lo[i]) : Infinity
      const s = Math.min(heure - d, pied)
      return s < 6 * 3600 ? Math.ceil(s / 60) : Infinity
    })
  }
  /** Loyer mensuel par commune (€, arrondi) : { detail, mois (par lieu) }. */
  loyers(surface) {
    const detail = this.lieux.communes.map(c => loyer(c, surface)), arrondi = detail.map(d => Math.round(d.mois / PAS_LOYER) * PAS_LOYER)
    return { detail, mois: Float64Array.from(this.lieux.commune, c => arrondi[c]) }
  }
  /** Compromis entre deux tableaux de trajets et le loyer, sous des plafonds facultatifs (minutes, €/mois). */
  comparer(a, b, mois, { maxA = Infinity, maxB = Infinity, budget = Infinity } = {}) {
    const ok = this.louables.filter(i => a[i] <= maxA && b[i] <= maxB && mois[i] <= budget && a[i] < Infinity && b[i] < Infinity)
    const F = front(a, b, mois, this.lieux.locataires, ok), { choix, regret } = choisir(F, p => this.lieux.commune[p.i])
    const etiquettes = F.length ? Object.fromEntries(Object.entries(extremes(F)).map(([nom, j]) => [nom, F[j].i])) : {}
    return { possibles: ok.length, front: F, regret, etiquettes, propositions: choix.sort((p, q) => p.l - q.l || (q.i === etiquettes.cher) - (p.i === etiquettes.cher)).map(p => chiffrer(F, p)) } // à loyer égal, le lieu titré « le moins cher » d'abord
  }
  /**
   * Trajet du lieu `i` à l'adresse, celui que compte `trajets` : { depart, minutes, etapes, marches } en secondes de la journée.
   * marches : secondes à pied au début et à la fin ; etapes vides si tout se fait à pied ; null si hors d'atteinte.
   */
  async itineraire({ la, lo }, heure, i) {
    const R = await ruesAutour(la, lo, MARCHE_MAX, this.rues), sortie = R.arrets(1), montee = departAuPlusTard(this.inverse, sortie, heure)
    const { debut, arret, marche } = this.acces, pied = R.vers(this.lieux.la[i], this.lieux.lo[i])
    let depart = -Infinity, s = -1, w = 0
    for (let j = debut[i]; j < debut[i + 1]; j++) { const t = montee[arret[j]] - marche[j]; if (t > depart) { depart = t; s = arret[j]; w = marche[j] } }
    if (pied <= heure - depart) return pied < Infinity ? { depart: heure - pied, minutes: Math.ceil(pied / 60), etapes: [], marches: [pied, 0] } : null
    if (heure - depart >= 6 * 3600) return null
    const { reseau } = this, { noms, routes } = reseau.meta, dernier = remonter(this.inverse, s)
    const etapes = dernier.map(e => ({ ligne: routes[reseau.ligne[e.motif]][0], type: routes[reseau.ligne[e.motif]][1], vers: noms[reseau.arret[reseau.ps0[e.motif] + reseau.n[e.motif] - 1]], de: noms[e.a], a: noms[e.de], dep: -e.arr, arr: -e.dep })).reverse()
    return { depart, minutes: Math.ceil((heure - depart) / 60), etapes, marches: [w, new Map(sortie).get(dernier[0].de)] }
  }
  /** Repère pour nommer un lieu : { nom, lignes, minutes } de la gare ou station la plus proche à pied, sinon de l'arrêt le plus proche. */
  repere(i) {
    const { debut, arret, marche } = this.acces
    let r = null
    for (let j = debut[i]; j < debut[i + 1]; j++) {
      const rail = this.rails.has(arret[j])
      if (!r || rail > r.rail || rail === r.rail && marche[j] < r.t) r = { s: arret[j], t: marche[j], rail }
    }
    return r && { nom: this.reseau.meta.noms[r.s], lignes: r.rail ? this.lignes(r.s) : [], minutes: Math.round(r.t / 60) }
  }
  /** Lignes ferrées [nom, type] qui passent aux quais de même nom que l'arrêt `s`, à moins de 500 m. */
  lignes(s) {
    const { la, lo, meta } = this.reseau, r = new Map()
    for (const [q, l] of this.rails) if (meta.noms[q] === meta.noms[s] && Math.hypot(la[q] - la[s], (lo[q] - lo[s]) * .66) < 450) for (const x of l) r.set(meta.routes[x].join(), meta.routes[x])
    return [...r.values()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr', { numeric: true }))
  }
  /** Gares et stations : [{ nom, la, lo, lignes }], une par nom et par secteur, pour saisir une adresse sans géocodeur. Les gares hors d'Île-de-France n'ont pas d'accès à pied connu : elles n'y sont pas. */
  gares() {
    const { la, lo, meta } = this.reseau, r = []
    const parNom = new Map(), ouverts = new Set([...this.rues.portes.values()].flatMap(l => l.map(p => p.arret)))
    for (const s of this.rails.keys()) {
      if (!ouverts.has(s)) continue
      const l = parNom.get(meta.noms[s]) ?? []; parNom.set(meta.noms[s], l)
      if (l.some(q => Math.hypot(la[q] - la[s], (lo[q] - lo[s]) * .66) < 450)) continue
      l.push(s); r.push({ nom: meta.noms[s], la: la[s] / 1e5, lo: lo[s] / 1e5, lignes: this.lignes(s) })
    }
    return r
  }
  /** Quand rien n'est possible : pour chaque plafond, la plus petite valeur qui suffirait sans toucher aux deux autres (null : aucune) ; `ensemble` : les trois valeurs du lieu qui dépasse le moins, en proportion. */
  debloquer(a, b, mois, { maxA = Infinity, maxB = Infinity, budget = Infinity } = {}) {
    const r = { maxA: Infinity, maxB: Infinity, budget: Infinity }
    let ensemble = null, pire = Infinity
    for (const i of this.louables) {
      if (b[i] <= maxB && mois[i] <= budget && a[i] < r.maxA && b[i] < Infinity) r.maxA = a[i]
      if (a[i] <= maxA && mois[i] <= budget && b[i] < r.maxB && a[i] < Infinity) r.maxB = b[i]
      if (a[i] <= maxA && b[i] <= maxB && a[i] < Infinity && b[i] < Infinity && mois[i] < r.budget) r.budget = mois[i]
      const e = Math.max(a[i] / maxA, b[i] / maxB, mois[i] / budget)
      if (e < pire && a[i] < Infinity && b[i] < Infinity) { pire = e; ensemble = { maxA: a[i], maxB: b[i], budget: mois[i] } }
    }
    for (const k in r) if (r[k] === Infinity) r[k] = null
    return { ...r, ensemble }
  }
}

/** Un lieu du front et le prix d'une minute de moins depuis ce lieu. */
export const chiffrer = (F, p) => ({ ...p, minuteA: prixMinute(F, p, 'a'), minuteB: prixMinute(F, p, 'b'), minuteTotal: prixMinute(F, p, 'total') })

/** Arrêt -> numéros des lignes de tram, métro et train qui s'y arrêtent. */
function rails({ P, n, arret, ps0, ligne, meta }) {
  const r = new Map()
  for (let p = 0; p < P; p++) if (meta.routes[ligne[p]][1] < 3) for (let i = ps0[p]; i < ps0[p] + n[p]; i++) {
    if (!r.has(arret[i])) r.set(arret[i], new Set())
    r.get(arret[i]).add(ligne[p])
  }
  return r
}

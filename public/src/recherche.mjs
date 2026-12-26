// De deux adresses aux propositions : enchaîne marche, transports, loyers et compromis. Sans accès au réseau ni au DOM.
import { retourner } from './reseau.mjs'
import { Raptor, departAuPlusTard, moinsPenible } from './raptor.mjs'
import { departs } from './lieux.mjs'
import { ruesAutour, tuilesAutour } from './rues.mjs'
import { PAS, plan } from './marche.mjs'
import { simple } from './adresse.mjs'
import { PAS_LOYER, battants, choisir, extremes, front, loyer, prixMinute } from './compromis.mjs'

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
    return { possibles: ok.length, lieux: ok, front: F, regret, etiquettes, propositions: choix.sort((p, q) => p.l - q.l || (q.i === etiquettes.cher) - (p.i === etiquettes.cher)).map(p => chiffrer(F, p)) } // à loyer égal, le lieu titré « le moins cher » d'abord
  }
  /** Point de départ { la, lo, arrets: [[arrêt, secondes à pied]] } : le centre du lieu `i`, ou une adresse exacte. */
  lieu(i) {
    const { debut, arret, marche } = this.acces, arrets = []
    for (let j = debut[i]; j < debut[i + 1]; j++) arrets.push([arret[j], marche[j]])
    return { la: this.lieux.la[i], lo: this.lieux.lo[i], arrets }
  }
  async porte({ la, lo }) { return { la, lo, arrets: (await ruesAutour(la, lo, MARCHE_MAX, this.rues)).arrets(0) } }
  /**
   * Trajet d'un départ (`lieu` ou `porte`) à l'adresse, le moins pénible de ceux qui durent les minutes comptées par `trajets` : { depart, minutes, etapes, marches } en secondes de la journée.
   * marches : secondes à pied au début et à la fin ; etapes vides si tout se fait à pied ; null si hors d'atteinte.
   */
  async itineraire({ la, lo }, heure, chez) {
    const R = await ruesAutour(la, lo, MARCHE_MAX, this.rues), sortie = R.arrets(1), montee = departAuPlusTard(this.inverse, sortie, heure)
    const pied = R.vers(chez.la, chez.lo)
    let depart = -Infinity
    for (const [arret, marche] of chez.arrets) depart = Math.max(depart, montee[arret] - marche)
    if (pied <= heure - depart) return pied < Infinity ? { depart: heure - pied, minutes: Math.ceil(pied / 60), etapes: [], marches: [pied, 0] } : null
    if (heure - depart >= 6 * 3600) return null
    const { reseau } = this, { noms, routes } = reseau.meta, minutes = Math.ceil((heure - depart) / 60)
    const t = moinsPenible(reseau, montee, chez.arrets, sortie, heure - minutes * 60, heure)
    const etapes = t.etapes.map(e => ({ ligne: routes[reseau.ligne[e.motif]][0], type: routes[reseau.ligne[e.motif]][1], vers: noms[reseau.arret[reseau.ps0[e.motif] + reseau.n[e.motif] - 1]], de: noms[e.de], a: noms[e.a], dep: e.dep, arr: e.arr }))
    return { depart: t.depart, minutes, etapes, marches: t.marches }
  }
  /** Numéro de la commune d'une adresse : celle que son nom indique (« …, 93100 Montreuil ») si elle a un carreau habité à moins de 1,5 km, sinon celle du carreau le plus proche ; null si personne n'habite à moins de 1,5 km. */
  commune({ la, lo, nom = '' }) {
    const { communes, commune } = this.lieux, [x, y] = plan(la, lo), fin = nom.split(',').pop(), paris = fin.match(/\b75[01](\d\d)\b/)
    const dite = c => paris ? c.code === '751' + paris[1] : simple(c.nom) === simple(fin.replace(/\d{5}/, ''))
    let r = null, d = Infinity
    this.plan.forEach(([u, v], i) => {
      const e = Math.hypot(u - x, v - y); if (e > 1500) return
      const k = dite(communes[commune[i]]) ? e : e + 1500
      if (k < d) { d = k; r = commune[i] }
    })
    return r
  }
  /**
   * Juge une annonce à l'adresse `ici` : { p: { a, b, l }, commune, estime, chez, trajets, nombre, mieux }, ou null hors de la zone couverte.
   * `prix` : loyer demandé (€/mois) ; sans lui, l'estimation de la commune. `nombre` : lieux possibles qui la battent ;
   * `mieux` : trois au plus, parmi les non battus (celui qui la bat du plus, le moins cher, le plus court), du moins cher au plus cher.
   * `recherche` : { a, b (adresses), heure, detail, lieux, front, A, B, mois }.
   */
  async evaluer({ a, b, heure, detail, lieux, front: F, A, B, mois }, ici, prix) {
    const commune = this.couvre(ici) ? this.commune(ici) : null
    if (commune === null) return null
    const chez = await this.porte(ici), trajets = [await this.itineraire(a, heure, chez), await this.itineraire(b, heure, chez)]
    const estime = Math.round(detail[commune].mois / PAS_LOYER) * PAS_LOYER, p = { a: trajets[0]?.minutes ?? Infinity, b: trajets[1]?.minutes ?? Infinity, l: prix ?? estime }
    const M = battants(F, p), min = f => M.reduce((m, q) => f(q) < f(m) ? q : m)
    const mieux = M.length ? [...new Set([M[0], min(q => q.l), min(q => q.a + q.b)])].sort((q, r) => q.l - r.l) : []
    return { p, commune, estime, chez, trajets, mieux, nombre: battants(lieux.map(i => ({ a: A[i], b: B[i], l: mois[i] })), p).length }
  }
  /** Repère pour nommer un départ (`lieu` ou `porte`) : { nom, lignes, minutes } de la gare ou station la plus proche à pied, sinon de l'arrêt le plus proche. */
  repere({ arrets }) {
    let r = null
    for (const [s, t] of arrets) {
      const rail = this.rails.has(s)
      if (!r || rail > r.rail || rail === r.rail && t < r.t) r = { s, t, rail }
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

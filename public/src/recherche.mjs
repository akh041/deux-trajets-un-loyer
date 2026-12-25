// De deux adresses aux propositions : enchaîne marche, transports, loyers et compromis. Sans accès au réseau ni au DOM.
import { retourner } from './reseau.mjs'
import { Raptor, departAuPlusTard } from './raptor.mjs'
import { departs } from './lieux.mjs'
import { ruesAutour } from './rues.mjs'
import { plan } from './marche.mjs'
import { PAS_LOYER, choisir, front, loyer, prixMinute } from './compromis.mjs'

export const MARCHE_MAX = 1800 // secondes à pied au plus, à chaque bout du trajet
export const LOCATAIRES_MIN = 10 // ménages locataires du privé dans un carreau pour qu'il soit proposé

export class Recherche {
  /** `reseau` : lire(...) avec ses liens à pied ; `rues` : { index, portes, ouvrir }. */
  constructor({ reseau, lieux, acces, rues }) {
    Object.assign(this, { lieux, acces, rues, inverse: new Raptor(retourner(reseau)) })
    this.plan = Array.from({ length: lieux.L }, (_, i) => plan(lieux.la[i], lieux.lo[i]))
    this.louables = [...lieux.locataires.keys()].filter(i => lieux.locataires[i] >= LOCATAIRES_MIN)
  }
  /** Minutes entières de chaque lieu à l'adresse, pour y être à `heure` (secondes) ; Infinity si hors d'atteinte. */
  async trajets({ la, lo }, heure) {
    const R = await ruesAutour(la, lo, MARCHE_MAX, this.rues), t = departs(this.acces, departAuPlusTard(this.inverse, R.arrets(1), heure))
    const [x, y] = plan(la, lo), portee = MARCHE_MAX * 1.25
    return Float64Array.from(t, (d, i) => {
      const [u, v] = this.plan[i], pied = Math.abs(u - x) < portee && Math.abs(v - y) < portee ? R.vers(this.lieux.la[i], this.lieux.lo[i]) : Infinity
      const s = Math.min(heure - d, pied)
      return s < 6 * 3600 ? Math.round(s / 60) : Infinity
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
    return { possibles: ok.length, front: F, regret, propositions: choix.map(p => ({ ...p, minuteA: prixMinute(F, p, 'a'), minuteB: prixMinute(F, p, 'b'), minuteTotal: prixMinute(F, p, 'total') })) }
  }
}

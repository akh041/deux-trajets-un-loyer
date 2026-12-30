// La recherche dans l'adresse de la page, après le # : rien n'en est envoyé au serveur. Tous les liens déjà partagés doivent s'ouvrir.
import { LOCATION, ecrireAnnonces, ecrireValeurs, ecrireZone, lireAnnonces, lireValeurs, lireZone } from './annonces.mjs'
import { lireAjustement } from './calage.mjs'

/** Échelle de chaque réglage. `sans` : cette valeur exacte veut dire « sans limite » ; une limite plus haute, jusqu'à `plafond`, en reste une. */
export const ECHELLES = {
  surface: { min: 20, max: 100, pas: 5, defaut: 45 }, budget: { min: 400, max: 3000, pas: 50, plafond: 6000, sans: 3000, defaut: 3000 },
  maxA: { min: 10, max: 125, pas: 5, plafond: 360, sans: 125, defaut: 125 }, maxB: { min: 10, max: 125, pas: 5, plafond: 360, sans: 125, defaut: 125 }
}
export const HEURES = [28800, 30600, 32400, 34200, 36000], SOIRS = [63000, 64800, 66600, 68400, 70200]
export const TRIS = ['moins', 'equilibre', 'pres'], ECRANS = ['ou', 'budget', 'carte']
/** Une recherche neuve : une heure de trajet au plus pour chacun. */
export const neuve = () => ({ ...lire(''), budget: 1500, maxA: 60, maxB: 60 })
export const limite = (E, c) => E[c] === ECHELLES[c].sans ? Infinity : E[c]

const lireLieu = t => { const [la, lo, ...nom] = (t ?? '').split(','); return +la > 47 && +la < 50 && +lo > 1 && +lo < 4 ? { la: +la, lo: +lo, nom: nom.join(',').slice(0, 120) || `${la}, ${lo}` } : null }
const ecrireLieu = l => `${l.la},${l.lo},${l.nom}`
/** Une valeur entre deux crans prend le plus proche ; illisible ou absente, celle par défaut. */
function cran(t, { min, max, pas, plafond = max, defaut }) {
  const x = parseFloat(t); if (!Number.isFinite(x)) return defaut
  return x > max && x <= plafond ? Math.ceil(x / pas) * pas : Math.min(max, Math.max(min, Math.round(x / pas) * pas))
}
const proche = (t, L, defaut) => { const x = parseFloat(t); return Number.isFinite(x) ? L.reduce((m, o) => Math.abs(o - x) < Math.abs(m - x) ? o : m) : defaut }

/** `refus` : les adresses demandées mais illisibles ou hors d'Île-de-France. `i` : le lieu ouvert. `ecran` : la question ouverte, ou 'carte' sur téléphone ; null pour la liste. */
export function lire(texte) {
  const p = new URLSearchParams(texte), a = lireLieu(p.get('a')), b = lireLieu(p.get('b')), v = parseInt(p.get('v'))
  return {
    a, b, refus: ['a', 'b'].filter(c => p.get(c) && !lireLieu(p.get(c))), i: v >= 0 ? v : null,
    ecran: ECRANS.find(e => e === p.get('e')) ?? null, tri: TRIS.find(t => t === p.get('tri')) ?? 'equilibre',
    surface: cran(p.get('s'), ECHELLES.surface), budget: cran(p.get('l'), ECHELLES.budget), maxA: cran(p.get('ta'), ECHELLES.maxA), maxB: cran(p.get('tb'), ECHELLES.maxB),
    location: Object.hasOwn(LOCATION, p.get('loc')) ? p.get('loc') : 'tous', calage: lireAjustement(p.get('aj')) ?? 0,
    heure: proche(p.get('h'), HEURES, 32400), retour: p.has('r'), soir: proche(p.get('r'), SOIRS, 64800), critere: ['souvent', 'parfois'].find(c => c === p.get('d')) ?? null, velo: ['a', 'b', 'ab'].find(q => q === p.get('velo')) ?? '',
    valeurs: lireValeurs(p).valeurs, annonces: lireAnnonces(p, t => lireZone(t) ?? lireLieu(t)).annonces
  }
}
/** Le lien de la recherche `E`, dans la même langue que les anciens. */
export function ecrire(E) {
  const p = new URLSearchParams()
  for (const c of ['a', 'b']) if (E[c]) p.set(c, ecrireLieu(E[c]))
  p.set('s', E.surface); if (E.location !== 'tous') p.set('loc', E.location); if (E.calage) p.set('aj', E.calage)
  p.set('l', E.budget); p.set('ta', E.maxA); p.set('tb', E.maxB); p.set('h', E.heure)
  if (E.retour) p.set('r', E.soir); if (E.critere) p.set('d', E.critere); if (E.velo) p.set('velo', E.velo)
  if (E.tri !== 'equilibre') p.set('tri', E.tri); if (E.i !== null) p.set('v', E.i); if (E.ecran) p.set('e', E.ecran)
  ecrireValeurs(p, E.valeurs); ecrireAnnonces(p, E.annonces, l => l.zone ? ecrireZone(l) : ecrireLieu(l))
  return p.toString()
}
/** Ce dont dépend le calcul, et rien d'autre : deux recherches de même clé ont les mêmes résultats. */
export const cle = E => ecrire({ ...E, tri: 'equilibre', i: null, ecran: null, velo: '', annonces: [], valeurs: lire('').valeurs })

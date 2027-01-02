// La recherche dans l'adresse de la page, après le # : rien n'en est envoyé au serveur. Tous les liens déjà partagés doivent s'ouvrir ; les réglages abandonnés (aj, d, velo, va, sa, vb, sb) y sont ignorés.
import { LOCATION, ecrireAnnonces, ecrireZone, lireAnnonces, lireZone } from './annonces.mjs'
import { ecrireAvis, lireAvis } from './avis.mjs'
import { lireEnvies } from './envies.mjs'
import { ecrireFavoris, lireFavoris } from './favoris.mjs'

/** Échelle de chaque réglage. `sans` : cette valeur exacte veut dire « sans limite » ; une limite plus haute, jusqu'à `plafond`, en reste une. */
export const ECHELLES = {
  surface: { min: 20, max: 100, pas: 5, defaut: 45 }, budget: { min: 400, max: 3000, pas: 50, plafond: 6000, sans: 3000, defaut: 3000 },
  maxA: { min: 10, max: 125, pas: 5, plafond: 360, sans: 125, defaut: 125 }, maxB: { min: 10, max: 125, pas: 5, plafond: 360, sans: 125, defaut: 125 },
  jours: { min: 1, max: 5, pas: 1, defaut: 5 }
}
export const HEURES = [28800, 30600, 32400, 34200, 36000], SOIRS = [63000, 64800, 66600, 68400, 70200]
export const TRIS = ['moins', 'equilibre', 'pres'], ECRANS = ['ou', 'budget', 'carte', 'graphique', 'annonces', 'favoris']
/** Une recherche neuve : une heure de trajet au plus pour chacun ; `seul` : pour une seule personne, un logement plus petit et moins cher. */
export const neuve = (seul = false) => ({ ...lire(seul ? 'seul=1&s=30' : ''), budget: seul ? 1000 : 1500, maxA: 60, ...!seul && { maxB: 60 } })
/** Ce qui change dans la recherche `E` quand on cherche `seul`, ou de nouveau à deux : la surface et le loyer suivent, sauf si on les avait choisis. */
export function passer(E, seul) {
  if (E.seul === seul) return {}
  const avant = neuve(E.seul), apres = neuve(seul), suit = c => E[c] === avant[c] ? apres[c] : E[c]
  return { seul, surface: suit('surface'), budget: suit('budget'), maxB: seul ? apres.maxB : E.maxA, joursB: apres.joursB }
}
/** Les jours de bureau de chacun, comme les veut classement.mjs. */
export const joursDe = E => ({ a: E.joursA, b: E.joursB })
export const limite = (E, c) => E[c] === ECHELLES[c].sans ? Infinity : E[c]

const lireLieu = t => { const [la, lo, ...nom] = (t ?? '').split(','); return +la > 47 && +la < 50 && +lo > 1 && +lo < 4 ? { la: +la, lo: +lo, nom: nom.join(',').slice(0, 120) || 'Point sur la carte' } : null }
const ecrireLieu = l => `${l.la},${l.lo},${l.nom}`
/** Une valeur entre deux crans prend le plus proche ; illisible ou absente, celle par défaut. */
function cran(t, { min, max, pas, plafond = max, defaut }) {
  const x = parseFloat(t); if (!Number.isFinite(x)) return defaut
  return x > max && x <= plafond ? Math.ceil(x / pas) * pas : Math.min(max, Math.max(min, Math.round(x / pas) * pas))
}
const proche = (t, L, defaut) => { const x = parseFloat(t); return Number.isFinite(x) ? L.reduce((m, o) => Math.abs(o - x) < Math.abs(m - x) ? o : m) : defaut }

/** `seul` : une seule personne, donc sans `b` ; un lien sans `b` qui ne le dit pas est une recherche à finir. `refus` : les adresses demandées mais illisibles ou hors d'Île-de-France. `i` : le lieu ouvert. `ecran` : la question ouverte, 'carte' ou 'graphique' sur téléphone, 'annonces' ou 'favoris' ; null pour la liste. `avis` : ce que pense des `favoris` la personne qui envoie le lien. */
export function lire(texte) {
  const p = new URLSearchParams(texte), a = lireLieu(p.get('a')), b = lireLieu(p.get('b')), v = parseInt(p.get('v')), seul = p.has('seul') && !p.get('b')
  return {
    a, b, seul, refus: ['a', 'b'].filter(c => p.get(c) && !lireLieu(p.get(c))), i: v >= 0 ? v : null,
    ecran: ECRANS.find(e => e === p.get('e')) ?? null, tri: TRIS.find(t => t === p.get('tri')) ?? 'equilibre',
    surface: cran(p.get('s'), ECHELLES.surface), budget: cran(p.get('l'), ECHELLES.budget), maxA: cran(p.get('ta'), ECHELLES.maxA), maxB: cran(p.get('tb'), ECHELLES.maxB), joursA: cran(p.get('ja'), ECHELLES.jours), joursB: seul ? 5 : cran(p.get('jb'), ECHELLES.jours),
    location: Object.hasOwn(LOCATION, p.get('loc')) ? p.get('loc') : 'tous',
    heure: proche(p.get('h'), HEURES, 32400), retour: p.has('r'), soir: proche(p.get('r'), SOIRS, 64800),
    envies: lireEnvies(p.get('env')), favoris: lireFavoris(p.get('f')), avis: lireAvis(p.get('av')), annonces: lireAnnonces(p, t => lireZone(t) ?? lireLieu(t)).annonces
  }
}
/** Le lien de la recherche `E`, dans la même langue que les anciens. */
export function ecrire(E) {
  const p = new URLSearchParams()
  for (const c of E.seul ? ['a'] : ['a', 'b']) if (E[c]) p.set(c, ecrireLieu(E[c]))
  if (E.seul) p.set('seul', 1)
  p.set('s', E.surface); if (E.location !== 'tous') p.set('loc', E.location)
  p.set('l', E.budget); p.set('ta', E.maxA); if (!E.seul) p.set('tb', E.maxB); p.set('h', E.heure)
  if (E.joursA !== 5) p.set('ja', E.joursA); if (!E.seul && E.joursB !== 5) p.set('jb', E.joursB)
  if (E.retour) p.set('r', E.soir)
  if (E.tri !== 'equilibre') p.set('tri', E.tri); if (E.envies?.length) p.set('env', E.envies.join('.')); if (E.i !== null) p.set('v', E.i); if (E.ecran) p.set('e', E.ecran)
  if (E.ecran === 'favoris' && E.favoris.length) { p.set('f', ecrireFavoris(E.favoris)); if (E.avis?.length) p.set('av', ecrireAvis(E.avis)) }
  ecrireAnnonces(p, E.annonces, l => l.zone ? ecrireZone(l) : ecrireLieu(l))
  return p.toString()
}
/** La même recherche, lue par l'autre personne : son trajet devient « vous ». */
export const retourner = E => E.seul ? E : { ...E, a: E.b, b: E.a, maxA: E.maxB, maxB: E.maxA, joursA: E.joursB, joursB: E.joursA, annonces: E.annonces.map(x => ({ ...x, avisA: x.avisB, avisB: x.avisA })) }
/** Ce dont dépend le calcul, et rien d'autre : deux recherches de même clé ont les mêmes résultats. */
export const cle = E => ecrire({ ...E, tri: 'equilibre', envies: [], i: null, ecran: null, annonces: [] })

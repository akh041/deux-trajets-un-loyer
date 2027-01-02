// Ce qu'une carte dit de plus d'un endroit : trois repères au plus, en quelques mots, chacun avec son pictogramme.
import { compte } from './quotidien.mjs'

const PRES = 10, PARC = 8 // minutes à pied au-delà desquelles on n'en parle plus sur une carte
export const BEAUCOUP = 25 // appartements reloués par mois à ce prix, d’après le recensement : ce ne sont pas des annonces en ligne ; la page du lieu dit alors « Beaucoup de choix »
const dizaine = v => new Intl.NumberFormat('fr-FR').format(Math.round(v / 10) * 10).replace(/\s/g, '\u00a0') // comme sur la page du lieu
const min = m => `${m}\u00a0min`
/** « les bords de Marne » -> ['eau', 'Bords de Marne'] ; un nom trop long pour une carte devient ce qu'il désigne. */
export function nature(nom) {
  const n = nom.replace(/^(les |le |la |l’|un |une )/, '').replace(/^./u, c => c.toUpperCase())
  const [signe, court] = /^(Bords|Canal|Lac|Étang|Île|Base de loisirs)/.test(n) ? ['eau', /loisirs/.test(n) ? 'Base de loisirs' : 'Bord de l’eau'] : /^(Bois|Forêt)/.test(n) ? ['bois', 'Forêt'] : ['parc', 'Grand parc']
  return [signe, n.length > 22 ? court : n]
}
/**
 * Les repères d'un endroit, le plus parlant d'abord : [[signe, texte]]. `autour` : voir alentours.mjs ; `voisins` : voir quotidien.mjs, ou null ; `choix` : appartements reloués par mois à ce prix ;
 * `place` : les mots qu'il reste sur la carte, un repère trop long laisse sa place au suivant ; `max` : combien de repères ; `envies` : celles que l'endroit satisfait (voir envies.mjs), dites d'abord et marquées : [signe, texte, true].
 */
export function atouts(autour, voisins, choix, place = Infinity, max = 3, envies = []) {
  const { tables = 0, proches: P = {} } = voisins ?? {}, fort = autour.find(o => o.fort && o.m <= PRES && !/^(le |un )?marché/i.test(o.nom)), [signe, nom] = fort ? nature(fort.nom) : [], L = envies.map(e => [e.signe, e.texte, true]), dits = new Set(envies.flatMap(e => [e.signe, e.texte]))
  L.push(fort ? [signe, `${nom} à ${min(fort.m)}`] : P.vert <= PARC && ['parc', `Parc à ${min(P.vert)}`])
  L.push(tables >= 10 && ['cafe', `${compte(tables)} cafés et restos`], choix >= BEAUCOUP && ['cle', `${dizaine(choix)}\u00a0logements par\u00a0mois`], P.marche <= PRES && ['marche', `Marché à ${min(P.marche)}`], P.pain <= 5 && ['pain', `Boulangerie à ${min(P.pain)}`])
  return L.filter(x => x && (x[2] || !dits.has(x[0]) && !dits.has(x[1]))).filter(([, t]) => { const n = nbMots(t); return n <= place && (place -= n, true) }).slice(0, max)
}
/** Mots lus d'un coup d'œil : « 1 020 € » ou « 25 min », tenus par une espace insécable, comptent pour un, un tiret seul pour rien. */
export const nbMots = t => t.trim().split(/[ \n]+/).filter(m => /[\p{L}\d]/u.test(m)).length

const TRAITS = {
  eau: 'M2 9c3.300-3.500 6.700-3.500 10 0s6.700 3.500 10 0M2 16c3.300-3.500 6.700-3.500 10 0s6.700 3.500 10 0',
  parc: 'M12 22V10M12 16l4-4M12 17.500a7.500 7.500 0 1 1 0-15 7.500 7.500 0 0 1 0 15z',
  bois: 'M12 2 6 10.500h3L4 18h16l-5-7.500h3zM12 18v4',
  cafe: 'M3.500 9h13v6a5 5 0 0 1-5 5h-3a5 5 0 0 1-5-5zM16.500 10.500H18a2.750 2.750 0 0 1 0 5.500h-1.700M7.500 2.500v3M12.500 2.500v3',
  cle: 'M12 16a4.500 4.500 0 1 1-9 0 4.500 4.500 0 0 1 9 0zM10.700 12.800 20.500 3M16 7.500l3.500 3.500',
  ecole: 'M3.500 21V11.500L12 6l8.500 5.500V21zM9.500 21v-5.500h5V21M12 6V1.800h5v2.700h-5',
  marche: 'M5 3.500h14L21.500 9h-19zM2.500 9a3.170 3.170 0 0 0 6.330 0 3.170 3.170 0 0 0 6.340 0 3.170 3.170 0 0 0 6.330 0M4.500 12.500v8h15v-8',
  pain: 'M4.200 19.800c-2-2-1-4 .5-5.500l9.600-9.600c1.500-1.500 3.500-2.500 5.500-.5s1 4-.5 5.500l-9.600 9.600c-1.500 1.500-3.500 2.500-5.500.5zM8 12l3 3M12 8l3 3'
}
const SVG = 'http://www.w3.org/2000/svg'
/** Le pictogramme `signe`, au trait, de la couleur du texte. */
export function picto(signe) {
  const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path')
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', TRAITS[signe]); s.append(p); return s
}

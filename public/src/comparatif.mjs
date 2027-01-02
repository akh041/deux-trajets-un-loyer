// Les favoris côte à côte : un tableau, une colonne par endroit, le meilleur de chaque ligne en gras. Chargé avec l'écran « Favoris ».
import { semaine } from './classement.mjs'
import { h, remplir } from './dom.mjs'
import { joursDe, limite } from './lien.mjs'
import { choix, environ } from './lieu.mjs'
import { compte } from './quotidien.mjs'
import { duree } from './trace.mjs'

const RANGS = ['Beaucoup de choix', 'Du choix', 'Peu de choix', 'Très peu de choix'], A_PIED = [['courses', 'Supermarché'], ['pain', 'Boulangerie'], ['vert', 'Parc ou jardin'], ['marche', 'Marché']]
/**
 * Les lignes du tableau : [{ nom, cases: [{ texte, bon }] }]. `P` : les endroits ; `voisins(i)` : ce que quotidien.mjs sait d'un carré, ou null.
 * `bon` : aucun autre ne fait mieux sur cette ligne, à la valeur affichée près ; personne ne l'est quand tous se valent.
 */
export function lignes(P, E, voisins) {
  const ensemble = E.b && E.a.la === E.b.la && E.a.lo === E.b.lo, budget = limite(E, 'budget'), V = P.map(p => voisins(p.i))
  // Chaque case : [texte, valeur], la plus petite valeur étant la meilleure ; null quand on ne sait pas.
  const ligne = (nom, L) => {
    const v = L.map(c => c[1]).filter(x => x !== null), mieux = Math.min(...v), egaux = v.every(x => x === mieux)
    return { nom, cases: L.map(([texte, x]) => ({ texte, bon: !egaux && x === mieux })) }
  }
  const temps = q => P.map(p => [duree(p[q]), p[q]]), hebdo = P.map(p => { const s = semaine(p, joursDe(E)), t = s.a + (E.seul ? 0 : s.b), d = environ(t); return [d === Infinity ? 'Aucun trajet' : duree(d), d] })
  return [
    ligne('Loyer estimé', P.map(p => [`${p.loyer.toLocaleString('fr-FR').replace(/\s/g, '\u00a0')}\u00a0€`, p.loyer])),
    ligne(ensemble ? 'Vos trajets' : 'Votre trajet', temps('a')), !E.seul && !ensemble && ligne('L’autre personne', temps('b')),
    ligne(E.seul ? 'Par semaine' : 'Par semaine, à\u00a0deux', hebdo),
    ligne('Logements', P.map(p => { const [t] = choix(p.reloues.budget, { ...E, budget, commune: p.commune }); return [t, RANGS.indexOf(t)] })),
    ...A_PIED.map(([cle, nom]) => ligne(nom, V.map(v => !v ? ['Inconnu', null] : v.proches[cle] ? [duree(v.proches[cle]), v.proches[cle]] : ['Aucun trouvé', Infinity]))),
    ligne('Cafés, restaurants', V.map(v => { if (!v) return ['Inconnu', null]; const n = compte(v.tables); return n < 5 ? ['Moins de 5', 0] : [`Au moins ${n}`, -n] }))
  ].filter(l => l && l.cases.some(c => c.texte !== 'Inconnu'))
}

// Ouvert ou fermé, c'est l'historique qui le dit : le bouton retour ferme le tableau avant de quitter les favoris.
const ouvert = () => !!history.state?.cote
let refaire = null
/** Remplit `place` du bouton, et du tableau s'il est ouvert ; rien à comparer sous deux endroits. `pret` : les endroits sont calculés ; `vignette(p)` : sa petite photo, `vers(p)` : le lien de sa page. */
export function comparer(place, P, suite) {
  const { E, voisins, vignette, vers, pret } = suite
  if (!refaire) addEventListener('popstate', () => refaire())
  refaire = () => comparer(place, P, suite)
  place.hidden = P.length < 2; if (place.hidden) return remplir(place)
  const viser = () => place.querySelector('button')?.focus({ preventScroll: true })
  const basculer = () => { if (ouvert()) { addEventListener('popstate', viser, { once: true }); return history.back() } history.pushState({ ...history.state, cote: true }, ''); refaire(); viser() }
  const bouton = h('button', { type: 'button', class: 'second', disabled: !pret, 'aria-expanded': String(ouvert()), onclick: basculer }, ouvert() ? 'Fermer la comparaison' : 'Comparer côte à côte')
  remplir(place, bouton, ouvert() && pret && h('div', { class: 'tableau', tabindex: 0, role: 'region', 'aria-label': 'Comparaison des favoris' }, h('table', { style: `--n:${P.length}` },
    h('thead', {}, h('tr', {}, h('td', {}), P.map(p => h('th', { scope: 'col' }, h('a', { href: vers(p) }, vignette(p), h('span', {}, p.commune)))))),
    h('tbody', {}, lignes(P, E, voisins).map(l => h('tr', {}, h('th', { scope: 'row' }, h('span', {}, l.nom)), l.cases.map(c => h('td', {}, c.bon ? h('b', {}, c.texte) : c.texte))))))),
  ouvert() && pret && h('p', { class: 'ailleurs' }, 'En gras, le meilleur de chaque ligne. Commerces et parcs à pied, d’après OpenStreetMap.'))
}

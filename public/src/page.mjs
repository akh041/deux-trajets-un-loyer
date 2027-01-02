// La page : six écrans, choisis par le lien. Tout changement passe par `location.hash`, donc le bouton Retour marche partout.
import { h, remplir, remplirCurseur } from './dom.mjs'
import { brancher, manque, situe } from './adresse.mjs'
import { garderSite, rafraichir } from './appareil.mjs'
import { alentours } from './alentours.mjs'
import { atouts, nbMots, picto } from './atouts.mjs'
import * as auj from './aujourdhui.mjs'
import { carnetAvis, envoyeDIci } from './avis.mjs'
import * as carnet from './carnet.mjs'
import { ENVIES, enPlus, phrase as avecQuoi, trouver } from './envies.mjs'
import * as ecart from './ecarter.mjs'
import { ECHELLES, cle, ecrire, joursDe, limite, lire, neuve, passer, retourner } from './lien.mjs'
import * as favoris from './favoris.mjs'
import { cartes, inegaux, nettes, ordre } from './classement.mjs'
import { parisien } from './compromis.mjs'
import { credits, dessin, legende, photo } from './photos.mjs'
import { raison } from './pourquoi.mjs'
import { ouChercher } from './offres.mjs'
import { quotidien } from './quotidien.mjs'
import { proposer, raccourci } from './villes.mjs'
import { demander, ebauche, preparerSoir, pret, prevenir, situer, suivi } from './moteur.mjs'
import { dessiner, duree, echelle, tracer } from './trace.mjs'

const $ = id => document.getElementById(id), ecran = nom => {
  const e = document.activeElement, tenait = e && e !== document.body; document.documentElement.dataset.ecran = nom
  if (tenait && !e.checkVisibility()) { const t = [...document.querySelectorAll('main h1')].find(t => t.checkVisibility()); if (t) { t.tabIndex = -1; t.focus({ preventScroll: true }) } } // au clavier, on repart du titre de l'écran
}
const nombre = new Intl.NumberFormat('fr-FR'), euros = v => `${nombre.format(v).replace(/\s/g, '\u00a0')}\u00a0€` // l'espace fine des milliers manque à la police
const court = l => l.nom.split(',')[0].replaceAll(' - ', '\u00a0- ') // « Massy - Palaiseau » se coupe après le tiret
/** N'y a-t-il qu'un lieu de travail, pour une personne ou pour les deux ? */
const meme = ({ a, b }) => !b || a.la === b.la && a.lo === b.lo
/** Le nom court de chaque lieu de travail. Le même pour les deux ne dirait plus rien ; deux homonymes gardent leur adresse entière. */
const nomsDe = ({ a, b }) => !b ? [court(a)] : meme({ a, b }) ? ['pour l’un', 'pour l’autre'] : court(a) === court(b) ? [a.nom, b.nom] : [court(a), court(b)]
/** Les adresses en tête de page, chaque rue avec sa commune. */
const lieuxDe = E => [...new Set([E.a, E.b].filter(Boolean).map(l => situe(l.nom).replaceAll(' - ', '\u00a0- ')))].join(' et ')

// --- État : ce que dit le lien ; à l'accueil, la dernière recherche faite sur cet appareil
const coffre = () => localStorage // le nom seul de `localStorage` peut lever une erreur
const gardee = () => { const g = carnet.lire(coffre), E = g && lire(g.lien); return E?.a && (E.b || E.seul) ? { ...E, i: null, ecran: null } : null }
const gardes = favoris.tiroir(coffre), ecartes = ecart.corbeille(coffre), avis = carnetAvis(coffre), logis = auj.logis(coffre)
const sauf = E => ecartes.pour(E).map(x => x.code).sort(), cleDe = E => [cle(E), ...sauf(E)].join() // les endroits écartés changent aussi le résultat
let E, resultat = null, donnees = null, tour = 0
const aller = (change, remplacer = false) => { const t = '#' + ecrire({ ...E, ...change }); if (t === location.hash) return afficher(); remplacer ? location.replace(t) : location.hash = t }
let complet = false // les données entières sont là
ebauche.then(d => { donnees ??= d })
pret.then(d => { donnees = d; complet = true; for (const q of ['a', 'b']) poser[q].relancer(); situer(d.gares).catch(() => {}) })

/** Le moteur ne connaît que la dernière recherche faite, de clé `connue`. */
let connue = null
const question = E => ({ a: E.a, b: E.b, heure: E.heure, retour: E.retour ? E.soir : null, surface: E.surface, location: E.location, jours: joursDe(E), limites: { budget: limite(E, 'budget'), maxA: limite(E, 'maxA'), maxB: limite(E, 'maxB'), sauf: sauf(E) } })
async function chercher(E) {
  await pret; if (E.retour) await preparerSoir()
  connue = cleDe(E)
  return demander('chercher', question(E)).catch(e => { connue = null; throw e })
}
const tracesDe = (r, plus) => demander('tracer', { lieux: r.propositions.map(p => p.i), ...plus }).then(T => new Map(r.propositions.map((p, k) => [p.i, T[k]])))
let brouillon = null // la dernière première réponse : { cle, p }
/** Sur un réseau lent, une première réponse à `E` en attendant la complète (voir ebauche.mjs) ; null s'il n'y en a pas, ou si elle ne propose rien. */
async function ebaucher(E) {
  const c = cleDe(E); if (brouillon?.cle === c) return brouillon.p
  if (!await ebauche || complet || E.retour) return null
  const p = demander('chercher', { ...question(E), ebauche: true }).then(r => r.propositions.length ? { ...r, cle: c, provisoire: true, trajets: tracesDe(r, { ebauche: true }) } : null).catch(e => { console.warn(e); return null })
  brouillon = { cle: c, p }; return p
}
/** Une question sur un lieu de la recherche `E`, refaite d'abord si une autre l'a remplacée dans le moteur. La réponse est dans une boîte : l'attendre ne retient pas la file. */
function demanderLieu(E, type, d) {
  const p = file.then(async () => { if (connue !== cleDe(E)) await chercher(E); return { reponse: demander(type, d) } })
  file = p.catch(() => {}); return p.then(x => x.reponse)
}
let comparee = null // le dernier logement actuel évalué : { cle, p }
/** Les trajets et le loyer d'aujourd'hui pour la recherche `E`, calculés comme ceux d'une annonce : { a, b, loyer }, infini sans trajet possible, null pour ce qui n'est pas dit ; null si rien ne l'est. */
function aujourdhui(E) {
  const chez = logis.lire(); if (!chez) return Promise.resolve(null)
  const c = cleDe(E) + JSON.stringify(chez); if (comparee?.cle === c) return comparee.p
  const { adresses, loyer } = auj.logements(chez, E.seul), juger = async () => {
    if (!adresses) return { a: NaN, b: NaN, loyer }
    const L = await demanderLieu(E, 'evaluer', { annonces: adresses.map(ici => ({ ici, prix: null, surface: E.surface, location: E.location })) })
    return { a: L[0]?.a ?? NaN, b: L.at(-1)?.b ?? NaN, loyer }
  }
  const p = juger().catch(e => { console.warn(e); if (comparee?.p === p) comparee = null; return null })
  comparee = { cle: c, p }; return p
}
const ouvrirLogis = async seul => (await import('./habiter.mjs')).ouvrir(logis.lire(), { seul, gares: () => donnees?.gares ?? [], noter: x => { logis.ecrire(x); montree = null; afficher() } })
/** Ce que l'endroit `p` change, en une ligne ; rien tant qu'on n'a pas dit où l'on habite, sauf sur sa page, qui le demande. */
const change = (E, p, detail) => logis.lire() && auj.ligne(aujourdhui(E).then(t => t && auj.changement(p, t, joursDe(E))), E.seul, detail) || detail && h('p', { class: 'change' }, h('button', { type: 'button', class: 'lien', onclick: () => ouvrirLogis(E.seul) }, 'Comparer à votre logement actuel'))
/** En tête de liste : la question, ou ce à quoi l'on compare. */
function habitez(E) {
  const chez = logis.lire(), bouton = (t, mots) => h('button', { type: 'button', class: 'lien', ...(mots && { 'aria-label': mots }), onclick: () => ouvrirLogis(E.seul) }, t)
  if (!chez) return h('span', {}, h('b', {}, bouton('Vous habitez où\u00a0?')))
  const { loyer } = auj.logements(chez, E.seul), ou = chez.separes && !E.seul ? 'chacun chez soi' : chez.a && situe(chez.a.nom).replaceAll(' - ', '\u00a0- '), e = h('span', {}, 'Aujourd’hui\u00a0: ', loyer !== null ? bouton(euros(loyer), ou ? `${euros(loyer)}, ${ou}` : '') : bouton(ou || 'à compléter'))
  aujourdhui(E).then(t => { if (t && (t.a === Infinity || t.b === Infinity)) e.append(', sans trajet possible') }); return e
}
/** Résultats du moteur, gardés pour les dernières recherches : revenir en arrière ne recalcule rien. */
const memoire = new Map()
let file = Promise.resolve() // une recherche à la fois, tracés compris : le moteur ne connaît que la dernière
function calculer(E) {
  const c = cleDe(E); if (memoire.has(c)) return memoire.get(c)
  const p = file.then(async () => {
    await rafraichir(); const r = await chercher(E)
    return { ...r, trajets: tracesDe(r) }
  })
  file = p.then(r => r.trajets).catch(() => {})
  memoire.set(c, p); p.catch(() => memoire.delete(c)); if (memoire.size > 12) memoire.delete(memoire.keys().next().value)
  return p
}

/** La réponse `r` à la recherche `E`, avec les endroits que ses envies font passer devant. Sans envie cochée, c'est `r` elle-même. */
async function envier(E, r) {
  if (!E.envies.length || !r.propositions.length) return r
  const [autour, voisins] = await Promise.all([alentours(), quotidien()]); if (!autour.proches || voisins.absente) return { ...r, sourde: true }
  const satisfaites = i => trouver(E.envies, autour.proches(i), voisins(i)), connus = new Set(r.propositions.map(p => p.i))
  const lieux = enPlus([...admis(E, r)].map(p => ({ ...p, n: satisfaites(p.i).length })), E.seul, joursDe(E)).filter(i => !connus.has(i))
  const plus = lieux.length ? await demanderLieu(E, 'decrire', { lieux }) : [], trajets = !lieux.length ? r.trajets : Promise.all([r.trajets, demanderLieu(E, 'tracer', { lieux })]).then(([T, U]) => new Map([...T, ...lieux.map((i, k) => [i, U[k]])]))
  trajets.catch(() => {}); return { ...r, propositions: [...r.propositions, ...plus].map(p => ({ ...p, envies: satisfaites(p.i) })), trajets }
}

// --- Accueil : où travaillez-vous ?
let attend = false // « Continuer » a été pressé pendant qu'une adresse se cherchait encore
const choisis = { a: null, b: null }
let seul = false // le choix fait en haut de l'accueil, suivi dans le lien au passage à la suite
const demandees = () => seul ? ['a'] : ['a', 'b']
let arrivee = -1e4 // passage automatique au loyer : le toucher destiné à « Continuer » ne doit pas le valider
const poser = Object.fromEntries(['a', 'b'].map(q => [q, brancher($(q), $('liste-' + q), () => donnees?.gares ?? [], (l, geste) => {
  const premier = !choisis[q], autre = q === 'a' ? 'b' : 'a'; choisis[q] = l
  if (attend) return continuer()
  // Première saisie : le choix d'une adresse mène à la suite. En corrigeant, rien ne bouge ; une précision sur l'adresse se lit avant de partir.
  if (premier && geste) {
    if (!seul && !choisis[autre]) $(autre).value || $(autre).focus()
    else if (!$(q + '-note').textContent) { arrivee = performance.now(); continuer() }
  }
})]))
function continuer() {
  const q = demandees().find(c => !choisis[c])
  if (!q) {
    const change = { a: choisis.a, b: seul ? null : choisis.b, ...passer(E, seul), i: null }
    attend = false; history.replaceState(history.state, '', '#' + ecrire({ ...E, ...change, ecran: 'ou' })) // le retour rend les adresses
    return aller({ ...change, ecran: 'budget' })
  }
  if (!$(q).value.trim()) { attend = false; manque($(q), 'Il manque cette adresse.') }
}
$('ou').addEventListener('submit', e => { e.preventDefault(); attend = true; continuer() })
for (const q of ['a', 'b']) $(q).addEventListener('input', () => { attend = false })
/** À deux ou en solo : le second champ et les textes suivent (style.css). */
function choisirQui(v) { seul = v; attend = false; document.documentElement.toggleAttribute('data-seul', v); $('a').enterKeyHint = v ? 'go' : 'next'; for (const r of $('qui').querySelectorAll('input')) r.checked = (r.value === 'solo') === v }
$('qui').addEventListener('change', e => choisirQui(e.target.value === 'solo'))
for (const b of document.querySelectorAll('.vers-ou')) b.addEventListener('click', () => { scrollTo({ top: 0, behavior: calme.matches ? 'auto' : 'smooth' }); $('a').focus({ preventScroll: true }) })
function accueil(avant) {
  // le loyer et la taille réglés juste après suivent, sauf si l'on est passé d'une recherche à deux à une recherche en solo
  if (avant === 'budget' && saisie && location.hash.length > 1 && E.seul === saisie.seul) { E = { ...E, budget: saisie.budget, surface: saisie.surface }; history.replaceState(history.state, '', '#' + ecrire(E)) }
  ecran('accueil'); choisirQui(E.seul)
  const n = gardes.tous().length, r = $('reprendre'); r.hidden = !n || !E.a || !E.b && !E.seul; r.textContent = `Mes favoris (${n})`; r.href = '#' + ecrire({ ...E, i: null, favoris: [], ecran: 'favoris' })
  for (const q of ['a', 'b']) { choisis[q] = E[q]; poser[q](E[q]?.nom ?? ''); if (E.refus.includes(q)) $(q + '-note').textContent = 'Nous n’avons pas reconnu cette adresse en Île-de-France.' }
}

// --- Budget : les villes s'allument quand le loyer y devient possible
let saisie = null, large = null, mur = [] // la recherche en cours de réglage, son résultat sans limite de loyer, les villes montrées
const TOUT = ECHELLES.budget.sans
async function budget() {
  ecran('budget'); saisie = { ...E, ecran: null }
  document.documentElement.toggleAttribute('data-seul', E.seul); remplir($('vers'), 'Près de ', lien({ ecran: 'ou' }, lieuxDe(E)))
  $('curseur').value = E.budget; for (const r of $('pieces').querySelectorAll('input')) r.checked = +r.value === E.surface
  regler(); await ouvrirMur()
}
async function ouvrirMur() {
  const moi = ++tour; large = null; compter()
  try {
    const r = await calculer({ ...saisie, budget: TOUT }), fiches = await credits; if (moi !== tour) return
    // pour chaque commune, le loyer le plus bas parmi les lieux à portée
    const S = { ...saisie, budget: TOUT }, hauts = new Map(); for (const p of admis(S, r)) hauts.set(p.code, Math.max(p.loyer, hauts.get(p.code) ?? 0))
    large = { L: communes(S, r, 'moins'), joignables: r.joignables }
    const avec = large.L.filter(c => fiches[c.code] && c.loyer <= TOUT), n = Math.min(6, avec.length)
    mur = Array.from({ length: n }, (_, k) => avec[Math.round(k * (avec.length - 1) / Math.max(1, n - 1))])
    remplir($('mur'), mur.map(c => c.e = h('div', {}, photo(c.code, '(max-width:899px) 130px, 360px', true), h('p', {}, h('span', { class: 'nom' }, c.commune), h('b', {}, hauts.get(c.code) > c.loyer && 'dès ', euros(c.loyer))))))
    regler()
  } catch (e) { if (moi === tour) { console.warn(e); $('compte').textContent = PANNE } }
}
function regler() {
  const v = saisie.budget, libre = v === TOUT, c = $('curseur')
  $('somme').textContent = libre ? 'Peu importe' : euros(v); $('charges').hidden = libre
  remplirCurseur(c); c.setAttribute('aria-valuetext', libre ? 'Peu importe' : `${v} euros`)
  for (const m of mur) m.e.classList.toggle('loin', !libre && m.loyer > v)
  compter()
}
function compter() {
  const boulots = saisie.seul ? 'votre boulot' : 'vos deux boulots', v = limite(saisie, 'budget'), n = large?.L.filter(c => c.loyer <= v).length, une = saisie.maxA === 60 && (saisie.seul || saisie.maxB === 60)
  $('compte').textContent = !large ? 'Calcul des trajets…'
    : n ? `${n} ${n > 1 ? 'endroits' : 'endroit'} ${une ? `à moins d’une heure de ${boulots}` : n > 1 ? 'possibles' : 'possible'}`
    : large.L.length ? `Rien à ce prix, il faut compter ${euros(large.L[0].loyer)} au moins` : `Aucun endroit n’est assez près de ${boulots}`
  $('combien').querySelector('.bouton').textContent = large && !n ? 'Voir comment faire' : n > 1 ? 'Voir les meilleurs' : 'Voir les endroits'
}
/** Le lien de cet écran garde le réglage en cours : le retour le rend. */
function retenirReglage() { E = { ...saisie, ecran: 'budget' }; history.replaceState(history.state, '', '#' + ecrire(E)) }
$('curseur').addEventListener('input', () => { saisie.budget = +$('curseur').value; regler() })
$('curseur').addEventListener('change', retenirReglage)
$('pieces').addEventListener('change', e => { saisie.surface = +e.target.value; retenirReglage(); ouvrirMur() })
$('combien').addEventListener('submit', e => {
  e.preventDefault(); if (performance.now() - arrivee < 700) return
  const F = { ...saisie, ecran: null, i: null }; garder(F); location.hash = ecrire(F)
})
/** Retient la recherche sur cet appareil, avec toutes les annonces déjà gardées sauf les `retirees` ; si elles n'y tiennent pas toutes, rien ne change. */
function garder(F, retirees) { const annonces = carnet.joindre(F, gardee(), retirees); if (annonces) carnet.ecrire(coffre, { lien: ecrire({ ...F, annonces, i: null, ecran: null }), quand: Date.now() }) }

// --- Liste, et sa carte : à côté sur ordinateur, à sa place sur téléphone
const ordi = matchMedia('(min-width:900px)'), calme = matchMedia('(prefers-reduced-motion:reduce)'), surListe = () => ['liste', 'carte', 'graphique'].includes(document.documentElement.dataset.ecran)
const SENS_SEUL = { equilibre: 'Loyer et trajet pris ensemble, au mieux.', pres: 'Du trajet le plus court au plus long.' }
const SENS = { moins: 'Du loyer le plus bas au plus haut.', equilibre: 'Loyer et trajets pris ensemble, au mieux.', pres: 'Des trajets les plus courts aux plus longs.' }
const PANNE = 'Les horaires et les loyers ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.'
for (const b of document.querySelectorAll('[data-tri]')) b.addEventListener('click', () => aller({ tri: b.dataset.tri }, true))
const lien = (change, texte) => h('a', { href: '#' + ecrire({ ...E, i: null, ecran: null, ...change }) }, texte)
const nue = E => ecrire({ ...E, i: null, ecran: null }) // la liste, sans dire comment on la regarde
const ville = history.length > 1 && document.referrer.startsWith(new URL('habiter/', document.baseURI).href) ? { url: document.referrer, hash: location.hash } : null // la page de ville d'où l'on ouvre un trajet
let montree = null, hauteur = 0, choisie = null, venu = false // la liste à l'écran (son lien), sa position, la carte ouverte, et si l'on vient d'elle
let suivreFavoris = null // ce que l'écran des favoris refait quand un cœur change
/** Un cœur touché : tous ceux de la même commune suivent, et le compte des onglets aussi. */
function basculer(p) {
  if (gardes.a(p.code)) gardes.retirer(p.code); else if (!gardes.ajouter([{ code: p.code, i: p.i }])) return; else if (sauf(E).includes(p.code)) { ecartes.reprendre(E, p.code); direEcart(p) }
  for (const e of document.querySelectorAll(`.coeur[data-code="${p.code}"]`)) favoris.marquer(e, gardes.a(p.code))
  if (gardes.tous().length && !gardee()) garder(E) // arrivé par un lien : l'accueil saura rouvrir ces favoris
  onglets(); direOffres(); suivreFavoris?.()
}
const coeur = (p, mots) => favoris.coeur(p, gardes.a(p.code), basculer, mots)
// --- Écarter un endroit : un bloc prend sa place dans la liste, qui ne bouge pas ; la prochaine liste se fait sans lui
const retires = new Set() // les favoris qu'écarter a retirés : annuler les rend
let premier = null // ce qu'on dit du premier endroit de la liste
/** Montre l'endroit `p`, dans la liste et sur sa page, tel qu'il est : écarté ou non. `neuf` : il vient de changer. */
function direEcart(p, neuf = true) {
  const x = ecartes.pour(E).find(x => x.code === p.code), li = [...$('cartes').children].find(li => li.dataset.code === p.code), zone = $('lieu').querySelector('.ecart')
  const change = raison => { ecartes.mettre(E, p.code, raison); direEcart(p); focaliser(raison) }, focaliser = r => (surListe() ? li : zone)?.querySelector(r ? `.raisons button:nth-child(${r})` : '.adieu, button')?.focus({ preventScroll: true })
  const annuler = () => { ecartes.reprendre(E, p.code); if (retires.delete(p.code)) basculer(p); direEcart(p); (surListe() ? li?.querySelector('.croix') : zone?.querySelector('button'))?.focus({ preventScroll: true }) }
  const c = x && ecart.resserrer(p, x.raison), [q, v] = c ? Object.entries(c)[0] : [], piste = c && [q === 'budget' ? `Chercher à ${euros(v)} au plus` : `Chercher à ${duree(v)} au plus${meme(E) ? '' : ` de ${nomsDe(E)[q === 'maxA' ? 0 : 1]}`}`, () => { garder({ ...E, ...c, i: null, ecran: null }); aller({ ...c, i: null, ecran: null }) }]
  const bloc = suite => ecart.adieu(p, x.raison, { noter: change, annuler, piste, suite })
  if (li) { li.querySelector('.adieu')?.remove(); li.classList.toggle('parti', !!x); if (x) li.append(bloc(refaire)) } else if (neuf) montree = null
  if (zone && zone.dataset.code === p.code) remplir(zone, x ? bloc() : h('button', { type: 'button', class: 'lien', onclick: () => ecarter(p) }, 'Écarter cet endroit'))
  if (zone && x && zone.dataset.code === p.code) zone.closest('details').open = true
  direEcartes(); if (neuf) direOffres(); if (!neuf || !li) return
  if (li === $('cartes').firstElementChild) x ? direSens() : direSens(...premier)
  if (vue) { const non = sauf(E); vue = { ...vue, C: vue.toutes.filter(q => !non.includes(q.code)) }; montrerPlan() } // la carte ne montre plus que les autres
}
function ecarter(p) {
  if (gardes.a(p.code)) { basculer(p); retires.add(p.code) }
  ecartes.mettre(E, p.code); direEcart(p); (surListe() ? carteDe(p.i) : $('lieu'))?.querySelector('.adieu')?.focus({ preventScroll: true })
}
/** La liste, recalculée sur place. */
function refaire() { montree = null; return liste().then(() => $('cartes').querySelector('a')?.focus({ preventScroll: true })) }
/** Sous la liste, ceux qu'on a écartés. */
function direEcartes() {
  const L = ecartes.pour(E).flatMap(x => { const c = donnees.codes.indexOf(x.code); return c < 0 ? [] : [{ ...x, commune: donnees.communes[c] }] }), ouvert = $('ecartes').querySelector('details')?.open
  remplir($('ecartes'), ecart.liste(L, x => { ecartes.reprendre(E, x.code); [...$('cartes').children].some(li => li.dataset.code === x.code) ? direEcart(x) : refaire() })); if (ouvert && L.length) $('ecartes').firstElementChild.open = true
}
/** En tête de liste, les vraies annonces : dans les favoris s'il y en a, sinon dans les premières villes de la liste. */
function direOffres() {
  const L = resultat?.vues; if (!L) return proposer($('offres'), [])
  const non = sauf(E), F = gardes.tous().flatMap(f => { const c = donnees.codes.indexOf(f.code); return c < 0 ? [] : [{ code: f.code, commune: donnees.communes[c], postal: donnees.postaux[c] }] })
  proposer($('offres'), ouChercher(F, L.filter(p => !non.includes(p.code))), { favoris: F.length > 0, surface: E.surface, budget: limite(E, 'budget'), location: E.location })
}
/** Au-dessus de la liste : pourquoi le premier endroit `p` est premier ; sans `p`, ce que veut dire l'ordre choisi. `avis` : ce qu'il faut savoir d'abord, à la place. */
function direSens(r, p, avis) {
  const sens = E.tri === 'pres' && !E.seul && inegaux(joursDe(E)) ? 'Du moins de trajet par semaine au plus.' : E.seul && SENS_SEUL[E.tri] || SENS[E.tri]
  if (!p || avis) return remplir($('sens'), avis ?? sens)
  if (p.envies) { const [gras, suite] = avecQuoi(E.envies, p); return remplir($('sens'), h('b', {}, gras), suite) }
  const phrase = raison(p.i, E.tri, [...lice(E, r)], { seul: E.seul, limite: E.budget !== TOUT, budget: limite(E, 'budget'), temps: ['maxA', 'maxB'].some(c => limite(E, c) < Infinity), ecartes: ecartes.pour(E).length > 0, jours: joursDe(E) }); if (!phrase) return remplir($('sens'), sens)
  remplir($('sens'), h('b', {}, p.commune), `\u00a0: ${phrase}`)
}
/** Tous les endroits que l'on compare au premier ; `hors` : trop loin pour les limites choisies. */
function* lice(E, r) {
  const pire = r.pire ?? r, [ma, mb] = ['maxA', 'maxB'].map(c => limite(E, c)), non = new Set(sauf(E))
  for (let k = 0; k < r.loyer.length; k++) if (r.a[k] < 65535 && r.b[k] < 65535 && !r.rares?.[k] && !non.has(donnees.codes[donnees.commune[k]])) yield { i: donnees.lieux[k], a: r.a[k], b: r.b[k], loyer: r.loyer[k], hors: pire.a[k] > ma || pire.b[k] > mb }
}
/** Envoie les endroits `P` de la recherche `E`. À deux, le lien est tourné pour l'autre personne. */
async function envoyer(E, P, change, dire) {
  const fiches = await credits, [p] = P, vers = nomsDe(E).map((nom, k) => `${duree(k ? p.b : p.a)} ${meme(E) && E.b ? nom : `vers ${nom}`}`)
  return favoris.envoyer({ text: favoris.message(P, `Environ ${euros(p.loyer)} par mois, ${vers.join(', ')}.`), url: favoris.adresse(document.baseURI, P.find(p => fiches[p.code])?.code, ecrire(retourner({ ...E, annonces: [], i: null, ecran: null, ...change }))) }, dire)
}
const carteDe = i => document.querySelector(`#cartes li[data-i="${i}"]`)
/** Passe d'un écran à l'autre, en fondu ; la photo de la carte `li`, s'il y en a une, devient celle de la page, ou l'inverse. */
function glisser(li, change) {
  const im = li?.querySelector('.im'), moi = passage
  if (!document.startViewTransition || calme.matches) return change()
  if (im) im.style.viewTransitionName = 'photo'
  const v = document.startViewTransition(() => { if (moi === passage) change() }) // parti ailleurs entre-temps : ce changement ne compte plus
  v.ready.catch(() => {}) /* un autre passage l'a interrompue */; v.finished.finally(() => { if (im) im.style.viewTransitionName = '' })
}
/** Les liens d'un écran à l'autre, en bas sur téléphone et en haut sur ordinateur. */
function onglets() {
  const n = E.annonces.length, f = gardes.tous().length, compte = (mot, n) => n ? `${mot} (${n})` : mot, ici = E.ecran === 'annonces' ? 'favoris' : E.ecran
  for (const e of document.querySelectorAll('[data-vers]')) { const v = e.dataset.vers || null; e.href = '#' + ecrire({ ...E, i: null, favoris: [], ecran: v }); if (e.closest('nav')) e.setAttribute('aria-current', (e.closest('.bas') ? ici : E.ecran) === v) }
  for (const e of document.querySelectorAll('.compte-favoris')) e.textContent = compte('Favoris', f + n)
  for (const e of document.querySelectorAll('.compte-endroits')) e.textContent = compte('Endroits', f)
  for (const e of document.querySelectorAll('.compte-annonces')) e.textContent = compte('Annonces', n)
}
/** Des jours de bureau qui ne sont pas cinq pour tous : l'ordre en dépend, on le dit en tête de liste. */
const bureau = ({ seul, joursA, joursB }) => (joursA < 5 || joursB < 5) && h('span', {}, h('button', { type: 'button', class: 'lien', onclick: () => ouvrirReglages() }, `${joursA}\u00a0jour${joursA > 1 ? 's' : ''} au bureau`), !seul && `, l’autre personne ${joursB}`)
let depliees = false // les envies, repliées tant qu'on ne les demande pas ; le bouton dit combien sont cochées
/** Les envies à cocher, sous les ordres. */
function direEnvies() {
  const e = $('envies'), neuves = !e.children.length; if (neuves) remplir(e, ENVIES.map(({ cle, signe, mot }) => h('button', { type: 'button', 'data-envie': cle, onclick: () => cocher(cle) }, picto(signe), mot)))
  for (const b of e.children) b.setAttribute('aria-pressed', E.envies.includes(b.dataset.envie))
  e.classList.toggle('ouvert', depliees); envies.setAttribute('aria-expanded', depliees); envies.textContent = E.envies.length ? `Vos envies (${E.envies.length})` : 'Vos envies'
}
function cocher(cle) {
  const envies = ENVIES.map(e => e.cle).filter(c => E.envies.includes(c) !== (c === cle)), g = gardee()
  if (g && cleDe(g) === cleDe(E)) garder({ ...E, envies }); aller({ envies }, true)
}
const envies = document.querySelector('.ouvre-envies'); envies.addEventListener('click', () => { depliees = !depliees; direEnvies() })
async function liste() {
  const moi = ++tour, moment = E, moi_ = nue(E), ou = E.ecran ?? 'liste', enListe = ou === 'liste' || ordi.matches; document.title = TITRE
  onglets()
  if (montree === moi_) {
    const revient = document.documentElement.dataset.ecran === 'lieu', li = document.querySelector(`#${enListe ? 'cartes' : 'fil'} li[data-i="${choisie}"]`)
    return glisser(revient && enListe ? li : null, () => { ecran(ou); if (enListe) scrollTo(0, voulue ?? hauteur); if (revient) li?.querySelector('a').focus({ preventScroll: true }); montrerPlan() })
  }
  const change = !surListe(); montree = null; ecran(ou); if (change) scrollTo(0, 0)
  remplir($('resume'), h('span', {}, lien({ ecran: 'ou' }, lieuxDe(E))), h('span', {}, lien({ ecran: 'budget' }, `${E.surface}\u00a0m²${E.budget === TOUT ? '' : `,\u00a0${euros(E.budget)}\u00a0au\u00a0plus`}`)), bureau(E), habitez(E)); direEnvies()
  for (const b of document.querySelectorAll('[data-tri]')) { b.setAttribute('aria-pressed', b.dataset.tri === E.tri); if (b.dataset.tri === 'equilibre') b.textContent = E.seul ? 'Loyer et trajet' : 'Loyer et trajets' }
  $('sens').classList.toggle('seul', !!E.seul); direSens()
  $('liste').classList.add('vide'); const cherchee = cleDe(E), voulues = E.envies.join(), deja = resultat?.cle === cherchee && !resultat.provisoire ? resultat : null
  if (!deja) { resultat = null; direOffres(); remplir($('cartes'), [0, 1, 2].map(() => h('li', { class: 'attente' }))); direAttente() }
  const poser = async r => {
    const fiches = await credits; if (moi !== tour) return
    const avant = resultat?.provisoire && resultat; resultat = r; $('envies').hidden = envies.hidden = !r.propositions.length; remplir($('etat')); remplir($('suite')); direEcartes(); if (!r.propositions.length) { remplir($('sens')); remplir($('cartes')); direOffres(); vue = { C: [], T: new Map(), buts: [E.a, E.b].filter(Boolean), fiches, noms: nomsDe(E) }; montrerPlan(); return rien(r) }
    const toutes = nettes(cartes(r.propositions, moment.tri, moment.seul, joursDe(moment)), moment.seul), C = toutes.length > PREMIERS + 3 && deplie !== r.cle ? toutes.slice(0, PREMIERS) : toutes, max = echelle(toutes.flatMap(p => [p.a, p.b])), noms = nomsDe(E)
    const montrer = () => { remplir($('cartes'), C.map((p, k) => carte(p, noms, fiches, k, true))); if (enListe) replacer() }
    if (deja && !change && document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      $('cartes').classList.add('trie'); const v = document.startViewTransition(montrer); v.ready.catch(() => {}) /* un autre choix l'a interrompue */; v.finished.finally(() => $('cartes').classList.remove('trie')); await v.updateCallbackDone
    } else if (!avant) montrer(); else if (JSON.stringify(avant.vues) !== JSON.stringify(C)) enPlace(montrer)
    r.vues = C; if (!r.provisoire) montree = moi_
    if (r.issues?.length) remplir($('etat'), h('p', { class: 'grand' }, r.endroits > 1 ? `${r.endroits} endroits seulement.` : 'Un seul endroit.'), pistes(r.issues))
    $('liste').classList.remove('vide'); suite(r, toutes, C.length); direOffres(); direSens(...premier = [r, C[0], r.provisoire ? 'Première réponse : quelques trajets peuvent encore raccourcir.' : r.sourde ? 'Vos envies ne se chargent pas : cet ordre n’en tient pas compte.' : null])
    performance.mark(r.provisoire ? 'provisoire' : 'complet'); if (!avant) performance.mark('resultat'); document.documentElement.dataset.duree = r.duree.toFixed(0)
    const T = await r.trajets; if (moi !== tour || resultat !== r) return
    C.forEach((p, k) => $('cartes').children[k].querySelectorAll('.bras').forEach((e, j) => dessiner(e, T.get(p.i)[j], j ? p.b : p.a, max)))
    if (r.provisoire) return
    if (enListe) replacer(); performance.mark('traces'); vue = { r, C, toutes: C, T, buts: [E.a, E.b].filter(Boolean), fiches, noms }; montrerPlan(); import('./lieu.mjs'); import('./reglages.mjs')
    const [autour, voisins] = await Promise.all([alentours(), quotidien(), aujourdhui(E)]); if (moi !== tour) return
    C.forEach((p, k) => annoncer($('cartes').children[k], p, autour(p.i), voisins(p.i))); if (enListe) replacer(true)
  }
  try {
    const complete = async () => ({ ...await envier(moment, await calculer(moment)), cle: cherchee, voulues })
    if (deja) return await poser(deja.voulues === voulues ? deja : await complete())
    const entiere = calculer(E); entiere.catch(() => {})
    const r = enListe && await ebaucher(E); if (moi !== tour) return
    if (r) { poser(r).catch(e => console.warn(e)); await entiere; if (moi !== tour) return; if (cleDe(E) !== cherchee) return liste() } // un endroit écarté entre-temps
    await entiere; if (moi === tour) await poser(await complete())
  } catch (e) {
    if (moi !== tour) return
    console.warn(e); if (resultat?.provisoire) return direSens(resultat, premier[1], 'Le calcul complet n’a pas pu se charger : quelques trajets sont peut-être plus courts qu’indiqué.')
    remplir($('cartes')); remplir($('etat'), h('p', { class: 'grand' }, PANNE))
  }
}
/** Refait les cartes sans bouger ce que l'on regarde : la carte en haut de l'écran y reste, et le clavier garde la sienne. */
function enPlace(montrer) {
  const L = () => [...$('cartes').children], haut = li => li.getBoundingClientRect().top, vue = scrollY > 0 && L().find(li => li.getBoundingClientRect().bottom > 60), y = vue && haut(vue), tenue = document.activeElement?.closest('#cartes li')?.dataset.code
  montrer(); const de = code => L().find(li => li.dataset.code === code), ici = vue && de(vue.dataset.code)
  if (ici) scrollBy({ top: haut(ici) - y, behavior: 'instant' }); if (tenue) de(tenue)?.querySelector('a').focus({ preventScroll: true })
}
const PREMIERS = 12 // cartes montrées d'abord
let deplie = null // la recherche dont on a demandé toutes les cartes
/** Combien d'endroits la liste retient, sur tous ceux qui conviennent. En solo, elle en garde qu'un autre bat (voir `premieres`) : le dire. */
function retenus(L, autres) {
  const n = L.length, battu = L.some(p => L.some(q => q.loyer < p.loyer && q.a < p.a && q.b <= p.b))
  return [autres > 0 && (n > 1 ? `Les ${n} meilleurs sur ${n + autres} possibles.` : `Le meilleur des ${n + autres} endroits possibles.`), battu && (E.seul || !E.envies.length ? 'Pour plus de choix, la liste garde aussi des endroits un peu moins bien placés pour leur prix.' : 'La liste garde aussi des endroits un peu moins bien placés pour leur prix, parce qu’ils ont ce qui compte pour vous.')].filter(Boolean).join(' ')
}
/** Sous les cartes : les autres communes de la liste, puis celles qu'un de ses lieux bat, égale ou bat presque partout (voir `nettes`). Rien n'est caché sans le dire. */
function suite(r, toutes, n) {
  const reste = toutes.length - n, vues = new Set(toutes.map(p => p.code)), L = communes(E, r, E.tri).filter(p => !vues.has(p.code)), s = L.length > 1 ? 's' : ''
  remplir($('suite'), h('p', {}, retenus(toutes, L.length)), reste > 0 && h('button', { type: 'button', class: 'bouton', onclick: () => { deplie = r.cle; montree = null; liste().then(() => $('cartes').children[n]?.querySelector('a').focus({ preventScroll: true })) } }, `Voir ${reste} autres endroits`),
    L.length > 0 && h('details', { class: 'plus' }, h('summary', {}, `${L.length} autre${s} endroit${s}, plus cher${s} ou plus loin`),
      h('ul', {}, L.map(p => h('li', {}, h('a', { href: '#' + ecrire({ ...E, i: p.i }) }, h('b', {}, p.commune), h('span', {}, `${euros(p.loyer)}, ${duree(p.a)}${E.seul ? '' : ` et ${duree(p.b)}`}`)))))))
}
/** Les communes où un lieu tient dans les limites de `E` : le meilleur de chacune selon `tri`, dans cet ordre. Celles où presque rien ne se loue ne comptent pas. */
function communes(E, r, tri) {
  const par = new Map(), avant = ordre(tri, E.seul, joursDe(E))
  for (const p of admis(E, r)) { const v = par.get(p.code); if (!v || avant(p, v) < 0) par.set(p.code, p) } // un arrondissement compte plusieurs secteurs de loyer
  return [...par.values()].sort(avant)
}
/** Tous les lieux qui tiennent dans les limites de `E`. */
function* admis(E, r) {
  const non = new Set(sauf(E)), pire = r.pire ?? r, [ma, mb] = ['maxA', 'maxB'].map(c => Math.min(limite(E, c), 65534)), budget = limite(E, 'budget')
  for (let k = 0; k < r.loyer.length; k++) {
    if (r.loyer[k] > budget || pire.a[k] > ma || pire.b[k] > mb || r.rares?.[k]) continue
    const c = donnees.commune[k], code = donnees.codes[c]; if (!non.has(code)) yield { i: donnees.lieux[k], a: r.a[k], b: r.b[k], loyer: r.loyer[k], code, commune: donnees.communes[c] }
  }
}
function direAttente() { if (surListe() && !resultat) remplir($('etat'), h('p', {}, suivi.part < 1 ? `Chargement des horaires, ${Math.round(suivi.part * 100)}\u00a0%` : 'Calcul des trajets…')) }
suivi.change = direAttente
/** Les repères d'une carte : ce qu'il y a autour, tant que la carte se lit d'un coup d'œil, 25 mots en tout sans compter les noms de lieux. */
function annoncer(li, p, autour, voisins) {
  if (li.matches('.parti')) return
  const petite = li.matches('.petite'), mots = quoi => [...li.querySelectorAll(quoi)].reduce((s, e) => s + nbMots(e.textContent), 0), dits = mots('.mot, .nom small, .loyer, .annonces, .trace b, .change p') - mots(petite ? '.long' : '.bref')
  remplir(li.querySelector('.atouts'), atouts(autour, voisins, p.reloues.budget, 25 - dits, petite && li.querySelector('div.change') ? 2 : 3, p.envies).map(([signe, texte, voulu]) => h('li', {}, picto(signe), voulu ? h('b', {}, texte) : texte)))
}
/** Les premiers endroits en grand, les suivants en petit : deux, ou trois quand la liste est assez large pour en mettre deux côte à côte. */
const etendue = matchMedia('(min-width:1200px)'), GRANDS = () => etendue.matches ? 3 : 2
etendue.addEventListener('change', () => [...$('cartes').children].forEach((li, k) => li.classList.toggle('petite', k >= GRANDS())))
const parMois = p => parisien(p.commune, E.surface) ? ' par mois, peut-être plus' : ' par mois'
/** La station, quand l'endroit montré n'est pas celui auquel on pense (voir ouvrier.mjs). */
const quartier = p => p.quartier ? [' ', h('small', {}, p.quartier)] : []
/** Lettres du nom, la station écrite deux fois plus petit : sur ordinateur, un nom long s'écrit moins gros et tient sur une ligne. */
const lettres = p => p.commune.length + (quartier(p).length && Math.ceil(p.quartier.length / 2) + 1)
const carte = (p, noms, fiches, k, enListe) => h('li', { class: enListe && k >= GRANDS() && 'petite', 'data-i': p.i, 'data-code': p.code, style: `--n:c${p.code};--lettres:${lettres(p)};--nom:${p.commune.length}` }, h('div', { class: 'carte' },
  h('div', { class: 'im' }, fiches[p.code] ? photo(p.code, enListe && k >= GRANDS() ? '140px' : '(max-width:899px) 200px, (min-width:1200px) 760px, 60vw', k < 2) : [dessin(p.code, donnees), legende()], p.mot && h('span', { class: 'mot' }, p.mot)),
  h('h2', { class: 'nom' }, h('a', { class: 'ouvre', href: '#' + ecrire({ ...E, i: p.i }) }, p.commune.replace(/^(Paris) /, '$1\u00a0'), ...quartier(p))),
  h('div', { class: 'prix-annonces' }, h('p', { class: 'loyer' }, h('b', {}, euros(p.loyer)), parisien(p.commune, E.surface) ? [h('span', { class: 'long' }, parMois(p)), ' ', h('span', { class: 'bref bloc' }, 'peut-être plus')] : [h('span', { class: 'long' }, '/mois, estimé'), h('span', { class: 'bref' }, ' par mois')]), raccourci(p, { surface: E.surface, budget: limite(E, 'budget'), location: E.location })), tracer(p, noms), change(E, p), enListe && h('ul', { class: 'atouts' })), enListe && ecart.croix(p, ecarter), coeur(p))

/** Aucun lieu ne tient dans les limites : dire laquelle desserrer, et de combien. */
function rien(r) {
  const q = r.joignables.indexOf(false)
  if (q >= 0) return remplir($('etat'), h('p', { class: 'grand' }, `Aucun trajet trouvé vers ${court([E.a, E.b][q])}.`), h('p', {}, 'Essayez la gare ou la station la plus proche.'), h('p', {}, lien({ ecran: 'ou' }, 'Changer d’adresse')))
  remplir($('etat'), h('p', { class: 'grand' }, 'Aucun endroit ne convient avec ces limites.'), r.issues.length > 0 && h('p', {}, 'Il suffirait de\u00a0:'), pistes(r.issues))
}
/** Ce qu'il suffirait d'accepter, et combien d'endroits conviendraient alors. */
function pistes(L) {
  const dire = ({ minutes, euros: e, metres }) => { const L = [minutes && [duree(minutes), ' de trajet'], e && [euros(e), ''], metres && [`${metres}\u00a0m²`, '']].filter(Boolean), mots = L.map(([v, quoi]) => v + quoi).join(' et '); return !metres ? `${mots} en plus` : L.length < 2 ? `${mots} en moins` : `${L[0].join('')} en plus, ${L[1][0]} en moins` }
  return h('ul', { class: 'pistes' }, L.map(x => h('li', {}, h('a', { href: '#' + ecrire({ ...E, i: null, ...x.change }) }, h('span', {}, dire(x)), ' ', h('b', {}, `${x.n}\u00a0endroit${x.n > 1 ? 's' : ''}`)))))
}

let remplie = null, tracee = null, graphe = null // ce que montrent les fiches à glisser, ce que montre le graphique, et lui
let vue = null, posee = null, plan = null, suivie = null, verrou = 0 // ce que la carte doit montrer, ce qu'elle montre, la carte, le lieu suivi, et jusqu'à quand le défilement ne le change pas
const couche = matchMedia('(max-width:899px) and (max-height:500px) and (orientation:landscape)') // téléphone couché : les fiches passent à gauche de la carte (style.css)
const marges = () => ordi.matches ? { top: 80, bottom: 60, left: 70, right: 70 } : couche.matches ? { top: 75, bottom: 30, left: 60, right: 60 } : { top: 70, bottom: 190, left: 45, right: 45 }
/** Dessine la carte si elle est visible et si la liste a changé. */
async function montrerPlan() {
  const v = vue, ou = document.documentElement.dataset.ecran; if (!v || !(ordi.matches ? surListe() : ['carte', 'graphique'].includes(ou))) return
  if (remplie !== v) remplirFil(v)
  for (const li of $('fil').children) li.firstElementChild.href = '#' + ecrire({ ...E, ecran: ou === 'liste' ? null : ou, i: +li.dataset.i })
  if (ordi.matches || ou === 'graphique') montrerGraphe(v)
  if (posee === v || !ordi.matches && ou !== 'carte') return
  posee = v; $('plan').classList.remove('panne')
  try {
    const { Carte } = await import('./carte.mjs'), c = await (plan ??= Carte.creer($('carte'), { auClic: i => suivre(i, true) })); if (posee !== v) return
    c.poser(v.buts, v.C, v.T); c.cadrer(marges()); c.choisir(suivie)
    document.documentElement.dataset.carte = 'prete'
  } catch (e) { console.warn(e); plan = null; $('plan').classList.add('panne') }
}
/** Les fiches à glisser du téléphone, sous la carte comme sous le graphique. */
function remplirFil(v) {
  remplie = v
  remplir($('fil'), v.C.map(p => h('li', { 'data-i': p.i }, h('a', {}, v.fiches[p.code] ? photo(p.code, '110px') : dessin(p.code, donnees),
    h('div', {}, h('h2', { class: p.commune.length > 14 ? 'nom long' : 'nom' }, p.commune.replace(/^(Paris) /, '$1\u00a0'), ...quartier(p)), h('p', {}, h('b', {}, euros(p.loyer)), parMois(p).replace(' par mois,', ',')), v.noms.map((nom, k) => h('p', { class: 'vers' }, h('b', {}, duree(k ? p.b : p.a)), ' ', nom)))))))
  $('fil').scrollTo(0, 0); if (v.C.length) suivre(v.C[0].i); else suivie = null
  for (const e of [$('cartes'), $('fil')]) for (const li of e.children) guetteurs[e.id].observe(li)
}
/** Le graphique de toute la recherche : les communes que la liste montre, et les autres en gris. */
async function montrerGraphe(v) {
  if (tracee === v) return
  tracee = v; $('liste').classList.toggle('sans-graphe', !v.C.length); if (!v.C.length) return
  const { Graphique } = await import('./graphique.mjs'); if (tracee !== v) return
  const codes = new Set(v.C.map(p => p.code)), dansListe = new Set(v.C.map(p => p.i)), ici = E
  graphe ??= new Graphique($('graphe'), { suivre: i => suivreSiListe(i), toucher: i => suivreSiListe(i, true) })
  graphe.liste = dansListe
  graphe.poser({ meilleurs: v.C, autres: communes(ici, v.r, ici.tri).filter(p => !codes.has(p.code)), J: joursDe(ici), seul: ici.seul, photo: p => v.fiches[p.code] ? photo(p.code, '60px') : null, vers: p => '#' + ecrire({ ...ici, i: p.i }), ici: aujourdhui(ici) })
  graphe.choisir(suivie); document.documentElement.dataset.graphe = 'pret'
}
/** Un point du graphique, suivi aussi par la liste et la carte s'il y est déjà montré. */
const suivreSiListe = (i, defiler) => { if (graphe.liste.has(i)) suivre(i, defiler) }
/** Montre un lieu sur la carte ; `defiler` : amène aussi sa fiche à l'écran, quand on a touché son loyer. */
function suivre(i, defiler = false) {
  suivie = i; for (const li of document.querySelectorAll('#cartes li, #fil li')) li.classList.toggle('suivie', +li.dataset.i === i)
  if (defiler) { verrou = Date.now() + 900; document.querySelector(`#${ordi.matches ? 'cartes' : 'fil'} li[data-i="${i}"]`)?.scrollIntoView({ block: ordi.matches ? 'center' : 'nearest', inline: 'center', behavior: ordi.matches && !calme.matches ? 'smooth' : 'instant' }) }
  graphe?.choisir(i); plan?.then(c => { if (suivie === i) c.choisir(i) }, () => {})
}
/** Le lieu qu'on a sous les yeux est celui que la carte montre. */
const guetter = options => new IntersectionObserver(L => { const x = L.find(x => x.isIntersecting); if (x && Date.now() > verrou && surListe()) suivre(+x.target.dataset.i) }, options)
const guetteurs = { cartes: guetter({ rootMargin: '-35% 0px -60% 0px' }), fil: guetter({ root: $('fil'), threshold: .7 }) }
$('cartes').addEventListener('pointerover', e => { const li = e.target.closest('li[data-i]'); if (li && e.pointerType === 'mouse' && ordi.matches && +li.dataset.i !== suivie) suivre(+li.dataset.i) })
for (const m of [ordi, couche]) m.addEventListener('change', () => { if (vue && posee === vue) plan?.then(c => c.cadrer(marges()), () => {}); montrerPlan() })
/** Ouvre les réglages ; `i` : le lieu où l'on revient ensuite, null pour la liste. */
const ouvrirReglages = async (i = null) => (await import('./reglages.mjs')).ouvrir(E, change => { garder({ ...E, ...change, i: null, ecran: null }); aller({ ...change, i }) })
for (const e of document.querySelectorAll('.ouvre-reglages')) e.addEventListener('click', () => ouvrirReglages())

// --- Mes annonces
const TITRE = document.title
let hautAnnonces = 0 // où l'on en était, quand on revient d'un lieu
let lisible = false // le module qui lit les textes est là ; d'ici là, on retient qu'un texte attend
const retenir = () => { if (!lisible) { $('coller').dataset.attend = ''; remplir($('lu'), h('p', {}, 'Lecture de l’annonce…')) } }
$('coller').addEventListener('submit', e => { e.preventDefault(); retenir() }); $('coller').addEventListener('paste', retenir)
async function annonces(avant) {
  const moi = ++tour, moment = E, actuel = () => moi === tour, place = $('suivies'); ecran('annonces'); onglets(); document.title = `Mes annonces, ${TITRE}`
  if (avant !== 'annonces') scrollTo(0, avant === 'lieu' ? hautAnnonces : 0)
  if (E.annonces.length && !place.querySelector('article')) remplir(place, h('li', { class: 'dits', role: 'status' }, 'Chargement des horaires…'))
  try {
    const [M, fiches] = await Promise.all([import('./mesannonces.mjs'), credits, pret]); if (!actuel()) return
    const g = gardee(), { ajoutees, annonces: tout, enTrop } = g ? carnet.manquantes(E, g) : { ajoutees: [], annonces: [], enTrop: [] }
    lisible = true; await M.montrer({ E, donnees, fiches, actuel, ailleurs: { n: ajoutees.length, tout, trop: enTrop.length }, demander: (type, d) => demanderLieu(moment, type, d), lien: change => '#' + ecrire({ ...moment, ...change }), changer: (annonces, retirees) => { garder({ ...E, annonces }, retirees); aller({ annonces }, true) } })
    if (actuel()) replacer(true)
  } catch (e) { console.warn(e); if (actuel()) { if (!lisible) remplir($('lu')); remplir(place, h('li', { class: 'dits' }, h('p', {}, PANNE))) } }
}

// --- Favoris : les miens, ou ceux d'un lien reçu
let hautFavoris = 0
async function mesFavoris(avant) {
  if (E.avis.length && !E.seul && !envoyeDIci(E, gardee())) avis.recevoir(E.avis)
  const moi = ++tour, actuel = () => moi === tour, reponse = E.avis.length > 0 && E.favoris.every(f => gardes.a(f.code)) // l'autre personne renvoie nos favoris avec son avis
  const miens = !!history.state?.miens || !E.favoris.length || reponse || favoris.memes(E.favoris, gardes.tous())
  if (miens) { E = { ...E, favoris: gardes.tous(), avis: [] }; history.replaceState({ ...history.state, miens: true }, '', '#' + ecrire(E)) } // l'adresse de la page contient toujours la sélection
  const ici = E, quoi = nue(ici) + favoris.ecrireFavoris(ici.favoris)
  ecran('favoris'); onglets(); document.title = `Favoris, ${TITRE}`
  if ($('gardes').dataset.quoi !== quoi) { remplir($('gardes')); $('gardes').dataset.quoi = quoi }
  if (avant !== 'favoris') scrollTo(0, avant === 'lieu' ? hautFavoris : 0)
  try {
    const [M, fiches] = await Promise.all([import('./mesfavoris.mjs'), credits, pret]); if (!actuel()) return
    const noms = nomsDe(ici)
    suivreFavoris = await M.montrer({ E: ici, donnees, L: ici.favoris, recus: !miens, actuel, calculer: () => calculer(ici), detailler: i => demanderLieu(ici, 'detailler', { i }), carte: (p, k) => carte(p, noms, fiches, k), vignette: p => fiches[p.code] ? photo(p.code, '200px') : dessin(p.code, donnees), vers: p => '#' + ecrire({ ...ici, ecran: null, favoris: [], avis: [], i: p.i }), tenu: gardes.a, avis: ici.seul ? null : avis,
      garderTout() { gardes.ajouter(ici.favoris); if (!gardee()) garder(ici); history.replaceState({ ...history.state, miens: true }, '', location.hash); mesFavoris('favoris') },
      envoyer(P, dire) { const dits = ici.seul ? [] : avis.miens(P); return envoyer(ici, P, P.length === 1 && !dits.length ? { i: P[0].i } : { ecran: 'favoris', favoris: P.map(({ code, i }) => ({ code, i })), avis: dits }, dire) }, liens: { liste: '#' + ecrire({ ...ici, ecran: null }), miens: '#' + ecrire({ ...ici, favoris: [] }) } })
    if (actuel()) { if (voulue === null && avant === 'lieu') scrollTo(0, hautFavoris); replacer(true) }
  } catch (e) { console.warn(e); if (actuel()) remplir($('gardes'), h('li', { class: 'dits' }, h('p', {}, PANNE))) }
}

// --- Un lieu
let fermerLieu = null, parPhoto = false // ce que la page d'un lieu doit libérer, et si l'on y vient d'une grande photo
async function lieu() {
  const moi = ++tour, moment = E, li = venu && parPhoto ? carteDe(E.i) : null, deVille = !venu && ville?.hash === location.hash, retour = h('a', { class: 'retour', href: deVille ? ville.url : '#' + ecrire({ ...E, i: null }) }, 'Retour')
  if (venu || deVille) retour.addEventListener('click', e => { e.preventDefault(); history.back() })
  if (!li) { ecran('lieu'); scrollTo(0, 0); remplir($('lieu'), h('div', { class: 'grande' }, retour), h('p', { class: 'corps', role: 'status' }, 'Calcul des trajets…')) }
  try {
    const [M, r, fiches, autour] = await Promise.all([import('./lieu.mjs'), calculer(E), credits, alentours()]); if (moi !== tour) return
    if (!donnees.lieux.includes(E.i)) return aller({ i: null }, true) // un ancien lien vers un endroit disparu des données
    const p = r.propositions.find(q => q.i === E.i), d = p ? { lieu: p, trajets: (await r.trajets).get(E.i) } : await demanderLieu(E, 'detailler', { i: E.i }); if (moi !== tour) return
    const page = M.page({ E, ...d, fiche: fiches[d.lieu.code], autour: autour(E.i), change: change(moment, d.lieu, true), donnees, retour, garder: coeur(d.lieu, true), ecart: h('div', { class: 'ecart', 'data-code': d.lieu.code }), envoyer: dire => envoyer(moment, [d.lieu], { i: moment.i }, dire), regler: () => ouvrirReglages(moment.i) })
    glisser(li, () => { ecran('lieu'); scrollTo(0, 0); remplir($('lieu'), page.contenu); replacer(true); direEcart(d.lieu, false); document.title = `${d.lieu.commune}, ${TITRE}`; $('lieu').querySelector('h1').focus({ preventScroll: true }) })
    performance.mark('lieu'); fermerLieu = page.fermer
    demanderLieu(moment, 'velo', { ici: { la: d.lieu.la, lo: d.lieu.lo }, qui: E.seul ? ['a'] : ['a', 'b'] }).then(V => { if (moi === tour && V) page.velo(V) }).catch(e => console.warn(e))
    demanderLieu(moment, 'simple', { i: moment.i }).then(L => { if (moi === tour) page.simple(L) }).catch(e => console.warn(e))
    const J = await demanderLieu(moment, 'rejouer', { lieux: [moment.i] }).catch(e => { console.warn(e); return null }); if (moi === tour) page.retards(J?.[0])
  } catch (e) { if (moi === tour) { console.warn(e); ecran('lieu'); remplir($('lieu'), h('div', { class: 'grande' }, retour), h('p', { class: 'corps', role: 'status' }, PANNE)) } }
}

// --- Revenir exactement là où l'on était, même après avoir rechargé ou quitté la page : chaque entrée de l'historique a son numéro, et sa place gardée le temps de l'onglet
history.scrollRestoration = 'manual'
let places = {}, numero = null, passage = 0; try { places = JSON.parse(sessionStorage.places ?? '{}') } catch {}
let voulue = null // la place à retrouver, tant que la page n'est pas assez remplie
function retenirPlace() { if (numero !== null) { places[numero] = [Math.round(scrollY), deplie]; try { sessionStorage.places = JSON.stringify(Object.fromEntries(Object.entries(places).slice(-50))) } catch {} } }
function replacer(fini = false) { if (voulue !== null) scrollTo({ top: voulue, behavior: 'instant' }); if (fini) voulue = null }
for (const geste of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(geste, () => { voulue = null }, { passive: true }) // on défile déjà soi-même
addEventListener('pagehide', retenirPlace)
function afficher() {
  passage++; retenirPlace(); let n = history.state?.place; if (!n) history.replaceState({ ...history.state, place: n = `n${Date.now()}-${passage}` }, '')
  voulue = n === numero ? null : places[n]?.[0] ?? null; if (numero === null) deplie = places[n]?.[1] ?? null; numero = n
  const vide = location.hash.length < 2, avant = document.documentElement.dataset.ecran, defaut = neuve(seul)
  if (montree && (avant === 'liste' || surListe() && ordi.matches)) hauteur = scrollY
  if (avant === 'annonces') hautAnnonces = scrollY
  if (avant === 'favoris') hautFavoris = scrollY
  fermerLieu?.(); fermerLieu = suivreFavoris = null
  E = vide ? gardee() ?? defaut : lire(location.hash.slice(1))
  venu = ['annonces', 'favoris'].includes(avant) && E.ecran === avant || surListe() && montree === nue(E); if (E.i !== null) { choisie = E.i; parPhoto = avant === 'liste' || surListe() && ordi.matches }
  vide || E.ecran === 'ou' || !E.a || !E.b && !E.seul ? accueil(avant) : E.ecran === 'budget' ? budget() : E.i !== null ? lieu() : E.ecran === 'annonces' ? annonces(avant) : E.ecran === 'favoris' ? mesFavoris(avant) : liste()
  if (['accueil', 'budget'].includes(document.documentElement.dataset.ecran)) { if (avant !== document.documentElement.dataset.ecran) { scrollTo(0, 0); document.title = TITRE } replacer(true) }
}
addEventListener('hashchange', afficher)
afficher()
prevenir([E.a, E.b].filter(Boolean))
pret.then(() => setTimeout(() => garderSite(() => demander('chargees')).catch(e => console.warn(e)), 3000)) // après la première liste, qui passe d'abord

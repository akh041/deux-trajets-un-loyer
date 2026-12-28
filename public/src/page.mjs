// La page : lit les réglages, interroge le calcul (ouvrier.mjs) et montre les propositions.
import { h, remplir } from './dom.mjs'
import { brancher, complet, localiser, simple } from './adresse.mjs'
import { ANNONCE, LOCATIONS, MINUTE, PARIS, PRES, arbitrer, auNiveau, departager, petite, reunis } from './compromis.mjs'
import { situer } from './floues.mjs'
import { ANNONCES_MAX, LOCATION, EPOQUES, ETATS, AVIS, vierge, sansValeurs, lirePrix, lireM2, lireNom, lireUrl, lireValeur, lireAnnonces, ecrireAnnonces, lireValeurs, ecrireValeurs, nommer, doublon, lireZone, ecrireZone, nommerZone } from './annonces.mjs'
import * as carnet from './carnet.mjs'
import { ANNONCES_MIN, caler, lireAjustement } from './calage.mjs'
import { a_, de_, jours as enJours } from './mots.mjs'
import { TOLERANCE } from './retards.mjs'
import { ACCUEILS, bienici } from './offres.mjs'
import { rayon } from './pied.mjs'

const $ = id => document.getElementById(id), SANS = { budget: 3000, maxA: 125, maxB: 125 } // cette valeur exacte, tout à droite, veut dire « sans limite » ; une limite plus haute reste une limite
const exemple = () => ({ exemple: true, annonce: vierge(), a: { nom: 'La Défense', la: 48.8919, lo: 2.2385 }, b: { nom: 'Cité Descartes, Champs-sur-Marne', la: 48.8411, lo: 2.5878 }, surface: 45, location: 'tous', calage: 0, budget: 1700, maxA: 60, maxB: 60, heure: 32400, retour: false, soir: 64800, critere: null, velo: '', autres: [], valeurs: sansValeurs() })
const nombre = new Intl.NumberFormat('fr-FR'), euros = v => nombre.format(Math.round(v)) + '\u00a0€', heure = s => `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}`

// --- Réglages et lien partageable (après le #, donc jamais envoyés au serveur)
const PLAFOND = { budget: 6000, maxA: 360, maxB: 360 } // au-delà des curseurs, un lien peut garder une limite jusqu'ici
const coffre = () => localStorage // le nom seul de `localStorage` peut lever une erreur
/** La recherche gardée dans ce navigateur, { lien, quand }, ou null. */
const gardee = () => { const g = carnet.lire(coffre); return g && lireLien(g.lien) ? g : null }
let reprise = null // la recherche gardée, quand elle s'ouvre à la place de l'exemple
if (location.hash.length < 2) { reprise = gardee(); if (reprise) history.replaceState({ suit: true }, '', '#' + reprise.lien) }
let E = lireLien() ?? exemple()
function lireLien(texte = location.hash.slice(1)) {
  const p = new URLSearchParams(texte)
  const lieu = (c, texte = p.get(c)) => { const [la, lo, ...nom] = (texte ?? '').split(','); return +la > 47 && +la < 50 && +lo > 1 && +lo < 4 ? { la: +la, lo: +lo, nom: nom.join(',').slice(0, 120) || `${la}, ${lo}` } : null }
  const refus = ['a', 'b'].filter(c => p.get(c) && !lieu(c)) // hors zone ou illisible : à dire, pas à taire
  // une valeur entre deux crans, ou hors de l'échelle, prend le cran le plus proche ; illisible ou absente, la valeur par défaut. `ajustees` : ce que le lien demandait et n'a pas eu
  const ajustees = [], noter = (c, champ, pris) => { const t = p.get(c); if (t !== null && !(t.trim() && +t === pris)) ajustees.push([champ, t.slice(0, 12)]); return pris }
  const v = (c, champ, defaut) => { const x = parseFloat(p.get(c)), { min, max, step } = $(champ); return noter(c, champ, x > max && x <= PLAFOND[champ] ? Math.ceil(x / step) * step : Number.isFinite(x) ? Math.min(+max, Math.max(+min, Math.round(x / step) * step)) : defaut) }
  const a = lieu('a'), b = lieu('b')
  const horaire = (c, champ, defaut) => { const t = parseFloat(p.get(c)); return noter(c, champ, Number.isFinite(t) ? [...$(champ).options].map(o => +o.value).reduce((m, o) => Math.abs(o - t) < Math.abs(m - t) ? o : m) : defaut) }
  const { annonces: [annonce = vierge(), ...autres], horsZone, coupees, perdus, tronque } = lireAnnonces(p, t => lireZone(t) ?? lieu('ici', t)), { valeurs, perdues } = lireValeurs(p)
  const calage = lireAjustement(p.get('aj')); if (calage === null) ajustees.push(['calage', p.get('aj').slice(0, 12)])
  if (!a && !b && !refus.length) return null
  // les liens de la page donnent toujours tout ceci : ce qui manque a été perdu en route
  const manque = [['a', 'le lieu de A'], ['b', 'le lieu de B']].filter(([c]) => !p.get(c)).map(([, n]) => n).concat(['a', 'b'].filter(c => lieu(c) && !p.get(c).split(',').slice(2).join('').trim()).map(c => `le nom du lieu de ${c.toUpperCase()}`), [['s', 'la surface'], ['l', 'le loyer maximum'], ['ta', 'le trajet maximum de A'], ['tb', 'le trajet maximum de B'], ['h', 'l’heure d’arrivée']].filter(([c]) => !p.has(c)).map(([, n]) => n))
  if (['s', 'l', 'ta', 'tb', 'h'].every(c => p.has(c)) && a?.nom !== `${a?.la}, ${a?.lo}` && b?.nom !== `${b?.la}, ${b?.lo}`) manque.length = 0 // une recherche à un seul lieu n'est pas un lien coupé
  return { a, b, refus, annonce, autres, iciRefus: horsZone > 0, manque, ajustees, coupees, perdus, tronque, valeurs, perdues, surface: v('s', 'surface', 45), location: p.get('loc') in LOCATION ? p.get('loc') : 'tous', calage: calage ?? 0, budget: v('l', 'budget', SANS.budget), maxA: v('ta', 'maxA', SANS.maxA), maxB: v('tb', 'maxB', SANS.maxB), heure: horaire('h', 'heure', 32400), retour: p.has('r'), soir: horaire('r', 'soir', 64800), critere: ['souvent', 'parfois'].find(c => c === p.get('d')) ?? null, velo: ['a', 'b', 'ab'].find(v => v === p.get('velo')) ?? '', i: p.has('v') ? +p.get('v') : null }
}
/** Toutes les annonces, celle du formulaire d'abord. */
const annonces = () => [...E.annonce.ici ? [E.annonce] : [], ...E.autres]
/** Comment dire une location, seule puis après un nom de logement. */
const LOUE = { tous: 'vide ou meublé', ...LOCATION }
const surfaceDe = x => x.m2 ?? E.surface, locationDe = x => x.location ?? E.location, noms = (L = annonces()) => nommer(L, x => x.prix ? euros(x.prix) : `${surfaceDe(x)}\u00a0m²`)
/** Les adresses à montrer sur la carte (voir `Carte.situer`) ; une annonce sans adresse n'y a pas de point. */
const adresses = () => { const N = noms(), dire = x => x.ici.zone ? null : ({ ...x.ici, nom: N.get(x), etiquette: x.prix ? euros(x.prix) : 'Annonce', ecartee: x.etat === 'ecartee' }); return [E.a, E.b, E.annonce.ici && dire(E.annonce), ...E.autres.map(dire)] }
let ecrit = -Infinity // un réglage continu ne laisse qu'une étape dans l'historique du navigateur
/** La recherche en paramètres de lien, avec la fiche du lieu `i` ouverte. */
function parametres(i = E.i) {
  const p = new URLSearchParams(), lieu = l => `${l.la},${l.lo},${l.nom}`
  if (E.a) p.set('a', lieu(E.a)); if (E.b) p.set('b', lieu(E.b))
  for (const [c, v] of [['s', E.surface], ...E.location === 'tous' ? [] : [['loc', E.location]], ...E.calage ? [['aj', E.calage]] : [], ['l', E.budget], ['ta', E.maxA], ['tb', E.maxB], ['h', E.heure], ...E.retour ? [['r', E.soir]] : [], ...E.critere ? [['d', E.critere]] : [], ...E.velo ? [['velo', E.velo]] : []]) p.set(c, v)
  if (i != null) p.set('v', i)
  ecrireValeurs(p, E.valeurs); ecrireAnnonces(p, annonces(), l => l.zone ? ecrireZone(l) : lieu(l))
  return p
}
function ecrireLien(remplacer = false) {
  const p = parametres()
  garder()
  if ((!E.exemple || E.touche) && location.hash !== '#' + p) {
    history[remplacer || performance.now() - ecrit < 1000 ? 'replaceState' : 'pushState']({ suit }, '', '#' + p); ecrit = performance.now()
  }
  return location.href.split('#')[0] + '#' + p
}

// --- Carnet : la recherche modifiée ici est gardée dans ce navigateur ; un lien reçu ne la remplace jamais sans le demander
let suit = true // cette page écrit dans le carnet ; sinon elle montre autre chose que lui
let connu = null, depart = null, ailleurs = false, dit = '' // le lien gardé que cette page connaît ; la recherche telle qu'ouverte, tant qu'elle n'a pas changé ; un autre onglet a écrit dans le carnet ; ce que compte l'avis affiché
const signature = () => parametres(null).toString()
/** À l'ouverture d'un lien : est-ce la recherche gardée ? `continuer` : on revient en arrière dans une recherche déjà suivie. */
function situerCarnet(continuer = false) {
  const g = gardee(); ailleurs = false
  if (suit && continuer && !E.exemple) { depart = null; garder(); return }
  connu = g?.lien ?? null; depart = signature(); suit = !g || carnet.memeRecherche(connu, depart); history.replaceState({ suit }, '')
}
function garder() {
  if (!suit && dit !== compte()) direCarnet()
  if (!suit || intact() || !E.a && !E.b) return
  const lien = signature(), neuf = exemple()
  if (lien === connu || depart !== null && carnet.memeRecherche(depart, lien)) return
  if (connu === null && !annonces().length && ['a', 'b'].every(q => E[q]?.la === neuf[q].la && E[q].lo === neuf[q].lo)) return // l'exemple, à peine essayé
  const g = gardee()
  if (g && g.lien !== connu) { suit = false; ailleurs = true; direCarnet(); return }
  if (carnet.ecrire(coffre, { lien, quand: Date.now() })) { connu = lien; depart = null; if (!$('carnet').contains(document.activeElement)) remplir($('carnet')) }
}
/** Va à la recherche `lien` ('' : l'exemple) comme si on venait de l'ouvrir. */
function naviguer(lien) { history.pushState({ suit: false }, '', lien ? '#' + lien : location.pathname + location.search); ouvrirLien() }
const bouton = (texte, onclick) => h('button', { type: 'button', onclick }, texte), pluriel = (n, mot) => `${n} ${n > 1 ? mot.replace(/(?= |$)/g, 's') : mot}`
const voirAnnonces = () => annonces().length > 0 && bouton(annonces().length > 1 ? `Voir les ${annonces().length} annonces` : 'Voir l’annonce', () => { $('annonce').open = true; $('annonce').querySelector('summary').focus({ preventScroll: true }); $('annonce').scrollIntoView({ behavior: 'smooth' }) })
const leJour = (mot, quand) => quand ? ` ${mot} ${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(quand)}` : ''
const intact = () => !!E.exemple && !E.touche, compte = () => [annonces().length, intact(), !!(E.a && E.b)].join()
/** En haut de la page : ce que contient le lien ouvert, et ce que devient la recherche gardée. */
function direCarnet() {
  const n = annonces().length, contient = n > 0 && h('p', {}, h('strong', {}, `${connu !== null && suit ? 'Votre recherche' : 'Ce lien'} contient ${pluriel(n, 'annonce')}${n > 1 ? ' à comparer' : ''}.`)), g = suit ? null : gardee()
  dit = compte()
  if (reprise) return remplir($('carnet'), h('p', {}, h('strong', {}, `Votre recherche${leJour('du', reprise.quand)} est reprise.`), ' Elle est gardée dans ce navigateur.'), h('div', { class: 'pistes' }, voirAnnonces(), bouton('Repartir de zéro', repartir)))
  if (!g) return remplir($('carnet'), contient, contient && h('div', { class: 'pistes' }, voirAnnonces()))
  const G = lireLien(g.lien), siens = [G.annonce, ...G.autres].filter(x => x.ici).length, lieux = ['a', 'b'].map(q => G[q]?.nom.split(',')[0]).filter(Boolean).join(' et ')
  remplir($('carnet'), !ailleurs && contient,
    h('p', {}, `${ailleurs ? 'Votre recherche gardée a changé dans un autre onglet' : 'Vous avez déjà une recherche gardée'} : ${lieux}${siens ? `, ${pluriel(siens, 'annonce')}` : ''}${g.quand ? `, modifiée${leJour('le', g.quand)}` : ''}. ${intact() ? '' : 'Ce que vous changez ici ne la touche pas.'}`),
    h('div', { class: 'pistes' }, !ailleurs && voirAnnonces(), n > 0 && G.a && G.b && E.a && E.b && bouton(`Ajouter ${n > 1 ? 'ces annonces' : 'cette annonce'} à la mienne`, () => ajouter(g, G)), bouton('Reprendre la mienne', () => naviguer(g.lien)),
      !intact() && bouton('Garder celle-ci à la place', () => remplacer(g))))
}
/** Dit ce qui vient d'être fait du carnet ; « Annuler » remet `avant` et rouvre `lien`. */
function direFait(texte, avant, lien, ...suite) {
  const annuler = bouton('Annuler', () => { carnet.ecrire(coffre, avant); naviguer(lien); $('carnet').querySelector('button')?.focus() })
  remplir($('carnet'), h('p', {}, texte), ...suite, h('div', { class: 'pistes' }, annonces().length > 0 && voirAnnonces(), annuler)); annuler.focus()
}
const refuse = () => remplir($('carnet'), h('p', {}, 'Ce navigateur refuse d’enregistrer : rien n’a été changé. Copiez le lien pour garder cette recherche.'))
function remplacer(g) {
  valider(); const lien = signature()
  if (!carnet.ecrire(coffre, { lien, quand: Date.now() })) return refuse()
  naviguer(lien); direFait('C’est maintenant cette recherche qui est gardée.', g, lien)
}
function repartir() {
  const g = gardee(); if (!carnet.ecrire(coffre, null)) return refuse()
  naviguer(''); direFait('Recherche effacée de ce navigateur.', g, g?.lien ?? '')
}
/** Réunit les annonces affichées et la recherche gardée `g`, lue dans `G`. */
function ajouter(g, G) {
  valider(); const ici = signature(), vue = X => ({ a: X.a, b: X.b, surface: X.surface, location: X.location, annonces: [X.annonce, ...X.autres].filter(x => x.ici), valeurs: X.valeurs }), r = carnet.reunir(vue(G), vue(E))
  const [annonce = vierge(), ...autres] = r.annonces, avant = E
  E = { ...G, annonce, autres, valeurs: r.valeurs }; const lien = signature(), N = noms()
  if (!carnet.ecrire(coffre, { lien, quand: Date.now() })) { E = avant; return refuse() }
  const dire = { adresse: ['adresse'], m2: ['surface', v => `${v}\u00a0m²`], prix: ['loyer', euros], pieces: ['pièces'], epoque: ['époque de l’immeuble', v => EPOQUES[v]], location: ['location', v => LOCATION[v]], nom: ['nom'], url: ['lien web', v => new URL(v).hostname], etat: ['état', v => ETATS[v]], avisA: ['avis de A', v => AVIS[v]], avisB: ['avis de B', v => AVIS[v]], minuteA: ['une minute pour A', eurosFins], minuteB: ['une minute pour B', eurosFins], m2A: ['un m² pour A', eurosFins], m2B: ['un m² pour B', eurosFins] }
  const L = r.differences.map(({ x, champ, garde, recu }) => { const [mot, ecrire = v => v] = dire[champ], [u, v] = [ecrire(garde), ecrire(recu)]; return h('li', {}, `${x ? `«\u00a0${N.get(x)}\u00a0», ` : ''}${mot} : ${u === v ? 'deux adresses différentes, la vôtre reste' : `${u}, et non ${v}`}`) })
  naviguer(lien)
  const n = r.ajoutees.length, c = r.completees.length
  direFait(n || c ? `${enumerer([n && `${pluriel(n, 'annonce')} ajoutée${n > 1 ? 's' : ''}`, c && `${pluriel(c, 'annonce')} complétée${c > 1 ? 's' : ''}`].filter(Boolean))} dans votre recherche. Vos adresses de travail et vos réglages n’ont pas changé.` : 'Votre recherche avait déjà toutes ces annonces.', g, ici,
    r.enTrop.length > 0 && h('p', {}, h('strong', {}, `Faute de place, ${ANNONCES_MAX} au plus, non ajoutée${r.enTrop.length > 1 ? 's' : ''} : `), `${enumerer([...nommer(r.enTrop, x => `${x.m2 ?? E.surface}\u00a0m²`).values()].map(t => `«\u00a0${t}\u00a0»`))}.`),
    L.length > 0 && h('details', {}, h('summary', {}, `${pluriel(L.length, 'différence')} : votre version est gardée`), h('ul', {}, L)))
}
const eurosFins = v => `${nombre.format(v)}\u00a0€`

// --- Dialogue avec le calcul : pendant un calcul, seule la dernière demande attend
const ouvrier = new Worker(new URL('./ouvrier.mjs', import.meta.url), { type: 'module' }), attentes = new Map()
let tri = 'meilleur' // ordre de la liste : du meilleur compromis (voir `visiter`), du moins cher, ou du plus de logements par mois
let numero = 0, donnees = null, enPanne = false, relu = true, carte = null, resultat = null, detail = null, mode = 'total', occupe = false, encore = false
const demander = (type, d) => new Promise((ok, non) => { attentes.set(++numero, { ok, non }); ouvrier.postMessage({ type, id: numero, ...d }) })
ouvrier.onerror = () => panne('Ce navigateur ne sait pas lancer le calcul. Mettez-le à jour, ou essayez Firefox, Chrome, Edge ou Safari récents.')
ouvrier.onmessage = ({ data }) => {
  if (data.type === 'reponse') { const p = attentes.get(data.id); attentes.delete(data.id); data.erreur ? p.non(new Error(data.erreur)) : p.ok(data.r) }
  else if (data.type === 'progres' && data.soir) { direSoir(`Chargement des horaires du soir : ${Math.round(data.part * 100)} %.`); if (data.part === 1) chargerCarte() }
  else if (data.type === 'progres') { if (data.part === 1 && !E.retour) chargerCarte(); if (!donnees && !enPanne) $('etat').textContent = `Chargement des horaires et des loyers… ${Math.round(data.part * 100)} %` }
  else if (data.type === 'panne') { console.warn(data.message); panne('Les horaires et les loyers n’ont pas pu être chargés. Vérifiez votre connexion.', () => location.reload()) }
  else if (data.type === 'pret') { donnees = data; donnees.rang = new Map([...data.lieux].map((i, k) => [i, k])); sources(); chercher(true); if ($('coller').value) lireColle() }
}
/** `garde` : le lieu à visiter d'abord reste affiché, pour ne pas interrompre la frappe dans ses champs. */
const vider = garde => { if (!garde) $('premier').hidden = true; $('vers-lieux').hidden = $('lecture').hidden = true; for (const id of ['propositions', 'ailleurs', 'autres', 'rares']) remplir($(id)) }
/** Message d'échec ; rien d'une recherche précédente ne reste affiché dessous. */
function panne(texte, reessayer) {
  chargerCarte(); enPanne = true; resultat = detail = null; juger(); carte?.effacer(); $('legende').hidden = true; vider()
  remplir($('etat'), h('p', { class: 'alerte' }, texte), reessayer ? h('div', { class: 'pistes' }, h('button', { type: 'button', onclick: reessayer }, 'Réessayer')) : '')
}

// --- Retour du soir : chargé à la première demande, sans bloquer la page
let soir = 'absent' // puis 'attendu', puis 'pret'
const VOLUME = '1,5 Mo à télécharger'
/** Sous les réglages, et à la place des résultats s'il n'y en a pas encore. */
function direSoir(texte) { if (!E.retour) texte = ''; remplir($('retour-etat'), texte && resultat ? texte + ' En attendant, les résultats ne comptent que l’aller.' : texte); if (texte && !resultat && !enPanne) $('etat').textContent = texte }
async function preparerSoir() {
  direSoir('Chargement des horaires du soir…')
  if (soir !== 'absent') return
  soir = 'attendu'
  try { await demander('soir', {}); soir = 'pret'; remplir($('retour-etat')); if (E.retour) chercher(!resultat) }
  catch (e) {
    console.warn(e); soir = 'absent'; if (!E.retour) return
    E.retour = false; afficherRetour(); chercher()
    remplir($('retour-etat'), 'Les horaires du soir n’ont pas pu être chargés : le retour n’est pas compté. ', h('button', { type: 'button', class: 'texte', onclick: () => compterRetour(true) }, 'Réessayer'))
  }
}
function afficherRetour() { $('retour').checked = E.retour; $('soir').value = E.soir; $('soir').disabled = !E.retour; remplir($('retour-etat')); $('retour-volume').textContent = soir === 'absent' && !E.retour ? VOLUME : '' }
function compterRetour(oui) { E.retour = oui; E.touche = true; afficherRetour(); chercher() }

const limite = c => E[c] === SANS[c] ? Infinity : E[c]
/** Premier cran d'un réglage qui accepte `x`, sans jamais tomber sur « sans limite ». */
const cran = (c, x) => { const pas = +$(c).step, v = Math.ceil(x / pas) * pas; return v === SANS[c] ? v + pas : v }
async function chercher(cadrer = false) {
  resumer(); if (!donnees) return
  if (occupe) { encore = { cadrer: cadrer || encore?.cadrer }; return }
  if (!E.a || !E.b) {
    chargerCarte(); resultat = detail = null; juger(); carte?.effacer(); $('legende').hidden = true; vider(); carte?.situer(adresses())
    const q = ['a', 'b'].find(c => !E[c]), dit = E.refus?.includes(q)
    remplir($('etat'), h('p', dit ? { class: 'alerte' } : {}, dit ? `Le lien place le travail de ${q.toUpperCase()} hors d’Île-de-France, ou à un endroit illisible. Indiquez une adresse en Île-de-France.` : `Indiquez aussi où ${q.toUpperCase()} travaille.`)); return
  }
  if (E.retour && soir !== 'pret') { preparerSoir(); if (!resultat) return } // un lien qui compte le retour attend ; sinon l'aller seul reste affiché
  occupe = true; const minute = minutes()
  carte?.situer(adresses())
  try {
    resultat = Object.assign(await demander('chercher', { a: E.a, b: E.b, heure: E.heure, retour: E.retour && soir === 'pret' ? E.soir : null, critere: E.critere, surface: E.surface, location: E.location, ajustement: 1 + E.calage / 100, limites: { budget: limite('budget'), maxA: limite('maxA'), maxB: limite('maxB') }, minute }), { rejoues: new Map(), minute })
    detail = null; enPanne = false
    if (!resultat.possibles) E.i = null // aucune fiche à montrer sous « aucun lieu ne tient »
    if (E.i != null && !(resultat.a[donnees.rang.get(E.i)] < 65535 && resultat.b[donnees.rang.get(E.i)] < 65535)) E.i = null
    ecrireLien(relu); relu = false; montrer(); dessiner(cadrer); juger(); chargerCarte()
    document.documentElement.dataset.duree = resultat.duree.toFixed(0); performance.mark('resultat')
    if (E.i != null) await ouvrir(E.i, false)
  } catch (e) { console.warn(e); panne('Les rues autour de ces adresses n’ont pas pu être chargées. Vérifiez votre connexion.', () => chercher(true)) }
  finir()
}

/** Une minute vaut autre chose : le choix et l'ordre des lieux changent, pas les trajets, ni les annonces jugées. */
async function classer() {
  if (!resultat || occupe) return chercher()
  occupe = true; const minute = minutes()
  try { Object.assign(resultat, await demander('classer', { minute }), { minute }); montrer(); dessiner(false); if (E.i != null) await ouvrir(E.i, false) } catch (e) { console.warn(e); encore ||= {} }
  finir()
}
/** Une recherche demandée pendant le calcul part maintenant. */
function finir() { occupe = false; if (encore) { const { cadrer } = encore; encore = false; chercher(cadrer) } }

// --- Calage des loyers sur les annonces collées (voir calage.mjs)
const enPc = v => `${Math.abs(v)}\u00a0%`, deplacer = v => v > 0 ? 'relev' : 'baiss'
function ajusterLoyers(v) { E.calage = v; E.touche = true; return chercher() }
/** Tant qu'un ajustement est en place, il se voit et s'annule au-dessus des lieux. */
const bandeau = () => E.calage !== 0 && h('div', { class: 'ajuste' }, h('p', {}, h('strong', {}, `Loyers estimés ${deplacer(E.calage)}és de ${enPc(E.calage)}`), ' d’après des annonces collées.'),
  bouton('Annuler', async () => { await ajusterLoyers(0); $('etat').tabIndex = -1; $('etat').focus({ preventScroll: true }) }))
/** Sous le tableau : ce que les annonces `L`, jugées par `r`, disent de nos loyers, et l'ajustement qu'on peut en tirer. */
function direCalage({ L, r }) {
  const X = L.flatMap((x, k) => x.prix && x.m2 && r[k]?.residu && !r[k].probleme && !doublon(x, L.slice(0, k), surfaceDe) ? [r[k].residu] : []), c = caler(X), garde = corpsCalage.contains(document.activeElement)
  const v = c?.ajustement, n = c?.nombre, sens = c?.ecart > 0 ? 'au-dessus' : 'en dessous', faire = v => `${v > 0 ? 'Relever' : 'Baisser'} nos loyers de ${enPc(v)}`, annuler = () => E.calage !== 0 && bouton('Annuler l’ajustement', () => ajusterLoyers(0))
  remplir(titreCalage, !c || Math.abs(c.ecart) < 1 ? 'Nos loyers face à vos annonces' : h('span', {}, `Vos annonces : ${enPc(c.ecart)} ${c.ecart > 0 ? 'au-dessus de' : 'sous'} nos loyers`, v !== 0 && !E.calage && [' ', h('i', {}, 'ajuster')]))
  remplir(corpsCalage, ...!c ? [h('p', {}, `Nos estimations sont-elles trop basses, ou trop hautes ? Pour le dire, il faut au moins ${ANNONCES_MIN} annonces différentes avec leur loyer et leur surface${X.length >= ANNONCES_MIN ? ', et pas trop loin de nos estimations' : ` : vous en avez ${X.length || 'zéro'}`}.`), E.calage !== 0 && h('div', { class: 'pistes' }, annuler())] : [
    h('p', {}, h('strong', {}, Math.abs(c.ecart) < 1 ? `Vos ${n} annonces sont au niveau de nos estimations.` : `Vos ${n} annonces sont en moyenne ${enPc(c.ecart)} ${sens} de nos estimations${E.calage ? ' de départ' : ''}.`),
      E.calage && v === E.calage ? ` Tous nos loyers sont ${deplacer(v)}és de ${enPc(v)}.` : E.calage ? ` Tous nos loyers sont ${deplacer(E.calage)}és de ${enPc(E.calage)} ; avec les annonces actuelles, ${v ? `nous proposons ${v > 0 ? '+' : '−'}${enPc(v)}` : 'nous ne proposons plus d’ajustement'}.`
        : v ? ` Nous proposons de ${v > 0 ? 'relever' : 'baisser'} tous nos loyers de ${enPc(v)} seulement : ${n} annonces ne disent pas tout de la région, et l’on colle surtout celles qui plaisent.` : ' L’écart est trop faible ou trop incertain pour corriger nos estimations.'),
    c.exclues > 0 && h('p', { class: 'note' }, `${c.exclues > 1 ? `${c.exclues} annonces, très loin de nos estimations, ne comptent pas : vérifiez leur surface et leurs charges` : 'Une annonce, très loin de nos estimations, ne compte pas : vérifiez sa surface et ses charges'}.`),
    (v || E.calage) !== 0 && h('div', { class: 'pistes' }, v !== 0 && v !== E.calage && bouton(E.calage ? `Passer à ${v > 0 ? '+' : '−'}${enPc(v)}` : faire(v), () => ajusterLoyers(v)), annuler()),
    v !== 0 && !E.calage && h('p', { class: 'note' }, 'La liste, la carte et les verdicts suivront. Vous pourrez annuler. '), h('p', { class: 'note' }, h('a', { href: 'methode.html#calage' }, 'Comment c’est calculé'))])
  if (garde) (corpsCalage.querySelector('button') ?? titreCalage).focus()
}

// --- Propositions
const lettre = q => h('span', { class: 'lettre ' + q }, q.toUpperCase())
const ordre = () => ({ meilleur: 'du meilleur compromis au moins bon', loyer: 'du moins cher au plus cher', chances: 'de celui où il se loue le plus à celui où il se loue le moins' })[tri]
const choixTri = () => h('div', { class: 'tri', role: 'group', 'aria-label': 'Ordre de la liste' }, [['meilleur', 'Meilleur choix'], ['loyer', 'Moins cher'], ['chances', 'Plus de logements']].map(([cle, dit]) => h('button', { type: 'button', 'aria-pressed': String(tri === cle), onclick: () => trier(cle) }, dit)))
/** Range la liste autrement : les numéros suivent, sur la carte aussi ; la fiche ouverte le reste. */
async function trier(cle) {
  tri = cle; montrer(); dessiner(false); $('etat').querySelector('.tri [aria-pressed=true]').focus({ preventScroll: true })
  if (E.i != null) await ouvrir(E.i, false)
}
/** Ce que vaut une minute pour A et pour B dans la liste : leur réponse, sinon notre réglage de départ. */
const minutes = () => ({ a: E.valeurs.a.minute ?? MINUTE, b: E.valeurs.b.minute ?? MINUTE })
/** Loyer et trajets réunis d'un lieu, en € par mois, aux valeurs de la liste affichée. */
const ensembleCoute = ({ a, b, loyer: l }) => reunis({ a, b, l }, resultat.minute)
/** Le lieu à visiter d'abord, le suivant, et ce qui changerait ce choix ; les champs, eux, restent en place. */
function direPremier() {
  const V = resultat.visite, montre = resultat.propositions.length > 1; $('premier').hidden = !montre; if (!montre) return
  const { premier: p, second: s, ecart, risque: r, seuils: { deux, a, b } } = V, lien = m => aller(m, situe(m))
  // au dixième d'euro si le seuil est tout près de la valeur : arrondi à l'euro, il se confondrait avec elle
  const prix = (v, x) => `${decimal.format(Math.abs(v - x) < 1 ? Math.round(10 * v) / 10 : Math.round(v))}\u00a0€`, nomme = m => m.commune === p.commune ? `un autre endroit ${de_(m.commune)}` : m.commune
  const { minute: m } = resultat, dessous = q => q.avant, dessus = q => q.a <= 200 && q.apres // 200 € : la plus grande valeur acceptée
  const bascule = (q, x) => [dessous(q) && `moins de ${prix(q.de, x)} (${nomme(q.avant)})`, dessus(q) && `plus de ${prix(q.a, x)} (${nomme(q.apres)})`].filter(Boolean).join(' ou ')
  const tournants = deux ? [] : [['A', bascule(a, m.a)], ['B', bascule(b, m.b)]].filter(([, t]) => t)
  remplir($('premier-choix'), h('h2', { id: 'premier-titre' }, 'À visiter d’abord : ', aller(p, tri === 'meilleur' ? p.commune : situe(p))),
    h('p', {}, `${ensemble() ? `${duree(p.a)} chacun` : `${duree(p.a)} pour A, ${duree(p.b)} pour B`}, ${euros(p.loyer)} par mois.`, s && [' ', ecart < .5 ? h('strong', {}, 'À égalité avec ') : ecart < serre() && h('strong', {}, 'Choix serré : '), lien(s), ecart < .5 ? ' : visitez les deux.' : ` suit à ${euros(ecart)} par mois, ${ecart < serre() ? 'moins que la précision de nos estimations. Visitez les deux.' : 'loyer et trajets réunis.'}`]),
    r && h('p', { class: 'risque' }, h('strong', {}, 'Peut-être hors budget'), ` : à Paris, les loyers dépassent peut-être les nôtres de ${ECART_PARIS}, soit ici jusqu’à ${euros(r.loyer)}. `,
      r.sur ? ['Plus sûr : ', lien(r.sur), `, ${euros(r.sur.loyer)}, ${ensemble() ? duree(r.sur.a) : `A ${duree(r.sur.a)}, B ${duree(r.sur.b)}`}.`] : 'Tous les lieux dans vos limites sont dans ce cas.'))
  remplir($('premier-seuils'), !s ? '' : tournants.length ? `Un autre lieu passerait devant si la minute de ${tournants.map(([q, t]) => `${q} valait ${t}`).join(', ou celle de ')}.`
    : !deux || !dessous(deux) && !dessus(deux) ? `Ce lieu reste en tête à tout prix de la minute${deux ? ', le même pour A et pour B' : ''}.`
      : `${[dessous(deux) && `sous ${prix(deux.de, m.a)}`, dessus(deux) && `au-dessus de ${prix(deux.a, m.a)}`].filter(Boolean).map((t, k) => `${k ? t : t[0].toUpperCase() + t.slice(1)}, ${k ? '' : 'ce serait '}${nomme(k || !dessous(deux) ? deux.apres : deux.avant)}`).join(' ; ')}.`)
  const muets = ['a', 'b'].filter(q => E.valeurs[q].minute === null), regle = `${MINUTE}\u00a0€`
  remplir($('premier-note'), muets.length > 1 ? `${regle} : notre réglage de départ, pas votre avis.` : muets.length ? `Pour ${muets[0].toUpperCase()}, ${regle} : notre réglage de départ, pas son avis.` : '')
}
/** Un écart plus petit ne départage pas deux lieux : 5 min d'erreur sur un trajet, ou l'imprécision des loyers estimés, suffirait à l'inverser. */
const serre = () => Math.max(PRES.euros, erreur(resultat.minute))
const erreur = ({ a, b }) => PRES.minutes * (ensemble() ? a + b : Math.max(a, b))
function montrer() {
  const premier = resultat.visite?.premier.i, avant = { meilleur: (p, q) => (q.i === premier) - (p.i === premier) || ensembleCoute(p) - ensembleCoute(q), chances: (p, q) => q.reloues.budget - p.reloues.budget, loyer: () => 0 }[tri]
  resultat.propositions.sort((p, q) => avant(p, q) || p.loyer - q.loyer || p.a - q.a || p.b - q.b)
  const { propositions: P, possibles, nonBattus, aussi, etiquettes, couverts, joignables, debloquer: D, retour, critere } = resultat, etat = $('etat')
  if (!possibles) {
    const loin = joignables.findIndex(x => !x)
    const pistes = loin >= 0 ? [] : [
      D.budget !== null && ['budget', v => `un loyer jusqu’à ${euros(v)}`], D.maxA !== null && ['maxA', v => `${retour ? 'des trajets' : 'un trajet'} de ${v} min pour A`], D.maxB !== null && ['maxB', v => `${retour ? 'des trajets' : 'un trajet'} de ${v} min pour B`]
    ].filter(Boolean)
    const tout = !pistes.length && D.ensemble && ['budget', 'maxA', 'maxB'].filter(c => D.ensemble[c] > limite(c)).map(c => [c, cran(c, D.ensemble[c])])
    const dehors = loin >= 0 && !couverts[loin], seuls = loin < 0 && !pistes.length && !D.ensemble
    remplir(etat, h('h2', {}, dehors ? `Le travail de ${'AB'[loin]} est hors de la zone couverte` : loin >= 0 ? `Aucun ${retour ? 'aller-retour' : 'trajet'} trouvé vers le travail de ${'AB'[loin]}` : seuls ? 'Aucun lieu ne dessert les deux adresses' : 'Aucun lieu ne tient dans ces limites'),
      h('p', {}, dehors ? 'Le site ne connaît les rues que d’Île-de-France : il ne peut pas compter la marche jusqu’à cette adresse.' : loin >= 0 ? 'Aucun arrêt n’est à moins de 30 minutes à pied de cette adresse, ou aucune ligne n’y ' + (retour ? 'mène et n’en revient à ces heures.' : 'arrive à temps.') : seuls ? `Chacune est joignable, mais aucun lieu habité ne permet d’arriver aux deux avant ${heure(E.heure)}${retour ? ` et d’en revenir en partant à ${heure(retour)}` : ''}, même sans limite de loyer ni de trajet.`: tout ? 'Il faudrait accepter à la fois :' : pistes.length > 1 ? 'Un seul de ces changements suffirait :' : 'Il suffirait d’accepter :'),
      h('div', { class: 'pistes' }, pistes.map(([c, dire]) => { const v = cran(c, D[c]); return h('button', { type: 'button', onclick: () => regler({ [c]: v }) }, dire(v)) }),
        loin < 0 && tout && h('button', { type: 'button', onclick: () => regler(Object.fromEntries(tout)) }, enumerer(tout.map(([c, v]) => c === 'budget' ? euros(v) : `${v} min pour ${c.at(-1)}`)))))
    if (E.calage) etat.append(bandeau())
    vider(); versLieux('Aucun lieu : voir quoi changer'); return
  }
  remplir(etat, h('h2', {}, P.length > 1 ? `${P.length} lieux à comparer` : possibles > 1 ? 'Un lieu se détache' : 'Un seul lieu possible'),
    h('p', {}, E.exemple && h('strong', { class: 'essai' }, 'Adresses d’exemple : mettez les vôtres. '), nonBattus > P.length ? `Choisis parmi ${nombre.format(possibles)} dans vos limites.` : possibles === 1 ? 'Aucun autre ne tient dans vos limites.' : `${nombre.format(possibles)} lieux tiennent dans vos limites`, possibles > 1 && nonBattus <= P.length && (nonBattus === 1 ? '. Aucun ne fait mieux que celui-ci, ni sur le loyer ni sur les trajets.'
      : nonBattus === possibles && nonBattus === P.length ? `. Les voici, ${ordre()}.`
        : `, ${P.length} méritent d’être comparés. Les voici, ${ordre()}.`), ` Loyers estimés, ${ANNONCE.date}, ${E.location === 'tous' ? '' : 'logement '}${LOUE[E.location]}. ${retour ? 'Durées : moyenne de l’aller et du retour, attente et avance comprises.' : `Durées jusqu’à ${heure(E.heure).replaceAll(' ', '\u00a0')}, avance comprise.`}`),
    P[0].offres.rare && h('p', { class: 'exemple' }, `Dans vos limites, il n’y a que des communes où presque rien ne se loue à cette taille : moins d’une annonce par mois. Élargissez-les pour en voir d’autres.`),
    P[0].extrapole && h('p', { class: 'exemple' }, `Loyers moins sûrs à ${E.surface}\u00a0m² : l’ANIL n’étudie que 37 et 72\u00a0m².`),
    bandeau(), P.length > 2 && choixTri())
  const partage = P.find(p => p.i === etiquettes.long), titres = new Map() // extrêmes cherchés parmi tous les lieux possibles
  if (P.length > 2) for (const [i, t] of [[etiquettes.cher, 'Le moins cher'], [etiquettes.total, 'Le moins de trajet'], [etiquettes.long, `${Math.max(partage.a, partage.b)}\u00a0min au plus chacun`]].slice(0, ensemble() ? 2 : 3)) titres.set(i, [...(titres.get(i) ?? []), t])
  if (P.length > 2 && tri !== 'meilleur') titres.set(premier, ['À visiter d’abord', ...titres.get(premier) ?? []])
  const max = Math.max(...P.map(p => Math.max(p.a, p.b)))
  vider(true); direPremier(); expliquer(resultat); versLieux(P.length > 1 ? `Voir les ${P.length} lieux, dès ${euros(Math.min(...P.map(p => p.loyer)))}` : 'Voir le lieu')
  if (nonBattus > P.length) $('autres').append(h('button', { type: 'button', class: 'plus', onclick: montrerAutres }, `Voir aussi ${nonBattus - P.length > 1 ? `les ${nonBattus - P.length} autres lieux restants` : 'l’autre lieu restant'}`))
  if (aussi) $('rares').append(h('button', { type: 'button', class: 'plus', onclick: montrerRares }, `Voir aussi ${aussi > 1 ? `${aussi} lieux` : 'un lieu'} où presque rien ne se loue`))
  remplir($('propositions'), ...P.map((p, n) => fiche(p, n + 1, max, titres.get(p.i) ?? [])))
  rejouer(P.map(p => p.i))
}
/** Ce qu'il faut savoir pour lire les fiches, replié au-dessus d'elles : [terme, explication]. */
function expliquer({ propositions: P, nonBattus, ecartes, retour, critere }) {
  const L = [
    nonBattus > 1 && ['Lieux écartés', `un autre fait au moins aussi bien sur le loyer et les deux trajets, et mieux sur l’un des trois.${nonBattus > P.length ? ` Parmi les ${nombre.format(nonBattus)} restants, nous en montrons ${P.length} pour des priorités différentes ; les autres sont en bas de la liste.` : ''}`],
    ['Durée', `de porte à porte, du départ de chez soi jusqu’à ${heure(E.heure)} : si le train arrive en avance, l’attente compte.${retour ? ` Le soir, de ${heure(retour)} à l’arrivée chez soi. Vos durées maximales valent pour l’aller et pour le retour.` : ''}`],
    critere && [`Durée ${DITE[critere]}`, `${critere === 'souvent' ? 'une fois sur deux au moins, selon l’heure, le trajet ne dure pas plus' : 'neuf fois sur dix au moins, selon l’heure, le trajet ne dure pas plus'}. Vos durées maximales, la carte et le prix des minutes portent sur elle.`],
    ['Fourchette', `8 annonces sur 10 devraient s’y trouver.${limite('budget') < Infinity ? ' Nous gardons les lieux où votre loyer maximum couvre le loyer estimé, soit environ une annonce sur deux.' : ''}`],
    ['Par mois, pour vous', `les appartements d’au moins ${E.surface}\u00a0m²${E.location === 'tous' ? '' : ` ${LOUE[E.location]}s`}${limite('budget') < Infinity ? `, à ${euros(limite('budget'))} ou moins,` : ''} qui se relouent chaque mois dans toute la commune (à Paris, l’arrondissement). Estimé d’après le recensement (Insee) et nos loyers : un ordre de grandeur, pas les annonces du jour. D’autres que vous les cherchent.`],
    ['Presque rien à louer', `moins d’une annonce par mois dans toute la commune, d’après les annonces de logements vides comptées par l’ANIL de 2019 à septembre 2025 : ${ecartes ? `${ecartes > 1 ? `${nombre.format(ecartes)} lieux de vos limites sont` : 'un lieu de vos limites est'} dans ce cas, à part en bas de la liste et sans couleur sur la carte` : 'ces lieux passent à part, en bas de la liste'}.`],
    ['Mauvais jour', `neuf jours sur dix, le trajet ne dure pas plus, retards compris. D’après 60 vrais jours de 2025 rejoués ; seuls les retards des RER et des Transilien sont connus. Rien n’est écrit sur la fiche fermée jusqu’à ${TOLERANCE}\u00a0min de retard.`],
    ['À d’autres heures', `la durée change avec l’heure, même sans retard : la fiche fermée le dit quand elle dépasse souvent vos limites ou s’allonge d’au moins 10\u00a0min. Nous la calculons toutes les 5 minutes, ${plages(retour)} ; le détail est dans la fiche ouverte.`],
    ['Marge', 'partir d’autant plus tôt évite tout retard, sauf un mauvais jour.'],
    P.length > 1 && ['À visiter d’abord', `le plus petit total, loyer et trajets réunis, quand une minute vaut par mois ${euros(resultat.minute.a)} pour A et ${euros(resultat.minute.b)} pour B. C’est aussi l’ordre « Meilleur choix ». Une autre valeur peut donner un autre lieu.`],
    ['Gagner 1\u00a0min au total coûte', 'le loyer en plus, par mois, pour chaque minute gagnée ailleurs sur la somme des deux trajets. Ouvrez la fiche pour voir où, et ce que chacun y gagne. Un lieu est nommé à la place quand, à vos valeurs, il fait mieux : moins cher et plus court au total, ou beaucoup de minutes pour un loyer à peine plus élevé.'],
    P.some(horsBudget) && ['Loyer peut-être hors budget', `à Paris, un site de location est proche de nos loyers, un autre ${ECART_PARIS} au-dessus. Ce lieu tient dans vos ${euros(limite('budget'))} d’après nous, mais plus avec ${enPcParis(PARIS.a)}\u00a0% de plus. L’ordre de la liste suit toujours le loyer affiché.`],
    ['Loyers', `estimés pour une annonce d’${ANNONCE.date}, charges comprises, ${E.location === 'tous' ? 'en moyenne entre appartements vides et meublés' : `pour un appartement ${LOUE[E.location]}`}, par commune, et par zone dans Paris. Quelques dizaines d’euros d’écart ne suffisent pas à départager deux lieux.${P[0].extrapole ? ` À ${E.surface}\u00a0m², nous prolongeons les chiffres de l’ANIL : le classement des communes peut en dépendre.` : ''}${E.calage ? ` Ils sont ${deplacer(E.calage)}és de ${enPc(E.calage)} d’après des annonces collées.` : ''}`]
  ].filter(Boolean)
  remplir($('lecture').querySelector('dl'), L.map(([t, d]) => h('div', {}, h('dt', {}, t), h('dd', {}, d)))); $('lecture').hidden = false
}
/** Sur téléphone, le formulaire et la carte passent avant la réponse : un bouton y mène. */
function versLieux(texte) { $('vers-lieux').textContent = texte; $('vers-lieux').hidden = false }
async function montrerAutres() {
  const pour = resultat, L = await demander('autres', {}), max = Math.max(...[...L, ...pour.propositions].map(p => Math.max(p.a, p.b)))
  if (resultat === pour) { remplir($('autres'), h('h2', { tabindex: '-1' }, 'Les autres lieux restants'), h('ol', {}, L.map(p => fiche(p, 0, max)))); $('autres').querySelector('h2').focus({ preventScroll: true }); rejouer(L.map(p => p.i)) }
}
async function montrerRares() {
  const pour = resultat, L = await demander('rares', {}), max = Math.max(...[...L, ...pour.propositions].map(p => Math.max(p.a, p.b)))
  if (resultat === pour) { remplir($('rares'), h('h2', { tabindex: '-1' }, 'Presque rien ne s’y loue'), h('p', {}, 'Aucun autre lieu n’y fait mieux à la fois sur le loyer et sur les deux trajets, mais il y paraît moins d’une annonce par mois : ne comptez pas dessus.'), h('ol', {}, L.map(p => fiche(p, 0, max)))); $('rares').querySelector('h2').focus({ preventScroll: true }); rejouer(L.map(p => p.i)) }
}
/** Les deux travaillent au même endroit : une seule ligne vaut pour A et B. */
const ensemble = () => E.a.la === E.b.la && E.a.lo === E.b.lo
const qui = q => ensemble() ? [lettre('a'), ' ', lettre('b')] : lettre(q)
const duree = v => v < 65535 ? `${v} min` : '—'
const barre = (p, q, max) => h('span', { class: 'barre' }, h('span', { class: q, style: `width:${p[q] < 65535 ? Math.max(2, 100 * p[q] / max) : 0}%` }))
const trajet = (p, q, max) => h('div', { class: 'trajet' }, lettre(q), barre(p, q, max), h('b', {}, duree(p[q])),
  (p.jours?.[q] ?? [p[q]]).map((v, k) => h('small', {}, p.jours && `${k ? 'retour' : 'aller'} ${v < 65535 ? `${v} min, ` : resultat.critere ? '' : 'impossible'}`, resultat.critere ? v < 65535 ? `durée ${DITE[resultat.critere]}, ` : `aucun trajet à ${resultat.critere === 'souvent' ? 'la plupart des' : 'certaines'} heures` : !p.jours && !(v < 65535) && 'aucun trajet à cette heure', v < 65535 && h('span', { 'data-jours': 'm' + q + k }, 'retards : calcul en cours…'))))
/** Un mauvais jour, seule façon de dire le risque hors du volet : la durée `v` à l'heure choisie plus le 9e décile du retard, ou ce retard seul si les fiches donnent une autre durée. `s` : bilan des jours rejoués pour ce trajet. */
const pireDuree = (s, v) => s.parfois === Infinity ? 'changement manqué' : resultat.critere ? `+${s.parfois}\u00a0min` : `${v + s.parfois}\u00a0min`
const mauvaisJour = (s, v) => !s ? '' : !s.connu ? s.suppose.horaire.length ? 'retards inconnus' : 'tout à pied' : s.parfois <= TOLERANCE ? `${resultat.critere ? 'trains ' : ''}à l’heure même un mauvais jour`
  : ['mauvais jour : ', h('strong', {}, pireDuree(s, v)), s.parfois === Infinity && ', sans train suivant connu']
/** Tout ce qui fait varier les durées, replié sous elles. */
const selon = heures => volet('Selon l’heure et les retards', h('div', { class: 'selon' }, heures, h('p', { class: 'jours', 'data-jours': '*' }, 'Retards réels : calcul en cours…')))
/** Ce que devient chaque trajet aux autres heures, une ligne par personne et par sens. */
const autresHeures = p => (ensemble() ? ['a'] : ['a', 'b']).flatMap(q => (p.jours?.[q] ?? [p[q]]).map((v, k) => h('p', {}, qui(q), ' ', p.jours && (k ? 'retour : ' : 'aller : '),
  p.horaires ? (resultat.critere ? autresDurees : souvent)(p.horaires[q][k], v, limite('max' + q.toUpperCase()), k) : p.horaires === null ? 'autres heures non calculées' : '…')))
/** Les deux heures balayées, en toutes lettres. */
const plages = retour => `avec une arrivée entre ${heure(E.heure - 3600)} et ${heure(E.heure)}${retour ? ` et un départ entre ${heure(retour)} et ${heure(retour + 3600)}` : ''}`
const enMin = v => v < 65535 ? `${v} min` : 'aucun trajet'
/** Médiane (`souvent`) et 9e décile (`parfois`) des 13 heures balayées (trajets.mjs), dits par ce qu'ils garantissent : « 52 min ou moins 1 fois sur 2 ». */
const FOIS = { souvent: '1 fois sur 2', parfois: '9 fois sur 10' }, DITE = { souvent: 'habituelle', parfois: 'prudente' } // dans le volet ; partout ailleurs
const tenue = (c, v) => v < 65535 ? `ou moins ${FOIS[c]}` : c === 'souvent' ? '1 fois sur 2' : 'à certaines heures', auPlus = (c, v) => `${enMin(v)} ${tenue(c, v)}`
/** Durée habituelle et mauvaise ; la mauvaise ressort si elle dépasse d'au moins 10 min celle de l'heure choisie, l'habituelle si elle seule dépasse la limite. */
const constante = s => s.valeurs.every(v => v === s.souvent) && (s.souvent < 65535 ? 'la même à toute heure testée' : 'aucun trajet aux heures testées')
const souvent = (s, choisie, max) => constante(s) || ['selon l’heure, ', choisie <= max && s.souvent > max ? [h('strong', {}, s.souvent < 65535 ? `${s.souvent} min ou plus 1 fois sur 2, au-delà de vos ${max} min` : auPlus('souvent', s.souvent)), ', '] : s.souvent < s.parfois && `${auPlus('souvent', s.souvent)}, `, h(s.parfois >= choisie + 10 ? 'strong' : 'span', {}, auPlus('parfois', s.parfois))].flat()
/** Quand les lieux sont comparés sur l'un de ces deux résumés : la durée à l'heure choisie, et l'autre résumé. */
const autresDurees = (s, v, max, retour) => {
  const { critere } = resultat, autre = critere === 'souvent' ? 'parfois' : 'souvent'
  return constante(s) || [`${enMin(s.valeurs[retour ? 0 : s.valeurs.length - 1])} à ${heure(s.heures[retour ? 0 : s.heures.length - 1])}, `, h(autre === 'parfois' && s.parfois >= v + 10 ? 'strong' : 'span', {}, auPlus(autre, s[autre]))]
}
const enumerer = L => L.join(', ').replace(/, (?=[^,]*$)/, ' et ')
const depassements = (p, l) => [l > limite('budget') && 'le loyer', ...['a', 'b'].flatMap(q => (p.jours?.[q] ?? [p[q]]).map((v, k) => v > limite('max' + q.toUpperCase()) && `${!p.jours ? 'le trajet' : k ? 'le retour' : 'l’aller'} de ${q.toUpperCase()}`))].filter(Boolean)
/** Un lieu cité ailleurs que sur sa fiche : son numéro s'il est proposé, sinon sa gare ; une commune seule en désignerait plusieurs. */
const situe = (m, numeroter = true) => { const n = numeroter ? resultat.propositions.findIndex(p => p.i === m.i) + 1 : 0; return n ? `${m.commune} (n°\u00a0${n})` : m.repere ? `${m.commune} (${m.repere.minutes}\u00a0min ${de_(m.repere.nom)})` : m.commune }
/** Lien vers une autre fiche ; une ancre et non un bouton, pour couler dans la phrase. */
const aller = (m, texte) => h('a', { class: 'texte', href: '#' + parametres(m.i), onclick: e => { e.preventDefault(); ouvrir(m.i, 'lien') } }, texte)
/** Place du quartier dans son arrondissement, d'après l'OLAP ; à 1 % près, on ne distingue rien. */
const quartier = ({ facteur, commune }) => { const e = Math.round(100 * (facteur - 1)); return Math.abs(e) < 2 ? `Zone au niveau moyen de ${commune}, d’après l’observatoire des loyers (OLAP).` : `Zone ${Math.abs(e)} % ${e > 0 ? 'plus' : 'moins'} chère que la moyenne de ${commune}, d’après l’observatoire des loyers (OLAP) : l’estimation en tient compte.` }
const VASTE = ' Une zone réunit plusieurs quartiers : une rue peut s’en écarter nettement.'
/** D'où vient le loyer d'un lieu : l'estimation de l'ANIL, puis ce qui l'amène à une annonce d'aujourd'hui. */
function provenance(p) {
  const k = 1 + E.calage / 100, brut = p.m2 / LOCATIONS[E.location].m2 / k, au = f => euros(Math.round(brut * k * f * E.surface / 10) * 10), pc = v => `${nombre.format(Math.round(1000 * (v - 1)) / 10)}\u00a0%`
  return `Vide, environ ${au(LOCATIONS.vide.m2)} ; meublé, environ ${au(LOCATIONS.meuble.m2)}. L’ANIL estime un appartement vide de ${E.surface}\u00a0m² à ${brut.toFixed(1).replace('.', ',')} €/m² charges comprises ${p.facteur === 1 ? `à ${p.commune}` : `ici (${p.commune}, ajusté au quartier)`}, au 3e trimestre 2025. Nous ajoutons la hausse de l’indice des loyers de l’Insee jusqu’en ${ANNONCE.date} (${pc(ANNONCE.hausse)})${E.location === 'vide' ? '' : `, puis ${pc(ANNONCE.meuble)} pour un meublé (ANIL)`}${E.location === 'tous' ? `, en comptant ${Math.round(100 * ANNONCE.part)}\u00a0% d’annonces meublées` : ''}.${E.calage ? ` Enfin, ${E.calage > 0 ? 'nous ajoutons' : 'nous retirons'} ${enPc(E.calage)} d’après des annonces collées.` : ''} La fourchette réunit 8 annonces sur 10. Elle vient de celle de l’ANIL, qui doit contenir 95\u00a0% des annonces de logements vides${E.location === 'tous' ? ', et de l’écart entre vides et meublés' : ''}.`
}
const reserves = (p, m2 = E.surface) => [p.commune.startsWith('Paris ') && ` ${quartier(p)}${VASTE}`, (m2 < 72 && p.voisines[0] || m2 > 37 && p.voisines[1]) && ' Peu d’annonces ici : estimation tirée des communes voisines.', p.extrapole && ' Surface hors des deux tailles étudiées par l’ANIL : estimation prolongée.',
  ].flat()
/** Communes où la loi plafonne les loyers, hors Paris : Plaine Commune et Est Ensemble (service-public.gouv.fr, F1314). Pierrefitte-sur-Seine fait partie de Saint-Denis depuis 2025. */
const ENCADREES = new Set(['93001', '93031', '93039', '93027', '93066', '93070', '93072', '93079', '93059', '93006', '93008', '93010', '93061', '93045', '93048', '93053', '93055', '93063'])
const encadree = code => !!code && (code.startsWith('75') || ENCADREES.has(code))
/** Ce qui peut faire payer plus, ou moins, que l'estimation : à lire avant de s'y fier, donc en dehors des volets sous une annonce. */
function prudence(p, aFiche = true) {
  const paris = p.commune.startsWith('Paris '), point = (titre, ...suite) => h('li', {}, h('strong', {}, titre), ...suite)
  return [paris && !E.calage && point('Prévoyez de la marge : ', 'à Paris, un site de location est proche de nos loyers, un autre ', ECART_PARIS, ' au-dessus pour une ou deux pièces (', h('a', { class: 'texte', href: 'methode.html#preuve-loyers' }, 'comparaison'), ').',
      aFiche && p.cher && horsBudget(p) && ` S’il a raison, comptez jusqu’à ${euros(p.cher.loyer)} : avec votre budget, ${annoncesSurDix(p.cher.portee)} à votre portée, au lieu ${p.portee >= .95 ? 'de presque toutes' : `d’${annoncesSurDix(p.portee)}`}.`),
    aFiche && encadree(p.code) && plafondFiche(p, point('Loyer plafonné par la loi : ', 'notre estimation n’en tient pas compte, ', verifier(), '.'))].filter(Boolean)
}

// --- Plafond légal (plafond.mjs) : chargé à la première fiche ou annonce concernée
const verifier = () => h('a', { class: 'texte', href: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1314' }, 'vérifiez le plafond')
const plafonds = () => plafonds.fait ??= Promise.all([import('./plafond.mjs'), fetch('donnees/plafonds.json').then(r => { if (!r.ok) throw new Error(`plafonds : ${r.status}`); return r.json() })]).catch(e => { plafonds.fait = null; throw e })
const aujourdhui = () => new Date().toISOString().slice(0, 10)
/** « 1 200 à 1 650 € » : le bas arrondi vers le bas, le haut vers le haut, à 10 € près. */
const dePlafond = (bas, haut) => `${nombre.format(Math.floor(bas / 10) * 10)} à ${euros(Math.ceil(haut / 10) * 10)}`
const coinsDe = i => donnees.coins.subarray(8 * donnees.rang.get(i), 8 * donnees.rang.get(i) + 8)
/** Complète `li` avec les plafonds possibles dans le carré du lieu `p` ; en cas d'échec, le renvoi vers le simulateur reste. */
function plafondFiche(p, li) {
  const m2 = E.surface, location = E.location, pieces = petite(m2) ? [1, 2] : [3, 4]
  plafonds().then(([M, P]) => {
    const S = M.secteursDe(P, M.carre(coinsDe(p.i))).secteurs.filter(s => s.commune === p.code || p.code.startsWith('75') && s.commune.startsWith('75'))
    if (!S.length || M.perime(P, S, aujourdhui())) return
    const de = location => { const { min, max } = M.bornes(P, S, { pieces, location }); return dePlafond(min * m2, max * m2) }
    remplir(li, h('strong', {}, 'Loyer plafonné par la loi : '), `pour ${m2}\u00a0m² en ${pieces[0] === 1 ? 'une ou deux pièces' : 'trois pièces ou plus'}, `, location === 'tous' ? `${de('vide')} vide, ${de('meuble')} meublé` : `${de(location)} ${LOUE[location]}`, ', hors charges, selon l’époque de l’immeuble et le nombre de pièces. Notre estimation compte les charges et ignore ce plafond : ', verifier(), '.')
  }).catch(e => console.warn(e))
  return li
}
/** L'adresse d'une annonce porte un numéro : sinon le point est celui d'une rue, d'une gare ou d'une ville, et le secteur reste incertain. */
const numerotee = nom => /^\d+ ?(?:bis|ter|quater|[a-z])? .*\b\d{5}\b/i.test(nom) && !/^\d+ (?:mai|novembre|septembre|juin|juillet|août)\b/i.test(nom)
/**
 * Le loyer demandé face au plafond ; `points(M)` : où le logement peut être. Rien hors des secteurs concernés.
 * `rue` : l'adresse n'a pas de numéro ; une rue peut être longue, donc tous les secteurs de sa commune comptent aussi.
 * `code` : sa commune, si on la connaît ; un simple rappel reste si les plafonds manquent ou sont périmés. `zone` : sans adresse, tous les secteurs de sa commune comptent (de chaque commune touchée si on l'ignore), car le logement peut être un peu plus loin que nos carrés.
 */
function plafondAnnonce(x, { code, sur = true, zone = false, rue = false }, points) {
  const ou = h('p', { class: 'plafond', hidden: !encadree(code) }, h('strong', {}, 'Loyer plafonné par la loi : '), 'avant de signer, ', verifier(), '.'), m2 = surfaceDe(x), { prix, pieces, location, epoque, charges } = x, appart = x.type === 'appartement', connues = charges !== null && prix > charges, nu = connues ? prix - charges : prix
  if (x === E.annonce && !encadree(code)) $('bati').hidden = !epoque
  plafonds().then(([M, P]) => {
    const { secteurs, dehors: sorti } = M.secteursDe(P, points(M)), dehors = sorti && !(zone && code)
    const S = rue ? P.secteurs.filter(s => s.commune === code || secteurs.includes(s)) : !zone ? secteurs : P.secteurs.filter(s => code ? s.commune === code : secteurs.some(v => v.commune === s.commune))
    if (!S.length || M.perime(P, S, aujourdhui())) return
    const b = M.bornes(P, S, { pieces: pieces ? [pieces] : undefined, location, epoque, appart }), r = M.juger(b, nu, m2, sur && !dehors && x.m2 !== null)
    const inconnus = [(!sur || rue && new Set(S.map(s => s.table)).size > 1) && 'l’adresse exacte', !epoque && 'l’époque de l’immeuble', !pieces && 'le nombre de pièces', !location && 'vide ou meublé', !appart && S.some(s => P.tables[s.table].length > 1) && 'appartement ou maison'].filter(Boolean), selon = inconnus.length ? ` selon ${enumerer(inconnus)}` : ''
    const logement = `${m2}\u00a0m²${pieces ? `, ${pieces === 4 ? 'quatre pièces ou plus' : pluriel(pieces, 'pièce')}` : ''}${location ? `, ${LOUE[location]}` : ''}${epoque ? `, immeuble ${epoque === 1 || epoque === 4 ? '' : 'de '}${EPOQUES[epoque]}` : ''}`
    const demande = !connues ? '' : charges ? `Hors charges, ce loyer est de ${euros(nu)} (${euros(prix)} moins ${euros(charges)}). ` : `L’annonce demande ${euros(prix)} hors charges. `
    remplir(ou, r.cas === 'dessus' ? [h('strong', {}, `Dépasse de ${euros(r.ecart)} le plafond légal, hors charges. `), `Pour ${logement}, la loi permet au plus ${euros(r.haut)} par mois hors charges, ${inconnus.length ? 'dans le cas le plus favorable au bailleur' : 'complément de loyer à part'}. ${connues ? `${demande}Seul un complément de loyer justifié peut expliquer l’écart` : 'Ce loyer compte les charges : elles, ou un complément de loyer justifié, doivent expliquer tout l’écart'}. Demandez le détail au bailleur et `]
      : r.cas === 'dessous' ? [h('strong', {}, 'Sous le plafond légal. '), `Pour ${logement}, il est d’au moins ${euros(Math.floor(r.bas))} par mois hors charges${inconnus.length ? ', même dans le cas le plus strict' : ''}. ${demande}Pour le connaître exactement, `]
        : [h('strong', {}, 'Loyer plafonné par la loi : '), `pour ${logement}, ${dePlafond(r.bas, r.haut)} hors charges${selon}.${dehors ? ' Selon l’endroit exact, ce plafond peut ne pas s’appliquer.' : ''}${prix && sur && !dehors && x.m2 !== null ? connues ? ` ${demande}Il peut donc être permis ou non.` : ' Ce loyer, charges comprises, peut donc être permis ou non.' : ''} Avant de signer, `], verifier(), '.')
    ou.hidden = false; if (x === E.annonce) $('bati').hidden = false // l'époque ne sert qu'au plafond
  }).catch(e => { console.warn(e) })
  return ou
}
/** De vraies offres dans la commune : une recherche remplie chez Bien’ici, l'accueil des autres sites. */
function vraiesOffres(p) {
  const dehors = (texte, href) => h('a', { class: 'texte', href, target: '_blank', rel: 'noopener noreferrer' }, texte), budget = limite('budget')
  return h('p', { class: 'vraies' }, h('strong', {}, 'Voir de vraies offres : '), dehors(`Bien’ici ${a_(p.commune)}`, bienici(p, { surface: E.surface, budget, location: E.location })),
    ` (${E.surface}\u00a0m² ou plus${budget < Infinity ? `, ${euros(budget)} ou moins` : ''}${E.location === 'meuble' ? ', meublé' : E.location === 'vide' ? ', vides et meublés mêlés' : ''}). Recherche à remplir vous-même : `,
    ACCUEILS.flatMap(([nom, url], k) => [k ? ', ' : '', dehors(nom, url)]), '.')
}
/** De bas en haut de la fourchette, à 10 € près. */
const dizaine = v => nombre.format(Math.round(v / 10) * 10), deBasEnHaut = ({ bas, haut }) => `${dizaine(bas)} à ${dizaine(haut)}\u00a0€`, entre = ({ bas, haut }) => `entre ${dizaine(bas)} et ${dizaine(haut)}\u00a0€`
/** Une part estimée des annonces, au dixième près : elle n'est pas connue plus finement. */
const annoncesSurDix = (v, nom = 'annonce') => v < .05 ? `presque aucune ${nom}` : v >= .95 ? `presque toutes les ${nom.replace(/(?= |$)/g, 's')}` : `environ ${pluriel(Math.round(10 * v), nom)} sur 10`
/** Un nombre de logements par mois, arrondi à sa précision : le recensement ne le connaît qu'à moitié près dans une ville moyenne. */
const combien = v => { const pas = v < 10 ? 1 : v < 30 ? 5 : v < 100 ? 10 : 50; return v < 1 ? 'moins d’un' : `environ ${nombre.format(Math.round(v / pas) * pas)}` }
/** Sur une fiche fermée : la fourchette, et le nombre de logements à portée qui se libèrent. */
const logements = v => v === 'moins d’un' || v.endsWith(' 1') ? 'logement' : 'logements'
const aPortee = p => { const v = combien(p.reloues.budget); return [`De ${deBasEnHaut(p)}, `, h('strong', {}, `${v} ${logements(v)} par mois`)] }
/** Ce qui se reloue dans la commune, d'après le recensement ; la concurrence n'est pas connue. */
const chances = ({ reloues: r, commune }) => { const b = limite('budget'), v = combien(r.budget); return [h('strong', {}, `${v[0].toUpperCase()}${v.slice(1)} ${v === 'moins d’un' || v.endsWith(' 1') ? 'appartement' : 'appartements'} par mois ${a_(commune)}`), ` pour vous : ${LOUE[E.location]}, ${E.surface}\u00a0m² ou plus${b < Infinity ? `, ${euros(b)} ou moins (${combien(r.tous)} à tous les prix)` : ''}. C’est ce qui se reloue dans ${commune.startsWith('Paris ') ? 'tout l’arrondissement' : 'toute la commune'}, d’après les emménagements du recensement de 2023. Certains se louent sans annonce, et nous ne savons pas combien de personnes les cherchent.`] }
/** Place d'un loyer demandé parmi les annonces comparables ; aux deux bouts, une mise en garde. `v` : part à ce prix ou moins. */
/** Sans surface, on ne dit pas d'un loyer qu'il est bas ou haut. */
const SUPPOSEE = () => ` Surface de l’annonce non indiquée : nous prenons celle de votre recherche. Donnez la vraie pour savoir si ce loyer est haut ou bas.`
const situerPrix = v => v > .975 ? ' Presque aucune annonce comparable n’est aussi chère : vérifiez la surface et les charges.' : v < .025 ? ' Presque aucune annonce comparable n’est aussi peu chère : vérifiez la surface, les charges et le sérieux de l’annonce.'
  : ` D’après nos estimations, ${annoncesSurDix(v, 'annonce comparable')} ${v >= .15 ? 'sont' : v < .05 ? 'n’est' : 'est'} à ce loyer ou moins.`
/** Prix d'un gain de temps ailleurs ; tiré d'une ou deux minutes, le prix à la minute est peu sûr : la fiche ouverte dit l'échange exact. */
const net = m => m && m.minutes >= PRES.minutes
const parMinute = m => m.euros / m.minutes < 1 ? 'moins d’1\u00a0€' : euros(m.euros / m.minutes)
const bref = m => !m.euros ? 'rien (même loyer)' : `${parMinute(m).replace('moins d’', '<\u00a0')}/mois`
/** Le même lieu est le meilleur échange pour A et pour B : un seul loyer en plus raccourcit les deux trajets, donc un seul prix, sur leur somme. */
const commun = p => !ensemble() && p.minuteA && p.minuteB && p.minuteA.i === p.minuteB.i ? { ...p.minuteA, minutes: p.minuteA.minutes + p.minuteB.minutes } : null
/** Qui paie le raccourci vers `m`, et de combien : un lieu moins cher qui raccourcirait les deux trajets aurait écarté `p`. */
const plusLong = p => { const q = ['a', 'b'].reduce((x, y) => p.moinsCher[y] - p[y] > p.moinsCher[x] - p[x] ? y : x); return `${p.moinsCher[q] - p[q]} de plus pour ${q.toUpperCase()}` }
/** Sur une fiche fermée, le plus utile à savoir d'un autre lieu, s'il fait mieux aux valeurs de la minute de cette liste : beaucoup de minutes pour presque rien, sinon moins cher et plus court au total. Sinon, le prix d'une minute, toujours sur la somme des deux trajets. Un gain sous `PRES.minutes` ne donne pas de prix. */
function echangeFerme(p) {
  const vers = m => { const ou = a_(m.commune); return aller(m, m.commune === p.commune ? `Ailleurs ${ou}` : ou[0].toUpperCase() + ou.slice(1)) }, dire = (...x) => h('span', { class: 'phrase' }, ...x)
  const chacun = m => ['a', 'b'].filter(q => m[q] !== p[q]).map(q => `${q.toUpperCase()} ${m[q] > p[q] ? '+' : '−'}${Math.abs(m[q] - p[q])}\u00a0min`).join(', ')
  const mieux = m => m && ensembleCoute(m) < ensembleCoute(p), t = p.minuteTotal
  if (mieux(p.aubaine)) return dire(vers(p.aubaine), ', ', h('strong', {}, `${p.aubaine.minutes}\u00a0min de moins`), ` au total${p.aubaine.euros ? ` pour ${euros(p.aubaine.euros)}` : ', même loyer'}.`)
  if (mieux(p.moinsCher) || p.moinsCher && !t) return dire(vers(p.moinsCher), `, ${euros(p.moinsCher.euros)} de moins, ${chacun(p.moinsCher)}.`)
  if (!t) return 'Aucun lieu n’a un total de trajets plus court.'
  if (!net(t)) return `Ailleurs, moins de ${PRES.minutes}\u00a0min à gagner.`
  if (t.euros) return ['Gagner 1\u00a0min au total coûte : ', h('span', {}, bref(t))]
  return dire(vers(t), `, même loyer, ${chacun(t)}.`)
}
/** À Paris, l'écart entre nos loyers et la source la plus chère ; un lieu qui ne tiendrait plus dans le budget à ce niveau (voir `PARIS`). */
const enPcParis = v => Math.round(100 * (v - 1)), ECART_PARIS = `${enPcParis(PARIS.de)} à ${enPcParis(PARIS.a)}\u00a0%`
const horsBudget = p => !!p.cher && p.cher.loyer > limite('budget')
/** Tout ce qu'on sait du loyer d'un lieu, replié en bas de sa fiche : fourchette, volume d'annonces, mises en garde, source. */
const loyerEnDetail = p => volet(['Le loyer en détail', h('small', {}, `fourchette, logements par mois, ${encadree(p.code) ? 'plafond légal, ' : ''}source`)],
  h('p', { class: 'note' }, `Logement ${LOUE[E.location]} de ${E.surface}\u00a0m² : 8 annonces sur 10 devraient être ${entre(p)}${p.extrapole ? ', estimation prolongée au-delà des surfaces étudiées' : ''}.${p.portee === null ? '' : ` Avec ${euros(limite('budget'))} par mois, ${annoncesSurDix(p.portee)} ${p.portee >= .15 ? 'seraient' : p.portee < .05 ? 'ne serait' : 'serait'} à votre portée.`} Ces parts sont estimées.`),
  h('p', { class: 'note' }, chances(p)), h('ul', { class: 'prudence' }, prudence(p)), h('p', { class: 'note' }, provenance(p), reserves(p)))
/** Une fiche : fermée, l'essentiel en cinq lignes ; ouverte, les trajets d'abord, puis ce qu'ajoute `ouvrir`. */
function fiche(p, n, max, titres = []) {
  const lignes = ['a', 'b'].map(q => trajet(p, q, max)), heures = h('div', {}, autresHeures(p)), phrase = h('p', { class: 'conclusion' }), dire = () => { const [atout, reserve] = conclure(p, titres); remplir(phrase, h('strong', {}, atout), reserve) }
  if (!p.horaires) demander('selonHeure', { i: p.i }).catch(e => { console.warn(e); return null }).then(H => { p.horaires = H; dire(); remplir(heures, autresHeures(p)); if (resultat.rejoues.has(p.i)) lignes.forEach(l => direJours(l, resultat.rejoues.get(p.i), p)) })
  dire()
  return Object.assign(h('li', { class: 'fiche', 'data-i': p.i },
    h('button', { type: 'button', class: 'tete', 'aria-expanded': 'false', onclick: () => E.i === p.i ? fermer() : ouvrir(p.i, 'liste') },
      n ? h('span', { class: 'numero' }, n) : h('span', { class: 'numero libre' }),
      h('span', { class: 'nom' }, h('strong', {}, p.commune), p.repere && h('small', {}, `à ${p.repere.minutes} min à pied ${de_(p.repere.nom)}`)),
      h('span', { class: 'loyer' }, h('strong', {}, euros(p.loyer)))),
    h('p', { class: 'portee' }, aPortee(p)),
    p.cher && h('p', { class: 'offres' }, h('strong', {}, horsBudget(p) ? 'Loyer peut-être hors budget' : 'Loyer incertain'), horsBudget(p) ? ` : ${ECART_PARIS} de plus` : ` : peut-être ${ECART_PARIS} de plus`),
    h('div', { class: 'duo' }, (ensemble() ? ['a'] : ['a', 'b']).map(q => h('span', {}, h('span', {}, qui(q)), barre(p, q, max), h('b', {}, duree(p[q]))))),
    phrase,
    p.minuteA !== undefined && h('p', { class: 'minute' }, echangeFerme(p)),
    h('div', { class: 'detail', hidden: true },
      lignes,
      selon(heures),
      h('p', { class: 'battu', 'data-jours': 'n' }),
      h('div', { class: 'place' }),
      h('div', { class: 'suite' }))), { dire, p })
}
const PHRASE = 50, DEBORDE = 62 // caractères sur un téléphone : une ligne avec le titre abrégé ; au-delà, deux lignes à coup sûr
/** La phrase d'une fiche fermée, [atout, réserve] ; trop longue, elle ne garde que le premier titre, ou « Plus près de A » sans « que de B ». */
function conclure(p, titres) {
  const r = reserve(p), tout = atout(p, titres), court = titres[0] ?? tout.replace(/ que de [AB]$/, '')
  if (tout.length + r.length <= PHRASE) return [tout, r]
  // sans titre, l'atout se lit déjà sur les deux durées : la réserve passe seule plutôt que sur deux lignes
  const seule = !titres.length && court.length + r.length > DEBORDE && /^ ; (.)(.*?)( : .*)$/.exec(r)
  return seule ? [seule[1].toUpperCase() + seule[2], seule[3]] : [court, r]
}
/** Ce que ce lieu a pour lui : ses titres dans la liste, sinon l'équilibre entre les deux trajets. */
function atout(p, titres) {
  if (titres.length) return enumerer(titres.map((t, k) => k ? t[0].toLowerCase() + t.slice(1) : t))
  if (!(p.a < 65535 && p.b < 65535)) return 'Un des deux trajets est impossible'
  if (ensemble()) return 'Entre prix et durée'
  return p.a === p.b ? 'Trajets égaux' : Math.abs(p.a - p.b) <= PRES.minutes ? 'Trajets presque égaux' : p.a < p.b ? 'Plus près de A que de B' : 'Plus près de B que de A'
}
/** « A 70 min », « A 70 min le soir » ; `k` : 0 le matin, 1 le soir, false sans retour. */
const pour = (q, dit, k) => `${ensemble() ? '' : `${q.toUpperCase()} `}${dit}${k === false ? '' : k ? ' le soir' : ' le matin'}`
/** « mauvais jour : A 70 et B 55 min » d'après les jours rejoués `J` du lieu `p` : le pire sens de chacun, dès qu'un mauvais jour coûte plus que la tolérance ; vide sinon. */
function mauvais(J, p) {
  const L = (ensemble() ? ['a'] : ['a', 'b']).flatMap(q => {
    const pires = J[q].map((s, k) => ({ s, k })).filter(({ s }) => s?.connu && s.parfois > TOLERANCE).sort((x, y) => y.s.parfois - x.s.parfois)
    return pires.slice(0, 1).map(({ s, k }) => ({ q, dit: pireDuree(s, (p.jours?.[q] ?? [p[q]])[k]), k: J[q].length > 1 && k }))
  }), [x, y] = L, min = '\u00a0min'
  return !x ? '' : 'mauvais jour : ' + (y && x.k === y.k && x.dit.endsWith(min) && y.dit.endsWith(min) ? `A ${x.dit.slice(0, -min.length)} et ${pour('b', y.dit, y.k)}` : L.map(({ q, dit, k }) => pour(q, dit, k)).join(', '))
}
/** Le principal défaut des trajets, à la suite de l'atout : durée habituelle hors limite, sinon mauvais jour, sinon durée bien plus longue à certaines heures. */
function reserve(p) {
  const J = resultat.rejoues.get(p.i), qs = ensemble() ? ['a'] : ['a', 'b']
  const durees = resultat.critere || !p.horaires ? [] : qs.flatMap(q => p.horaires[q].map((s, k) => ({ q, k, s, v: (p.jours?.[q] ?? [p[q]])[k], max: limite('max' + q.toUpperCase()) })))
  const longs = durees.filter(({ s, v, max }) => v <= max && s.souvent > max)
  const varie = (quand, { q, k }, v) => ` ; ${quand} : ${pour(q, v < 65535 ? `${v}\u00a0min` : 'aucun trajet', !!p.jours && k)}.`
  if (longs.length) return longs.length > 1 ? ' ; à d’autres heures, hors de vos limites.' : varie('à d’autres heures', longs[0], longs[0].s.souvent)
  if (J === undefined) return ' ; retards : calcul en cours…'
  if (J === null) return ' ; retards non chargés.'
  const jour = mauvais(J, p)
  if (jour) return ` ; ${jour}.`
  const long = durees.filter(({ s, v }) => s.parfois >= v + 10).sort((x, y) => y.s.parfois - y.v - x.s.parfois + x.v)[0]
  if (long) return varie('à certaines heures', long, long.s.parfois)
  const connus = qs.flatMap(q => J[q]).filter(Boolean)
  return connus.some(s => s.connu) ? '.' : connus.some(s => s.suppose.horaire.length) ? ' ; retards inconnus.' : '.'
}

// --- Retards : 60 vrais jours de 2025 rejoués (jours.mjs), demandés une fois les fiches affichées et ajoutés à leur arrivée
const REPOS = 250 // ms sans nouveau résultat avant de lancer ce calcul, pour ne pas le refaire à chaque cran d'un curseur
const attendre = () => new Promise(ok => setTimeout(ok, REPOS))
/** Complète les fiches des lieux `I`. Une recherche plus récente annule la demande. */
async function rejouer(I) {
  const pour = resultat; await attendre()
  if (resultat !== pour) return
  const r = await demander('rejouer', { lieux: I }).catch(e => { console.warn(e); return I.map(() => null) })
  if (!r || resultat !== pour) return
  I.forEach((i, k) => pour.rejoues.set(i, r[k])); document.querySelectorAll('.fiche').forEach(completer)
}
/** Écrit dans une fiche ce qu'on sait de son lieu ; rien si le calcul n'est pas fini. */
const completer = f => { const i = +f.dataset.i; if (resultat.rejoues.has(i)) { direJours(f, resultat.rejoues.get(i), f.p); f.dire() } }
function direJours(racine, J, p) { for (const e of racine.querySelectorAll('[data-jours]')) { const [q, k, sens] = e.dataset.jours; remplir(e, q === 'm' ? J ? mauvaisJour(J[k][sens], (p.jours?.[k] ?? [p[k]])[+sens]) : 'retards non chargés' : q === 'n' ? J && souventBattu(J) && ['Avec les retards, ', ...faitMieux(J, 'la plupart des jours', p)] : q === '*' ? J ? resumeJours(J, p) : 'Retards réels : chargement impossible.' : J && retards(J[q][k])) } }
const souventBattu = ({ jours, battus }) => !resultat.critere && battus > jours / 2 && battus < jours // tous les jours : il l'est déjà sans retard, et la page le dit
/** « Noisiel (n° 3) fait mieux 43 jours sur 60. » si ce lieu suffit à le dire, sinon « un autre lieu fait mieux …, le plus souvent Noisiel (n° 3). » `p` : le lieu de la fiche, ou une annonce, dont les rivaux n'ont pas toujours les loyers de la recherche. */
const faitMieux = ({ battus, rival }, quand, p) => {
  const lieu = p.i !== undefined || memeBase() ? aller(rival, situe(rival)) : h('strong', {}, situe(rival, false))
  return rival.jours === battus ? [lieu, ` fait mieux ${quand}.`] : [`un autre lieu fait mieux ${quand}, le plus souvent `, lieu, '.']
}
/** Pour chacun : les jours à l'heure, le retard médian des autres jours et la marge à prendre ; puis ce qui est supposé, et les jours où un autre lieu faisait mieux. */
function resumeJours({ jours, battus, rival, a, b }, p) {
  const L = ensemble() ? [['A et B', a]] : [['A', a], ['B', b]], tous = L.flatMap(([, s]) => s).filter(Boolean)
  const dire = (s, soir) => !s ? 'aucun trajet' : !s.connu ? s.suppose.horaire.length ? 'retards inconnus' : 'tout à pied' : [h('strong', {}, `à l’heure ${enJours(s.aTemps)} sur ${s.jours}`),
    s.aTemps < s.jours && (s.enRetard === Infinity ? ', sinon plus de train connu' : `, sinon environ ${s.enRetard} min de retard`),
    !soir && s.parfois > TOLERANCE && (s.avance === Infinity ? ', marge de plus d’une heure' : `, marge ${s.avance} min`)]
  return [L.map(([nom, S]) => h('span', { class: 'rang' }, `${nom} : `, S.length > 1 ? ['matin ', dire(S[0]), ' ; soir ', dire(S[1], true)].flat() : dire(S[0]), '. ')),
    h('span', { class: 'suppose' }, nonObserve(tous.map(s => s.suppose))),
    souventBattu({ jours, battus }) && h('span', { class: 'rang' }, 'Avec ces retards, ', ...faitMieux({ jours, battus, rival }, `${enJours(battus)} sur ${jours}`, p))].flat()
}
const MODES = ['tram', 'métro', 'TER', 'bus'], suite = L => L.length > 1 ? `${L.slice(0, -1).join(', ')} et ${L.at(-1)}` : L[0]
/** La réserve sur les parties de trajet sans horaires observés ; `precis` : nomme chaque ligne. Vide si tout est observé. */
function nonObserve(S, precis) {
  const horaire = [...new Set(S.flatMap(s => s.horaire).map(([ligne, type]) => MODES[type] + (precis && type !== 2 ? ` ${ligne}` : '')))], estime = [...new Set(S.flatMap(s => s.estime))].map(l => `du RER ${l}`)
  const parties = [horaire.length && `${suite(horaire)}, ${horaire.length > 1 ? 'comptés' : 'compté'} à l’heure`, estime.length && `une partie ${suite(estime)}, où ils sont estimés`].filter(Boolean)
  return parties.length ? `Sans mesure des retards : ${parties.join(' ; ')}. ` : ''
}
/** Sous un trajet détaillé : ses lignes sans horaires observés. Le reste est dit par « mauvais jour » et par le volet. */
const retards = s => s && nonObserve([s.suppose], true)

// --- Un lieu en détail : proposition, ou n'importe quel carré de la carte
const METRO = { 1: '#ffcd00 #000', 2: '#003ca6', 3: '#837902', '3B': '#6ec4e8 #000', 4: '#be418d', 5: '#ff7e2e #000', 6: '#6eca97 #000', 7: '#fa9aba #000', '7B': '#6eca97 #000', 8: '#e19bdf #000', 9: '#b6bd00 #000', 10: '#c9910d #000', 11: '#704b1c', 12: '#007852', 13: '#6ec4e8 #000', 14: '#62259d' }
const TRAIN = { A: '#e2231a', B: '#4b92db #000', C: '#ffcd00 #000', D: '#00814f', E: '#c04191', H: '#8d5e2a', J: '#cdcd00 #000', K: '#a39c00 #000', L: '#7a5ba8', N: '#00a88f #000', P: '#f28e42 #000', R: '#f49fb3 #000', U: '#b7105c', V: '#9e9300 #000' }
function pastille({ ligne, type }) {
  const [fond, encre = '#fff'] = ((type === 1 ? METRO : type === 2 ? TRAIN : {})[ligne] ?? '#4a4a55').split(' ')
  return h('span', { class: 'ligne', style: `background:${fond};color:${encre}`, title: ['Tram', 'Métro', 'Train', 'Bus'][type] ?? '' }, ligne)
}
/** Véhicules et correspondances d'un trajet. */
const etapes = t => t.etapes.flatMap((e, k) => {
  const s = t.etapes[k + 1], m = s && Math.floor(s.dep / 60) - Math.floor(e.arr / 60)
  return [h('li', {}, pastille(e), h('span', {}, `${heure(e.dep)} ${e.de}`, h('small', {}, `direction ${e.vers}`), `${heure(e.arr)} ${e.a}`)),
    s && h('li', { class: 'pied' }, s.de === e.a ? `${m} min de correspondance` : `${m} min pour rejoindre ${s.de}, attente comprise`)]
})
/** Un détail à ouvrir sous son titre. */
const volet = (titre, ...contenu) => h('details', { class: 'volet' }, h('summary', {}, titre), ...contenu)
/** Un trajet : son heure et ses lignes d'un coup d'œil, les étapes et les autres jours une fois ouvert. `bouts` : marche au départ et à l'arrivée. */
const replie = (q, titre, t, bouts, ...contenu) => h('details', { class: 'volet itineraire' },
  h('summary', {}, h('span', { class: 'titre' }, t.velo ? lettre(q) : qui(q), titre), h('small', { class: 'resume' }, !bouts ? 'tout à pied' : [bouts[0], ...t.etapes.map(pastille), bouts[1]].flatMap((e, k) => k ? [h('i', { 'aria-hidden': 'true' }, '›'), e] : [e]))), ...contenu)
/** Le bout du trajet côté domicile : à pied, ou à vélo quand `t.velo`. */
const chezSoi = (t, m) => `${Math.max(1, m)} min ${t.velo ? 'à vélo, attache comprise' : 'à pied'}`
function itineraire(q, t, ...suite) {
  if (!t) return h('div', { class: 'itineraire' }, h('h3', {}, qui(q), ' Hors d’atteinte'), ...suite)
  const pied = m => `${Math.max(1, m)} min à pied`, minute = s => Math.floor(s / 60) // mêmes minutes que les heures affichées
  const fin = t.etapes.at(-1)?.arr, arrivee = Math.ceil((fin + t.marches[1]) / 60), avance = E.heure / 60 - arrivee
  const bouts = t.etapes.length > 0 && [chezSoi(t, minute(t.etapes[0].dep) - minute(t.depart)), pied(arrivee - minute(fin))]
  return replie(q, ` ${resultat.retour ? 'Aller : départ' : 'Départ'} à ${heure(t.depart)} au plus tard, ${t.minutes} min`, t, bouts, bouts
    && h('ol', {}, h('li', { class: 'pied' }, bouts[0]), etapes(t), h('li', { class: 'pied' }, `${bouts[1]}, au travail à ${heure(60 * arrivee)}`, avance > 0 && h('small', {}, `${avance} min d’avance sur ${heure(E.heure)}, ${avance > 1 ? 'comptées' : 'comptée'} dans les ${t.minutes} min`))), ...suite)
}
/** Le retour : les minutes comptent depuis l'heure de sortie, attente comprise. */
function itineraireRetour(q, t, ...suite) {
  const { retour } = resultat, minute = s => Math.floor(s / 60), pied = m => `${Math.max(1, m)} min à pied`
  if (!t) return h('div', { class: 'itineraire' }, h('h3', {}, qui(q), ' Retour impossible'), ...suite)
  const fin = retour + 60 * t.minutes, E1 = t.etapes[0]
  const bouts = E1 && [pied(minute(E1.dep) - minute(t.depart)), chezSoi(t, minute(fin) - minute(t.etapes.at(-1).arr))]
  return replie(q, ` Retour : chez soi à ${heure(fin)}, ${t.minutes} min après ${heure(retour)}`, t, bouts, bouts
    && h('ol', {}, h('li', { class: 'pied' }, `Quitter le travail à ${heure(t.depart)}, ${bouts[0]}`), etapes(t), h('li', { class: 'pied' }, `${bouts[1]}, chez soi à ${heure(fin)}`)), ...suite)
}
const itineraires = r => [resultat.critere && h('p', { class: 'note' }, `Trajets détaillés pour ${resultat.retour ? 'les heures choisies' : 'l’heure choisie'}, pas pour la durée ${DITE[resultat.critere]}.`), ...['a', ...ensemble() ? [] : ['b']].flatMap((q, k) => [itineraire(q, r.trajets[k], surJours(q, r.trajets[k], 0), barres(q, r.horaires[q][0], false)), r.retours && itineraireRetour(q, r.retours[k], surJours(q, r.retours[k], 1), barres(q, r.horaires[q][1], true))])]
const surJours = (q, t, k) => t?.etapes.length > 0 && h('p', { class: 'heures', 'data-jours': q + k }) // rempli par direJours
/** Durée du trajet pour chaque heure de la plage : une phrase si elle varie peu, sinon une barre toutes les 5 minutes, l'heure choisie en couleur pleine. */
function barres(q, { heures, valeurs }, retour) {
  const finies = valeurs.filter(v => v < 65535)
  if (!finies.length || finies.length === valeurs.length && finies.every(v => v === finies[0])) return null
  const max = Math.max(...finies), min = Math.min(...finies), choisie = retour ? 0 : heures.length - 1, mieux = valeurs.indexOf(min)
  const quand = k => `${retour ? 'Partir à' : 'Arriver avant'} ${heure(heures[k])}`, dire = k => `${quand(k)} : ${enMin(valeurs[k])}`
  if (finies.length === valeurs.length && max - min < 10) return h('p', { class: 'heures' }, `Entre ${heure(heures[0])} et ${heure(heures.at(-1))} : de ${min} à ${max} min selon l’heure.`)
  const lu = h('p', {}), marquer = b => { boite.querySelector('.lue')?.classList.remove('lue'); b?.classList.add('lue') }
  const repos = () => remplir(lu, valeurs[choisie] === min ? `${dire(choisie)}, le plus court de cette heure-là.` : `Le plus court : ${quand(mieux).toLowerCase()}, ${min} min.`)
  const montrer = e => { const b = e.target.closest('[data-k]'); if (b) { marquer(b); remplir(lu, `${dire(+b.dataset.k)}.`) } }
  repos()
  const boite = h('div', { class: 'heures' }, h('h4', {}, retour ? 'Durée selon l’heure de départ' : 'Durée selon l’heure d’arrivée'),
    h('div', { class: 'barres ' + q, role: 'img', 'aria-label': valeurs.map((_, k) => dire(k)).join(', '), onpointerover: montrer, onclick: montrer, onpointerleave: () => { marquer(); repos() } },
      valeurs.map((v, k) => h('span', { 'data-k': k, class: k === choisie && 'choisie' }, h('i', { style: `height:${v < 65535 ? 100 * v / max : 0}%` })))),
    h('div', { class: 'bornes' }, h('span', {}, heure(heures[0])), h('span', {}, heure(heures.at(-1)))), lu)
  return boite
}
/** Ouvre la fiche du lieu `i`. `depuis` : 'liste' (la fiche est sous les yeux), 'carte', 'lien' (d'une autre fiche), ou false (rien ne doit bouger). */
async function ouvrir(i, depuis = 'carte') {
  const r = await demander('detailler', { i }), hauteur = () => document.querySelector(`.fiche[data-i="${i}"]`)?.getBoundingClientRect().top ?? 0, avant = hauteur()
  E.i = i; E.touche = true; detail = r; ecrireLien()
  document.querySelectorAll('.fiche').forEach(f => { f.classList.remove('ouverte'); f.querySelector('.tete').setAttribute('aria-expanded', 'false'); f.querySelector('.detail').hidden = true })
  remplir($('ailleurs'))
  const p = resultat.propositions.find(q => q.i === i) ?? r.lieu
  if (!r.propose && !document.querySelector(`:is(#autres, #rares) .fiche[data-i="${i}"]`)) remplir($('ailleurs'), h('ul', {}, fiche(p, 0, Math.max(...[p.a, p.b].filter(v => v < 65535), ...resultat.propositions.map(q => Math.max(q.a, q.b)))))), resultat.rejoues.has(i) || rejouer([i])
  const f = document.querySelector(`.fiche[data-i="${i}"]`), d = f.querySelector('.detail'), suite = d.querySelector('.suite')
  const echange = (m, aussi) => [aussi || `${m.minutes} min de moins`, ' ', aller(m, a_(situe(m))), `, ${m.euros ? `${euros(m.euros)} de plus par mois` : 'même loyer'}${m.euros && net(m) ? ` (${m.euros / m.minutes < 1 ? '' : 'environ '}${parMinute(m)} la minute)` : ''}.`]
  const gain = (q, m) => {
    const autre = q === 'a' ? 'b' : 'a', aussi = m && !ensemble() ? p[autre] - m[autre] : 0
    return h('li', {}, qui(q), m ? [' ', ...echange(m, aussi > 0 && `${m.minutes} min de moins pour ${q.toUpperCase()} et ${aussi} pour ${autre.toUpperCase()}`)]
      : ensemble() ? ' Aucun lieu plus proche dans vos limites.' : ` Impossible de raccourcir sans allonger le trajet de ${autre.toUpperCase()}, dans vos limites.`)
  }
  /** Un échange qui raccourcit les deux trajets, ou l'un sans toucher à l'autre. */
  const pourDeux = m => { const L = ['a', 'b'].filter(q => p[q] > m[q]); return [L.flatMap(q => [lettre(q), ' ']), ...echange({ ...m, minutes: p.a + p.b - m.a - m.b }, ensemble() ? `${p.a - m.a} min de moins` : L.map((q, k) => `${p[q] - m[q]}${k ? '' : ' min de moins'} pour ${q.toUpperCase()}`).join(' et '))].flat() }
  const depasse = depassements(p, p.loyer)
  remplir(d.querySelector('.place'), !r.propose && h('p', { class: 'verdict' }, depasse.length > 0 && `Hors de vos limites : ${enumerer(depasse)}. `, r.mieux ? ['Mieux ou aussi bien sur tout : ', aller(r.mieux, situe(r.mieux)), `, ${euros(r.mieux.loyer)}, ${r.mieux.a} min pour A et ${r.mieux.b} min pour B.`] : depasse.length ? '' : 'Aucun lieu dans vos limites ne fait mieux à la fois sur le loyer et sur les deux trajets' + (p.offres.rare ? ', mais presque rien ne s’y loue.' : ' : il mérite aussi d’être comparé.')),
    r.aCote && h('p', { class: 'note' }, h('strong', {}, 'Attention à l’adresse : '), `à moins de 500 m, ${r.aCote.commune === p.commune ? 'dans une autre zone' : 'côté ' + r.aCote.commune}, nous estimons le même logement à ${euros(r.aCote.l)}.`),
    p.jumeaux?.length > 0 && h('p', { class: 'note' }, 'Même gare, même loyer, un autre endroit : ', p.jumeaux.flatMap((q, k) => [k ? ' ; ' : '', aller(q, `à ${q.minutes} min à pied`), `, ${q.a} min pour A et ${q.b} pour B`]), '.'))
  remplir(suite,
    h('ul', { class: 'gains' },
      p.aubaine ? h('li', {}, ...pourDeux(p.aubaine))
        : commun(p) ? h('li', {}, ...pourDeux(p.minuteA))
          : p.minuteA || p.minuteB ? [gain('a', p.minuteA), !ensemble() && gain('b', p.minuteB)]
            : !p.moinsCher && p.minuteTotal && h('li', {}, 'Ici, raccourcir un trajet allonge l’autre. En additionnant les deux : ', echange(p.minuteTotal)),
      p.minuteA !== undefined && !(p.aubaine || p.minuteA || p.minuteB || p.minuteTotal || p.moinsCher) && h('li', {}, echangeFerme(p)),
      p.moinsCher && h('li', {}, 'Moins cher : ', aller(p.moinsCher, a_(situe(p.moinsCher))), `, ${euros(p.moinsCher.euros)} et ${p.moinsCher.minutes} min de moins au total, mais ${plusLong(p).replace(' de plus', ' min de plus')}.`)),
    vraiesOffres(p),
    !sansCarte && h('p', { class: 'vers-carte' }, h('button', { type: 'button', class: 'texte', onclick: () => { annoncer(); $('carte').scrollIntoView({ behavior: 'smooth', block: 'center' }) } }, 'Voir sur la carte')),
    itineraires(r),
    loyerEnDetail(p))
  completer(f)
  d.hidden = false; f.classList.add('ouverte'); f.querySelector('.tete').setAttribute('aria-expanded', 'true')
  carte?.choisir(p)
  const annoncer = () => carte?.annoncer(p, h('div', {}, survol(donnees.rang.get(i)), h('button', { type: 'button', class: 'texte', onclick: () => f.scrollIntoView({ behavior: 'smooth' }) }, 'Voir le détail')))
  carte?.bulle.remove()
  if (!depuis) return
  // la fiche du dessus vient de se refermer : celle qu'on touche reste sous le doigt
  if (depuis === 'liste') scrollBy({ top: hauteur() - avant, behavior: 'instant' })
  if (matchMedia('(min-width: 900px)').matches) f.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  else if (depuis === 'carte') annoncer()
  else if (depuis === 'lien' || f.getBoundingClientRect().top < 0 || [...d.querySelectorAll(':scope > .trajet')].at(-1).getBoundingClientRect().bottom > innerHeight) f.scrollIntoView({ behavior: 'smooth' })
}
function fermer() {
  E.i = null; detail = null; ecrireLien(); remplir($('ailleurs')); carte?.choisir(null); carte?.bulle.remove()
  document.querySelectorAll('.fiche.ouverte').forEach(f => { f.classList.remove('ouverte'); f.querySelector('.tete').setAttribute('aria-expanded', 'false'); f.querySelector('.detail').hidden = true })
}

// --- « Et ici ? » : une annonce face à la recherche en cours
const CHAMPS = { m2: { lire: lireM2, nom: 'Surface', attendu: 'de 10 à 200 m²' }, prix: { lire: lirePrix, nom: 'Loyer', attendu: 'de 100 à 20 000 € par mois' } }
const SUIVI = { nom: { lire: lireNom }, url: { lire: lireUrl, attendu: 'une adresse en https://' } } // ne changent rien au calcul
const illisible = c => !!$(c).value.trim() && !(CHAMPS[c] ?? SUIVI[c]).lire($(c).value)
const site = url => new URL(url).hostname.replace(/^www\./, '')
function aides() {
  $('m2').placeholder = E.surface; $('location-ici').options[0].textContent = `Non précisé (${LOUE[E.location]})`
  $('suivi').hidden = !E.annonce.ici; if (!E.annonce.ici) $('bati').hidden = !E.annonce.epoque
  for (const c of ['prix', 'm2', 'url']) { const faux = illisible(c); $(c).setAttribute('aria-invalid', faux); $(c + '-aide').textContent = faux ? `Attendu : ${(CHAMPS[c] ?? SUIVI[c]).attendu}` : c === 'm2' && /[.,]\d*[1-9]/.test($(c).value) ? `Comptée pour ${lireM2($(c).value)} m²` : '' }
  const { nom, url } = E.annonce; $('suivi').querySelector('summary').textContent = nom || url ? [nom, url && site(url)].filter(Boolean).join(', ') : 'Ajouter un nom ou un lien'
  if (illisible('url')) $('suivi').open = true
}
let amener = false // le prochain verdict doit être sous les yeux : l'annonce vient d'être validée
/** Fait défiler juste assez pour montrer le verdict et ses deux trajets, ou le message qui en tient lieu. */
function montrerVerdict() {
  const e = $('jugement').querySelector('.essentiel') ?? $('jugement').firstElementChild
  if (!e) return
  const defiler = () => e.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  amener = false; defiler(); plafonds.fait?.then(defiler, () => {}) // le plafond légal arrive après et pousse le verdict
}
let jugement = 0, juge = null // seule la dernière demande s'affiche ; `juge` : ce que montre le tableau, pour l'écrire à nouveau sans recalcul
async function juger(montrerPoint = false) {
  const jeton = ++jugement, ou = $('jugement'), faux = E.annonce.ici && resultat ? Object.keys(CHAMPS).filter(illisible) : []
  aides()
  const L = resultat ? annonces().slice(faux.length ? 1 : 0) : [], ouverte = !!E.annonce.ici && !faux.length // alors L[0] est l'annonce du formulaire
  juge = null; if (!ouverte) entourer()
  if (!ouverte || !L.length) remplir(ou, faux.length ? [h('p', { class: 'alerte' }, `Annonce pas encore jugée. ${faux.map(c => `${CHAMPS[c].nom} à corriger : ${CHAMPS[c].attendu}.`).join(' ')}`), suivi(E.annonce, noms().get(E.annonce), true)]
    : E.iciRefus && !E.annonce.ici && h('p', { class: 'alerte' }, 'Le lien place l’annonce hors d’Île-de-France, ou à un endroit illisible. Indiquez son adresse.'))
  if (amener && !ouverte) montrerVerdict()
  if (!L.length) return remplir($('comparaison'))
  try {
    const r = await demander('evaluer', { annonces: L.map(x => ({ ici: x.ici, prix: x.prix ?? undefined, surface: surfaceDe(x), location: locationDe(x) })) })
    if (jeton !== jugement) return
    if (ouverte) remplir(ou, r[0]?.zone ? verdictZone(r[0]) : r[0] ? verdict(r[0]) : [h('p', { class: 'alerte' }, 'Cette adresse est hors de la zone couverte : le site ne connaît que l’Île-de-France.'), !E.autres.length || gestes()])
    juge = { L, r, ouverte }; comparer(juge); entourer(montrerPoint); if (amener) montrerVerdict()
    direPied(); direVelo()
    if (montrerPoint && ouverte && !E.annonce.ici.zone) carte?.voir(E.annonce.ici)
    if (!r.some(x => x && !x.zone)) return
    await attendre(); if (jeton !== jugement) return
    const J = await demander('rejouer', {}).catch(e => { console.warn(e); return null })
    if (jeton !== jugement) return
    if (ouverte && r[0] && !r[0].zone) direJours(ou, J?.[0] ?? null, r[0])
    releverJours(juge.J = J)
  } catch (e) { console.warn(e); if (jeton === jugement) remplir($('comparaison')), remplir(ou, h('p', { class: 'alerte' }, `Les rues autour de ${L.length > 1 ? 'ces adresses' : 'cette adresse'} n’ont pas pu être chargées. Vérifiez votre connexion.`), h('div', { class: 'pistes' }, h('button', { type: 'button', onclick: () => juger() }, 'Réessayer'))) }
}
/** Place d'une annonce parmi les lieux de la recherche : `serre` si ceux qui font mieux le font de trop peu, `depasse` les limites franchies, `titre` le verdict en quelques mots. */
function place({ possibles, nombre: n, mieux, l, ...r }) {
  const serre = auNiveau({ ...r, l }, mieux.map(q => ({ ...q, l: q.loyer }))), depasse = depassements(r, l)
  return { serre, depasse, titre: !possibles ? 'Rien à quoi la comparer' : !n ? depasse.length ? 'Hors de vos limites' : 'Aucun lieu ne fait mieux' : serre ? 'Au niveau des meilleurs' : n > 1 ? `${nombre.format(n)} lieux font mieux` : 'Un lieu fait mieux' }
}
/** L'annonce du formulaire a-t-elle la surface et la location de la recherche ? Sinon, la fiche d'un lieu donnerait un autre loyer que le verdict. */
const memeBase = () => surfaceDe(E.annonce) === E.surface && locationDe(E.annonce) === E.location
function verdict(r) {
  const { l, estime, nombre: n, mieux } = r, { ici: adresse, prix: demande } = E.annonce, m2 = surfaceDe(E.annonce), loue = LOUE[locationDe(E.annonce)], { serre, depasse, titre } = place(r)
  const max = Math.max(...[r.a, r.b].filter(v => v < 65535), ...mieux.flatMap(q => [q.a, q.b]), 1)
  const bas = Math.min(r.bas, l), haut = Math.max(r.haut, l), cote = v => 3 + 94 * (v - bas) / (haut - bas || 1), ecart = l - estime
  const ici = q => q.commune === r.commune && q.repere?.nom === r.repere?.nom ? 'Même quartier, au loyer estimé : ' : ''
  const versus = q => ici(q) + [l - q.loyer > 0 ? `${euros(l - q.loyer)} de moins` : 'même loyer', ...['a', 'b'].filter(c => !(c === 'b' && ensemble())).map(c => { const qui = ensemble() ? '' : ` pour ${c.toUpperCase()}`, m = r[c] - q[c]; return m === Infinity ? `trajet possible${qui}` : m ? `${m} min de moins${qui}` : `même durée${qui}` })].join(', ')
  const rien = !r.possibles, lien = q => memeBase() ? aller(q, situe(q)) : h('strong', {}, situe(q, false))
  return h('div', { class: 'jugee' },
    h('div', { class: 'essentiel' }, h('h2', {}, titre),
    h('p', {}, depasse.length > 0 && `${n || rien ? 'Hors de vos limites' : 'Ce qui dépasse'} : ${enumerer(depasse)}. `, rien ? 'Aucun lieu ne tient dans vos limites : élargissez-les pour situer cette annonce.'
      : !n ? 'Dans vos limites, aucun autre lieu n’offre à la fois un loyer et deux trajets au moins aussi bons.'
        : serre ? `${n > 1 ? `${nombre.format(n)} lieux font` : 'Un lieu fait'} un peu mieux, mais de moins de ${PRES.minutes} min au total et de moins de ${euros(PRES.euros)} : c’est plus fin que la précision de nos chiffres.`
          : 'Au moins aussi bien sur le loyer et les deux trajets, et mieux sur l’un des trois.', !demande && ' Sans loyer demandé, nous prenons le loyer estimé à cet endroit.', !memeBase() && ` Tous les loyers sont estimés pour un logement ${loue} de ${m2}\u00a0m².`),
    trajet(r, 'a', max), trajet(r, 'b', max)),
    h('div', { class: 'apied' }), // rempli par direPied
    h('div', { class: 'avelo' }), // rempli par direVelo
    h('p', { class: 'note' }, `${adresse.nom}, ${m2} m²${E.annonce.m2 === null ? ' supposés' : ''}${E.annonce.location ? `, ${loue}` : ''}`),
    selon(autresHeures(r)),
    n > 0 && h('ul', { class: 'mieux' }, mieux.map(q => h('li', {}, lien(q), ` ${euros(q.loyer)}, A ${q.a} min, B ${q.b} min`, h('small', {}, versus(q))))),
    h('div', { class: 'suite' },
      h('h3', {}, !demande ? `Loyer estimé : ${euros(estime)}` : Math.abs(ecart) < 10 ? `${euros(l)}, comme l’estimation` : `${euros(l)}, soit ${euros(Math.abs(ecart))} de ${ecart > 0 ? 'plus' : 'moins'} que l’estimation`),
      h('div', { class: 'echelle', 'aria-hidden': 'true' }, h('span', { style: `left:${cote(r.bas)}%;width:${cote(r.haut) - cote(r.bas)}%` }), h('i', { style: `left:${cote(estime)}%` }), demande && h('b', { style: `left:${cote(l)}%` })),
      h('p', {}, `${r.commune}, ${m2} m², ${loue} : environ ${euros(estime)}, 8 annonces sur 10 ${entre(r)}.`, demande && (E.annonce.m2 === null ? SUPPOSEE() : situerPrix(r.portee))),
      plafondAnnonce(E.annonce, { code: r.code, sur: /\b\d{5}\b/.test(adresse.nom), rue: !numerotee(adresse.nom) }, M => M.disque(adresse.la, adresse.lo, numerotee(adresse.nom) ? 30 : 300))),
    itineraires(r),
    h('p', { class: 'note' }, 'Trajets calculés depuis cette adresse ; ceux des autres lieux, depuis le centre de leur carré de 200 m.' + (resultat.retour ? ' Chaque durée est la moyenne de l’aller et du retour.' : '') + ' Les autres loyers sont des estimations par commune, et par zone dans Paris, pour un appartement ' + loue + '.', reserves(r, m2)),
    h('ul', { class: 'prudence' }, prudence(r, false)),
    !E.autres.length && gestes())
}

// --- Une annonce sans adresse : tous les endroits possibles, un verdict seulement s'il est le même partout
/** Le contour des endroits possibles de l'annonce du formulaire, sur la carte. */
function entourer(montrer) { const r = juge?.ouverte && juge.r[0]; carte?.entourer(r?.zone && r.lieux ? r.lieux.map(i => donnees.rang.get(i)) : [], montrer) }
const PROBLEMES = {
  inconnue: 'Une des gares lues dans l’annonce n’est pas sur notre réseau.', ambigue: 'Deux gares portent ce nom : il faut aussi la commune, ou l’adresse.',
  aucun: 'Aucun logement loué dans le privé n’est à la fois à pied de ces gares et dans cette commune : l’un des deux est sans doute faux.'
}
const deA = (min, max, unite) => min === max ? unite(min) : `${nombre.format(Math.round(min))} à ${unite(max)}`
/** « 34 à 41 min » ; une borne sans trajet se dit. */
const etendue = ({ min, max }) => min === Infinity ? 'aucun trajet' : max === Infinity ? `${min} min ou plus, parfois aucun trajet` : deA(min, max, v => `${v} min`)
/** Titre du verdict et limites franchies partout, pour une annonce sans adresse. */
function placeZone({ possibles, carres, verdict, hors }) {
  const partout = [['budget', 'le loyer'], ['a', 'le trajet de A'], ['b', 'le trajet de B']].filter(([c]) => hors[c] === carres).map(([, dit]) => dit)
  return { partout, titre: !possibles ? 'Rien à quoi la comparer' : hors.tout === carres ? 'Hors de vos limites, où que ce soit' : verdict === 'battu' ? 'D’autres lieux font mieux, où que ce soit' : hors.tout || !verdict ? 'Cela dépend de l’endroit exact' : verdict === 'serre' ? 'Au niveau des meilleurs, où que ce soit' : 'Aucun lieu ne fait mieux, où que ce soit' }
}
/** Comme `situerPrix`, quand l'endroit exact est inconnu : la mise en garde seulement si elle vaut partout. */
const situerZone = ({ min, max }) => { const [x, y] = [min, max].map(v => Math.round(10 * v)); return x === y || min > .975 || max < .025 ? situerPrix((min + max) / 2) : ` D’après nos estimations, de ${x} à ${y} annonces comparables sur 10 sont à ce loyer ou moins, selon l’endroit.` }
/** Part des endroits possibles, en mots. */
const part = (n, sur) => n === sur ? 'partout' : n / sur < .1 ? 'presque nulle part' : n / sur > .9 ? 'presque partout' : `dans ${Math.round(10 * n / sur)} cas sur 10`
function verdictZone(r) {
  const { ici, prix } = E.annonce, m2 = surfaceDe(E.annonce)
  if (r.probleme) return [h('p', { class: 'alerte' }, PROBLEMES[r.probleme], ' Indiquez l’adresse, ou une gare, dans le champ Adresse.'), zoneModifiable(ici.zone)[0], !E.autres.length || gestes()]
  const { classes: { libre, serre, battu }, hors, carres, estime } = r, { titre, partout } = placeZone(r), fini = v => v < Infinity, max = Math.max(1, ...[r.a, r.b].flatMap(f => [f.min, f.max]).filter(fini))
  const ligne = q => h('div', { class: 'trajet zone' }, lettre(q), h('span', { class: 'barre' }, h('span', { class: q, style: fini(r[q].min) ? `margin-left:${100 * r[q].min / max * .97}%;width:${Math.max(3, 100 * ((fini(r[q].max) ? r[q].max : max) - r[q].min) / max)}%` : 'width:0' })), h('b', {}, etendue(r[q])))
  return h('div', { class: 'jugee' },
    h('div', { class: 'essentiel' }, h('h2', {}, titre),
      h('p', {}, !r.possibles ? 'Aucun lieu ne tient dans vos limites : élargissez-les pour situer cette annonce. ' : hors.tout === carres ? `${partout.length ? `Dépasse partout : ${enumerer(partout)}` : 'Chaque endroit possible dépasse au moins une limite'}. `
        : [hors.tout ? `Dépasse vos limites ${part(hors.tout, carres)}. ` : 'Tient partout dans vos limites. ', r.verdict === 'libre' ? 'Aucun lieu ne fait mieux. ' : r.verdict === 'serre' ? 'Au niveau des meilleurs. ' : r.verdict ? '' : `D’autres lieux font mieux ${part(battu + serre, carres)}${!serre || battu >= serre ? '' : battu ? ', mais souvent de peu' : ', mais de peu'}. `],
        `L’adresse manque : nous comptons ${carres > 1 ? `les ${nombre.format(carres)} carrés habités` : 'le seul carré habité'} où le logement peut être, ${carres > 1 ? 'entourés' : 'entouré'} sur la carte.`, !prix && ' Sans loyer demandé, nous prenons le loyer estimé à chaque endroit.'),
      ligne('a'), ligne('b')),
    zoneModifiable(ici.zone, r.elargi),
    h('div', { class: 'avelo' }),
    r.partout.length > 0 && [h('p', {}, 'Font mieux où que soit ce logement :'), h('ul', { class: 'mieux' }, r.partout.map(q => h('li', {}, memeBase() ? aller(q, situe(q)) : h('strong', {}, situe(q, false)), ` ${euros(q.loyer)}, A ${q.a} min, B ${q.b} min`)))],
    h('p', {}, `Loyer estimé ici pour ${m2} m², ${LOUE[locationDe(E.annonce)]} : ${deA(estime.min, estime.max, euros)} par mois, et 8 annonces sur 10 ${entre(r)}.`, prix && (E.annonce.m2 === null ? SUPPOSEE() : situerZone(r.portee))),
    plafondAnnonce(E.annonce, { code: ici.zone.commune, zone: true }, M => r.lieux.flatMap(i => M.carre(coinsDe(i)))),
    h('p', { class: 'note' }, `Durées depuis le centre de chaque carré de 200 m. ${ici.zone.pied && !r.elargi ? 'Zone resserrée au temps annoncé : sur des annonces simulées où ce temps était juste, 91 % des trajets restaient dans la fourchette, 98 % à une minute près.' : 'Sur 3\u00a0341 adresses tirées au hasard, 95 % donnaient des trajets dans la fourchette, 98 % à une minute près.'} Demandez l’adresse, ou la rue : tapée ci-dessus, elle donne les trajets exacts et les retards.`),
    !E.autres.length && gestes())
}
/** Les gares et la commune qui situent l'annonce, chacune retirable si la lecture s'est trompée, puis ce que le temps à pied annoncé y change : deux paragraphes. */
function zoneModifiable({ gares, commune, pied }, elargi) {
  const C = commune && donnees ? donnees.communes[donnees.codes.indexOf(commune)] ?? commune : null, n = gares.length + (C ? 1 : 0)
  const changer = (...zone) => { E.annonce.ici = faireZone(...zone); afficherAnnonce(); annoncee() }, serrees = gares.filter(g => pied?.[g])
  const jeton = (texte, reste) => h('span', { class: 'jeton' }, texte, n > 1 && h('button', { type: 'button', 'aria-label': `Ne pas tenir compte de « ${texte} »`, onclick: () => changer(reste.gares, reste.commune, pied) }, '×'))
  return [h('p', { class: 'jetons' }, 'Lieu retenu : ', gares.map(g => jeton(`à pied de ${g}`, { gares: gares.filter(x => x !== g), commune })), C && jeton(`à ${C}`.replace(/^à Le /, 'au ').replace(/^à Les /, 'aux '), { gares, commune: null })),
    serrees.length > 0 && h('p', { class: 'serree' }, `L’annonce dit ${enumerer(serrees.map(g => `${dite(pied[g])} à pied de ${g}`))}. `, elargi ? 'Aucun carré habité n’en est aussi près : nous cherchons jusqu’à 10 min à pied.'
      : [`Par prudence, nous cherchons jusqu’à ${enumerer(serrees.map(g => `${Math.round(rayon(pied[g]))} min`))}. `, h('button', { type: 'button', class: 'texte', onclick: () => changer(gares, commune) }, 'Élargir à 10 min')])]
}
/** « 5 min » ou « 350 m », tel que dit par l'annonce. */
const dite = ({ min, m }) => min ? `${nombre.format(min)}\u00a0min` : `${nombre.format(m)}\u00a0m`
/** La marche que dit l'annonce pour chaque gare d'une zone, là où elle resserre la recherche ; undefined s'il n'y en a pas. Deux temps pour une même gare : le plus long. */
function piedDe(gares, deduite, marches) {
  const P = gares.flatMap(g => { const X = marches.filter(x => x.gare === g || deduite && x.nom === 'gare').sort((x, y) => rayon(y) - rayon(x)); return X.length && rayon(X[0]) < 10 ? [[g, X[0].min ? { min: X[0].min } : { m: X[0].m }]] : [] })
  return P.length ? Object.fromEntries(P) : undefined
}
const faireZone = (gares, commune, pied) => ({ zone: { gares, commune, ...pied && gares.some(g => pied[g]) && { pied: Object.fromEntries(gares.filter(g => pied[g]).map(g => [g, pied[g]])) } }, nom: nommerZone(gares, commune && donnees.communes[donnees.codes.indexOf(commune)]) })

// --- Coller une annonce : le texte est lu ici (coller.mjs), seule son adresse part chez l'IGN
/** Deux textes sans grand-chose en commun : une autre annonce, pas une retouche. */
const autreTexte = (x, y) => { const mots = t => new Set(t.toLowerCase().match(/[\p{L}\d]+/gu) ?? []), X = mots(x), Y = mots(y), petit = Math.min(X.size, Y.size); return petit > 3 && [...X].filter(m => Y.has(m)).length < petit * .7 }
let collee = null, derniere = null, lecture = 0 // l'annonce que remplit le texte collé ; ce que la lecture précédente y avait mis ; seule la dernière lecture compte
const nomsLus = () => nomsLus.fait ??= Promise.all([import('./coller.mjs'), communesDesGares()]).then(([M, commune]) => ({ ...M, noms: M.preparerNoms(donnees.communes.map((nom, k) => ({ code: donnees.codes[k], nom })), donnees.gares.map(g => ({ ...g, commune: commune(g) }))) })).catch(e => { nomsLus.fait = null; throw e })
async function lireColle(malgre = false) {
  const texte = $('coller').value, ou = $('compris'), jeton = ++lecture
  if (!texte.trim()) return remplir(ou)
  // un second texte collé par-dessus le premier ne le remplace pas : l'avis donné à l'un passerait à l'autre
  const autre = collee === E.annonce && !!derniere && autreTexte(derniere.texte, texte), nouvelle = (autre || E.annonce !== collee) && !!E.annonce.ici
  if (nouvelle && annonces().length >= ANNONCES_MAX) return remplir(ou, h('p', { class: 'alerte' }, `${ANNONCES_MAX} annonces au plus : retirez-en une pour lire celle-ci.`))
  remplir(ou, h('p', { class: 'note' }, donnees ? 'Lecture de l’annonce…' : 'Lecture dès que les horaires sont chargés…'))
  if (!donnees) return
  try {
    const { lireAnnonce, noms } = await nomsLus(); if (jeton !== lecture) return
    const r = lireAnnonce(texte, noms), { adresse, gares, commune } = r, G = donnees.gares.filter(g => gares.valeur.includes(g.nom)); let point = null, dit = null
    if (r.loyer.refus && malgre !== true) {
      // l'annonce d'avant rejoint le tableau : ses valeurs, laissées dans le formulaire, passeraient pour celles du texte refusé
      if (nouvelle) { E.autres = annonces(); E.annonce = vierge(); collee = derniere = null; frappes.forEach(f => f.annuler()); frappes.clear(); afficherAnnonce(true); annoncee() }
      return remplir(ou, h('p', { class: 'alerte' }, `${r.loyer.dit} Annonce non ajoutée : ce site compare des logements entiers, loués au mois.`), h('div', { class: 'pistes' }, h('button', { type: 'button', onclick: () => lireColle(true) }, 'Lire quand même')))
    }
    const pied = piedDe(gares.valeur, gares.deduite, r.marches)
    const cle = JSON.stringify([adresse.valeur, gares.valeur, commune.valeur?.code, pied]), deja = !autre && collee === E.annonce && derniere?.cle === cle
    if (adresse.valeur && !commune.hors && !deja) try {
      const t = await localiser(adresse.valeur, commune.valeur, G.map(g => ({ ...g, commune: noms.listeGares.find(x => x.nom === g.nom)?.commune })))
      if (t.lieu) { point = { nom: t.lieu.nom, la: +t.lieu.la.toFixed(5), lo: +t.lieu.lo.toFixed(5) }; dit = t.numero ? `Le n° ${t.numero} est inconnu de l’IGN : le calcul part d’un point de la rue.` : adresse.numero ? null : 'Sans numéro : le calcul part d’un point de la rue.' }
      else dit = t.voisine ? `L’IGN n’a trouvé ici que « ${t.voisine.split(',')[0]} », une autre voie : si c’est la bonne, tapez-la dans le champ Adresse.` : t.plusieurs ? 'Plusieurs rues portent ce nom : précisez dans le champ Adresse.' : 'Introuvable à cet endroit : vérifiez dans le champ Adresse.'
    } catch (e) { console.warn(e); dit = 'Le service d’adresses ne répond pas : adresse non située.' }
    if (jeton !== lecture) return
    // un point donné par l'IGN loin des gares citées : l'une des deux lectures est fausse
    if (point && G.length && !G.some(g => Math.hypot(g.la - point.la, (g.lo - point.lo) * .66) < .018)) dit = `Cette adresse est à plus de 2 km de ${enumerer(gares.valeur)} : vérifiez.`
    if (nouvelle && (autre || E.annonce !== collee)) { E.autres = annonces(); E.annonce = vierge() } else if (autre) E.annonce = vierge()
    const avant = collee === E.annonce ? derniere : null, ici = point ?? (!commune.hors && (gares.valeur.length || commune.valeur) ? faireZone(gares.valeur, commune.valeur?.code ?? null, pied) : null)
    const prix = r.loyer.valeur && lirePrix(`${r.loyer.valeur}`.replace('.', ',')), m2 = r.m2.valeur && lireM2(`${r.m2.valeur}`.replace('.', ','))
    // une correction faite à la main reste, tant que le texte dit la même chose
    if (!avant || avant.prix !== prix) E.annonce.prix = prix, E.annonce.charges = prix && r.loyer.part != null ? Math.round(r.loyer.part) : null
    if (!avant || avant.m2 !== m2) E.annonce.m2 = m2
    if (!avant || avant.pieces !== r.pieces.valeur) E.annonce.pieces = r.pieces.valeur
    if (!avant || avant.epoque !== r.epoque.valeur) E.annonce.epoque = r.epoque.valeur
    E.annonce.type = r.type
    if (!avant || avant.location !== r.location.valeur) E.annonce.location = r.location.valeur
    if (!deja) E.annonce.ici = ici
    derniere = { texte, cle, prix, m2, pieces: r.pieces.valeur, epoque: r.epoque.valeur, location: r.location.valeur, marches: r.marches, dit: deja ? derniere.dit : dit }; collee = E.annonce
    frappes.forEach(f => f.annuler()); frappes.clear(); afficherAnnonce(true); remplir(ou, nouvelle && h('p', { class: E.annonce.ici ? 'note' : 'alerte' }, E.annonce.ici ? 'Annonce ajoutée au tableau, sans toucher aux précédentes.' : 'Pas encore au tableau : cette annonce y entrera quand son lieu sera connu. Les précédentes sont gardées.'), compris(r, derniere.dit)); amener = !!E.annonce.ici
    if (E.annonce.ici || nouvelle) annoncee(); else { aides(); $('compris').scrollIntoView({ block: 'nearest' }) }
    if (matchMedia('(pointer: coarse)').matches) $('coller').blur() // le clavier du téléphone cacherait le verdict
  } catch (e) { console.warn(e); if (jeton === lecture) remplir(ou, h('p', { class: 'alerte' }, 'La lecture n’a pas pu être chargée. Vérifiez votre connexion, ou remplissez les champs.'), h('div', { class: 'pistes' }, h('button', { type: 'button', onclick: () => lireColle(malgre) }, 'Réessayer'))) }
}
/** Ce qui a été lu, chaque valeur avec le passage d'où elle vient, puis ce qui a été laissé de côté. */
function compris({ loyer, m2, pieces, epoque, location, adresse, gares, commune, ignores }, ditAdresse) {
  const cite = X => X.map(([avant, vu, apres]) => h('q', {}, avant, h('mark', {}, vu), apres))
  const ligne = (terme, valeur, extraits, dit, manque) => (valeur || dit || manque) && [h('dt', {}, terme), h('dd', {}, valeur ? h('b', {}, valeur) : h('b', { class: 'absent' }, 'à remplir'), cite(extraits ?? []), dit && h('span', { class: 'doute' }, dit))]
  const hors = loyer.charges === 'hc' ? 'Hors charges : ajoutez-les au loyer, sinon le verdict est trop favorable.' : loyer.dit, borne = (v, lue, texte) => v !== null && lue === null ? texte : null
  const lieux = adresse.valeur || gares.valeur.length || commune.valeur
  return [h('h3', {}, 'Lu dans l’annonce, à vérifier'), h('dl', {},
    ligne('Loyer', loyer.valeur !== null && eurosFins(loyer.valeur), loyer.extraits, hors, true),
    ligne('Surface', m2.valeur !== null && `${nombre.format(m2.valeur)}\u00a0m²`, m2.extraits, borne(m2.valeur, derniere.m2, 'Nos estimations vont de 10 à 200 m² : surface non reprise.') ?? (m2.dit && (m2.valeur === null ? `${m2.dit} En attendant, le loyer est comparé pour ${E.surface}\u00a0m², la surface de votre recherche.` : m2.dit)) ?? (m2.valeur !== null && m2.valeur !== derniere.m2 ? `Comptée pour ${derniere.m2} m².` : null), true),
    pieces.valeur && ligne('Pièces', pieces.valeur === 4 ? '4 ou plus' : `${pieces.valeur}`, pieces.extraits),
    epoque.valeur && ligne('Immeuble', EPOQUES[epoque.valeur], epoque.extraits),
    (location.valeur || location.dit) && ligne('Loué', location.valeur && LOCATION[location.valeur], location.extraits, location.dit),
    ligne('Adresse', adresse.valeur, adresse.extraits, ditAdresse ?? adresse.dit),
    ...gares.valeur.map((g, k) => ligne(k ? 'et' : 'À pied de', g, gares.extraits.slice(k, k + 1), gares.deduite && 'Le texte dit « la gare » sans la nommer : déduite de la commune.')),
    ligne('Commune', commune.valeur?.nom, commune.extraits, commune.valeur || commune.hors || /^Plusieurs/.test(commune.dit) ? commune.dit : null),
    !lieux && !commune.hors && ligne('Lieu', null, [], 'Aucun lieu sûr dans ce texte : indiquez-le dans le champ Adresse.', true)),
    ignores.length > 0 && h('p', { class: 'note' }, `Laissé de côté : ${ignores.join(' ; ')}.`)]
}

// --- À pied : le temps que dit le texte collé, face au nôtre
let demandePied = 0
async function direPied() {
  const jeton = ++demandePied, ou = $('jugement').querySelector('.apied'), dites = collee === E.annonce ? derniere.marches : []
  if (!ou || !dites.length) return
  try {
    const M = (await demander('marches', { ici: E.annonce.ici, dites }))?.map((m, k) => m && { ...m, x: dites[k] }).filter(Boolean) ?? []
    if (jeton !== demandePied || !M.length) return
    const lieu = ({ x, nom }) => x.gare ? nom : `${x.nom} (${nom})`.replace(/^[a-z]/, c => c.toUpperCase()), temps = ({ secondes: s }) => s === Infinity ? 'plus de 30\u00a0min' : `${Math.max(1, Math.round(s / 60))}\u00a0min`, exacte = /^\d/.test(E.annonce.ici.nom), trop = M.filter(m => exacte && m.trop), bien = M.filter(m => !trop.includes(m)) // sans numéro, la rue peut être longue : pas d'alerte
    remplir(ou, trop.length > 0 && h('div', { class: 'alerte' }, trop.map(m => h('p', {}, h('strong', {}, `${lieu(m)} : l’annonce dit ${dite(m.x)}, nous trouvons ${temps(m)} à pied.`))), h('p', {}, 'Vérifiez l’adresse, ou demandez d’où vient ce temps.')),
      bien.length > 0 && h('p', { class: 'note' }, `À pied : ${bien.map(m => `${lieu(m)}, ${dite(m.x)} selon l’annonce, ${temps(m)} selon nous`).join(' ; ')}.${exacte ? '' : ' Sans numéro, notre point de départ est approximatif : l’écart peut venir de là.'}`))
  } catch (e) { console.warn(e) } // un complément : sans lui, le verdict reste entier
}

// --- À vélo jusqu'à la gare, pour l'annonce du formulaire : à côté du verdict, qui reste sans vélo
let demandeVelo = 0
async function direVelo() {
  const jeton = ++demandeVelo, ou = $('jugement').querySelector('.avelo'), r = juge?.ouverte && juge.r[0]
  if (!ou || !r) return
  if (!E.velo) return remplir(ou)
  if (r.zone) return remplir(ou, h('p', { class: 'note' }, 'À vélo jusqu’à la gare : il faut l’adresse de l’annonce.'))
  const titre = h('h3', {}, 'À vélo jusqu’à la gare')
  remplir(ou, titre, h('p', { class: 'note' }, 'Calcul en cours…'))
  try {
    const V = await demander('velo', { ici: E.annonce.ici, qui: [...E.velo] })
    if (jeton === demandeVelo && V) remplir(ou, titre, [...E.velo].flatMap(q => gainVelo(q, r, V[q])), noteVelo())
  } catch (e) { console.warn(e); if (jeton === demandeVelo) remplir(ou, titre, h('p', { class: 'alerte' }, 'Les temps à vélo n’ont pas pu être chargés. Vérifiez votre connexion.'), h('div', { class: 'pistes' }, h('button', { type: 'button', onclick: direVelo }, 'Réessayer'))) }
}
/** Ce que le vélo change pour `q` : `r` sans vélo, `v` avec (voir velo.mjs). */
function gainVelo(q, r, v) {
  const sans = r[q], max = limite('max' + q.toUpperCase()), dit = (...x) => h('p', {}, lettre(q), ' ', ...x)
  if (v.duree === Infinity) return dit(v.connu ? 'Aucune gare de train à 15 min de vélo ne mène au travail à ces heures.' : 'Temps à vélo inconnus ici : trop peu de logements loués autour de cette adresse.')
  if (v.duree >= sans) return dit(`Le vélo ne ferait rien gagner : ${v.duree} min, contre ${sans} sans vélo.`)
  const [aller, retour] = v.velo.map(s => Math.max(1, Math.round(s / 60))), tient = (r.jours?.[q] ?? [sans]).some(m => m > max) && v.jours.every(m => m <= max)
  return [dit(h(sans - v.duree < PRES.minutes ? 'span' : 'strong', {}, sans < 65535 ? `${sans - v.duree} min de moins` : 'Trajet possible'), ` : ${v.duree} min${sans < 65535 ? ` au lieu de ${sans}` : ''}`, v.jours.length > 1 && ` (aller ${v.jours[0]} min, retour ${v.jours[1]} min)`,
    `. Gare : ${v.gare}, à ${aller} min de vélo${retour && retour !== aller ? ` (${retour} au retour)` : ''}.`, tient && ` ${q.toUpperCase()} tient alors dans sa limite de ${max} min.`, sans - v.duree < PRES.minutes && ' C’est plus fin que la précision de nos chiffres.'),
    itineraire(q, v.trajets[0] && { ...v.trajets[0], velo: true }), v.trajets.length > 1 && itineraireRetour(q, v.trajets[1] && { ...v.trajets[1], velo: true })]
}
const noteVelo = () => h('p', { class: 'note' }, `Le verdict ${E.autres.length ? 'et le tableau restent' : 'reste'} sans vélo. Compté : 15 min de vélo au plus, à 15 km/h, et 3 min pour ${resultat.retour ? 'attacher ou reprendre le vélo, laissé à la même gare matin et soir' : 'attacher le vélo'}. Ignorés : le relief, les places de stationnement et les retards.`, resultat.critere && ` Trajets détaillés à l’heure choisie, pas pour la durée ${DITE[resultat.critere]}.`)

// --- Plusieurs annonces côte à côte : laquelle choisir, selon ce que valent une minute et un m² pour chacun
/** Le bouton de chaque annonce qui avait le curseur le retrouve quand le tableau est réécrit : [annonce, rôle]. */
const porteur = new WeakMap(), porte = (x, role, e) => { porteur.set(e, [x, role]); return e }
/** État, avis de chacun, lien web et retrait d'une annonce. */
const suivi = (x, nom, long) => h('div', { class: 'suivi' },
  porte(x, 'etat', h('select', { 'aria-label': `État de « ${nom} »`, onchange: e => { x.etat = e.target.value || null; suivre() } }, [['', 'À visiter'], ...Object.entries(ETATS)].map(([v, dit]) => h('option', { value: v, selected: v === (x.etat ?? '') }, dit)))),
  x.url && porte(x, 'url', h('a', { class: 'texte', href: x.url, target: '_blank', rel: 'noopener noreferrer' }, `Voir sur ${site(x.url)}`)),
  porte(x, 'retirer', h('button', { type: 'button', class: 'texte', 'aria-label': `Retirer « ${nom} »`, onclick: () => retirer(x) }, long ? `Retirer « ${nom} »` : 'Retirer')),
  h('span', { class: 'avis' }, ['a', 'b'].map(q => { const c = 'avis' + q.toUpperCase(); return h('span', {}, lettre(q), porte(x, c, h('select', { 'aria-label': `Avis de ${q.toUpperCase()} sur « ${nom} »`, onchange: e => { x[c] = e.target.value || null; suivre() } }, [['', 'Avis ?'], ...Object.entries(AVIS)].map(([v, dit]) => h('option', { value: v, selected: v === (x[c] ?? '') }, dit))))) })))
/** Sous le verdict d'une annonce seule, ou sous le tableau dès qu'il y en a d'autres. */
const gestes = () => h('div', { class: 'gestes' }, !E.autres.length && suivi(E.annonce, noms().get(E.annonce), true), h('div', { class: 'pistes' },
  E.annonce.ici && annonces().length < ANNONCES_MAX && h('button', { type: 'button', onclick: () => { ouvrirAnnonce(vierge(), annonces()); $('coller').focus() } }, E.autres.length ? 'Ajouter une annonce' : 'Comparer à une autre annonce'),
  !E.annonce.ici && h('button', { type: 'button', onclick: () => ouvrirAnnonce(E.autres[0], E.autres.slice(1)) }, 'Ne pas en ajouter')),
  annonces().length >= ANNONCES_MAX && h('p', { class: 'note' }, `${ANNONCES_MAX} annonces au plus : retirez-en une pour en ajouter.`))
/** Les valeurs de A et de B : ces champs restent en place quand le tableau est réécrit, pour ne pas perdre la frappe. */
const haut = h('div'), corps = h('div'), titreCalage = h('summary'), corpsCalage = h('div'), calage = h('details', { class: 'calage volet' }, titreCalage, corpsCalage), accord = h('div', { class: 'accord', role: 'status' }), saisies = {}
const titreValeurs = h('summary'), valeurs = h('details', { class: 'valeurs volet' }, titreValeurs, h('div', { role: 'group', 'aria-label': 'Ce que valent une minute et un m² pour chacun' },
  h('p', {}, 'De votre poche, par mois, combien paieriez-vous pour…'),
  h('div', { class: 'grille' }, h('span'), h('span', {}, 'une minute de moins sur votre trajet'), h('span', {}, 'un m² de plus'),
    ['a', 'b'].flatMap(q => [lettre(q), ...['minute', 'm2'].map(quoi => {
      const aide = h('small', { id: `valeur-${quoi}-${q}-aide` }), champ = h('input', { id: `valeur-${quoi}-${q}`, type: 'text', inputmode: 'decimal', maxlength: 7, placeholder: '€', autocomplete: 'off', 'aria-label': `${q.toUpperCase()} : valeur ${quoi === 'm2' ? 'd’un m² de plus' : 'd’une minute de moins'}, en euros par mois`, 'aria-describedby': aide.id })
      saisies[quoi + q] = { q, quoi, champ, aide }
      return h('div', {}, champ, aide)
    })])),
  h('p', { class: 'note' }, 'Pour chacun : la moitié du loyer, son trajet et la surface, à ses propres valeurs. À deux : la somme des deux.')))
const TRAJETS = 40 // par mois : 20 jours, aller et retour
function aidesValeurs() {
  for (const { q, quoi, champ, aide } of Object.values(saisies)) {
    const faux = !!champ.value.trim() && lireValeur(champ.value) === null, v = E.valeurs[q][quoi]; champ.setAttribute('aria-invalid', faux)
    remplir(aide, faux ? 'Attendu : de 0 à 200 €' : quoi === 'minute' && v > 0 && `soit ${euros(v * 60 / TRAJETS)} l’heure`)
  }
  const faux = ['a', 'b'].map(q => $('minute-' + q)).filter(c => { const f = !!c.value.trim() && lireValeur(c.value) === null; c.setAttribute('aria-invalid', f); return f })
  $('minute-faux').textContent = faux.length ? 'Attendu : de 0 à 200\u00a0€' : ''
  const dites = ['a', 'b'].map(q => [q, [['minute', '/min'], ['m2', '/m²']].filter(([quoi]) => E.valeurs[q][quoi] !== null).map(([quoi, par]) => `${decimal.format(E.valeurs[q][quoi])}\u00a0€${par}`)]).filter(([, L]) => L.length)
  remplir(titreValeurs, h('span', { class: 'resume' }, dites.length ? ['Vos valeurs :', ...dites.map(([q, L]) => h('span', {}, lettre(q), ` ${L.join(', ')}`))] : 'Dites ce que vaut une minute pour chacun'))
}
const decimal = new Intl.NumberFormat('fr-FR', { useGrouping: false })
const valeurEcrite = (q, quoi) => E.valeurs[q][quoi] === null ? '' : decimal.format(E.valeurs[q][quoi])
function afficherValeurs() { for (const { q, quoi, champ } of Object.values(saisies)) champ.value = valeurEcrite(q, quoi); for (const q of ['a', 'b']) $('minute-' + q).value = valeurEcrite(q, 'minute'); aidesValeurs() }
/** Une valeur tapée dans `champ` ; `jumeau` : l'autre champ de la même valeur (tableau d'annonces, liste des lieux). Une minute range aussi les lieux. */
function prendreValeur(q, quoi, champ, jumeau) {
  const v = lireValeur(champ.value), change = v !== E.valeurs[q][quoi]; E.valeurs[q][quoi] = v
  if (change && jumeau) jumeau.value = valeurEcrite(q, quoi)
  aidesValeurs(); if (!change) return
  suivre(); if (quoi === 'minute') classer()
}
/** Qui a dit non à cette annonce. */
const refusent = x => ['A', 'B'].filter(q => x['avis' + q] === 'non')
/** Ce que chacun choisirait parmi les annonces départagées `C`, le choix commun, ce qu'il coûte à l'un et à l'autre, et les avis donnés. */
function direAccord(C, D, floues) {
  const nom = i => `«\u00a0${C[i].nom}\u00a0»`, choix = q => D[q] && nom(D[q].choix), L = [], commun = D.commun
  if (commun) {
    const z = commun.choix, perte = q => D[q].ecarts[z], perdants = ['a', 'b'].filter(q => perte(q) >= .5), refus = refusent(C[z])
    if (!perdants.length) L.push(h('p', {}, refus.length ? [h('strong', {}, `En tête selon vos chiffres, mais ${enumerer(refus)} ${refus.length > 1 ? 'ont' : 'a'} dit non : ${nom(z)}`), '. Une raison que ces chiffres ne voient pas ?'] : [h('strong', {}, `D’accord à deux : ${nom(z)}`), ', en tête pour A comme pour B.']))
    else L.push(h('p', {}, D.a.choix === D.b.choix ? '' : `Chacun de son côté, A choisirait ${choix('a')}, B ${choix('b')}. `, h('strong', {}, `À deux${refus.length ? `, selon vos chiffres seulement (${enumerer(refus)} ${refus.length > 1 ? 'ont' : 'a'} dit non)` : ''} : ${nom(z)}`), `. ${enumerer(perdants.map(q => `${q.toUpperCase()} y perd l’équivalent de ${euros(perte(q))} par mois`))} face à son propre choix${perdants.length < 2 ? `, ${perdants[0] === 'a' ? 'B' : 'A'} rien` : ''}.`))
    // 5 min d'erreur sur un seul trajet : de quoi passer devant ?
    const { a, b } = E.valeurs, marge = commun.ecarts[commun.suivant]
    L.push(h('p', { class: 'note' }, marge < .5 ? `À égalité avec ${nom(commun.suivant)}.` : marge <= erreur({ a: a.minute, b: b.minute }) ? `Choix serré : ${nom(commun.suivant)} suit à ${euros(marge)} par mois, et ${PRES.minutes} min d’erreur sur un trajet suffiraient à l’inverser.` : `${nom(commun.suivant)} suit à ${euros(marge)} par mois.`))
  } else for (const q of ['a', 'b']) if (D[q]) L.push(h('p', {}, h('strong', {}, `De son côté, ${q.toUpperCase()} choisirait ${choix(q)}`), `. Avec la valeur d’une minute pour ${q === 'a' ? 'B' : 'A'}, vous verrez si vous êtes d’accord.`))
  for (const q of ['a', 'b']) if (!D[q] && E.valeurs[q].m2 !== null) L.push(h('p', { class: 'note' }, `Il manque la valeur d’une minute pour ${q.toUpperCase()}.`))
  for (const q of ['a', 'b']) if (D[q] && D[q].choix !== commun?.choix && C[D[q].choix]['avis' + q.toUpperCase()] === 'non') L.push(h('p', { class: 'note' }, `${q.toUpperCase()} a pourtant dit non à ${choix(q)} : une raison que ces chiffres ne voient pas ?`))
  if (floues && L.length) L.push(h('p', { class: 'note' }, 'Entre annonces avec adresse. Les autres sont situées dans le tableau.'))
  remplir(accord, L)
}
/** Où les avis donnés se rejoignent et où ils s'opposent. */
function direAvis(X) {
  const noms = f => { const L = X.filter(f).map(x => `«\u00a0${x.nom}\u00a0»`); return L.length && enumerer(L) }, L = [['Oui de vous deux', x => x.avisA === 'oui' && x.avisB === 'oui'], ['Pas d’accord', x => x.avisA && x.avisB && x.avisA !== x.avisB && [x.avisA, x.avisB].includes('non')], ['Non de vous deux', x => x.avisA === 'non' && x.avisB === 'non']].map(([dit, f]) => [dit, noms(f)]).filter(([, n]) => n)
  return L.length > 0 && h('p', { class: 'opinions' }, L.map(([dit, n]) => `${dit} : ${n}.`).join(' '))
}
const deplies = new WeakSet() // annonces dont le détail est ouvert, pour le rester quand le tableau est réécrit
/** Le détail replié d'une ligne du tableau : sa place dans la région, ses jours à l'heure, son état et les avis. */
function precisions(x) {
  const avis = ['a', 'b'].filter(q => x['avis' + q.toUpperCase()]), hors = x.etat === 'ecartee'
  return h('details', { class: 'volet precisions', open: deplies.has(x.x), ontoggle: e => deplies[e.target.open ? 'add' : 'delete'](x.x) },
    porte(x.x, 'detail', h('summary', {}, h('span', { class: 'resume' }, ETATS[x.etat] ?? 'À visiter', avis.length ? avis.map(q => h('span', {}, lettre(q), ` ${AVIS[x['avis' + q.toUpperCase()]].toLowerCase()}`)) : h('i', {}, 'avis et détails')))),
    x.titre && !hors && x.titre !== 'Hors de vos limites' && h('small', {}, `Face à la région : ${x.titre[0].toLowerCase()}${x.titre.slice(1)}.`),
    x.r && !x.r.probleme && !x.r.zone && x.r.a < 65535 && x.r.b < 65535 && !hors && h('small', { 'data-releve': x.k }, 'Retards réels : calcul en cours…'), suivi(x.x, x.nom))
}
/** Écart trop petit pour départager deux annonces. */
const proches = (x, y) => Math.abs(x.r.l - y.r.l) < PRES.euros && Math.abs(x.r.a + x.r.b - y.r.a - y.r.b) < PRES.minutes && Math.abs(x.m2 - y.m2) < 5
/** Tableau des annonces `L`, jugées par `r` ; `ouverte` : la première est dans le formulaire. Seules celles qui tiennent dans les limites sont départagées. */
const courte = ({ min, max }) => [min, max].every(v => v === Infinity) ? '—' : min === max ? `${min} min` : max === Infinity ? `${min} min +` : `${min}–${max} min`
function comparer({ L, r, ouverte }) {
  const ou = $('comparaison')
  if (!E.autres.length) return remplir(ou)
  if (!ou.contains(corps)) remplir(ou, haut, valeurs, accord, corps, calage)
  const N = noms(L), court = x => x.ici.nom.split(',')[0], ecartees = L.filter(x => x.etat === 'ecartee').length, floues = L.filter((x, k) => x.etat !== 'ecartee' && r[k]?.zone).length, prixDe = x => x.r?.probleme ? 0 : x.r?.zone ? x.r.l.min : x.r?.l ?? 0
  const X = L.map((x, k) => ({ ...x, x, r: r[k], k, m2: surfaceDe(x), nom: N.get(x), ...r[k] && (!r[k].zone ? place(r[k]) : !r[k].probleme && r[k].hors.tout < r[k].carres && { titre: placeZone(r[k]).titre }) }))
  const possible = x => x.r && !x.r.zone && x.r.a < 65535 && x.r.b < 65535, C = X.filter(x => x.etat !== 'ecartee' && possible(x) && !x.depasse.length).sort((x, y) => x.r.l - y.r.l || x.r.a + x.r.b - y.r.a - y.r.b)
  arbitrer(C.map(({ r: { a, b, l }, m2 }) => ({ a, b, l, m2 }))).forEach((v, k) => Object.assign(C[k], v))
  const D = departager(C.map(({ r: { a, b, l }, m2 }) => ({ a, b, l, m2 })), E.valeurs), vues = [['commun', 'à deux'], ['a', 'pour A'], ['b', 'pour B']].filter(([v]) => D[v])
  C.forEach((x, k) => { x.rangCommun = D.commun?.ecarts[k] ?? 0 })
  // annonces sans adresse : chaque endroit possible face à toutes les autres, aux valeurs de la minute de la liste
  const vagues = X.filter(x => x.etat !== 'ecartee' && x.r?.zone && !x.r.probleme && x.r.hors.tout < x.r.carres), T = [...C, ...vagues], v = minutes(), parM2 = (E.valeurs.a.m2 ?? 0) + (E.valeurs.b.m2 ?? 0), comparees = vagues.length > 0 && T.length > 1
  if (comparees) situer(T.map(({ r, m2 }) => ({ m2, points: r.zone ? r.points : [r] })), (p, m2) => reunis(p, v) - parM2 * m2).forEach((s, k) => { const x = T[k]; x.s = { ...s, face: T[s.rival] }; if (x.r.zone) x.rangCommun = -s.chance })
  const tetes = C.filter(x => x.de !== null), restantes = C.filter(x => x.battu === null), qs = ensemble() ? ['a'] : ['a', 'b'], prix = v => v < .5 ? '1\u00a0€' : euros(v)
  const seul = (x, f) => restantes.every(y => y === x || f(y) > f(x))
  /** Ce que cette annonce offre de plus que l'autre. */
  const plus = (x, y) => enumerer([y.r.l > x.r.l && `${euros(y.r.l - x.r.l)} de moins`, ...qs.map(q => y.r[q] > x.r[q] && `${y.r[q] - x.r[q]} min de moins${ensemble() ? '' : ` pour ${q.toUpperCase()}`}`), x.m2 > y.m2 && `${x.m2 - y.m2} m² de plus`].filter(Boolean))
  /** Ce qui sépare une annonce des premiers choix : « À deux, 70 € par mois derrière (A 25 €, B 45 €). » */
  const derriere = L => {
    const deux = L.find(([v]) => v === 'commun'), seuls = L.filter(([v]) => v !== 'commun')
    return deux ? `À deux, ${deux[1]} par mois derrière${seuls.length ? ` (${seuls.map(([v, e]) => `${v.toUpperCase()}\u00a0${e}`).join(', ')})` : ''}.` : seuls.length > 0 && `${enumerer(seuls.map(([v, e]) => `${e} par mois derrière pour ${v.toUpperCase()}`))}.`
  }
  const enTete = p => p < .1 ? 'En tête dans moins d’un cas sur 10' : p > .9 ? 'En tête dans plus de 9 cas sur 10' : `En tête dans ${Math.round(10 * p)} cas sur 10`
  /** L'écart garanti, en €/mois, et s'il tient à peu de chose. */
  const auMoins = e => `${e < 1 ? 'de très peu' : `d’au moins ${euros(e)} par mois`} (loyer et trajets réunis).${e <= erreur(v) ? ` Écart serré : ${PRES.minutes} min d’erreur sur un trajet pourraient l’inverser.` : ''}`
  /** Une annonce sans adresse face aux autres : ce qui est vrai où qu'elle soit, sinon à quels endroits. */
  const situerVague = x => {
    const { s, r } = x, dite = y => `«\u00a0${y.nom}\u00a0»`, y = s.battu === null ? s.face : T[s.battu], bornes = ({ r, m2 }, f) => ({ m2, r: r.zone ? { a: r.a[f], b: r.b[f], l: r.l[f] } : r })
    const ou = `${y.r.zone ? 'quelles que soient leurs adresses' : 'où que soit ce logement'}${s.tient < r.carres ? ', tant qu’il tient dans vos limites' : ''}`, m2 = parM2 ? 0 : y.m2 - x.m2
    const surface = Math.abs(m2) >= 5 && ` Mais ${Math.abs(m2)} m² de ${m2 < 0 ? 'plus' : 'moins'}.`
    if (s.battu !== null) { const p = plus(bornes(y, 'max'), bornes(x, 'min')); return `${dite(y)} fait mieux sans rien perdre, ${ou}${p ? ` : au moins ${p}` : ''}.` }
    if (s.place === 'jamais') return [`Derrière ${dite(y)} ${ou}, ${auMoins(s.ecart)}`, m2 < 0 && surface]
    if (s.place === 'toujours') return [h('strong', {}, `En tête ${ou}`), `, ${auMoins(s.ecart)}`, m2 > 0 && surface]
    const m = s.marche, avec = s.avec.map(k => T[k]).filter(y => y.r.zone), pied = `min à pied environ de ${m?.gare}`
    return [h('strong', {}, enTete(s.chance)), `, selon ${avec.length > 2 ? 'son adresse et celles des autres' : avec.length ? `son adresse et ${avec.length > 1 ? 'celles' : 'celle'} de ${enumerer(avec.map(dite))}` : 'son adresse'}.`,
      m && ` ${m.sur === null ? `Jamais en tête à plus de ${m.jamais} ${pied}` : `Toujours en tête à moins de ${m.sur} ${pied}${m.jamais === null ? '' : `, jamais à plus de ${m.jamais} min`}`}.`]
  }
  /** Une annonce située peut être devancée par une autre qui n'a pas d'adresse. */
  const devancee = x => x.s?.place === 'jamais' && x.s.face.r.zone && ` «\u00a0${x.s.face.nom}\u00a0», sans adresse, passe devant où qu’elle soit.`
  const conclure = x => {
    if (x.etat === 'ecartee') return 'Écartée : elle ne compte plus dans la comparaison.'
    if (!x.r) return 'Hors de la zone couverte.'
    if (x.r.probleme) return `${PROBLEMES[x.r.probleme]} Il faut l’adresse.`
    if (x.r.zone) {
      if (x.s) return situerVague(x)
      const { titre, partout } = placeZone(x.r); return `${titre}${partout.length ? ` : ${enumerer(partout)}` : ''}.${x.r.hors.tout < x.r.carres ? ' Aucune autre annonce à comparer dans vos limites.' : ''}`
    }
    if (!possible(x)) return 'Un des deux trajets est impossible à ces heures.'
    if (x.depasse.length) return `Hors de vos limites : ${enumerer(x.depasse)}.`
    if (C.length < 2 && x.s) return devancee(x) || (x.s.place === 'toujours' ? h('strong', {}, 'En tête, où que soient les annonces sans adresse.') : [h('strong', {}, enTete(x.s.chance)), `, selon l’adresse ${vagues.length > 1 ? 'des autres' : `de «\u00a0${x.s.face.nom}\u00a0»`}.`])
    if (C.length < 2) return L.length > 1 && (floues ? 'Rien à comparer pour l’instant : les autres annonces n’ont pas d’adresse, sont écartées ou dépassent vos limites.' : ecartees ? 'Rien à comparer : vous avez écarté les autres annonces.' : 'La seule annonce dans vos limites.')
    if (x.battu !== null) { const y = C[x.battu]; return `${y.nom} fait mieux sans rien perdre : ${plus(y, x)}.${proches(x, y) ? ' Mais l’écart est trop fin pour l’écarter.' : ''}` }
    if (vues.length) {
      const k = C.indexOf(x), tete = vues.filter(([v]) => D[v].choix === k).map(([v]) => ({ commun: 'à deux', a: 'de A', b: 'de B' })[v]), loin = vues.filter(([v]) => D[v].choix !== k)
      return [tete.length > 0 && h('strong', {}, refusent(x).length ? `En tête ${enumerer(tete.map(t => ({ 'de A': 'pour A', 'de B': 'pour B' })[t] ?? t))}, mais ${enumerer(refusent(x))} ${refusent(x).length > 1 ? 'ont' : 'a'} dit non. ` : `Choix ${enumerer(tete)}. `), derriere(loin.map(([v]) => [v, euros(D[v].ecarts[k])])), devancee(x)]
    }
    if (x.de === null) {
      const atouts = [seul(x, y => -y.m2) && 'la plus grande', ...qs.map(q => seul(x, y => y.r[q]) && `le trajet le plus court${ensemble() ? '' : ` pour ${q.toUpperCase()}`}`)].filter(Boolean)
      return `Moins bon sur l’ensemble loyer et trajets${atouts.length ? `, mais ${enumerer(atouts)}` : ''}.${devancee(x) || ''}`
    }
    const voisine = tetes.find(y => y !== x && proches(x, y))
    return [h('strong', {}, x.de === 0 && x.a === Infinity ? 'La meilleure sur l’ensemble loyer et trajets, que votre temps compte peu ou beaucoup' : x.de === 0 ? `À choisir si gagner 1 min vaut moins de ${prix(x.a)} par mois` : x.a === Infinity ? `À choisir si gagner 1 min vaut plus de ${prix(x.de)} par mois`
      : Math.round(x.de) === Math.round(x.a) ? `À choisir si gagner 1 min vaut environ ${prix(x.a)} par mois` : `À choisir si gagner 1 min vaut de ${prix(x.de)} à ${prix(x.a)} par mois`), voisine ? `. Écart trop fin avec ${voisine.nom} pour trancher.` : '.', devancee(x)]
  }
  const rang = x => x.etat === 'ecartee' ? 5 : !x.r || x.r.probleme ? 4 : x.r.zone ? x.r.hors.tout === x.r.carres ? 2 : { toujours: -1, selon: .5 }[x.s?.place] ?? 1 : !possible(x) ? 3 : x.depasse.length ? 2 : x.battu !== null ? 1 : devancee(x) ? .7 : 0, ordre = [...X].sort((x, y) => rang(x) - rang(y) || (x.rangCommun ?? 0) - (y.rangCommun ?? 0) || prixDe(x) - prixDe(y) || C.indexOf(x) - C.indexOf(y))
  const garde = viser ? [viser, 'nom'] : corps.contains(document.activeElement) && porteur.get(document.activeElement); viser = null
  const semblable = (x, i) => { const d = doublon(x.x, ordre.slice(0, i).map(y => y.x), surfaceDe); return d && h('small', { class: 'semblable' }, `${{ lien: 'Même lien', adresse: 'Même adresse et même surface', zone: 'Même quartier, même surface et même loyer' }[d.par]} que « ${N.get(d.de)} » : est-ce la même annonce ?`) }
  valeurs.hidden = C.length < 2 && !comparees; if (C.length < 2) remplir(accord); else direAccord(C, D, comparees)
  remplir(haut, h('h2', {}, L.length > 1 ? `Vos ${L.length} annonces${ecartees ? `, dont ${ecartees} écartée${ecartees > 1 ? 's' : ''}` : ''}` : 'Annonce gardée'),
    E.iciRefus && h('p', { class: 'note' }, 'Une annonce du lien, hors d’Île-de-France ou illisible, n’est pas reprise.'),
    L.length > 1 && !C.length && !comparees && h('p', {}, ecartees === L.length ? 'Vous les avez toutes écartées.' : floues ? 'Aucune à départager pour l’instant : il faut l’adresse des annonces.' : `Aucune ${ecartees ? 'des autres ' : ''}ne tient dans vos limites : élargissez-les pour les départager.`),
    direAvis(X.filter(x => x.etat !== 'ecartee')))
  remplir(corps, h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Annonce'), h('th', { scope: 'col' }, 'Loyer'), qs.map(q => h('th', { scope: 'col', 'aria-label': ensemble() ? 'Trajet' : `Trajet de ${q.toUpperCase()}` }, qui(q))))),
      ordre.map((x, i) => { const la = ouverte && x.k === 0, hors = x.etat === 'ecartee'; return h('tbody', { class: [la && 'ouverte', hors && 'ecartee'].filter(Boolean).join(' ') || null },
        h('tr', {}, h('th', { scope: 'row' }, porte(x.x, 'nom', h('button', { type: 'button', class: 'texte', 'aria-current': la && 'true', onclick: () => la || !annonces().includes(x.x) || ouvrirAnnonce(x.x, annonces().filter(y => y !== x.x)) }, x.nom)), h('small', {}, `${x.x.nom ? `${court(x)}, ` : ''}${x.r && !x.r.zone && court(x) !== x.r.commune ? `${x.r.commune}, ` : ''}${x.m2}\u00a0m²${x.x.m2 === null ? ' supposés' : ''}${x.x.location ? `, ${LOCATION[x.x.location]}` : ''}`)),
          h('td', {}, x.r && !x.r.probleme && (x.r.zone ? deA(x.r.l.min, x.r.l.max, euros) : euros(x.r.l)), x.r && !x.r.probleme && !x.prix && h('small', {}, 'estimé')), qs.map(q => h('td', { class: x.r?.zone ? 'plage' : null }, !x.r || x.r.probleme ? '—' : x.r.zone ? courte(x.r[q]).replace('–', '\u2060–\u2060') : duree(x.r[q])))),
        h('tr', {}, h('td', { colspan: 2 + qs.length }, h('p', {}, conclure(x), h('span', { 'data-tard': x.k })), semblable(x, i), precisions(x)))) })),
    new Set(C.map(x => x.m2)).size > 1 && tetes.length > 0 && !vues.length && h('p', { class: 'note' }, 'Surfaces différentes : le prix de la minute ne tient compte que du loyer et des trajets.'),
    comparees && h('p', { class: 'note', id: 'sans-adresse' }, `Annonces sans adresse : chaque endroit possible est comparé à toutes les autres annonces, une minute de trajet comptée ${v.a === v.b ? `${eurosFins(v.a)} par mois` : `${eurosFins(v.a)} par mois pour A, ${eurosFins(v.b)} pour B`}${E.valeurs.a.minute === null && E.valeurs.b.minute === null ? ' (notre réglage de départ)' : E.valeurs.a.minute === null || E.valeurs.b.minute === null ? ` (${MINUTE}\u00a0€ : notre réglage de départ)` : ''}. Un cas : un endroit possible pour chacune, tous comptés autant.${parM2 || new Set(T.map(x => x.m2)).size < 2 ? '' : ' La surface n’est pas comptée.'}`),
    h('p', { class: 'note', id: 'reserve' }), gestes())
  if (garde) [...corps.querySelectorAll('button, select, a, summary')].find(e => { const p = porteur.get(e); return p && p[0] === garde[0] && p[1] === garde[1] })?.focus()
  direCalage({ L, r })
}
/** Jours à l'heure de chaque annonce du tableau, une fois rejoués. */
function releverJours(J) {
  for (const e of $('comparaison').querySelectorAll('[data-tard]')) { const b = J?.[e.dataset.tard], jour = b && corps.querySelector(`[data-releve="${e.dataset.tard}"]`) && mauvais(b, juge.r[e.dataset.tard]); remplir(e, jour && ` ${jour[0].toUpperCase()}${jour.slice(1)}.`) }
  const noms = ensemble() ? [['A et B', 'a']] : [['A', 'a'], ['B', 'b']], dire = s => !s ? 'aucun trajet' : !s.connu ? s.suppose.horaire.length ? 'retards inconnus' : 'tout à pied' : `${enJours(s.aTemps)} sur ${s.jours}`
  for (const e of $('comparaison').querySelectorAll('[data-releve]')) {
    const b = J?.[e.dataset.releve]
    remplir(e, b ? `À l’heure, à ${TOLERANCE} min près : ${noms.map(([nom, q]) => `${nom} ${b[q].map((s, k) => dire(s) + (b[q].length > 1 ? [' le matin', ' le soir'][k] : '')).join(' et ')}`).join(' ; ')}.` : 'Retards réels : chargement impossible.')
  }
  if ($('reserve') && J) remplir($('reserve'), nonObserve(J.filter(Boolean).flatMap(b => [...b.a, ...b.b]).filter(Boolean).map(s => s.suppose)))
}
/** Après un changement qui touche au calcul : lien, carte et verdict. */
function annoncee(montrerPoint = true) { E.iciRefus = false; E.touche = true; ecrireLien(); carte?.situer(adresses()); if (annonces().length >= ANNONCES_MAX) remplir($('retrait')); juger(montrerPoint) }
/** Après un changement de nom, de lien web ou d'état : tout s'écrit à nouveau, sans calcul. */
function suivre() {
  E.touche = true; ecrireLien(); carte?.situer(adresses()); aides()
  if (!$('jugement').contains(document.activeElement)) $('jugement').querySelector(':scope > .suivi')?.replaceWith(suivi(E.annonce, noms().get(E.annonce), true)) // loyer ou surface illisible
  if (E.autres.length) { if (juge) { comparer(juge); if ('J' in juge) releverJours(juge.J) } } else if (!$('jugement').contains(document.activeElement)) $('jugement').querySelector('.gestes')?.replaceWith(gestes())
}
let viser = null // annonce dont la ligne reçoit le curseur au prochain tableau
/** Met l'annonce `x` dans le formulaire ; `gardees` : les autres. */
function ouvrirAnnonce(x, gardees) { valider(); E.annonce = x; E.autres = gardees; afficherAnnonce(); annoncee() }
/** Retire une annonce, et propose de la remettre tant qu'il y a de la place. */
function retirer(x) {
  valider()
  const nom = noms().get(x), ouverte = E.annonce === x, reste = E.autres.filter(y => y !== x)
  if (ouverte) ouvrirAnnonce(reste[0] ?? vierge(), reste.slice(1)); else { E.autres = reste; annoncee(false) }
  const annuler = h('button', { type: 'button', onclick: () => {
    remplir($('retrait')); viser = x
    if (ouverte || !E.annonce.ici && !E.autres.length) ouvrirAnnonce(x, annonces()); else { E.autres = [...E.autres, x]; annoncee(false) }
    if (!E.autres.length) { viser = null; $('annonce').querySelector('summary').focus() }
  } }, 'Annuler')
  remplir($('retrait'), h('p', {}, `« ${nom} » : annonce retirée.`), annuler); annuler.focus()
}
const ecrireIci = brancher($('ici'), $('liste-ici'), () => donnees?.gares ?? [], l => { E.annonce.ici = l; $('ici').placeholder = 'Adresse du logement, ou gare'; amener = true; annoncee() })
const frappes = new Map() // champ -> lecture en attente : on attend la fin de la frappe
function valider() { for (const f of [...frappes.values()]) f() }
$('coller').addEventListener('input', () => { clearTimeout(lireColle.attente); lireColle.attente = setTimeout(lireColle, 300) })
const ecouter = (c, champ, lire) => champ.addEventListener('input', () => {
  let minuteur = 0
  const prendre = () => { clearTimeout(minuteur); frappes.delete(c); lire() }
  frappes.get(c)?.annuler(); minuteur = setTimeout(prendre, 400); prendre.annuler = () => clearTimeout(minuteur); frappes.set(c, prendre)
})
for (const c in { ...CHAMPS, ...SUIVI }) ecouter(c, $(c), () => {
  const v = (CHAMPS[c] ?? SUIVI[c]).lire($(c).value), change = v !== E.annonce[c] || illisible(c) !== ($(c).getAttribute('aria-invalid') === 'true')
  if (c === 'prix' && v !== E.annonce.prix) E.annonce.charges = null // celles du texte collé n'allaient qu'avec l'ancien loyer
  E.annonce[c] = v
  if (!change || !E.annonce.ici) aides(); else if (CHAMPS[c]) annoncee(); else suivre()
})
for (const [c, { q, quoi, champ }] of Object.entries(saisies)) ecouter(c, champ, () => prendreValeur(q, quoi, champ, quoi === 'minute' && $('minute-' + q)))
for (const q of ['a', 'b']) ecouter('minute-' + q, $('minute-' + q), () => prendreValeur(q, 'minute', $('minute-' + q), saisies['minute' + q].champ))
$('pieces').addEventListener('change', () => { E.annonce.pieces = +$('pieces').value || null; if (E.annonce.ici) annoncee(); else aides() })
$('epoque').addEventListener('change', () => { E.annonce.epoque = +$('epoque').value || null; if (E.annonce.ici) annoncee(); else aides() })
$('location-ici').addEventListener('change', () => { E.annonce.location = $('location-ici').value || null; if (E.annonce.ici) annoncee(); else aides() })
for (const q of ['a', 'b']) $('velo-' + q).addEventListener('change', () => { E.velo = ['a', 'b'].filter(c => $('velo-' + c).checked).join(''); E.touche = true; ecrireLien(); direVelo() })
$('vers-lieux').addEventListener('click', () => $('etat').scrollIntoView({ behavior: 'smooth' }))
$('formulaire-annonce').addEventListener('submit', e => e.preventDefault())
for (const c in CHAMPS) $(c).addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !E.annonce.ici) return
  const avant = jugement; amener = true; valider()
  if (jugement === avant && juge) montrerVerdict() // rien de changé, ou verdict déjà rendu pendant la frappe
  if (matchMedia('(pointer: coarse)').matches) $(c).blur() // le clavier du téléphone cacherait le verdict
})
// Commune des gares, à côté de leur nom : petit fichier, demandé à la première saisie ; sans lui, le nom seul
document.addEventListener('focusin', function lire(e) {
  if (!donnees || !e.target.matches('[role=combobox]')) return
  document.removeEventListener('focusin', lire)
  communesDesGares().then(commune => { for (const g of donnees.gares) { const c = commune(g); if (c && !simple(g.nom).includes(simple(c))) g.commune = c } }).catch(e => console.warn(e))
})
/** Rend de quoi trouver la commune d'une gare. */
function communesDesGares() {
  return communesDesGares.fait ??= fetch('donnees/communes-gares.json').then(r => r.json()).then(T => g => T[g.nom]?.find(([, la, lo]) => Math.abs(la - g.la) < .02 && Math.abs(lo - g.lo) < .03)?.[0]).catch(e => { communesDesGares.fait = null; throw e })
}
/** `lue` : ces valeurs viennent du texte collé, qui reste affiché avec elles. */
function afficherAnnonce(lue = false) {
  if (!lue && E.annonce !== collee) { lecture++; collee = derniere = null; $('coller').value = ''; remplir($('compris')) }
  const zone = E.annonce.ici?.zone; ecrireIci(zone ? '' : E.annonce.ici?.nom ?? ''); $('ici').placeholder = zone ? 'Inconnue : tapez-la si vous l’obtenez' : 'Adresse du logement, ou gare'
  for (const c in { ...CHAMPS, ...SUIVI }) $(c).value = E.annonce[c] ?? ''; $('location-ici').value = E.annonce.location ?? ''; $('pieces').value = E.annonce.pieces ?? ''; $('epoque').value = E.annonce.epoque ?? ''; for (const q of ['a', 'b']) $('velo-' + q).checked = E.velo.includes(q); aides()
}

// --- Carte : lourde, elle attend que les données des propositions soient arrivées
let demandee = false, sansCarte = false
async function chargerCarte() {
  if (demandee) return
  demandee = true
  let arrivee = false
  try {
    const feuille = h('link', { rel: 'stylesheet', href: 'externe/maplibre-gl/maplibre-gl.css' }), lue = new Promise((ok, non) => { feuille.onload = ok; feuille.onerror = non })
    document.querySelector('link[href="style.css"]').before(feuille)
    const [{ Carte, TEINTES }] = await Promise.all([import('./carte.mjs'), lue]); arrivee = true
    $('legende').querySelector('.rampe').style.background = `linear-gradient(90deg, ${TEINTES})`; remplir($('carte'))
    carte = await Carte.creer($('carte'), { auSurvol: survol, auClic: (k, point) => { if (!resultat) return; if (k >= 0) ouvrir(donnees.lieux[k]); else carte.annoncer(point, h('div', {}, 'Pas de proposition ici : moins de 10 ménages y louent dans le privé, ou l’endroit est hors d’Île-de-France.')) }, autour: [E.a, E.b].filter(Boolean) })
    dessiner(true)
    // la colonne s'élargit pour le tableau des annonces, le formulaire se déplie : la zone reste cadrée
    let taille = '', attente
    new ResizeObserver(([{ contentRect: { width, height } }]) => { const t = [width, height].map(Math.round).join(); if (taille && t !== taille) { clearTimeout(attente); attente = setTimeout(() => cadrer(), 150) } taille = t }).observe($('carte'))
  } catch (e) {
    console.warn(e); sansCarte = true
    remplir($('carte'), h('p', { class: 'alerte' }, arrivee ? 'La carte ne peut pas s’afficher ici (WebGL indisponible). Les propositions restent utilisables.' : 'La carte n’a pas pu être chargée. Vérifiez votre connexion, puis rechargez la page. Les propositions restent utilisables.'))
  }
}
function dessiner(recadrer) {
  if (!carte || !donnees) return
  if (!carte.carres) carte.poser(donnees.coins)
  carte.situer(adresses()); entourer(false)
  if (!resultat) return
  const { a, b, loyer, propositions: P, retour, critere } = resultat, pire = resultat.pire ?? resultat, dans = (v, c) => v < 65535 && v <= limite(c)
  const valeur = { total: k => a[k] + b[k], a: k => a[k], b: k => b[k], loyer: k => loyer[k] }[mode]
  const V = Float64Array.from(a, (_, k) => dans(pire.a[k], 'maxA') && dans(pire.b[k], 'maxB') && loyer[k] <= limite('budget') && !resultat.rares?.[k] ? valeur(k) : NaN)
  const tri = V.filter(v => !Number.isNaN(v)).sort(), pas = mode === 'loyer' ? 50 : 5
  const min = Math.floor((tri[Math.floor(tri.length * .03)] ?? 0) / pas) * pas, max = Math.ceil((tri[Math.floor(tri.length * .97)] ?? 0) / pas) * pas
  const dite = critere ? ` ${DITE[critere]}` : ''
  $('sens').textContent = { total: `Durée${dite} des deux trajets additionnés${retour ? ' (moyennes aller et retour)' : ''}, sans tenir compte du loyer`, a: `Durée${dite} du trajet de A${retour ? ', moyenne aller et retour' : ''}`, b: `Durée${dite} du trajet de B${retour ? ', moyenne aller et retour' : ''}`, loyer: 'Loyer estimé, sans tenir compte des trajets' }[mode]
  carte.colorer(V, min, max); carte.proposer(P, ouvrir); carte.choisir(detail?.lieu)
  $('legende').hidden = !tri.length
  const lire = mode === 'loyer' ? euros : v => `${v} min`
  $('borne-min').textContent = `${lire(min)}${tri[0] < min ? ' et moins' : ''}`; $('borne-max').textContent = `${lire(max)}${tri.at(-1) > max ? ' et plus' : ''}`
  if (recadrer || carte.deborde([E.a, E.b])) cadrer(true)
  performance.mark('carte')
}
/** Montre toute la zone ; sans `reprendre`, jamais si la personne a déplacé la carte. */
function cadrer(reprendre = false) {
  if (!resultat || carte.bougee && !reprendre) return
  const g = $('legende'), pose = !g.hidden && getComputedStyle(g).position === 'absolute' // sur téléphone, la légende est sous la carte
  carte.cadrer([E.a, E.b, ...resultat.propositions, ...annonces().map(x => x.ici).filter(l => !l.zone)], pose && { large: g.offsetLeft + g.offsetWidth + 20, haut: $('carte').clientHeight - g.offsetTop + 20 })
}
$('legende').addEventListener('click', e => {
  const b = e.target.closest('[data-mode]'); if (!b) return
  mode = b.dataset.mode; $('legende').querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); dessiner(false)
})
const survol = k => h('div', {}, h('strong', {}, donnees.communes[donnees.commune[k]]), h('span', {}, `${euros(resultat.loyer[k])} par mois`), h('span', {}, `${resultat.retour ? 'En moyenne, ' : ''}A ${duree(resultat.a[k])}, B ${duree(resultat.b[k])}${resultat.critere ? `, durée ${DITE[resultat.critere]}` : ''}`), resultat.rares?.[k] > 0 && h('span', {}, 'Presque rien à louer'))

// --- Commandes
const lire = { surface: v => `${v} m²`, budget: v => v === SANS.budget ? 'sans limite' : euros(v), maxA: v => v === SANS.maxA ? 'sans limite' : `${v} min`, maxB: v => v === SANS.maxB ? 'sans limite' : `${v} min` }
const lu = c => { $(c + '-lu').textContent = lire[c](E[c]); $(c).style.setProperty('--part', `${Math.min(100, 100 * (E[c] - $(c).min) / ($(c).max - $(c).min))}%`); $(c).setAttribute('aria-valuetext', lire[c](E[c])) }
function regler(valeurs) { remplir($('corrections')); for (const c in valeurs) { E[c] = valeurs[c]; $(c).value = E[c]; lu(c) } E.touche = true; chercher() }
for (const c in lire) $(c).addEventListener('input', () => regler({ [c]: +$(c).value }))
$('heure').addEventListener('change', () => { E.heure = +$('heure').value; E.touche = true; chercher() })
$('location').addEventListener('change', () => { E.location = $('location').value; E.touche = true; chercher() })
$('retour').addEventListener('change', () => compterRetour($('retour').checked))
$('critere').addEventListener('change', () => { E.critere = $('critere').value || null; E.touche = true; afficherCritere(); chercher() })
$('soir').addEventListener('change', () => { E.soir = +$('soir').value; E.touche = true; chercher() })
$('formulaire').addEventListener('submit', e => e.preventDefault())
const ecrire = Object.fromEntries(['a', 'b'].map(q => [q, brancher($(q), $('liste-' + q), () => donnees?.gares ?? [], l => { E[q] = l; E.exemple = false; E.i = null; chercher(true) })]))
$('lien').addEventListener('click', async () => {
  valider(); const url = ecrireLien(), b = $('lien')
  try { await navigator.clipboard.writeText(url); b.textContent = 'Lien copié' } catch { prompt('Copiez ce lien :', url) }
  setTimeout(() => { b.textContent = 'Copier le lien' }, 2000)
})
function afficherCritere() { $('critere').value = E.critere ?? ''; $('critere-aide').textContent = { souvent: 'Si votre heure varie : une fois sur deux au moins, vous ne mettrez pas plus que la durée affichée.', parfois: 'Si votre heure varie : neuf fois sur dix au moins, vous ne mettrez pas plus que la durée affichée.' }[E.critere] ?? '' }
/** Les réglages repliés, en une ligne ; et, tant que l'exemple est affiché sur un téléphone, toute la recherche en deux lignes à la place du formulaire. */
function resumer() {
  const heureDite = s => heure(s).replace(' h 00', ' h')
  $('options-lues').textContent = [`Avant ${heureDite(E.heure)}`, LOUE[E.location], E.critere && `durée ${DITE[E.critere]}`, E.retour ? `retour de ${heureDite(E.soir)}` : 'sans le retour'].filter(Boolean).join(' · ')
  if (!E.exemple) document.body.classList.remove('bref')
  if (!document.body.classList.contains('bref')) return
  remplir($('bref').querySelector('p'), ...['a', 'b'].map(q => h('span', {}, lettre(q), ' ', E[q].nom.split(',')[0])), h('small', {}, `${lire.surface(E.surface)}, ${lire.budget(E.budget)} au plus, ${E.maxA} min au plus chacun`))
}
$('bref').querySelector('button').addEventListener('click', () => { document.body.classList.remove('bref'); $('a').focus(); $('a').select() })
function afficherReglages() { for (const q of ['a', 'b']) ecrire[q](E[q]?.nom ?? ''); for (const c in lire) { $(c).value = E[c]; lu(c) } $('heure').value = E.heure; $('location').value = E.location; afficherCritere(); afficherRetour(); afficherAnnonce(); afficherValeurs(); if (E.annonce.ici || E.autres.length || E.iciRefus) $('annonce').open = true; direPertes() }
/** Ce que le lien demandait et que la page n'a pas repris tel quel. */
function direPertes() {
  const NOMS = { surface: 'surface', budget: 'loyer maximum', maxA: 'trajet de A', maxB: 'trajet de B', heure: 'arrivée avant', soir: 'départ du soir à', calage: 'ajustement des loyers' }, L = E.ajustees ?? []
  const lu = (c, t) => !t.trim() || Number.isNaN(+t) ? null : c === 'heure' || c === 'soir' ? heure(+t) : nombre.format(+t)
  remplir($('corrections'), E.manque?.length > 0 && h('p', {}, h('strong', {}, 'Ce lien semble coupé. '), `Il y manque : ${enumerer(E.manque)}. Demandez-le à nouveau, ou réglez la recherche ici.`),
    L.length > 0 && h('p', {}, `Ce lien a été ajusté aux réglages de la page : ${L.map(([c, t]) => `${NOMS[c]} ${c === 'calage' ? 'retiré' : lire[c]?.(E[c]) ?? heure(E[c])}, ${c === 'calage' ? `car « ${t} » n’est pas un pourcentage entre −25 et 25` : lu(c, t) ? `au lieu de ${lu(c, t)}` : 'car la valeur du lien est illisible'}`).join(' ; ')}.`),
    E.tronque && !E.manque?.length && h('p', {}, h('strong', {}, 'Ce lien semble coupé. '), 'La fin des annonces manque : une annonce, un loyer ou un avis a pu se perdre. Demandez-le à nouveau.'),
    E.coupees > 0 && h('p', {}, `Ce lien contient ${E.coupees + ANNONCES_MAX} annonces : seules les ${ANNONCES_MAX} premières sont reprises.`),
    E.perdus > 0 && h('p', {}, `Dans les annonces de ce lien, ${E.perdus > 1 ? `${E.perdus} valeurs illisibles sont ignorées` : 'une valeur illisible est ignorée'}.`),
    E.perdues > 0 && h('p', {}, 'Dans ce lien, une valeur illisible pour une minute ou un m² est ignorée.'))
}
function ouvrirLien(continuer = false) {
  frappes.forEach(f => f.annuler()); frappes.clear(); ecrit = -Infinity
  E = lireLien() ?? exemple(); document.body.classList.toggle('bref', !!E.exemple); relu = true; reprise = null; remplir($('retrait')); afficherReglages(); situerCarnet(continuer); if (continuer && suit) remplir($('carnet')); else direCarnet(); chercher(true)
}
addEventListener('hashchange', () => ouvrirLien(history.state?.suit === true))
function sources() {
  const d = donnees.date, jour = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' }).format(Date.UTC(d.slice(0, 4), d.slice(4, 6) - 1, d.slice(6)))
  remplir($('sources'),
    h('p', {}, `Horaires théoriques du ${jour}, sans les lignes ouvertes après cette date. Trajets en transports et à pied, 2 minutes de marge à chaque changement, depuis le centre d’un carré de 200 m. Seuls les carrés où au moins 10 ménages louent dans le privé sont proposés.`),
    h('p', {}, `Horaires : Île-de-France Mobilités (Licence Mobilités). Retards : Autorité de régulation des transports, 2025. Rues : © contributeurs OpenStreetMap (ODbL). Loyers : Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin, 2025 ; dans Paris, écarts entre quartiers d’après l’OLAP, 2025 ; ramenés à ${ANNONCE.date} par l’indice des loyers (Source : Insee) ; écart et part des meublés : ANIL, 2026. Population : Source : Insee, Filosofi 2021. Fond de carte et recherche d’adresses : IGN.`),
    h('p', {}, 'Le calcul se fait dans votre navigateur, qui garde aussi votre dernière recherche ; elle n’est envoyée nulle part. Une annonce collée est lue ici aussi. Seuls le texte tapé dans les champs d’adresse et l’adresse trouvée dans une annonce partent chez l’IGN, qui trouve le lieu et fournit le fond de carte.'),
    h('p', {}, h('a', { href: 'methode.html' }, 'Méthode, écarts mesurés et limites')))
}

document.body.classList.toggle('bref', !!E.exemple); afficherReglages(); resumer(); situerCarnet(); direCarnet()
ouvrier.postMessage({ type: 'adresses', points: [E.a, E.b].filter(Boolean) }) // leurs rues arrivent avec le reste

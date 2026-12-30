// La page : trois écrans, choisis par le lien. Tout changement passe par `location.hash`, donc le bouton Retour marche partout.
import { h, remplir } from './dom.mjs'
import { brancher } from './adresse.mjs'
import * as carnet from './carnet.mjs'
import { ECHELLES, cle, ecrire, limite, lire, neuve } from './lien.mjs'
import { cartes } from './classement.mjs'
import { credits, dessin, photo } from './photos.mjs'
import { demander, preparerSoir, pret, prevenir, suivi } from './moteur.mjs'
import { dessiner, echelle, tracer } from './trace.mjs'

const $ = id => document.getElementById(id), ecran = nom => { document.documentElement.dataset.ecran = nom }
const nombre = new Intl.NumberFormat('fr-FR'), euros = v => `${nombre.format(v)}\u00a0€`
const court = l => l.nom.split(',')[0], duree = m => m < 60 ? `${m}\u00a0min` : m % 60 ? `${Math.floor(m / 60)}\u00a0h\u00a0${String(m % 60).padStart(2, '0')}` : `${m / 60}\u00a0h`

// --- État : ce que dit le lien ; à l'accueil, la dernière recherche faite sur cet appareil
const coffre = () => localStorage // le nom seul de `localStorage` peut lever une erreur
const gardee = () => { const g = carnet.lire(coffre), E = g && lire(g.lien); return E?.a && E.b ? { ...E, i: null, ecran: null } : null }
let E, resultat = null, donnees = null, tour = 0
const aller = (change, remplacer = false) => { const t = '#' + ecrire({ ...E, ...change }); if (t === location.hash) return afficher(); remplacer ? location.replace(t) : location.hash = t }
pret.then(d => { donnees = d })

/** Résultats du moteur, gardés pour les dernières recherches : revenir en arrière ne recalcule rien. */
const memoire = new Map()
let file = Promise.resolve() // une recherche à la fois, tracés compris : le moteur ne connaît que la dernière
function calculer(E) {
  const c = cle(E); if (memoire.has(c)) return memoire.get(c)
  const p = file.then(async () => {
    await pret; if (E.retour) await preparerSoir()
    const r = await demander('chercher', { a: E.a, b: E.b, heure: E.heure, retour: E.retour ? E.soir : null, critere: E.critere, surface: E.surface, location: E.location, ajustement: 1 + E.calage / 100, limites: { budget: limite(E, 'budget'), maxA: limite(E, 'maxA'), maxB: limite(E, 'maxB') } })
    const trajets = demander('tracer', { lieux: r.propositions.map(p => p.i) }).then(T => new Map(r.propositions.map((p, k) => [p.i, T[k]])))
    return { ...r, trajets }
  })
  file = p.then(r => r.trajets).catch(() => {})
  memoire.set(c, p); p.catch(() => memoire.delete(c)); if (memoire.size > 12) memoire.delete(memoire.keys().next().value)
  return p
}

// --- Accueil : où travaillez-vous ?
let attend = false // « Continuer » a été pressé pendant qu'une adresse se cherchait encore
const choisis = { a: null, b: null }
const poser = Object.fromEntries(['a', 'b'].map(q => [q, brancher($(q), $('liste-' + q), () => donnees?.gares ?? [], l => { choisis[q] = l; if (attend) continuer() })]))
function continuer() {
  const q = ['a', 'b'].find(c => !choisis[c])
  if (!q) { attend = false; return aller({ ...choisis, ecran: 'budget', i: null }) }
  if (!$(q).value.trim()) { attend = false; $(q).focus(); $(q + '-note').textContent = 'Il manque cette adresse.' }
}
$('ou').addEventListener('submit', e => { e.preventDefault(); attend = true; continuer() })
for (const q of ['a', 'b']) $(q).addEventListener('input', () => { attend = false })
function accueil() {
  ecran('accueil')
  for (const q of ['a', 'b']) { choisis[q] = E[q]; poser[q](E[q]?.nom ?? ''); if (E.refus.includes(q)) $(q + '-note').textContent = 'Cette adresse n’est pas en Île-de-France.' }
}

// --- Budget : les villes s'allument quand le loyer y devient possible
let saisie = null, large = null, mur = [] // la recherche en cours de réglage, son résultat sans limite de loyer, les villes montrées
const TOUT = ECHELLES.budget.sans
async function budget() {
  ecran('budget'); saisie = { ...E, ecran: null }
  $('curseur').value = E.budget; for (const r of $('pieces').querySelectorAll('input')) r.checked = +r.value === E.surface
  regler(); await ouvrirMur()
}
async function ouvrirMur() {
  const moi = ++tour; large = null; compter()
  try {
    const r = await calculer({ ...saisie, budget: TOUT }), fiches = await credits; if (moi !== tour) return
    // pour chaque commune, le loyer le plus bas parmi les lieux à portée
    const par = new Map(), { a, b } = r.pire ?? r, [ma, mb] = ['maxA', 'maxB'].map(c => Math.min(limite(saisie, c), 65534))
    r.loyer.forEach((l, k) => { if (a[k] > ma || b[k] > mb || r.rares?.[k]) return; const c = donnees.commune[k], v = par.get(c); if (!v || l < v.loyer) par.set(c, { code: donnees.codes[c], nom: donnees.communes[c], loyer: l }) })
    large = { L: [...par.values()].sort((x, y) => x.loyer - y.loyer), joignables: r.joignables }
    const avec = large.L.filter(c => fiches[c.code] && c.loyer <= TOUT), n = Math.min(6, avec.length)
    mur = Array.from({ length: n }, (_, k) => avec[Math.round(k * (avec.length - 1) / Math.max(1, n - 1))])
    remplir($('mur'), mur.map(c => c.e = h('div', {}, photo(c.code, '(max-width:899px) 130px, 360px', true), h('p', {}, h('span', { class: 'nom' }, c.nom), h('b', {}, euros(c.loyer))))))
    regler()
  } catch (e) { if (moi === tour) { console.warn(e); $('compte').textContent = PANNE } }
}
function regler() {
  const v = saisie.budget, libre = v === TOUT, c = $('curseur')
  $('somme').textContent = libre ? 'Peu importe' : euros(v); $('charges').hidden = libre
  c.style.setProperty('--part', `${100 * (Math.min(v, c.max) - c.min) / (c.max - c.min)}%`); c.setAttribute('aria-valuetext', libre ? 'Peu importe' : `${v} euros`)
  for (const m of mur) m.e.classList.toggle('loin', !libre && m.loyer > v)
  compter()
}
function compter() {
  const v = limite(saisie, 'budget'), n = large?.L.filter(c => c.loyer <= v).length, une = saisie.maxA === 60 && saisie.maxB === 60
  $('compte').textContent = !large ? 'Calcul de vos trajets…'
    : n ? `${n} ${n > 1 ? 'endroits' : 'endroit'} ${une ? 'à moins d’une heure de vos deux boulots' : n > 1 ? 'possibles' : 'possible'}`
    : large.L.length ? `Rien à ce prix, il faut compter ${euros(large.L[0].loyer)} au moins` : 'Aucun endroit n’est assez près de vos deux boulots'
}
$('curseur').addEventListener('input', () => { saisie.budget = +$('curseur').value; regler() })
$('pieces').addEventListener('change', e => { saisie.surface = +e.target.value; ouvrirMur() })
$('combien').addEventListener('submit', e => {
  e.preventDefault(); const lien = ecrire({ ...saisie, ecran: null, i: null }), g = gardee()
  if (!g?.annonces.length || saisie.annonces.length) carnet.ecrire(coffre, { lien, quand: Date.now() }) // des annonces gardées ici ne se perdent pas pour un lien reçu
  location.hash = lien
})

// --- Liste
const SENS = { moins: 'Du loyer le plus bas au plus haut.', equilibre: 'Le meilleur compromis entre loyer et trajets.', pres: 'Des trajets les plus courts aux plus longs.' }
const PANNE = 'Les horaires et les loyers ne se chargent pas. Vérifiez votre connexion, puis rechargez la page.'
for (const b of document.querySelectorAll('[data-tri]')) b.addEventListener('click', () => aller({ tri: b.dataset.tri }, true))
const lien = (change, texte) => h('a', { href: '#' + ecrire({ ...E, i: null, ...change }) }, texte)
async function liste() {
  ecran('liste'); const moi = ++tour, moment = E
  remplir($('resume'), h('span', {}, lien({ ecran: 'ou' }, E.a.la === E.b.la && E.a.lo === E.b.lo ? court(E.a) : [court(E.a), ' et ', court(E.b)].join(''))), h('span', {}, 'Loyers estimés pour ', lien({ ecran: 'budget' }, `${E.surface}\u00a0m²${E.budget === TOUT ? '' : `, ${euros(E.budget)} au plus`}`)))
  for (const b of document.querySelectorAll('[data-tri]')) b.setAttribute('aria-pressed', b.dataset.tri === E.tri)
  $('sens').textContent = SENS[E.tri]
  const deja = resultat?.cle === cle(E) ? resultat : null
  if (!deja) { resultat = null; remplir($('cartes'), [0, 1, 2].map(() => h('li', { class: 'attente' }))); direAttente() }
  try {
    const r = deja ?? { ...await calculer(E), cle: cle(E) }, fiches = await credits; if (moi !== tour) return
    resultat = r; remplir($('etat')); if (!r.propositions.length) { remplir($('cartes')); return rien(r) }
    const C = cartes(r.propositions, moment.tri), max = echelle(C.flatMap(p => [p.a, p.b])), noms = [court(E.a), court(E.b)]
    const montrer = () => remplir($('cartes'), C.map((p, k) => carte(p, noms, fiches, k)))
    if (deja && document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) await document.startViewTransition(montrer).updateCallbackDone; else montrer()
    performance.mark('resultat'); document.documentElement.dataset.duree = r.duree.toFixed(0)
    const T = await r.trajets; if (moi !== tour) return
    C.forEach((p, k) => $('cartes').children[k].querySelectorAll('.bras').forEach((e, j) => dessiner(e, T.get(p.i)[j], j ? p.b : p.a, max)))
    performance.mark('traces')
  } catch (e) { if (moi === tour) { console.warn(e); remplir($('cartes')); remplir($('etat'), h('p', { class: 'grand' }, PANNE)) } }
}
function direAttente() { if (document.documentElement.dataset.ecran === 'liste' && !resultat) remplir($('etat'), h('p', {}, suivi.part < 1 ? `Chargement des horaires, ${Math.round(suivi.part * 100)}\u00a0%` : 'Calcul de vos trajets…')) }
suivi.change = direAttente
const carte = (p, noms, fiches, k) => h('li', { style: `view-transition-name:c${p.code}` }, h('a', { class: 'carte', href: '#' + ecrire({ ...E, i: p.i }) },
  h('div', { class: 'im' }, fiches[p.code] ? photo(p.code, '(max-width:899px) 200px, (min-width:1200px) 760px, 60vw', k < 2) : dessin(p.code, donnees), p.mot && h('span', { class: 'mot' }, p.mot)),
  h('h2', { class: 'nom' }, p.commune), h('p', { class: 'loyer' }, h('b', {}, euros(p.loyer)), ' par mois'), tracer(p, noms)))

/** Aucun lieu ne tient dans les limites : dire laquelle desserrer, et de combien. */
function rien(r) {
  const q = r.joignables.indexOf(false)
  if (q >= 0) return remplir($('etat'), h('p', { class: 'grand' }, `Aucun trajet trouvé vers ${court([E.a, E.b][q])}.`), h('p', {}, 'Essayez la gare ou la station la plus proche.'), h('p', {}, lien({ ecran: 'ou' }, 'Changer d’adresse')))
  const d = r.debloquer, monter = (c, v) => { const { pas, sans } = ECHELLES[c], x = Math.ceil(v / pas) * pas; return x === sans ? x + pas : x }
  const pistes = d.budget ? [[`Monter à ${euros(monter('budget', d.budget))}`, { budget: monter('budget', d.budget) }]] : []
  const long = Math.min(...[d.maxA, d.maxB].filter(Boolean)), e = d.ensemble
  if (long < Infinity) { const c = d.maxA === long ? 'maxA' : 'maxB', v = monter(c, long); pistes.push([`Accepter un trajet de ${duree(v)}`, { [c]: v }]) }
  if (!pistes.length && e) { const c = { budget: Math.max(E.budget, monter('budget', e.budget)), maxA: Math.max(E.maxA, monter('maxA', e.maxA)), maxB: Math.max(E.maxB, monter('maxB', e.maxB)) }; pistes.push([`Essayer ${c.budget > E.budget ? `${euros(c.budget)} et ` : ''}${duree(Math.max(c.maxA, c.maxB))} de trajet`, c]) }
  remplir($('etat'), h('p', { class: 'grand' }, 'Rien ne tient dans ces limites.'), h('div', { class: 'pistes' }, pistes.map(([t, c]) => h('a', { class: 'bouton', href: '#' + ecrire({ ...E, i: null, ...c }) }, t))))
}

function afficher() {
  const vide = location.hash.length < 2, avant = document.documentElement.dataset.ecran, defaut = neuve()
  E = vide ? gardee() ?? defaut : lire(location.hash.slice(1))
  vide || E.ecran === 'ou' || !E.a || !E.b ? accueil() : E.ecran === 'budget' ? budget() : liste()
  if (avant !== document.documentElement.dataset.ecran) scrollTo(0, 0)
}
addEventListener('hashchange', afficher)
afficher()
prevenir([E.a, E.b].filter(Boolean))

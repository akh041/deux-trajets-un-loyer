// La page : lit les réglages, interroge le calcul (ouvrier.mjs) et montre les propositions.
import { h, remplir } from './dom.mjs'
import { brancher } from './adresse.mjs'
import { Carte, TEINTES } from './carte.mjs'

const $ = id => document.getElementById(id), SANS = { budget: 3000, maxA: 125, maxB: 125 } // cette valeur exacte, tout à droite, veut dire « sans limite » ; une limite plus haute reste une limite
const EXEMPLE = { a: { nom: 'La Défense', la: 48.8919, lo: 2.2385 }, b: { nom: 'Cité Descartes, Champs-sur-Marne', la: 48.8411, lo: 2.5878 }, surface: 45, budget: 1700, maxA: 60, maxB: 60, heure: 32400, retour: false, soir: 64800, critere: null }
const nombre = new Intl.NumberFormat('fr-FR'), euros = v => nombre.format(Math.round(v)) + '\u00a0€', a_ = nom => nom.startsWith('Le ') ? 'au ' + nom.slice(3) : nom.startsWith('Les ') ? 'aux ' + nom.slice(4) : 'à ' + nom, heure = s => `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}`

// --- Réglages et lien partageable (après le #, donc jamais envoyés au serveur)
const PLAFOND = { budget: 6000, maxA: 360, maxB: 360 } // au-delà des curseurs, un lien peut garder une limite jusqu'ici
let E = lireLien() ?? { ...EXEMPLE, exemple: true }
function lireLien() {
  const p = new URLSearchParams(location.hash.slice(1))
  const lieu = c => { const [la, lo, ...nom] = (p.get(c) ?? '').split(','); return +la > 47 && +la < 50 && +lo > 1 && +lo < 4 ? { la: +la, lo: +lo, nom: nom.join(',').slice(0, 120) || `${la}, ${lo}` } : null }
  const refus = ['a', 'b'].filter(c => p.get(c) && !lieu(c)) // hors zone ou illisible : à dire, pas à taire
  // une valeur entre deux crans, ou hors de l'échelle, prend le cran le plus proche ; illisible ou absente, la valeur par défaut
  const v = (c, champ, defaut) => { const x = parseFloat(p.get(c)), { min, max, step } = $(champ); if (x > max && x <= PLAFOND[champ]) return Math.ceil(x / step) * step; return Number.isFinite(x) ? Math.min(+max, Math.max(+min, Math.round(x / step) * step)) : defaut }
  const a = lieu('a'), b = lieu('b')
  const horaire = (c, champ, defaut) => { const t = parseFloat(p.get(c)); return Number.isFinite(t) ? [...$(champ).options].map(o => +o.value).reduce((m, o) => Math.abs(o - t) < Math.abs(m - t) ? o : m) : defaut }
  const ici = lieu('ici'), prix = lirePrix(p.get('prix') ?? ''), m2 = lireM2(p.get('m2') ?? '')
  if (!a && !b && !refus.length) return null
  return { a, b, refus, ici, iciRefus: p.has('ici') && !ici, prix: ici ? prix : null, m2: ici ? m2 : null, surface: v('s', 'surface', 45), budget: v('l', 'budget', SANS.budget), maxA: v('ta', 'maxA', SANS.maxA), maxB: v('tb', 'maxB', SANS.maxB), heure: horaire('h', 'heure', 32400), retour: p.has('r'), soir: horaire('r', 'soir', 64800), critere: ['souvent', 'parfois'].find(c => c === p.get('d')) ?? null, i: p.has('v') ? +p.get('v') : null }
}
/** Loyer tapé à la main (« 1 050 », « 1050,50 € ») en euros par mois ; null si vide ou invraisemblable. */
function lirePrix(t) { const v = /^[\d\s.,€]+$/.test(t) ? Math.round(parseFloat(t.replace(/[\s€]/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'))) : NaN; return v >= 100 && v <= 20000 ? v : null }
/** Surface de l'annonce tapée à la main (« 38 », « 38,5 m² ») en m² ; null si vide ou hors de 10 à 200. */
function lireM2(t) { const v = /^\s*\d+([.,]\d+)?\s*(m²|m2)?\s*$/i.test(t) ? Math.round(parseFloat(t.replace(',', '.'))) : NaN; return v >= 10 && v <= 200 ? v : null }
let ecrit = -Infinity // un réglage continu ne laisse qu'une étape dans l'historique du navigateur
function ecrireLien(remplacer = false) {
  const p = new URLSearchParams(), lieu = l => `${l.la},${l.lo},${l.nom}`
  if (E.a) p.set('a', lieu(E.a)); if (E.b) p.set('b', lieu(E.b))
  for (const [c, v] of [['s', E.surface], ['l', E.budget], ['ta', E.maxA], ['tb', E.maxB], ['h', E.heure], ...E.retour ? [['r', E.soir]] : [], ...E.critere ? [['d', E.critere]] : []]) p.set(c, v)
  if (E.i != null) p.set('v', E.i)
  if (E.ici) { p.set('ici', lieu(E.ici)); if (E.prix) p.set('prix', E.prix); if (E.m2) p.set('m2', E.m2) }
  if ((!E.exemple || E.touche) && location.hash !== '#' + p) {
    history[remplacer || performance.now() - ecrit < 1000 ? 'replaceState' : 'pushState'](null, '', '#' + p); ecrit = performance.now()
  }
  return location.href.split('#')[0] + '#' + p
}

// --- Dialogue avec le calcul : pendant un calcul, seule la dernière demande attend
const ouvrier = new Worker(new URL('./ouvrier.mjs', import.meta.url), { type: 'module' }), attentes = new Map()
let numero = 0, donnees = null, enPanne = false, relu = true, carte = null, resultat = null, detail = null, mode = 'total', occupe = false, encore = false
const demander = (type, d) => new Promise((ok, non) => { attentes.set(++numero, { ok, non }); ouvrier.postMessage({ type, id: numero, ...d }) })
ouvrier.onerror = () => panne('Ce navigateur ne sait pas lancer le calcul. Mettez-le à jour, ou essayez Firefox, Chrome, Edge ou Safari récents.')
ouvrier.onmessage = ({ data }) => {
  if (data.type === 'reponse') { const p = attentes.get(data.id); attentes.delete(data.id); data.erreur ? p.non(new Error(data.erreur)) : p.ok(data.r) }
  else if (data.type === 'progres' && data.soir) direSoir(`Chargement des horaires du soir : ${Math.round(data.part * 100)} %.`)
  else if (data.type === 'progres') { if (!donnees && !enPanne) $('etat').textContent = `Chargement des horaires et des loyers… ${Math.round(data.part * 100)} %` }
  else if (data.type === 'panne') { console.warn(data.message); panne('Les horaires et les loyers n’ont pas pu être chargés. Vérifiez votre connexion.', () => location.reload()) }
  else if (data.type === 'pret') { donnees = data; donnees.rang = new Map([...data.lieux].map((i, k) => [i, k])); sources(); chercher(true) }
}
const vider = () => { $('vers-lieux').hidden = $('lecture').hidden = true; for (const id of ['propositions', 'ailleurs', 'autres']) remplir($(id)) }
/** Message d'échec ; rien d'une recherche précédente ne reste affiché dessous. */
function panne(texte, reessayer) {
  enPanne = true; resultat = detail = null; juger(); carte?.effacer(); $('legende').hidden = true; vider()
  remplir($('etat'), h('p', { class: 'alerte' }, texte), reessayer ? h('div', { class: 'pistes' }, h('button', { type: 'button', onclick: reessayer }, 'Réessayer')) : '')
}

// --- Retour du soir : chargé à la première demande, sans bloquer la page
let soir = 'absent' // puis 'attendu', puis 'pret'
const VOLUME = 'Si vous cochez : 3 Mo de plus à télécharger, une seule fois.'
/** Près de la case, et à la place des résultats s'il n'y en a pas encore. */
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
function afficherRetour() { $('retour').checked = E.retour; $('soir').value = E.soir; $('soir').disabled = !E.retour; remplir($('retour-etat'), soir === 'absent' && !E.retour ? VOLUME : '') }
function compterRetour(oui) { E.retour = oui; E.touche = true; afficherRetour(); chercher() }

const limite = c => E[c] === SANS[c] ? Infinity : E[c]
/** Premier cran d'un réglage qui accepte `x`, sans jamais tomber sur « sans limite ». */
const cran = (c, x) => { const pas = +$(c).step, v = Math.ceil(x / pas) * pas; return v === SANS[c] ? v + pas : v }
async function chercher(cadrer = false) {
  if (!donnees) return
  if (occupe) { encore = { cadrer: cadrer || encore?.cadrer }; return }
  if (!E.a || !E.b) {
    resultat = detail = null; juger(); carte?.effacer(); $('legende').hidden = true; vider(); carte?.situer([E.a, E.b, E.ici])
    const q = ['a', 'b'].find(c => !E[c]), dit = E.refus?.includes(q)
    remplir($('etat'), h('p', dit ? { class: 'alerte' } : {}, dit ? `Le lien place le travail de ${q.toUpperCase()} hors d’Île-de-France, ou à un endroit illisible. Indiquez une adresse en Île-de-France.` : `Indiquez aussi où ${q.toUpperCase()} travaille.`)); return
  }
  if (E.retour && soir !== 'pret') { preparerSoir(); if (!resultat) return } // un lien qui compte le retour attend ; sinon l'aller seul reste affiché
  occupe = true
  carte?.situer([E.a, E.b, E.ici])
  try {
    resultat = Object.assign(await demander('chercher', { a: E.a, b: E.b, heure: E.heure, retour: E.retour && soir === 'pret' ? E.soir : null, critere: E.critere, surface: E.surface, limites: { budget: limite('budget'), maxA: limite('maxA'), maxB: limite('maxB') } }), { rejoues: new Map() })
    detail = null; enPanne = false
    if (E.i != null && !(resultat.a[donnees.rang.get(E.i)] < 65535 && resultat.b[donnees.rang.get(E.i)] < 65535)) E.i = null
    ecrireLien(relu); relu = false; montrer(); dessiner(cadrer); juger()
    document.documentElement.dataset.duree = resultat.duree.toFixed(0); performance.mark('resultat')
    if (E.i != null) await ouvrir(E.i, false)
  } catch (e) { console.warn(e); panne('Les rues autour de ces adresses n’ont pas pu être chargées. Vérifiez votre connexion.', () => chercher(true)) }
  occupe = false
  if (encore) { const { cadrer: c } = encore; encore = false; chercher(c) }
}

// --- Propositions
const lettre = q => h('span', { class: 'lettre ' + q }, q.toUpperCase())
function montrer() {
  const { propositions: P, possibles, nonBattus, etiquettes, couverts, joignables, debloquer: D, retour, critere } = resultat, etat = $('etat')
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
    vider(); versLieux('Aucun lieu : voir quoi changer'); return
  }
  remplir(etat, E.exemple ? h('p', { class: 'exemple' }, 'Adresses d’exemple : remplacez-les par les vôtres.') : '',
    h('h2', {}, P.length > 1 ? `${P.length} lieux à comparer` : possibles > 1 ? 'Un lieu se détache' : 'Un seul lieu possible'),
    h('p', {}, possibles === 1 ? 'Aucun autre ne tient dans vos limites.' : `${nombre.format(possibles)} lieux tiennent dans vos limites`, possibles > 1 && (nonBattus === 1 ? '. Aucun ne fait mieux que celui-ci, ni sur le loyer ni sur les trajets.'
      : nonBattus === possibles && nonBattus === P.length ? '. Les voici, du moins cher au plus cher.'
        : `, ${nombre.format(nonBattus)} méritent d’être comparés. ${nonBattus === P.length ? 'Les voici' : `En voici ${P.length}`}, du moins cher au plus cher.`), retour && ' Chaque durée est la moyenne de l’aller et du retour.'),
    P[0].extrapole ? h('p', { class: 'exemple' }, `Loyers moins sûrs à ${E.surface}\u00a0m² : l’ANIL n’étudie que 37 et 72\u00a0m².`) : '')
  const partage = P.find(p => p.i === etiquettes.long), titres = new Map() // extrêmes cherchés parmi tous les lieux possibles
  if (P.length > 2) for (const [i, t] of [[etiquettes.cher, 'Le moins cher'], [etiquettes.total, 'Le moins de trajet au total'], [etiquettes.long, `Personne au-delà de ${Math.max(partage.a, partage.b)} min${retour ? ' en moyenne' : { souvent: ' d’habitude', parfois: ', neuf fois sur dix' }[critere] ?? ''}`]]) titres.set(i, [...(titres.get(i) ?? []), t])
  const max = Math.max(...P.map(p => Math.max(p.a, p.b)))
  vider(); expliquer(resultat); versLieux(P.length > 1 ? `Voir les ${P.length} lieux` : 'Voir le lieu')
  if (nonBattus > P.length) $('autres').append(h('button', { type: 'button', class: 'plus', onclick: montrerAutres }, `Voir aussi ${nonBattus - P.length > 1 ? `les ${nonBattus - P.length} autres lieux restants` : 'l’autre lieu restant'}`))
  remplir($('propositions'), ...P.map((p, n) => fiche(p, n + 1, max, titres.get(p.i) ?? [])))
  rejouer(P.map(p => p.i))
}
/** Ce qu'il faut savoir pour lire les fiches, replié au-dessus d'elles : [terme, explication]. */
function expliquer({ propositions: P, nonBattus, retour, critere }) {
  const L = [
    nonBattus > 1 && ['Lieux écartés', `un autre fait au moins aussi bien sur le loyer et les deux trajets, et mieux sur l’un des trois.${nonBattus > P.length ? ` Parmi les ${nombre.format(nonBattus)} restants, nous en montrons ${P.length} pour des priorités différentes ; les autres sont en bas de la liste.` : ''}`],
    critere && [`Durée «\u00a0${critere}\u00a0»`, 'vos durées maximales, la carte et le prix des minutes portent sur elle.'],
    retour && ['Aller et retour', 'vos durées maximales valent pour l’un et pour l’autre.'],
    ['Souvent', `votre durée médiane si l’heure change, ${plages(retour)}.`],
    ['Parfois', 'neuf fois sur dix, vous ferez aussi bien ou mieux.'],
    ['À l’heure', `60 vrais jours de 2025 rejoués pour les RER et les Transilien. « Sinon environ » : le retard médian des jours en retard.${critere ? '' : ' La fiche le dit quand un autre lieu faisait mieux certains de ces jours.'}`],
    ['Marge', 'partir d’autant plus tôt suffit pour être à l’heure neuf jours sur dix.'],
    ['Loyers', `appartements non meublés, estimés par commune, et par zone dans Paris. Quelques dizaines d’euros d’écart ne suffisent pas à départager deux lieux.${P[0].extrapole ? ` À ${E.surface}\u00a0m², nous prolongeons les chiffres de l’ANIL : le classement des communes peut en dépendre.` : ''}`]
  ].filter(Boolean)
  remplir($('lecture').querySelector('dl'), L.map(([t, d]) => h('div', {}, h('dt', {}, t), h('dd', {}, d)))); $('lecture').hidden = false
}
/** Sur téléphone, le formulaire et la carte passent avant la réponse : un bouton y mène. */
function versLieux(texte) { $('vers-lieux').textContent = texte; $('vers-lieux').hidden = false }
async function montrerAutres() {
  const pour = resultat, L = await demander('autres', {}), max = Math.max(...[...L, ...pour.propositions].map(p => Math.max(p.a, p.b)))
  if (resultat === pour) { remplir($('autres'), h('h2', { tabindex: '-1' }, 'Les autres lieux restants'), h('ol', {}, L.map(p => fiche(p, 0, max)))); $('autres').querySelector('h2').focus({ preventScroll: true }); rejouer(L.map(p => p.i)) }
}
/** Les deux travaillent au même endroit : une seule ligne vaut pour A et B. */
const ensemble = () => E.a.la === E.b.la && E.a.lo === E.b.lo
const qui = q => ensemble() ? [lettre('a'), ' ', lettre('b')] : lettre(q)
const duree = v => v < 65535 ? `${v} min` : '—'
const trajet = (p, q, max) => h('div', { class: 'trajet' }, lettre(q), h('span', { class: 'barre' }, h('span', { class: q, style: `width:${p[q] < 65535 ? Math.max(2, 100 * p[q] / max) : 0}%` })), h('b', {}, duree(p[q])),
  (p.jours?.[q] ?? [p[q]]).map((v, k) => h('small', {}, p.jours && `${k ? 'retour' : 'aller'} ${v < 65535 ? `${v} min` : 'impossible'}${resultat.critere ? ' ' : ', '}`, resultat.critere && `${resultat.critere}, `, p.horaires ? (resultat.critere ? autresDurees : souvent)(p.horaires[q][k], v, limite('max' + q.toUpperCase()), k) : p.horaires === null ? 'autres heures non calculées' : '…')))
/** Les deux heures balayées, en toutes lettres. */
const plages = retour => `avec une arrivée entre ${heure(E.heure - 3600)} et ${heure(E.heure)}${retour ? ` et un départ entre ${heure(retour)} et ${heure(retour + 3600)}` : ''}`
const enMin = v => v < 65535 ? `${v} min` : 'aucun trajet'
/** Durée habituelle et mauvaise ; la mauvaise ressort si elle dépasse d'au moins 10 min celle de l'heure choisie, l'habituelle si elle seule dépasse la limite. */
const constante = s => s.valeurs.every(v => v === s.souvent) && (s.souvent < 65535 ? 'la même à toute heure testée' : 'aucun trajet aux heures testées')
const souvent = (s, choisie, max) => constante(s) || [choisie <= max && s.souvent > max ? h('strong', {}, `souvent ${enMin(s.souvent)}, plus que vos ${max} min`) : `souvent ${enMin(s.souvent)}`, ', ', h(s.parfois >= choisie + 10 ? 'strong' : 'span', {}, `parfois ${enMin(s.parfois)}`)]
/** Quand les lieux sont comparés sur « souvent » ou « parfois » : la durée à l'heure choisie, et l'autre résumé. */
const autresDurees = (s, v, max, retour) => {
  const { critere } = resultat, autre = critere === 'souvent' ? 'parfois' : 'souvent'
  return constante(s) || [`${enMin(s.valeurs[retour ? 0 : s.valeurs.length - 1])} à ${heure(s.heures[retour ? 0 : s.heures.length - 1])}, `, h(autre === 'parfois' && s.parfois >= v + 10 ? 'strong' : 'span', {}, `${autre} ${enMin(s[autre])}`)]
}
const enumerer = L => L.join(', ').replace(/, (?=[^,]*$)/, ' et ')
const depassements = (p, l) => [l > limite('budget') && 'le loyer', ...['a', 'b'].flatMap(q => (p.jours?.[q] ?? [p[q]]).map((v, k) => v > limite('max' + q.toUpperCase()) && `${!p.jours ? 'le trajet' : k ? 'le retour' : 'l’aller'} de ${q.toUpperCase()}`))].filter(Boolean)
/** Un lieu cité ailleurs que sur sa fiche : son numéro s'il est proposé, sinon sa gare ; une commune seule en désignerait plusieurs. */
const situe = (m, numeroter = true) => { const n = numeroter ? resultat.propositions.findIndex(p => p.i === m.i) + 1 : 0; return n ? `${m.commune} (n°\u00a0${n})` : m.repere ? `${m.commune} (${m.repere.minutes}\u00a0min de ${m.repere.nom})` : m.commune }
const aller = (m, texte) => h('button', { type: 'button', class: 'texte', onclick: () => ouvrir(m.i, 'lien') }, texte)
/** Place du quartier dans son arrondissement, d'après l'OLAP ; à 1 % près, on ne distingue rien. */
const quartier = ({ facteur, commune }) => { const e = Math.round(100 * (facteur - 1)); return Math.abs(e) < 2 ? `Zone au niveau moyen de ${commune}, d’après l’observatoire des loyers (OLAP).` : `Zone ${Math.abs(e)} % ${e > 0 ? 'plus' : 'moins'} chère que la moyenne de ${commune}, d’après l’observatoire des loyers (OLAP) : l’estimation en tient compte.` }
const VASTE = ' Une zone réunit plusieurs quartiers : une rue peut s’en écarter nettement.'
/** Précisions et réserves à joindre à un loyer estimé. */
const reserves = (p, m2 = E.surface) => [p.commune.startsWith('Paris ') && ` ${quartier(p)}${VASTE}`, (m2 < 72 && p.voisines[0] || m2 > 37 && p.voisines[1]) && ' Peu d’annonces ici : estimation tirée des communes voisines.', p.extrapole && ' Surface hors des deux tailles étudiées par l’ANIL : estimation prolongée.',
  p.commune.startsWith('Paris ') && [' À Paris, les loyers sont encadrés : ', h('a', { href: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1314' }, 'vérifiez le plafond légal'), '.']].flat()
function fiche(p, n, max, titres = []) {
  // un prix à la minute tiré d'une ou deux minutes serait trompeur : on donne alors l'échange tel quel
  const taux = m => `${m.minutes}\u00a0min de moins ${a_(situe(m))}, ${!m.euros ? 'même loyer' : m.minutes < 3 ? `${euros(m.euros)} de plus` : `${m.euros / m.minutes < 1 ? 'moins d’1\u00a0€' : 'environ ' + euros(m.euros / m.minutes)} la minute`}`
  const gains = [['a', p.minuteA], ['b', p.minuteB]].filter(([q, m]) => m && !(q === 'b' && ensemble()))
  const minute = gains.length ? gains.map(([q, m]) => h('span', {}, qui(q), ` ${taux(m)}`))
    : p.minuteTotal ? ['Raccourcir un trajet allonge l’autre. ', h('span', {}, `Au total : ${taux(p.minuteTotal)}`)] : 'Payer plus ne raccourcit pas le total des deux trajets, dans vos limites.'
  const lignes = ['a', 'b'].map(q => trajet(p, q, max))
  if (!p.horaires) demander('selonHeure', { i: p.i }).catch(e => { console.warn(e); return null }).then(H => { p.horaires = H; lignes.forEach((l, k) => l.replaceWith(trajet(p, 'ab'[k], max))) })
  return h('li', { class: 'fiche', 'data-i': p.i },
    h('button', { type: 'button', class: 'tete', 'aria-expanded': 'false', onclick: () => E.i === p.i ? fermer() : ouvrir(p.i, 'liste') },
      n ? h('span', { class: 'numero' }, n) : h('span', { class: 'numero libre' }),
      h('span', { class: 'nom' }, h('strong', {}, p.commune), p.repere && h('small', {}, `à ${p.repere.minutes} min à pied de ${p.repere.nom}`)),
      h('span', { class: 'loyer' }, h('strong', {}, euros(p.loyer)), h('small', {}, `entre ${euros(Math.round(p.bas / 10) * 10)} et ${euros(Math.round(p.haut / 10) * 10)}`), p.extrapole && h('small', {}, 'estimation prolongée'))),
    titres.length > 0 && h('p', { class: 'titres' }, titres.map(t => h('span', {}, t))),
    lignes,
    h('p', { class: 'jours', 'data-jours': '*' }, 'Retards réels : calcul en cours…'),
    p.minuteA !== undefined && h('p', { class: gains.length ? 'minute repris' : 'minute' }, gains.length ? 'Gagner du temps ailleurs, prix par mois :' : '', minute),
    h('div', { class: 'detail', hidden: true }))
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
const completer = f => { const i = +f.dataset.i; if (resultat.rejoues.has(i)) direJours(f, resultat.rejoues.get(i)) }
function direJours(racine, J) { for (const e of racine.querySelectorAll('[data-jours]')) { const [q, k] = e.dataset.jours; remplir(e, q === '*' ? J ? resumeJours(J) : 'Retards réels : chargement impossible.' : J && retards(J[q][k], +k)) } }
/** Pour chacun : les jours à l'heure, le retard médian des autres jours et la marge à prendre ; puis ce qui est supposé, et les jours où un autre lieu faisait mieux. */
function resumeJours({ jours, battus, a, b }) {
  const L = ensemble() ? [['A et B', a]] : [['A', a], ['B', b]], tous = L.flatMap(([, s]) => s).filter(Boolean)
  const dire = (s, soir) => !s ? 'aucun trajet' : !s.connu ? s.suppose.horaire.length ? 'retards inconnus' : 'tout à pied' : [h('strong', {}, `à l’heure ${s.aTemps} jours sur ${s.jours}`),
    s.aTemps < s.jours && (s.enRetard === Infinity ? ', sinon plus de train connu' : `, sinon environ ${s.enRetard} min de retard`),
    !soir && s.avance > 0 && (s.avance === Infinity ? ', marge de plus d’une heure' : `, marge ${s.avance} min`)]
  return [L.map(([nom, S]) => h('span', { class: 'rang' }, `${nom} : `, S.length > 1 ? ['matin ', dire(S[0]), ' ; soir ', dire(S[1], true)].flat() : dire(S[0]), '. ')),
    h('span', { class: 'suppose' }, nonObserve(tous.map(s => s.suppose))),
    !resultat.critere && battus > 0 && battus < jours && h('span', { class: 'rang' }, `Un autre lieu faisait mieux ${battus} jours sur ${jours}.`)].flat()
}
const MODES = ['tram', 'métro', 'TER', 'bus'], suite = L => L.length > 1 ? `${L.slice(0, -1).join(', ')} et ${L.at(-1)}` : L[0]
/** La réserve sur les parties de trajet sans horaires observés ; `precis` : nomme chaque ligne. Vide si tout est observé. */
function nonObserve(S, precis) {
  const horaire = [...new Set(S.flatMap(s => s.horaire).map(([ligne, type]) => MODES[type] + (precis && type !== 2 ? ` ${ligne}` : '')))], estime = [...new Set(S.flatMap(s => s.estime))].map(l => `du RER ${l}`)
  const parties = [horaire.length && `${suite(horaire)} (${horaire.length > 1 ? 'comptés' : 'compté'} à l’heure)`, estime.length && `une partie ${suite(estime)} (retards estimés)`].filter(Boolean)
  return parties.length ? `Retards non observés : ${parties.join(', ')}. ` : ''
}
/** Un trajet de la fiche ouverte face aux jours rejoués ; rien pour un trajet à pied. */
function retards(s, soir) {
  if (!s) return null
  const reserve = nonObserve([s.suppose], true)
  if (!s.connu) return reserve
  const { jours, aTemps, parfois, avance } = s, plus = `en partant ${avance} min plus tôt`
  return `Avec les retards de 2025 : ${soir ? 'chez soi à l’heure prévue' : 'à l’heure'} ${aTemps} jours sur ${jours}.` + (aTemps === jours || !parfois ? '' : parfois === Infinity ? ` Plus d’un jour sur dix, un changement est manqué et nous ne connaissons pas de train suivant${!soir && avance < Infinity ? ` ; ${plus}, vous seriez à l’heure neuf jours sur dix` : ''}.`
    : ` Neuf jours sur dix, ${parfois} min de retard au plus${soir ? '' : avance < Infinity ? `, et aucun ${plus}` : ' ; partir une heure plus tôt ne suffit pas à l’éviter'}.`) + (reserve && ' ' + reserve)
}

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
function itineraire(q, t) {
  if (!t) return h('div', {}, h('h3', {}, qui(q), ' Hors d’atteinte'))
  const pied = m => `${Math.max(1, m)} min à pied`, minute = s => Math.floor(s / 60) // mêmes minutes que les heures affichées
  const fin = t.etapes.at(-1)?.arr, arrivee = Math.ceil((fin + t.marches[1]) / 60), avance = E.heure / 60 - arrivee
  return h('div', { class: 'itineraire' }, h('h3', {}, qui(q), ` ${resultat.retour ? 'Aller : départ' : 'Départ'} à ${heure(t.depart)} au plus tard, ${t.minutes} min`), t.etapes.length
    ? h('ol', {}, h('li', { class: 'pied' }, pied(minute(t.etapes[0].dep) - minute(t.depart))), etapes(t), h('li', { class: 'pied' }, `${pied(arrivee - minute(fin))}, au travail à ${heure(60 * arrivee)}`, avance > 0 && h('small', {}, `${avance} min d’avance sur ${heure(E.heure)}, ${avance > 1 ? 'comptées' : 'comptée'} dans les ${t.minutes} min`)))
    : h('p', {}, 'Tout à pied.'))
}
/** Le retour : les minutes comptent depuis l'heure de sortie, attente comprise. */
function itineraireRetour(q, t) {
  const { retour } = resultat, minute = s => Math.floor(s / 60), pied = m => `${Math.max(1, m)} min à pied`
  if (!t) return h('div', { class: 'itineraire' }, h('h3', {}, qui(q), ' Retour impossible'))
  const fin = retour + 60 * t.minutes, E1 = t.etapes[0]
  return h('div', { class: 'itineraire' }, h('h3', {}, qui(q), ` Retour : chez soi à ${heure(fin)}, ${t.minutes} min après ${heure(retour)}`), E1
    ? h('ol', {}, h('li', { class: 'pied' }, `Quitter le travail à ${heure(t.depart)}, ${pied(minute(E1.dep) - minute(t.depart))}`), etapes(t), h('li', { class: 'pied' }, `${pied(minute(fin) - minute(t.etapes.at(-1).arr))}, chez soi à ${heure(fin)}`))
    : h('p', {}, 'Tout à pied.'))
}
const itineraires = r => [resultat.critere && h('p', { class: 'note' }, `Trajets détaillés pour ${resultat.retour ? 'les heures choisies' : 'l’heure choisie'}, pas pour la durée «\u00a0${resultat.critere}\u00a0».`), ...['a', ...ensemble() ? [] : ['b']].flatMap((q, k) => [itineraire(q, r.trajets[k]), surJours(q, r.trajets[k], 0), barres(q, r.horaires[q][0], false), r.retours && itineraireRetour(q, r.retours[k]), r.retours && surJours(q, r.retours[k], 1), r.retours && barres(q, r.horaires[q][1], true)])]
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
  const r = await demander('detailler', { i })
  E.i = i; E.touche = true; detail = r; ecrireLien()
  document.querySelectorAll('.fiche').forEach(f => { f.classList.remove('ouverte'); f.querySelector('.tete').setAttribute('aria-expanded', 'false'); f.querySelector('.detail').hidden = true })
  remplir($('ailleurs'))
  const p = resultat.propositions.find(q => q.i === i) ?? r.lieu
  if (!r.propose && !$('autres').querySelector(`.fiche[data-i="${i}"]`)) remplir($('ailleurs'), h('ul', {}, fiche(p, 0, Math.max(...[p.a, p.b].filter(v => v < 65535), ...resultat.propositions.map(q => Math.max(q.a, q.b)))))), resultat.rejoues.has(i) || rejouer([i])
  const f = document.querySelector(`.fiche[data-i="${i}"]`), d = f.querySelector('.detail')
  const gain = (q, m) => {
    const autre = q === 'a' ? 'b' : 'a', aussi = m && !ensemble() ? p[autre] - m[autre] : 0
    return h('li', {}, qui(q), m ? [' S’installer ', aller(m, a_(situe(m))), ` : ${m.minutes} min de moins${aussi > 0 ? `, et ${aussi} min de moins pour ${autre.toUpperCase()}` : ''}, ${m.euros ? `${euros(m.euros)} de plus par mois` : 'même loyer'}${m.euros && m.minutes > 2 ? ` (${m.euros / m.minutes < 1 ? 'moins d’1\u00a0€' : 'environ ' + euros(m.euros / m.minutes)} la minute)` : ''}.`]
      : ensemble() ? ' Aucun lieu plus proche dans vos limites.' : ` Impossible de raccourcir sans allonger le trajet de ${autre.toUpperCase()}, dans vos limites.`)
  }
  const depasse = depassements(p, p.loyer)
  remplir(d,
    !r.propose && h('p', { class: 'verdict' }, depasse.length > 0 && `Hors de vos limites : ${enumerer(depasse)}. `, r.mieux ? ['Mieux ou aussi bien sur tout : ', aller(r.mieux, situe(r.mieux)), `, ${euros(r.mieux.loyer)}, ${r.mieux.a} min pour A et ${r.mieux.b} min pour B.`] : depasse.length ? '' : 'Aucun lieu dans vos limites ne fait mieux à la fois sur le loyer et sur les deux trajets : il mérite aussi d’être comparé.'),
    (p.minuteA || p.minuteB) && h('ul', { class: 'gains' }, gain('a', p.minuteA), !ensemble() && gain('b', p.minuteB)),
    carte && h('p', { class: 'vers-carte' }, h('button', { type: 'button', class: 'texte', onclick: () => { annoncer(); $('carte').scrollIntoView({ behavior: 'smooth', block: 'center' }) } }, 'Voir sur la carte')),
    itineraires(r),
    h('p', { class: 'note' }, `Loyer d’annonce estimé ${p.facteur === 1 ? `par l’ANIL à ${p.commune}` : `à partir de celui de l’ANIL pour ${p.commune}, ajusté au quartier,`} pour un appartement type : ${p.m2.toFixed(1).replace('.', ',')} €/m² charges comprises, non meublé, ${E.surface} m². La fourchette ${p.facteur === 1 ? 'doit contenir 95\u00a0% des annonces, d’après le modèle de l’ANIL' : 'est celle de l’ANIL (95\u00a0% des annonces de l’arrondissement), décalée d’autant'}.`,
      reserves(p)))
  completer(f)
  d.hidden = false; f.classList.add('ouverte'); f.querySelector('.tete').setAttribute('aria-expanded', 'true')
  carte?.choisir(p)
  const annoncer = () => carte?.annoncer(p, h('div', {}, survol(donnees.rang.get(i)), h('button', { type: 'button', class: 'texte', onclick: () => f.scrollIntoView({ behavior: 'smooth' }) }, 'Voir le détail')))
  carte?.bulle.remove()
  if (!depuis) return
  if (matchMedia('(min-width: 900px)').matches) f.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  else if (depuis === 'carte') annoncer()
  else if (depuis === 'lien') f.scrollIntoView({ behavior: 'smooth' })
}
function fermer() {
  E.i = null; detail = null; ecrireLien(); remplir($('ailleurs')); carte?.choisir(null); carte?.bulle.remove()
  document.querySelectorAll('.fiche.ouverte').forEach(f => { f.classList.remove('ouverte'); f.querySelector('.tete').setAttribute('aria-expanded', 'false'); f.querySelector('.detail').hidden = true })
}

// --- « Et ici ? » : une annonce face à la recherche en cours
const PRES = { minutes: 5, euros: 50 } // en dessous des deux, l'écart est plus petit que la précision des durées et des loyers
const CHAMPS = { m2: { lire: lireM2, nom: 'Surface', attendu: 'de 10 à 200 m²' }, prix: { lire: lirePrix, nom: 'Loyer', attendu: 'de 100 à 20 000 € par mois' } }
const illisible = c => !!$(c).value.trim() && !CHAMPS[c].lire($(c).value)
function aides() {
  $('m2').placeholder = E.surface
  for (const [c, aide] of [['prix', 'par mois, charges comprises'], ['m2', E.m2 ? 'm²' : 'm², comme votre recherche']]) { const faux = illisible(c); $(c).setAttribute('aria-invalid', faux); $(c + '-aide').textContent = faux ? `Attendu : ${CHAMPS[c].attendu}` : aide }
}
let jugement = 0 // seule la dernière demande s'affiche
async function juger(montrerPoint = false) {
  const jeton = ++jugement, ou = $('jugement')
  aides()
  if (E.iciRefus) return remplir(ou, h('p', { class: 'alerte' }, 'Le lien place l’annonce hors d’Île-de-France, ou à un endroit illisible. Indiquez son adresse.'))
  if (!E.ici || !resultat) return remplir(ou)
  const faux = Object.keys(CHAMPS).filter(illisible)
  if (faux.length) return remplir(ou, h('p', { class: 'alerte' }, `Annonce pas encore jugée. ${faux.map(c => `${CHAMPS[c].nom} à corriger : ${CHAMPS[c].attendu}.`).join(' ')}`))
  try {
    const r = await demander('evaluer', { ici: E.ici, prix: E.prix ?? undefined, surface: E.m2 ?? E.surface })
    if (jeton !== jugement) return
    remplir(ou, r ? verdict(r) : h('p', { class: 'alerte' }, 'Cette adresse est hors de la zone couverte : le site ne connaît que l’Île-de-France.'))
    if (montrerPoint) carte?.voir(E.ici)
    if (!r) return
    await attendre(); if (jeton !== jugement) return
    const J = await demander('rejouer', {}).catch(e => { console.warn(e); return null })
    if (jeton === jugement) direJours(ou, J?.[0] ?? null)
  } catch (e) { console.warn(e); if (jeton === jugement) remplir(ou, h('p', { class: 'alerte' }, 'Les rues autour de cette adresse n’ont pas pu être chargées. Vérifiez votre connexion.'), h('div', { class: 'pistes' }, h('button', { type: 'button', onclick: () => juger() }, 'Réessayer'))) }
}
function verdict(r) {
  const { l, estime, nombre: n, mieux } = r, m2 = E.m2 ?? E.surface, fini = v => Math.min(v, 360), gagne = q => fini(r.a) + fini(r.b) - q.a - q.b
  const serre = n > 0 && mieux.every(q => gagne(q) < PRES.minutes && l - q.loyer < PRES.euros), depasse = depassements(r, l)
  const max = Math.max(...[r.a, r.b].filter(v => v < 65535), ...mieux.flatMap(q => [q.a, q.b]), 1)
  const bas = Math.min(r.bas, l), haut = Math.max(r.haut, l), place = v => 3 + 94 * (v - bas) / (haut - bas || 1), ecart = l - estime
  const ici = q => q.commune === r.commune && q.repere?.nom === r.repere?.nom ? 'Même quartier, au loyer estimé : ' : ''
  const versus = q => ici(q) + [l - q.loyer > 0 ? `${euros(l - q.loyer)} de moins` : 'même loyer', ...['a', 'b'].filter(c => !(c === 'b' && ensemble())).map(c => { const qui = ensemble() ? '' : ` pour ${c.toUpperCase()}`, m = r[c] - q[c]; return m === Infinity ? `trajet possible${qui}` : m ? `${m} min de moins${qui}` : `même durée${qui}` })].join(', ')
  const rien = !r.possibles, lien = q => m2 === E.surface ? aller(q, situe(q)) : h('strong', {}, situe(q, false)) // la fiche d'un lieu donne le loyer de l'autre surface
  return h('div', { class: 'jugee' },
    h('p', { class: 'note' }, `${E.ici.nom}, ${m2} m²`),
    h('h2', {}, rien ? 'Rien à quoi la comparer' : !n ? depasse.length ? 'Hors de vos limites' : 'Aucun lieu ne fait mieux' : serre ? 'Au niveau des meilleurs' : n > 1 ? `${nombre.format(n)} lieux font mieux` : 'Un lieu fait mieux'),
    h('p', {}, depasse.length > 0 && `${n || rien ? 'Hors de vos limites' : 'Ce qui dépasse'} : ${enumerer(depasse)}. `, rien ? 'Aucun lieu ne tient dans vos limites : élargissez-les pour situer cette annonce.'
      : !n ? 'Dans vos limites, aucun autre lieu n’offre à la fois un loyer et deux trajets au moins aussi bons.'
        : serre ? `${n > 1 ? `${nombre.format(n)} lieux font` : 'Un lieu fait'} un peu mieux, mais de moins de ${PRES.minutes} min au total et de moins de ${euros(PRES.euros)} : c’est plus fin que la précision de nos chiffres.`
          : 'Au moins aussi bien sur le loyer et les deux trajets, et mieux sur l’un des trois.', !E.prix && ' Sans loyer demandé, nous prenons le loyer estimé à cet endroit.', m2 !== E.surface && ` Tous les loyers sont estimés pour ${m2} m².`),
    trajet(r, 'a', max), trajet(r, 'b', max),
    h('p', { class: 'jours', 'data-jours': '*' }, 'Retards réels : calcul en cours…'),
    n > 0 && h('ul', { class: 'mieux' }, mieux.map(q => h('li', {}, lien(q), ` ${euros(q.loyer)}, A ${q.a} min, B ${q.b} min`, h('small', {}, versus(q))))),
    h('div', { class: 'suite' },
      h('h3', {}, !E.prix ? `Loyer estimé : ${euros(estime)}` : Math.abs(ecart) < 10 ? `${euros(l)}, comme l’estimation` : `${euros(l)}, soit ${euros(Math.abs(ecart))} de ${ecart > 0 ? 'plus' : 'moins'} que l’estimation`),
      h('div', { class: 'echelle', 'aria-hidden': 'true' }, h('span', { style: `left:${place(r.bas)}%;width:${place(r.haut) - place(r.bas)}%` }), h('i', { style: `left:${place(estime)}%` }), E.prix && h('b', { style: `left:${place(l)}%` })),
      h('p', {}, `${r.commune}, ${m2} m² : environ ${euros(estime)}, le plus souvent entre ${euros(Math.round(r.bas / 10) * 10)} et ${euros(Math.round(r.haut / 10) * 10)}.`,
        l > r.haut ? ' Cette annonce dépasse la fourchette : vérifiez la surface et les charges.' : l < r.bas && ' Cette annonce est sous la fourchette : vérifiez la surface, les charges et le sérieux de l’annonce.')),
    h('details', {}, h('summary', {}, 'Détail des trajets'), itineraires(r)),
    h('p', { class: 'note' }, 'Trajets calculés depuis cette adresse ; ceux des autres lieux, depuis le centre de leur carré de 200 m.' + (resultat.retour ? ' Chaque durée est la moyenne de l’aller et du retour.' : '') + ' Les autres loyers sont des estimations par commune, et par zone dans Paris, pour un appartement non meublé.', reserves(r, m2)),
    h('div', { class: 'pistes' }, h('button', { type: 'button', onclick: () => { Object.assign(E, { ici: null, prix: null, m2: null }); afficherAnnonce(); annoncee(); $('ici').focus() } }, 'Retirer cette annonce')))
}
/** Après un changement de l'annonce : lien, carte et verdict. */
function annoncee() { E.iciRefus = false; E.touche = true; ecrireLien(); carte?.situer([E.a, E.b, E.ici]); juger(true) }
const ecrireIci = brancher($('ici'), $('liste-ici'), () => donnees?.gares ?? [], l => { E.ici = l; annoncee() })
for (const c in CHAMPS) {
  let frappe = 0
  $(c).addEventListener('input', () => {
    clearTimeout(frappe)
    frappe = setTimeout(() => {
      const v = CHAMPS[c].lire($(c).value), change = v !== E[c] || illisible(c) !== ($(c).getAttribute('aria-invalid') === 'true')
      E[c] = v; if (change && E.ici) annoncee(); else aides()
    }, 400)
  })
}
$('vers-lieux').addEventListener('click', () => $('etat').scrollIntoView({ behavior: 'smooth' }))
$('formulaire-annonce').addEventListener('submit', e => e.preventDefault())
function afficherAnnonce() { ecrireIci(E.ici?.nom ?? ''); $('prix').value = E.prix ?? ''; $('m2').value = E.m2 ?? ''; aides() }

// --- Carte
function dessiner(cadrer) {
  if (!carte || !donnees) return
  if (!carte.carres) carte.poser(donnees.coins)
  carte.situer([E.a, E.b, E.ici])
  if (!resultat) return
  const { a, b, loyer, propositions: P, retour, critere } = resultat, pire = resultat.pire ?? resultat, dans = (v, c) => v < 65535 && v <= limite(c)
  const valeur = { total: k => a[k] + b[k], a: k => a[k], b: k => b[k], loyer: k => loyer[k] }[mode]
  const V = Float64Array.from(a, (_, k) => dans(pire.a[k], 'maxA') && dans(pire.b[k], 'maxB') && loyer[k] <= limite('budget') ? valeur(k) : NaN)
  const tri = V.filter(v => !Number.isNaN(v)).sort(), pas = mode === 'loyer' ? 50 : 5
  const min = Math.floor((tri[Math.floor(tri.length * .03)] ?? 0) / pas) * pas, max = Math.ceil((tri[Math.floor(tri.length * .97)] ?? 0) / pas) * pas
  const dite = critere ? ` «\u00a0${critere}\u00a0»` : ''
  $('sens').textContent = { total: `Durée${dite} des deux trajets additionnés${retour ? ' (moyennes aller et retour)' : ''}, sans tenir compte du loyer`, a: `Durée${dite} du trajet de A${retour ? ', moyenne aller et retour' : ''}`, b: `Durée${dite} du trajet de B${retour ? ', moyenne aller et retour' : ''}`, loyer: 'Loyer estimé, sans tenir compte des trajets' }[mode]
  carte.colorer(V, min, max); carte.proposer(P, ouvrir); carte.choisir(detail?.lieu)
  $('legende').hidden = !tri.length
  const lire = mode === 'loyer' ? euros : v => `${v} min`
  $('borne-min').textContent = `${lire(min)}${tri[0] < min ? ' et moins' : ''}`; $('borne-max').textContent = `${lire(max)}${tri.at(-1) > max ? ' et plus' : ''}`
  if (cadrer) carte.cadrer([E.a, E.b, ...P, ...E.ici ? [E.ici] : []])
  performance.mark('carte')
}
$('legende').querySelector('.rampe').style.background = `linear-gradient(90deg, ${TEINTES})`
$('legende').addEventListener('click', e => {
  const b = e.target.closest('[data-mode]'); if (!b) return
  mode = b.dataset.mode; $('legende').querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); dessiner(false)
})
const survol = k => h('div', {}, h('strong', {}, donnees.communes[donnees.commune[k]]), h('span', {}, `${euros(resultat.loyer[k])} par mois`), h('span', {}, `${resultat.critere ? `«\u00a0${resultat.critere}\u00a0»${resultat.retour ? ', en moyenne' : ''} : ` : resultat.retour ? 'En moyenne, ' : ''}A ${duree(resultat.a[k])}, B ${duree(resultat.b[k])}`))

// --- Commandes
const lire = { surface: v => `${v} m²`, budget: v => v === SANS.budget ? 'sans limite' : euros(v), maxA: v => v === SANS.maxA ? 'sans limite' : `${v} min`, maxB: v => v === SANS.maxB ? 'sans limite' : `${v} min` }
const lu = c => { $(c + '-lu').textContent = lire[c](E[c]); $(c).style.setProperty('--part', `${Math.min(100, 100 * (E[c] - $(c).min) / ($(c).max - $(c).min))}%`); $(c).setAttribute('aria-valuetext', lire[c](E[c])) }
function regler(valeurs) { for (const c in valeurs) { E[c] = valeurs[c]; $(c).value = E[c]; lu(c) } E.touche = true; chercher() }
for (const c in lire) $(c).addEventListener('input', () => regler({ [c]: +$(c).value }))
$('heure').addEventListener('change', () => { E.heure = +$('heure').value; E.touche = true; chercher() })
$('retour').addEventListener('change', () => compterRetour($('retour').checked))
$('critere').addEventListener('change', () => { E.critere = $('critere').value || null; E.touche = true; afficherCritere(); chercher() })
$('soir').addEventListener('change', () => { E.soir = +$('soir').value; E.touche = true; chercher() })
$('formulaire').addEventListener('submit', e => e.preventDefault())
const ecrire = Object.fromEntries(['a', 'b'].map(q => [q, brancher($(q), $('liste-' + q), () => donnees?.gares ?? [], l => { E[q] = l; E.exemple = false; E.i = null; chercher(true) })]))
$('lien').addEventListener('click', async () => {
  const url = ecrireLien(), b = $('lien')
  try { await navigator.clipboard.writeText(url); b.textContent = 'Lien copié' } catch { prompt('Copiez ce lien :', url) }
  setTimeout(() => { b.textContent = 'Copier le lien' }, 2000)
})
function afficherCritere() { $('critere').value = E.critere ?? ''; $('critere-aide').textContent = { souvent: 'La médiane si votre heure varie : une fois sur deux, vous ferez aussi bien ou mieux.', parfois: 'Le mauvais cas si votre heure varie : neuf fois sur dix, vous ferez aussi bien ou mieux.' }[E.critere] ?? '' }
function afficherReglages() { for (const q of ['a', 'b']) ecrire[q](E[q]?.nom ?? ''); for (const c in lire) { $(c).value = E[c]; lu(c) } $('heure').value = E.heure; afficherCritere(); afficherRetour(); afficherAnnonce(); if (E.ici || E.iciRefus) $('annonce').open = true }
addEventListener('hashchange', () => { E = lireLien() ?? { ...EXEMPLE, exemple: true }; relu = true; afficherReglages(); chercher(true) })
function sources() {
  const d = donnees.date, jour = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' }).format(Date.UTC(d.slice(0, 4), d.slice(4, 6) - 1, d.slice(6)))
  remplir($('sources'),
    h('p', {}, `Horaires théoriques du ${jour}, sans les lignes pas encore ouvertes, comme la 15 Sud. Trajets en transports et à pied, 2 minutes de marge à chaque changement, depuis le centre d’un carré de 200 m. Seuls les carrés où au moins 10 ménages louent dans le privé sont proposés.`),
    h('p', {}, 'Horaires : Île-de-France Mobilités (Licence Mobilités). Retards : Autorité de régulation des transports, 2025. Rues : © contributeurs OpenStreetMap (ODbL). Loyers : Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin, 2025 ; dans Paris, écarts entre quartiers d’après l’OLAP, 2025. Population : Source : Insee, Filosofi 2021. Fond de carte et recherche d’adresses : IGN.'),
    h('p', {}, 'Le calcul se fait dans votre navigateur. Seul le texte tapé dans les champs d’adresse part chez l’IGN, qui trouve le lieu et fournit le fond de carte.'),
    h('p', {}, h('a', { href: 'methode.html' }, 'Méthode, écarts mesurés et limites')))
}

afficherReglages()
Carte.creer($('carte'), { auSurvol: survol, auClic: (k, point) => { if (!resultat) return; if (k >= 0) ouvrir(donnees.lieux[k]); else carte.annoncer(point, h('div', {}, 'Pas de proposition ici : moins de 10 ménages y louent dans le privé, ou l’endroit est hors d’Île-de-France.')) }, autour: [E.a, E.b].filter(Boolean) }).then(c => { carte = c; dessiner(true) })
  .catch(e => { console.warn(e); remplir($('carte'), h('p', { class: 'alerte' }, 'La carte ne peut pas s’afficher ici (WebGL indisponible). Les propositions restent utilisables.')) })

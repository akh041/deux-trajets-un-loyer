// La page : lit les réglages, interroge le calcul (ouvrier.mjs) et montre les propositions.
import { h } from './dom.mjs'
import { brancher } from './adresse.mjs'
import { Carte, TEINTES } from './carte.mjs'

const $ = id => document.getElementById(id), SANS = { budget: 3000, maxA: 125, maxB: 125 } // tout à droite : sans limite
const EXEMPLE = { a: { nom: 'La Défense', la: 48.8919, lo: 2.2385 }, b: { nom: 'Cité Descartes, Champs-sur-Marne', la: 48.8411, lo: 2.5878 }, surface: 45, budget: 1700, maxA: 60, maxB: 60, heure: 32400 }
const nombre = new Intl.NumberFormat('fr-FR'), euros = v => nombre.format(Math.round(v)) + '\u00a0€', heure = s => `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}`

// --- Réglages et lien partageable (après le #, donc jamais envoyés au serveur)
let E = lireLien() ?? { ...EXEMPLE, exemple: true }
function lireLien() {
  const p = new URLSearchParams(location.hash.slice(1))
  const lieu = c => { const [la, lo, ...nom] = (p.get(c) ?? '').split(','); return +la > 47 && +la < 50 && +lo > 1 && +lo < 4 ? { la: +la, lo: +lo, nom: nom.join(',').slice(0, 120) || `${la}, ${lo}` } : null }
  // une valeur entre deux crans, ou hors de l'échelle, prend le cran le plus proche ; illisible ou absente, la valeur par défaut
  const v = (c, champ, defaut) => { const x = parseFloat(p.get(c)), { min, max, step } = $(champ); return Number.isFinite(x) ? Math.min(+max, Math.max(+min, Math.round(x / step) * step)) : defaut }
  const a = lieu('a'), b = lieu('b'), t = parseFloat(p.get('h'))
  if (!a && !b) return null
  return { a, b, surface: v('s', 'surface', 45), budget: v('l', 'budget', SANS.budget), maxA: v('ta', 'maxA', SANS.maxA), maxB: v('tb', 'maxB', SANS.maxB), heure: Number.isFinite(t) ? [...$('heure').options].map(o => +o.value).reduce((m, o) => Math.abs(o - t) < Math.abs(m - t) ? o : m) : 32400, i: p.has('v') ? +p.get('v') : null }
}
let ecrit = -Infinity // un réglage continu ne laisse qu'une étape dans l'historique du navigateur
function ecrireLien(remplacer = false) {
  const p = new URLSearchParams(), lieu = l => `${l.la},${l.lo},${l.nom}`
  if (E.a) p.set('a', lieu(E.a)); if (E.b) p.set('b', lieu(E.b))
  for (const [c, v] of [['s', E.surface], ['l', E.budget], ['ta', E.maxA], ['tb', E.maxB], ['h', E.heure]]) p.set(c, v)
  if (E.i != null) p.set('v', E.i)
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
  else if (data.type === 'progres') { if (!donnees && !enPanne) $('etat').textContent = `Chargement des horaires et des loyers… ${Math.round(data.part * 100)} %` }
  else if (data.type === 'panne') { console.warn(data.message); panne('Les horaires et les loyers n’ont pas pu être chargés. Vérifiez votre connexion.', () => location.reload()) }
  else if (data.type === 'pret') { donnees = data; donnees.rang = new Map([...data.lieux].map((i, k) => [i, k])); sources(); chercher(true) }
}
const vider = () => { for (const id of ['propositions', 'ailleurs', 'autres']) $(id).replaceChildren() }
/** Message d'échec ; rien d'une recherche précédente ne reste affiché dessous. */
function panne(texte, reessayer) {
  enPanne = true; resultat = detail = null; carte?.effacer(); $('legende').hidden = true; vider()
  $('etat').replaceChildren(h('p', { class: 'alerte' }, texte), reessayer ? h('div', { class: 'pistes' }, h('button', { type: 'button', onclick: reessayer }, 'Réessayer')) : '')
}

const limite = c => E[c] >= SANS[c] ? Infinity : E[c]
async function chercher(cadrer = false) {
  if (!donnees) return
  if (occupe) { encore = { cadrer: cadrer || encore?.cadrer }; return }
  if (!E.a || !E.b) { resultat = null; $('etat').textContent = `Indiquez aussi où ${E.a ? 'B' : 'A'} travaille.`; vider(); carte?.situer([E.a, E.b]); return }
  occupe = true
  carte?.situer([E.a, E.b])
  try {
    resultat = await demander('chercher', { a: E.a, b: E.b, heure: E.heure, surface: E.surface, limites: { budget: limite('budget'), maxA: limite('maxA'), maxB: limite('maxB') } })
    detail = null; enPanne = false
    if (E.i != null && !(resultat.a[donnees.rang.get(E.i)] < 65535 && resultat.b[donnees.rang.get(E.i)] < 65535)) E.i = null
    ecrireLien(relu); relu = false; montrer(); dessiner(cadrer)
    document.documentElement.dataset.duree = resultat.duree.toFixed(0); performance.mark('resultat')
    if (E.i != null) await ouvrir(E.i, false)
  } catch (e) { console.warn(e); panne('Les rues autour de ces adresses n’ont pas pu être chargées. Vérifiez votre connexion.', () => chercher(true)) }
  occupe = false
  if (encore) { const { cadrer: c } = encore; encore = false; chercher(c) }
}

// --- Propositions
const lettre = q => h('span', { class: 'lettre ' + q }, q.toUpperCase())
function montrer() {
  const { propositions: P, possibles, nonBattus, etiquettes, couverts, joignables, debloquer: D } = resultat, etat = $('etat')
  if (!possibles) {
    const loin = joignables.findIndex(x => !x)
    const pistes = loin >= 0 ? [] : [
      D.budget !== null && ['budget', D.budget, 50, v => `un loyer jusqu’à ${euros(v)}`], D.maxA !== null && ['maxA', D.maxA, 5, v => `un trajet de ${v} min pour A`], D.maxB !== null && ['maxB', D.maxB, 5, v => `un trajet de ${v} min pour B`]
    ].filter(Boolean)
    const tout = !pistes.length && D.ensemble && Object.fromEntries([['budget', 50], ['maxA', 5], ['maxB', 5]].map(([c, pas]) => [c, Math.min(SANS[c], Math.max(E[c], Math.ceil(D.ensemble[c] / pas) * pas))]))
    const dehors = loin >= 0 && !couverts[loin]
    etat.replaceChildren(h('h2', {}, dehors ? `Le travail de ${'AB'[loin]} est hors de la zone couverte` : loin >= 0 ? `Aucun trajet trouvé vers le travail de ${'AB'[loin]}` : 'Aucun lieu ne tient dans ces limites'),
      h('p', {}, dehors ? 'Le site ne connaît les rues que d’Île-de-France : il ne peut pas compter la marche jusqu’à cette adresse.' : loin >= 0 ? 'Aucun arrêt n’est à moins de 30 minutes à pied de cette adresse, ou aucune ligne n’y arrive à temps.' : 'Il suffirait d’accepter :'),
      h('div', { class: 'pistes' }, pistes.map(([c, x, pas, dire]) => { const v = Math.min(SANS[c], Math.ceil(x / pas) * pas); return h('button', { type: 'button', onclick: () => regler({ [c]: v }) }, v === SANS[c] ? dire(x) : dire(v)) }),
        loin < 0 && tout && h('button', { type: 'button', onclick: () => regler(tout) }, `${euros(tout.budget)}, ${tout.maxA} min pour A et ${tout.maxB} min pour B`)))
    vider(); return
  }
  etat.replaceChildren(E.exemple ? h('p', { class: 'exemple' }, 'Adresses d’exemple : remplacez-les par les vôtres.') : '',
    h('h2', {}, P.length > 1 ? `${P.length} lieux à comparer` : 'Un lieu se détache'),
    h('p', {}, `Sur ${nombre.format(possibles)} possibles, `, P.length === 1 && nonBattus === 1 ? 'aucun ne fait mieux que celui-ci sur le loyer ni sur les trajets.'
      : nonBattus === P.length ? 'aucun ne fait mieux que ceux-ci à la fois sur le loyer et sur les deux trajets. Du moins cher au plus cher.'
        : `${nombre.format(nonBattus)} ne sont battus par aucun autre à la fois sur le loyer et sur les deux trajets. En voici ${P.length}, choisis pour convenir à des priorités différentes, du moins cher au plus cher.`),
    P[0].extrapole ? h('p', { class: 'exemple' }, `Loyers moins sûrs à ${E.surface}\u00a0m² : l’ANIL n’étudie que 37 et 72\u00a0m², nous prolongeons ses chiffres. Le classement des communes peut en dépendre.`) : '')
  const partage = P.find(p => p.i === etiquettes.long), titres = new Map() // extrêmes cherchés parmi tous les lieux possibles
  if (P.length > 2) for (const [i, t] of [[etiquettes.cher, 'Le moins cher'], [etiquettes.total, 'Le moins de trajet au total'], [etiquettes.long, `Personne au-delà de ${Math.max(partage.a, partage.b)} min`]]) titres.set(i, [...(titres.get(i) ?? []), t])
  const max = Math.max(...P.map(p => Math.max(p.a, p.b)))
  vider()
  if (nonBattus > P.length) $('autres').append(h('button', { type: 'button', class: 'plus', onclick: montrerAutres }, `Voir aussi ${nonBattus - P.length > 1 ? `les ${nonBattus - P.length} autres lieux non battus` : 'l’autre lieu non battu'}`))
  $('propositions').replaceChildren(...P.map((p, n) => fiche(p, n + 1, max, titres.get(p.i) ?? [])))
}
async function montrerAutres() {
  const pour = resultat, L = await demander('autres', {}), max = Math.max(...[...L, ...pour.propositions].map(p => Math.max(p.a, p.b)))
  if (resultat === pour) { $('autres').replaceChildren(h('h2', { tabindex: '-1' }, 'Les autres lieux non battus'), h('ol', {}, L.map(p => fiche(p, 0, max)))); $('autres').querySelector('h2').focus({ preventScroll: true }) }
}
const duree = v => v < 65535 ? `${v} min` : '—'
function fiche(p, n, max, titres = []) {
  const trajet = q => h('div', { class: 'trajet' }, lettre(q), h('span', { class: 'barre' }, h('span', { class: q, style: `width:${p[q] < 65535 ? Math.max(2, 100 * p[q] / max) : 0}%` })), h('b', {}, duree(p[q])))
  // un prix à la minute tiré d'une ou deux minutes serait trompeur : on donne alors l'échange tel quel
  const taux = m => `${m.commune} : ${m.minutes}\u00a0min de moins, ${!m.euros ? 'même loyer' : m.minutes < 3 ? `${euros(m.euros)} de plus` : `${m.euros / m.minutes < 1 ? 'moins d’1\u00a0€' : 'environ ' + euros(m.euros / m.minutes)} la minute`}`
  const gains = [['a', p.minuteA], ['b', p.minuteB]].filter(([, m]) => m)
  const minute = gains.length ? gains.map(([q, m]) => h('span', {}, lettre(q), ` ${taux(m)}`))
    : p.minuteTotal ? ['Raccourcir un trajet allonge l’autre. ', h('span', {}, `Au total : ${taux(p.minuteTotal)}`)] : 'Payer plus ne raccourcit pas le total des deux trajets, dans vos limites.'
  return h('li', { class: 'fiche', 'data-i': p.i },
    h('button', { type: 'button', class: 'tete', 'aria-expanded': 'false', onclick: () => E.i === p.i ? fermer() : ouvrir(p.i, 'liste') },
      n ? h('span', { class: 'numero' }, n) : h('span', { class: 'numero libre' }),
      h('span', { class: 'nom' }, h('strong', {}, p.commune), p.repere && h('small', {}, `à ${p.repere.minutes} min à pied de ${p.repere.nom}`)),
      h('span', { class: 'loyer' }, h('strong', {}, euros(p.loyer)), h('small', {}, `entre ${euros(Math.round(p.bas / 10) * 10)} et ${euros(Math.round(p.haut / 10) * 10)}`), p.extrapole && h('small', {}, 'estimation prolongée'))),
    titres.length > 0 && h('p', { class: 'titres' }, titres.map(t => h('span', {}, t))),
    trajet('a'), trajet('b'),
    p.minuteA !== undefined && h('p', { class: 'minute' }, gains.length ? 'Gagner du temps, par mois :' : '', minute),
    h('div', { class: 'detail', hidden: true }))
}

// --- Un lieu en détail : proposition, ou n'importe quel carré de la carte
const METRO = { 1: '#ffcd00 #000', 2: '#003ca6', 3: '#837902', '3B': '#6ec4e8 #000', 4: '#be418d', 5: '#ff7e2e #000', 6: '#6eca97 #000', 7: '#fa9aba #000', '7B': '#6eca97 #000', 8: '#e19bdf #000', 9: '#b6bd00 #000', 10: '#c9910d #000', 11: '#704b1c', 12: '#007852', 13: '#6ec4e8 #000', 14: '#62259d' }
const TRAIN = { A: '#e2231a', B: '#4b92db #000', C: '#ffcd00 #000', D: '#00814f', E: '#c04191', H: '#8d5e2a', J: '#cdcd00 #000', K: '#a39c00 #000', L: '#7a5ba8', N: '#00a88f #000', P: '#f28e42 #000', R: '#f49fb3 #000', U: '#b7105c', V: '#9e9300 #000' }
function pastille({ ligne, type }) {
  const [fond, encre = '#fff'] = ((type === 1 ? METRO : type === 2 ? TRAIN : {})[ligne] ?? '#4a4a55').split(' ')
  return h('span', { class: 'ligne', style: `background:${fond};color:${encre}`, title: ['Tram', 'Métro', 'Train', 'Bus'][type] ?? '' }, ligne)
}
function itineraire(q, t) {
  if (!t) return h('div', {}, h('h3', {}, lettre(q), ' Hors d’atteinte'))
  const pied = m => `${Math.max(1, m)} min à pied`, minute = s => Math.floor(s / 60) // mêmes minutes que les heures affichées
  return h('div', { class: 'itineraire' }, h('h3', {}, lettre(q), ` Départ à ${heure(t.depart)} au plus tard, ${t.minutes} min`), t.etapes.length
    ? h('ol', {}, h('li', { class: 'pied' }, pied(minute(t.etapes[0].dep) - minute(t.depart))), t.etapes.map(e => h('li', {}, pastille(e), h('span', {}, `${heure(e.dep)} ${e.de}`, h('small', {}, `direction ${e.vers}`), `${heure(e.arr)} ${e.a}`))), h('li', { class: 'pied' }, `${pied(Math.ceil(t.marches[1] / 60))}, au travail avant ${heure(E.heure)}`))
    : h('p', {}, 'Tout à pied.'))
}
/** Ouvre la fiche du lieu `i`. `depuis` : 'liste' (la fiche est sous les yeux), 'carte', 'lien' (d'une autre fiche), ou false (rien ne doit bouger). */
async function ouvrir(i, depuis = 'carte') {
  const r = await demander('detailler', { a: E.a, b: E.b, heure: E.heure, i })
  E.i = i; E.touche = true; detail = r; ecrireLien()
  document.querySelectorAll('.fiche').forEach(f => { f.classList.remove('ouverte'); f.querySelector('.tete').setAttribute('aria-expanded', 'false'); f.querySelector('.detail').hidden = true })
  $('ailleurs').replaceChildren()
  const p = resultat.propositions.find(q => q.i === i) ?? r.lieu, situe = m => m.repere && m.repere.nom !== m.commune ? `${m.commune} (${m.repere.nom})` : m.commune, aller = (m, texte) => h('button', { type: 'button', class: 'texte', onclick: () => ouvrir(m.i, 'lien') }, texte)
  if (!r.propose && !$('autres').querySelector(`.fiche[data-i="${i}"]`)) $('ailleurs').replaceChildren(h('ul', {}, fiche(p, 0, Math.max(...[p.a, p.b].filter(v => v < 65535), ...resultat.propositions.map(q => Math.max(q.a, q.b))))))
  const f = document.querySelector(`.fiche[data-i="${i}"]`), d = f.querySelector('.detail')
  const gain = (q, m) => h('li', {}, lettre(q), m ? [` ${m.minutes} min de moins pour ${euros(m.euros)} de plus par mois : `, aller(m, situe(m))] : ` Impossible de raccourcir sans allonger le trajet de ${q === 'a' ? 'B' : 'A'}, dans vos limites.`)
  const estime = E.surface < 72 && p.voisines[0] || E.surface > 37 && p.voisines[1]
  const depasse = [p.loyer > limite('budget') && 'le loyer', ...['a', 'b'].map(q => p[q] > limite('max' + q.toUpperCase()) && `le trajet de ${q.toUpperCase()}`)].filter(Boolean)
  d.replaceChildren(
    r.propose ? h('ul', { class: 'gains' }, gain('a', p.minuteA), gain('b', p.minuteB), (p.minuteA || p.minuteB) && h('li', { class: 'reserve' }, 'Écarts entre loyers estimés par commune : un ordre de grandeur. La fourchette d’un lieu est souvent plus large que ces écarts, à vérifier sur les annonces.'))
      : h('p', { class: 'verdict' }, depasse.length > 0 && `Hors de vos limites : ${depasse.join(' et ')}. `, r.mieux ? ['Mieux ou aussi bien sur tout : ', aller(r.mieux, situe(r.mieux)), `, ${euros(r.mieux.loyer)}, ${r.mieux.a} min pour A et ${r.mieux.b} min pour B.`] : depasse.length ? '' : 'Aucun lieu dans vos limites ne fait mieux à la fois sur le loyer et sur les deux trajets : il mérite aussi d’être comparé.'),
    carte && h('p', { class: 'vers-carte' }, h('button', { type: 'button', class: 'texte', onclick: () => { annoncer(); $('carte').scrollIntoView({ behavior: 'smooth', block: 'center' }) } }, 'Voir sur la carte')),
    itineraire('a', r.trajets[0]), itineraire('b', r.trajets[1]),
    h('p', { class: 'note' }, `Loyer d’annonce estimé par l’ANIL à ${p.commune} pour un logement type : ${p.m2.toFixed(1).replace('.', ',')} €/m² charges comprises, non meublé, ${E.surface} m². La fourchette doit contenir 95 % des annonces, d’après le modèle de l’ANIL.`,
      estime && ' Peu d’annonces ici : estimation tirée des communes voisines.', p.extrapole && ' Surface hors des deux tailles étudiées par l’ANIL : estimation prolongée.'))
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
  E.i = null; detail = null; ecrireLien(); $('ailleurs').replaceChildren(); carte?.choisir(null); carte?.bulle.remove()
  document.querySelectorAll('.fiche.ouverte').forEach(f => { f.classList.remove('ouverte'); f.querySelector('.tete').setAttribute('aria-expanded', 'false'); f.querySelector('.detail').hidden = true })
}

// --- Carte
function dessiner(cadrer) {
  if (!carte || !donnees) return
  if (!carte.carres) carte.poser(donnees.coins)
  carte.situer([E.a, E.b])
  if (!resultat) return
  const { a, b, loyer, propositions: P } = resultat, dans = (v, c) => E[c] >= SANS[c] ? v < 65535 : v <= E[c]
  const valeur = { total: k => a[k] + b[k], a: k => a[k], b: k => b[k], loyer: k => loyer[k] }[mode]
  const V = Float64Array.from(a, (_, k) => dans(a[k], 'maxA') && dans(b[k], 'maxB') && (E.budget >= SANS.budget || loyer[k] <= E.budget) ? valeur(k) : NaN)
  const tri = V.filter(v => !Number.isNaN(v)).sort(), pas = mode === 'loyer' ? 50 : 5
  const min = Math.floor((tri[Math.floor(tri.length * .03)] ?? 0) / pas) * pas, max = Math.ceil((tri[Math.floor(tri.length * .97)] ?? 0) / pas) * pas
  $('sens').textContent = { total: 'Durée des deux trajets additionnés, sans tenir compte du loyer', a: 'Durée du trajet de A', b: 'Durée du trajet de B', loyer: 'Loyer estimé, sans tenir compte des trajets' }[mode]
  carte.colorer(V, min, max); carte.proposer(P, ouvrir); carte.choisir(detail?.lieu)
  $('legende').hidden = !tri.length
  const lire = mode === 'loyer' ? euros : v => `${v} min`
  $('borne-min').textContent = `${lire(min)}${tri[0] < min ? ' et moins' : ''}`; $('borne-max').textContent = `${lire(max)}${tri.at(-1) > max ? ' et plus' : ''}`
  if (cadrer) carte.cadrer([E.a, E.b, ...P])
  performance.mark('carte')
}
$('legende').querySelector('.rampe').style.background = `linear-gradient(90deg, ${TEINTES})`
$('legende').addEventListener('click', e => {
  const b = e.target.closest('[data-mode]'); if (!b) return
  mode = b.dataset.mode; $('legende').querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); dessiner(false)
})
const survol = k => h('div', {}, h('strong', {}, donnees.communes[donnees.commune[k]]), h('span', {}, `${euros(resultat.loyer[k])} par mois`), h('span', {}, `A ${duree(resultat.a[k])}, B ${duree(resultat.b[k])}`))

// --- Commandes
const lire = { surface: v => `${v} m²`, budget: v => v >= SANS.budget ? 'sans limite' : euros(v), maxA: v => v >= SANS.maxA ? 'sans limite' : `${v} min`, maxB: v => v >= SANS.maxB ? 'sans limite' : `${v} min` }
const lu = c => { $(c + '-lu').textContent = lire[c](E[c]); $(c).style.setProperty('--part', `${100 * (E[c] - $(c).min) / ($(c).max - $(c).min)}%`); $(c).setAttribute('aria-valuetext', lire[c](E[c])) }
function regler(valeurs) { for (const c in valeurs) { E[c] = valeurs[c]; $(c).value = E[c]; lu(c) } E.touche = true; chercher() }
for (const c in lire) $(c).addEventListener('input', () => regler({ [c]: +$(c).value }))
$('heure').addEventListener('change', () => { E.heure = +$('heure').value; E.touche = true; chercher() })
$('formulaire').addEventListener('submit', e => e.preventDefault())
const ecrire = Object.fromEntries(['a', 'b'].map(q => [q, brancher($(q), $('liste-' + q), () => donnees?.gares ?? [], l => { E[q] = l; E.exemple = false; E.i = null; chercher(true) })]))
$('lien').addEventListener('click', async () => {
  const url = ecrireLien(), b = $('lien')
  try { await navigator.clipboard.writeText(url); b.textContent = 'Lien copié' } catch { prompt('Copiez ce lien :', url) }
  setTimeout(() => { b.textContent = 'Copier le lien' }, 2000)
})
function afficherReglages() { for (const q of ['a', 'b']) ecrire[q](E[q]?.nom ?? ''); for (const c in lire) { $(c).value = E[c]; lu(c) } $('heure').value = E.heure }
addEventListener('hashchange', () => { E = lireLien() ?? { ...EXEMPLE, exemple: true }; relu = true; afficherReglages(); chercher(true) })
function sources() {
  const d = donnees.date, jour = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'UTC' }).format(Date.UTC(d.slice(0, 4), d.slice(4, 6) - 1, d.slice(6)))
  $('sources').replaceChildren(
    h('p', {}, `Horaires théoriques du ${jour}, sans les retards ni les lignes pas encore ouvertes, comme la 15 Sud. Trajets en transports et à pied, 2 minutes de marge à chaque changement, depuis le centre d’un carré de 200 m. Seuls les carrés où au moins 10 ménages louent dans le privé sont proposés.`),
    h('p', {}, 'Horaires : Île-de-France Mobilités (Licence Mobilités). Rues : © contributeurs OpenStreetMap (ODbL). Loyers : Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin, 2025. Population : Source : Insee, Filosofi 2021. Fond de carte et recherche d’adresses : IGN.'),
    h('p', {}, 'Le calcul se fait dans votre navigateur. Seul le texte tapé dans les champs d’adresse part chez l’IGN, qui trouve le lieu et fournit le fond de carte.'),
    h('p', {}, h('a', { href: 'methode.html' }, 'Méthode, écarts mesurés et limites')))
}

afficherReglages()
Carte.creer($('carte'), { auSurvol: survol, auClic: (k, point) => { if (!resultat) return; if (k >= 0) ouvrir(donnees.lieux[k]); else carte.annoncer(point, h('div', {}, 'Pas de proposition ici : moins de 10 ménages y louent dans le privé, ou l’endroit est hors d’Île-de-France.')) }, autour: [E.a, E.b].filter(Boolean) }).then(c => { carte = c; dessiner(true) })
  .catch(e => { console.warn(e); $('carte').replaceChildren(h('p', { class: 'alerte' }, 'La carte ne peut pas s’afficher ici (WebGL indisponible). Les propositions restent utilisables.')) })

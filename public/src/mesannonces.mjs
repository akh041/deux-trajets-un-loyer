// « Mes annonces » : on colle le texte d'une annonce, ou on la remplit à la main ; son loyer et ses deux trajets sont aussitôt jugés. Chargé au premier besoin.
import { situer } from './moteur.mjs'
import { apresBoite, fermerDehors, h, ouvrirBoite, remplir } from './dom.mjs'
import { ANNONCES_MAX, AVIS, ETATS, LOCATION, doublon, lireM2, lirePrix, lireUrl, nommerZone, vierge } from './annonces.mjs'
import { brancher, localiser, manque } from './adresse.mjs'
import { SURFACE, avantage } from './compromis.mjs'
import { encadree, trajet } from './lieu.mjs'
import { limite } from './lien.mjs'
import { a_ } from './mots.mjs'
import { dessin, photo } from './photos.mjs'
import { rayon } from './pied.mjs'
import { dessiner, duree, echelle, tracer } from './trace.mjs'

const $ = id => document.getElementById(id), nombre = new Intl.NumberFormat('fr-FR'), euros = v => `${nombre.format(v).replace(/\s/g, '\u00a0')}\u00a0€`, dizaine = v => Math.round(v / 10) * 10
const court = l => l.nom.split(',')[0], bouton = (texte, onclick) => h('button', { type: 'button', class: 'lien', onclick }, texte), ou = L => L.join(' ou ')
/** L'adresse porte un numéro et un code postal : sinon le point est celui d'une rue, d'une gare ou d'une ville. */
const numerotee = nom => /^\d+ ?(?:bis|ter|quater|[a-z])? .*\b\d{5}\b/i.test(nom) && !/^\d+ (?:mai|novembre|septembre|juin|juillet|août)\b/i.test(nom)

let C = null // la recherche affichée, et de quoi la changer : voir `montrer`
let viser = false // l'annonce du haut vient d'être ajoutée : l'amener sous les yeux
const marches = new Map() // temps à pied dits par les textes collés, par adresse ; perdus si la page est fermée
const suspectes = new Set() // annonces dont le texte demande de payer avant de visiter ; perdues si la page est fermée
const cle = x => [x.ici.nom, x.prix, x.m2].join('|')
const point = ({ la, lo }) => `${la},${lo}`

// --- Lire le texte collé
let outils = null
/** Le lecteur de texte et les noms qu'il doit reconnaître ; un échec n'est pas retenu. */
const lecteur = () => outils ??= Promise.all([import('./coller.mjs'), situer(C.donnees.gares)]).then(([M]) => {
  const { communes, codes, gares } = C.donnees
  return { lireAnnonce: M.lireAnnonce, noms: M.preparerNoms(communes.map((nom, k) => ({ code: codes[k], nom })), gares) }
}).catch(e => { outils = null; throw e })
/** La marche que dit l'annonce pour chaque gare, là où elle resserre la recherche ; deux temps pour une même gare : le plus long. */
function piedDe(gares, deduite, dites) {
  const P = gares.flatMap(g => { const X = dites.filter(x => x.gare === g || deduite && x.nom === 'gare').sort((x, y) => rayon(y) - rayon(x)); return X.length && rayon(X[0]) < 10 ? [[g, X[0].min ? { min: X[0].min } : { m: X[0].m }]] : [] })
  return P.length ? { pied: Object.fromEntries(P) } : {}
}
/** Ce que dit un texte : { refus } si ce n'est pas la location d'un logement entier, sinon { x (l'annonce, `ici` null si son lieu manque), doutes, hors (vrai : pas en Île-de-France) }. */
async function comprendre(texte, malgre) {
  const { lireAnnonce, noms } = await lecteur(), { donnees } = C, r = lireAnnonce(texte, noms), { adresse, gares, commune } = r, G = donnees.gares.filter(g => gares.valeur.includes(g.nom)), doutes = []
  if (r.loyer.refus && !malgre) return { refus: r.loyer.dit }
  let ici = null; const introuvable = `« ${adresse.valeur} »`
  if (adresse.valeur && !commune.hors) try {
    const t = await localiser(adresse.valeur, commune.valeur, G.map(g => ({ ...g, commune: noms.listeGares.find(x => x.nom === g.nom)?.commune })))
    if (t.lieu) ici = { nom: t.lieu.nom, la: +t.lieu.la.toFixed(5), lo: +t.lieu.lo.toFixed(5) }
    else doutes.push(t.voisine ? `${introuvable} est introuvable, il existe seulement « ${t.voisine.split(',')[0]} ».` : t.plusieurs ? `Plusieurs rues s’appellent ${introuvable}.` : `${introuvable} est introuvable.`)
    if (t.numero) doutes.push(`Le numéro ${t.numero} est inconnu.`)
    if (ici && G.length && !G.some(g => Math.hypot(g.la - ici.la, (g.lo - ici.lo) * .66) < .018)) doutes.push(`Cette adresse est à plus de 2\u00a0km de ${ou(gares.valeur)}, vérifiez-la.`)
  } catch (e) { console.warn(e); doutes.push('Le service d’adresses ne répond pas, l’adresse n’a pas pu être située.') }
  if (ici && r.marches.length) marches.set(point(ici), r.marches)
  if (!ici && !commune.hors && (gares.valeur.length || commune.valeur)) ici = { zone: { gares: gares.valeur, commune: commune.valeur?.code ?? null, ...piedDe(gares.valeur, gares.deduite, r.marches) }, nom: nommerZone(gares.valeur, commune.valeur && donnees.communes[donnees.codes.indexOf(commune.valeur.code)]) }
  for (const d of [r.loyer.dit, r.m2.dit]) if (d) doutes.push(d)
  const lu = (v, lire) => v ? lire(`${v}`.replace('.', ',')) : null, prix = lu(r.loyer.valeur, lirePrix)
  const x = { ...vierge(), ici, prix, charges: prix && r.loyer.charges === 'hc' ? 0 : prix && r.loyer.part != null ? Math.round(r.loyer.part) : null, m2: lu(r.m2.valeur, lireM2), pieces: r.pieces.valeur, epoque: r.epoque.valeur, type: r.type, location: r.location.valeur, url: /https?:/i.test(texte) ? lireUrl(texte) : null }
  if (r.arnaque) ici ? suspectes.add(cle(x)) : doutes.unshift(ARNAQUE)
  return { hors: !!commune.hors, doutes, x }
}

const ARNAQUE = 'On vous demande de l’argent avant la visite. C’est souvent une arnaque, ne payez rien.'
const dire = (...x) => remplir($('lu'), ...x), phrase = (...x) => h('p', {}, ...x)
let lecture = 0, lienSeul = null // seule la dernière lecture compte ; l'adresse web collée seule, rendue au texte qui suit, et à lui seul
async function lire(malgre = false, sonLien = lienSeul) {
  const texte = $('texte').value.trim(), moi = ++lecture
  if (!texte) { $('texte').focus(); return dire(phrase('Collez d’abord le texte de l’annonce.')) }
  if (!/\s/.test(texte) && lireUrl(texte)) { lienSeul = lireUrl(texte); $('texte').value = ''; return dire(phrase('Ce lien ne suffit pas, les sites d’annonces ne se laissent pas lire. Copiez le texte de l’annonce, puis collez-le ici.')) }
  if (C.E.annonces.length >= ANNONCES_MAX) return dire(phrase(`${ANNONCES_MAX} annonces au plus. Retirez-en une pour ajouter celle-ci.`))
  lienSeul = null; dire(phrase('Lecture de l’annonce…'))
  try {
    const { refus, x, doutes, hors } = await comprendre(texte, malgre); if (moi !== lecture) return
    if (refus) return dire(phrase(refus, ' Ce site compare des logements entiers, loués au mois.'), bouton('Ajouter quand même', () => lire(true, sonLien)))
    if (hors) return dire(phrase('Ce logement n’est pas en Île-de-France.'), bouton('Remplir à la main', () => ouvrir(x)))
    x.url ??= sonLien
    if (!x.ici) { dire(phrase(doutes[0] ?? 'Le lieu n’est pas dit dans le texte.')); return ouvrir(x) }
    ajouter(x, doutes)
  } catch (e) { console.warn(e); if (moi === lecture) dire(phrase('La lecture n’a pas pu se charger. Vérifiez votre connexion.'), bouton('Réessayer', () => lire(malgre, sonLien))) }
}
function ajouter(x, doutes = [], malgre = false) {
  const { E } = C, m2 = y => y.m2 ?? E.surface, deja = doublon(x, E.annonces, m2)
  if (!malgre && deja && (deja.par === 'lien' || deja.de.prix === x.prix)) return dire(phrase('Cette annonce est déjà dans votre liste.'), deja.par !== 'lien' && bouton('Ajouter quand même', () => ajouter(x, doutes, true)))
  $('texte').value = ''; $('texte').blur(); viser = true
  dire(phrase(h('b', {}, 'Annonce ajoutée.'), doutes.length > 0 && ` ${doutes.join(' ')}`)); C.changer([x, ...E.annonces])
}
function retirer(x) {
  const L = C.E.annonces; dire(phrase('Annonce retirée.'), bouton('Annuler', () => { dire(); C.changer(L) }))
  C.changer(L.filter(y => y !== x), [x]); $('lu').scrollIntoView({ block: 'nearest' })
}
function ecouter() { // une fois la recherche connue ; un texte collé plus tôt est lu maintenant
  $('coller').addEventListener('submit', () => lire())
  $('texte').addEventListener('paste', () => setTimeout(() => lire()))
  $('a-la-main').addEventListener('click', () => ouvrir(vierge()))
  if ('attend' in $('coller').dataset) lire()
}

// --- Remplir ou corriger, dans une boîte
const boite = document.body.appendChild(h('dialog', { id: 'fiche', 'aria-labelledby': 'fiche-titre' }))
fermerDehors(boite)
/** Ouvre la fiche de l'annonce `x` : une des annonces suivies, ou une nouvelle. */
function ouvrir(x) {
  const suivie = C.E.annonces.includes(x), zone = x.ici?.zone; let ici = x.ici, attend = false
  if (!suivie && C.E.annonces.length >= ANNONCES_MAX) return dire(phrase(`${ANNONCES_MAX} annonces au plus. Retirez-en une pour en ajouter une autre.`))
  const champ = (id, titre, attributs, aide) => { const e = h('input', { id, type: 'text', autocomplete: 'off', 'aria-describedby': `${id}-aide`, ...attributs }), dit = h('p', { class: 'a-choisir', id: `${id}-aide`, role: 'status' }, aide); e.addEventListener('input', () => { if (e.getAttribute('aria-invalid') === 'true') { e.setAttribute('aria-invalid', false); dit.textContent = '' } }); return { e, dit, bloc: h('div', { class: 'champ' }, h('label', { for: id }, titre), e, dit) } }
  const liste = h('ul', { id: 'liste-lieu', role: 'listbox', 'aria-label': 'Lieux trouvés', hidden: true }), lieu = h('input', { id: 'lieu-annonce', type: 'text', role: 'combobox', autocomplete: 'off', spellcheck: 'false', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': 'liste-lieu', placeholder: 'Adresse, ou gare la plus proche' })
  const prix = champ('prix', 'Loyer par mois, charges comprises', { inputmode: 'decimal', value: x.prix ?? '' }, x.charges === 0 && 'L’annonce le donne hors charges, ajoutez-les ici.'), m2 = champ('m2', 'Surface en m²', { inputmode: 'decimal', value: x.m2 ?? '' }), url = champ('url', 'Lien de l’annonce', { inputmode: 'url', value: x.url ?? '' })
  let location = x.location; const crans = h('fieldset', { class: 'crans' }, h('legend', {}, 'Logement'), [[null, 'Non précisé'], ['vide', 'Vide'], ['meuble', 'Meublé']].map(([v, t]) => { const e = h('input', { type: 'radio', name: 'loue' }); e.checked = v === location; e.addEventListener('change', () => { location = v }); return h('label', {}, e, h('span', {}, t)) }))
  const enregistrer = () => {
    const faux = [[prix, lirePrix, 'Un montant en euros, par exemple 1\u00a0250.'], [m2, lireM2, 'Une surface de 8 à 200\u00a0m².'], [url, lireUrl, 'Une adresse qui commence par https.']].filter(([c, lire, dit]) => { const f = !!c.e.value.trim() && lire(c.e.value) === null; c.dit.textContent = f ? dit : ''; c.e.setAttribute('aria-invalid', f); return f })
    if (faux.length) return faux[0][0].e.focus()
    if (!ici && !lieu.value.trim()) return manque(lieu, 'Il manque l’adresse, ou la gare la plus proche.')
    if (lieu.value.trim() && lieu.value.trim() !== ici?.nom) { attend = true; return } // l'adresse se cherche encore, ou reste à choisir dans la liste
    const p = lirePrix(prix.e.value), y = { ...x, ici, prix: p, charges: p === x.prix ? x.charges : null, m2: lireM2(m2.e.value), url: lireUrl(url.e.value), location }
    apresBoite(() => { if (!suivie) return ajouter(y); dire(); C.changer(C.E.annonces.map(z => z === x ? y : z), [x]) }); boite.close()
  }
  remplir(boite, h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); enregistrer() } },
    h('header', {}, h('h2', { id: 'fiche-titre', class: 'nom' }, suivie ? 'Corriger' : 'Une annonce'), h('button', { type: 'button', class: 'lien', onclick: () => boite.close() }, 'Fermer')),
    h('div', { class: 'corps-reglages champs' }, h('div', { class: 'champ' }, h('label', { for: 'lieu-annonce' }, 'Adresse'), lieu, liste, zone && h('p', { class: 'a-choisir' }, `L’annonce dit seulement « ${x.ici.nom} ».`)), prix.bloc, m2.bloc, crans, url.bloc),
    h('footer', {}, h('button', { class: 'bouton' }, suivie ? 'Enregistrer' : 'Ajouter'))))
  brancher(lieu, liste, () => C.donnees.gares, l => { ici = l; if (attend) enregistrer() })(zone ? '' : ici?.nom ?? ''); lieu.addEventListener('input', () => { attend = false })
  ouvrirBoite(boite)
}

// --- Ce qu'on dit d'une annonce
/** Le loyer demandé face au loyer estimé, en une phrase ; `estime` et `portee` (part des annonces comparables à ce prix ou moins) : { min, max }, égaux quand l'adresse est connue. */
function direLoyer(prix, estime, portee) {
  const [bas, haut] = [estime.min, estime.max].map(dizaine), seul = bas === haut, repere = seul ? `le loyer estimé ici, ${euros(bas)}` : `les loyers estimés ici, de ${euros(bas)} à ${euros(haut)}`
  const ecart = prix > haut ? prix - haut : prix < bas ? bas - prix : 0, au = seul ? '' : 'Au moins '
  if (ecart <= Math.max(20, .03 * haut)) return `Dans la norme : ${repere}.`
  const dit = `${au}${euros(dizaine(ecart))} de ${prix > haut ? 'plus' : 'moins'} que ${repere}.`
  return portee?.max < .025 ? `${dit} C’est trop bas pour ici, méfiez-vous.` : portee?.min > .975 ? `${dit} C’est très cher pour ici.` : dit
}
/** Sans la surface, aucun verdict : la taille de logement à laquelle ce loyer correspond ici ; `t` : voir `tailles` (ouvrier.mjs). */
const direTaille = (prix, { min, max }) => `Sans la surface, on ne peut pas juger ce loyer. ${max === 0 ? `Ici, même un ${SURFACE.min}\u00a0m² est estimé plus cher.` : min === Infinity ? `Ici, même un ${SURFACE.max}\u00a0m² est estimé moins cher.` : `Ici, ${euros(prix)} est le loyer estimé ${min === max ? `d’un logement d’environ ${min}\u00a0m²` : max === Infinity ? `d’un logement de ${min}\u00a0m² ou plus` : `d’un logement de ${min || `moins de ${SURFACE.min}`} à ${max}\u00a0m²`}.`}`
/** « 34 à 41 min » ; une borne sans trajet se dit. */
const etendue = ({ min, max }) => min === max ? duree(min) : max === Infinity ? `${duree(min)} ou plus` : max < 60 ? `${min} à ${duree(max)}` : `${duree(min)} à ${duree(max)}`
const PROBLEMES = { inconnue: 'La gare de cette annonce n’est pas sur notre réseau.', ambigue: 'Deux gares portent ce nom.', aucun: 'Aucun logement n’est à la fois près de cette gare et dans cette commune.' }
const MARCHE = ({ min, m }) => min ? `${nombre.format(min)}\u00a0min` : `${nombre.format(m)}\u00a0m`

/** Un loyer sûrement au-dessus du plafond légal, le seul cas dit ; ce qu'on ignore du logement joue toujours en faveur du loyer. Le paragraphe reste caché sinon. */
function plafond(x, r) {
  const e = h('p', { class: 'alerte', hidden: true }), { donnees } = C, zone = x.ici.zone, rang = i => donnees.lieux.indexOf(i), codes = zone ? [...new Set(r.lieux.map(i => donnees.codes[donnees.commune[rang(i)]]))] : [r.code]
  if (!x.prix || !x.m2 || !codes.some(encadree)) return e
  Promise.all([import('./plafond.mjs'), fetch('donnees/plafonds.json').then(q => q.json())]).then(([M, P]) => {
    const precise = !zone && numerotee(x.ici.nom), points = zone ? r.lieux.flatMap(i => M.carre(donnees.coins.subarray(8 * rang(i), 8 * rang(i) + 8))) : M.disque(x.ici.la, x.ici.lo, precise ? 30 : 300)
    const { secteurs, dehors } = M.secteursDe(P, points), S = precise ? secteurs : P.secteurs.filter(s => zone && !zone.commune ? secteurs.some(v => v.commune === s.commune) : s.commune === (zone?.commune ?? r.code) || secteurs.includes(s)) // une rue ou un quartier peut déborder : tous les secteurs de la commune comptent
    if (!S.length || M.perime(P, S, new Date().toISOString().slice(0, 10))) return
    const nu = x.charges !== null && x.prix > x.charges, sur = !(dehors && !zone?.commune) && (zone || /\b\d{5}\b/.test(x.ici.nom))
    const j = M.juger(M.bornes(P, S, { pieces: x.pieces ? [x.pieces] : undefined, location: x.location, epoque: x.epoque, appart: x.type === 'appartement' }), nu ? x.prix - x.charges : x.prix, x.m2, sur); if (j.cas !== 'dessus' || j.ecart < (nu ? 10 : 2 * x.m2)) return // quelques euros, ou ce que des charges ordinaires expliquent
    remplir(e, h('b', {}, `${euros(j.ecart)} au-dessus du plafond légal${nu ? '' : ', sauf si les charges l’expliquent'}.`), ' ', h('a', { href: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F1314', target: '_blank', rel: 'noopener noreferrer' }, 'Vos droits')); e.hidden = false
  }).catch(q => console.warn(q))
  return e
}
/** Un temps à pied que l'annonce minimise ; dit seulement si l'adresse a un numéro. */
function marche(x) {
  const e = h('p', { class: 'alerte', hidden: true }), dites = !x.ici.zone && numerotee(x.ici.nom) && marches.get(point(x.ici))
  if (dites) C.demander('marches', { ici: x.ici, dites }).then(L => {
    const T = L.map((m, k) => ({ ...m, dite: dites[k] })).filter(m => m.trop); if (!T.length) return
    remplir(e, T.map(m => `${/^(gare|aéroport)/i.test(m.nom) ? m.nom : `La station ${m.nom}`} est à ${m.secondes === Infinity ? 'plus de 30\u00a0min' : duree(Math.round(m.secondes / 60))} à pied, pas à ${MARCHE(m.dite)} comme le dit l’annonce.`).join(' ')); e.hidden = false
  }).catch(q => console.warn(q))
  return e
}
/** Deux communes au plus qui font nettement mieux que l'annonce `p` ({ a, b, l }), et en quoi ; leur page n'est liée que si elle montre les mêmes loyers. Rien sans surface : les loyers ne se comparent pas. */
function mieux(x, p, M, commune) {
  if (!x.m2) return null
  const { E } = C, L = [...new Map(M.filter(q => q.commune !== commune && avantage(p, { ...q, l: q.loyer })).map(q => [q.commune, q])).values()].slice(0, 2), memes = (x.m2 ?? E.surface) === E.surface && (x.location ?? E.location) === E.location
  const t = E.seul ? 'trajet' : 'trajets', GAINS = { tout: `Loyer et ${t} devraient être meilleurs `, loyer: `Loyer plus bas et ${t} comparable${E.seul ? '' : 's'}, d’après nos estimations, `, trajet: `${E.seul ? 'Trajet plus court' : 'Trajets plus courts'} et loyer comparable, d’après nos estimations, ` }
  return Object.entries(GAINS).map(([gain, texte]) => { const G = L.filter(q => avantage(p, { ...q, l: q.loyer }) === gain); return G.length > 0 && h('p', {}, texte, G.flatMap((q, k) => [k ? ' ou ' : '', memes ? h('a', { href: C.lien({ i: q.i }) }, a_(q.commune)) : a_(q.commune)]), '.') })
}
/** Ce qu'un ancien lien disait de l'annonce : son nom, son état, les deux avis. */
function note({ nom, etat, avisA, avisB }) {
  const L = [nom && `« ${nom} »`, etat && ETATS[etat], avisA && `Vous : ${AVIS[avisA].toLowerCase()}`, avisB && `L’autre personne : ${AVIS[avisB].toLowerCase()}`].filter(Boolean)
  return L.length > 0 && h('p', {}, `${L.join('. ')}.`)
}

/** La carte d'une annonce ; `r` : ce qu'en dit le moteur (voir `evaluer`, ouvrier.mjs), `max` : l'échelle commune des tracés. */
function carte(x, r, max) {
  const { E, donnees, fiches } = C, zone = x.ici.zone, noms = [E.a, E.b].filter(Boolean).map(court), ensemble = E.b && E.a.la === E.b.la && E.a.lo === E.b.lo, bon = r && !r.probleme
  const codes = !bon ? [] : zone ? [...new Set(r.lieux.map(i => donnees.codes[donnees.commune[donnees.lieux.indexOf(i)]]))] : [r.code], code = codes.length === 1 ? codes[0] : null, commune = code && donnees.communes[donnees.codes.indexOf(code)]
  const taille = x.m2 ? `${x.m2}\u00a0m²` : 'surface inconnue', loue = x.location ? `${x.m2 ? '' : ','} ${LOCATION[x.location]}` : '', adresse = zone && !zone.gares.length ? 'Adresse exacte inconnue' : x.ici.nom
  const estime = bon && (zone ? r.estime : { min: r.estime, max: r.estime }), portee = bon && (zone || r.portee === null ? r.portee : { min: r.portee, max: r.portee })
  const budget = limite(E, 'budget'), trop = !bon ? [] : zone ? [r.hors.budget === r.carres && 'votre budget', (r.hors.a === r.carres || r.hors.b === r.carres) && 'votre temps de trajet'].filter(Boolean) : [x.prix > budget && 'votre budget', (r.a > limite(E, 'maxA') || r.b > limite(E, 'maxB')) && 'votre temps de trajet'].filter(Boolean)
  const trace = bon && !zone && tracer(r, noms); if (trace) trace.querySelectorAll('.bras').forEach((e, k) => dessiner(e, r.trajets[k], k ? r.b : r.a, max))
  return h('li', {}, h('article', { class: code ? 'carte' : 'carte nue' },
    code && h('div', { class: 'im' }, fiches[code] ? photo(code, '(max-width:899px) 200px, 760px') : dessin(code, donnees)),
    h('h2', { class: 'nom' }, commune ?? (zone ? 'Lieu à préciser' : court(x.ici))), h('p', { class: 'adresse' }, adresse),
    h('p', { class: 'loyer' }, x.prix ? [h('b', {}, euros(x.prix)), ` ${x.charges === 0 ? 'hors charges' : 'par mois'}, ${taille}${loue}`] : [h('b', {}, 'Loyer inconnu'), `, ${taille}${loue}`]),
    h('div', { class: 'dits' },
      suspectes.has(cle(x)) && h('p', { class: 'alerte' }, h('b', {}, ARNAQUE)),
      !r ? phrase('Cette adresse est hors d’Île-de-France.') : r.probleme && phrase(`${PROBLEMES[r.probleme] ?? 'Le lieu est inconnu.'} Ajoutez l’adresse avec « Corriger ».`),
      bon && phrase(h('b', {}, r.taille ? direTaille(x.prix, r.taille) : x.prix ? direLoyer(x.prix, estime, portee) : `Loyer estimé ici${estime.min === estime.max ? ` : ${euros(dizaine(estime.min))}` : `, de ${euros(dizaine(estime.min))} à ${euros(dizaine(estime.max))}`}.`), !x.m2 && !x.prix && ` Pour ${E.surface}\u00a0m², car l’annonce ne donne pas la surface.`, x.charges === 0 && ' Nos loyers comptent les charges, ajoutez-les.'),
      trop.length > 0 && phrase(`Au-dessus de ${trop.join(' et de ')}.`), bon && plafond(x, r), bon && marche(x), note(x)),
    trace, bon && zone && h('div', { class: E.seul ? 'trace seule' : 'trace' }, noms.map((nom, k) => h('p', {}, h('b', {}, etendue(k ? r.b : r.a)), ' ', nom))),
    h('div', { class: 'dits' }, bon && (zone ? phrase(`Demandez l’adresse pour avoir ${E.seul ? 'le trajet exact' : 'les trajets exacts'}.`) : !numerotee(x.ici.nom) && phrase(`Sans numéro de rue, ${E.seul ? 'le trajet est approché' : 'les trajets sont approchés'}.`)),
      bon && (zone ? mieux(x, { a: r.a.min, b: r.b.min, l: r.l.min }, r.partout, commune) : mieux(x, r, r.mieux, commune)),
      h('p', { class: 'gestes' }, x.url && h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer nofollow' }, 'Ouvrir l’annonce'), bouton('Corriger', () => ouvrir(x)), bouton('Retirer', () => retirer(x)))),
    bon && !zone && h('details', { class: 'plus' }, h('summary', {}, E.seul ? 'Le trajet en détail' : 'Les deux trajets'), h('div', {}, E.seul || ensemble ? trajet(E, ensemble && 'Vous deux', noms[0], r.trajets[0], r.a, r.jours?.a) : [trajet(E, 'Vous', noms[0], r.trajets[0], r.a, r.jours?.a), trajet(E, 'L’autre personne', noms[1], r.trajets[1], r.b, r.jours?.b)]))))
}

/**
 * Montre les annonces de la recherche `E`. `demander(type, d)` : une question au moteur, sur cette recherche ; `changer(annonces, retirees)` : les remplace, dans le lien et sur l'appareil ;
 * `lien(change)` : un lien vers la recherche changée ; `ailleurs` : { n, tout, trop }, le nombre d'annonces gardées sur l'appareil que ce lien n'a pas, la liste réunie, et combien n'y tiennent pas ; `actuel()` : cet écran est-il encore celui qu'on regarde ?
 */
export async function montrer(contexte) {
  const premiere = !C; C = contexte; const { E, ailleurs, demander, changer, actuel } = C, L = E.annonces, place = $('suivies')
  if (premiere) ecouter()
  remplir($('ailleurs'), ailleurs.trop > 0 && phrase(`Cet appareil garde déjà d’autres annonces, et ${ANNONCES_MAX} au plus. Cette liste n’est donc pas enregistrée, gardez son lien.`), ...ailleurs.n > 0 ? [phrase(ailleurs.n > 1 ? `Vous aviez aussi enregistré ${ailleurs.n} autres annonces.` : 'Vous aviez aussi enregistré une autre annonce.'), bouton(ailleurs.n > 1 ? 'Les ajouter ici' : 'L’ajouter ici', () => changer(ailleurs.tout))] : [])
  if (!L.length) return remplir(place, h('li', { class: 'dits' }, phrase(`Vous saurez si le loyer est normal, et combien de temps ${E.seul ? 'vous mettriez' : 'mettrait chacun de vous'}.`)))
  if (!place.querySelector('article')) remplir(place, h('li', { class: 'dits', role: 'status' }, 'Calcul des trajets…'))
  try {
    const r = await demander('evaluer', { annonces: L.map(x => ({ ici: x.ici, prix: x.prix ?? undefined, surface: x.m2 ?? E.surface, sansSurface: !x.m2, location: x.location ?? E.location })) }); if (!actuel()) return
    const max = echelle(r.flatMap(q => q && !q.zone ? [q.a, q.b].filter(v => v < Infinity) : []))
    remplir(place, L.map((x, k) => carte(x, r[k], max)))
    if (viser) { viser = false; place.firstElementChild.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }) }
  } catch (e) { console.warn(e); if (actuel()) remplir(place, h('li', { class: 'dits' }, phrase('Les trajets n’ont pas pu être calculés. Vérifiez votre connexion.'), bouton('Réessayer', () => montrer(contexte)))) }
}

// Saisie d'une adresse : gares du réseau (locales) et géocodeur de l'IGN, dans une liste accessible au clavier.
import { h } from './dom.mjs'
import { a_ } from './mots.mjs'
import { chercherSites } from './sites.mjs'

const GEOCODEUR = 'https://data.geopf.fr/geocodage/completion/?type=StreetAddress,PositionOfInterest&maximumResponses=15&bbox=1.44,48.12,3.56,49.24&text='
export const simple = t => t.replace(/œ/gi, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const MODES = ['tram', 'métro', 'train', 'bus']

/** Adresses d'Île-de-France proposées par l'IGN : [{ nom, la, lo }]. */
async function geocoder(texte, signal) {
  const r = await fetch(GEOCODEUR + encodeURIComponent(texte.replace(/[<>"`={}]+/g, ' ')), { signal })
  if (r.status === 400) return [] // texte que l'IGN refuse : rien à trouver, le service marche
  if (!r.ok) throw new Error(r.status)
  return (await r.json()).results.filter(x => /^(75|77|78|91|92|93|94|95)/.test(x.zipcode ?? '')).map(x => ({ nom: x.fulltext.replace(/(, 75\d{3} Paris) \d+er?? Arrondissement$/, '$1'), la: x.y, lo: x.x, genre: x.country === 'PositionOfInterest' ? 'lieu' : x.kind === 'municipality' ? 'commune' : 'adresse' }))
}
/** « CHU Bicêtre » : l'IGN n'a que « Hôpital Bicêtre ». */
export const developper = texte => texte.replace(/^\s*(chu|chru?)\b/i, 'Hôpital')
const rang = x => { const d = x.nom.match(/\b(\d\d)\d{3}\b/)?.[1]; return d === '75' ? 0 : /^9[234]$/.test(d) ? 1 : 2 }
/** Le nom à écrire : une gare porte sa commune, comme une adresse de l'IGN ; « République » seul ne dirait pas laquelle. */
export const complet = c => c.commune && c.commune !== c.nom ? `${c.nom}, ${c.commune}` : c.nom
/** Un lieu en peu de mots, sans doute possible : une rue porte sa commune, une gare aussi hors de Paris. « Rue de la Bastille à Athis-Mons ». */
export function situe(nom) {
  const [court, ...reste] = nom.split(', '), suite = reste.join(', '), rue = /^\d{5} /.test(suite), ville = suite.replace(/^\d{5} /, '').replace(/^(Paris) .*$/, '$1')
  return ville && (rue || ville !== 'Paris') && !simple(court).includes(simple(ville)) ? `${court} ${a_(ville)}` : court
}
/** Le texte reprend-il le nom entier de la gare, puis tout ou partie de sa commune ? « Lyon Paris » ne suffit pas : ce peut être une rue. */
const redit = (g, texte) => !!g.commune && simple(texte).startsWith(simple(g.nom)) && simple(complet(g)).startsWith(simple(texte))
/** Le nom, avec ou sans sa commune, est exactement le texte. */
const nomme = (nom, texte) => [nom, nom.split(',')[0]].some(n => simple(n) === simple(texte))
/** Le nom est-il le texte, aux petits mots près ? « 12 rue de la Boétie » est au 12, rue La Boétie. */
const plein = t => simple(t).split(' ').filter(m => !/^(de|du|des|d|la|le|les|l)$/.test(m)).join(' ')
const pareil = (nom, texte) => [nom, nom.split(',')[0]].some(n => plein(n) === plein(texte))
/** Écarte les lieux dont le nom n'a aucun mot du texte (« Pont, Guyancourt » pour « technocentre Guyancourt ») et ceux qui répètent une gare déjà proposée ou un autre résultat. Les noms exacts passent devant, Paris puis la petite couronne d'abord ; ensuite ceux qui reprennent le plus de mots du texte. */
export function trier(trouves, locales, texte) {
  const mots = simple(texte).split(' ').filter(m => m.length > 2), gardes = []
  const pres = (p, q) => Math.hypot(p.la - q.la, (p.lo - q.lo) * .66) < .0045 // 500 m
  for (const x of trouves) {
    const nom = simple(x.nom.split(',')[0])
    if (x.genre === 'lieu' && mots.length && !mots.some(m => nom.includes(m))) continue
    if (x.genre === 'lieu' && locales.some(g => simple(g.nom.split(',')[0]) === nom && pres(g, x)) || gardes.some(g => simple(g.nom.split(',')[0]) === nom && pres(g, x))) continue
    if (x.genre === 'lieu' && gardes.some(g => g.nom === x.nom)) continue // rien ne les distinguerait dans la liste
    if (x.genre === 'lieu' && gardes.some(g => g.genre === 'commune' && simple(g.nom.split(',')[0]) === nom && g.nom.match(/\d{5}/)?.[0] === x.nom.match(/\d{5}/)?.[0])) continue // la commune, une seconde fois
    gardes.push(x)
  }
  const communs = nom => { const M = simple(nom).split(' '); return mots.filter(m => M.some(n => n.startsWith(m))).length }
  const reprend = new Map(gardes.map(x => [x, communs(x.nom) * 10 + communs(x.nom.split(',')[0])]))
  const commune = x => x.genre === 'commune', exacts = gardes.filter(x => pareil(x.nom, texte)).sort((p, q) => commune(q) - commune(p) || rang(p) - rang(q))
  return [...exacts, ...gardes.filter(x => !exacts.includes(x)).sort((p, q) => reprend.get(q) - reprend.get(p))]
}

const VOIES = Object.entries({ rue: 'rue r', avenue: 'avenue av ave', boulevard: 'boulevard bd bld blvd boul', place: 'place pl', allee: 'allee allees all', impasse: 'impasse imp', chemin: 'chemin che', route: 'route rte', square: 'square sq', quai: 'quai', cours: 'cours', passage: 'passage', villa: 'villa', sentier: 'sentier sente' }).flatMap(([v, L]) => L.split(' ').map(m => [m, v]))
const typeVoie = nom => new Map(VOIES).get(simple(nom).replace(/^\d+ ?(?:(?:bis|ter|quater) )?/, '').split(' ')[0])
/** « Rue de la République » n'est pas « Boulevard de la République » : deux types de voie dits, et différents. */
export const autreVoie = (nom, texte) => { const p = typeVoie(nom), q = typeVoie(texte); return !!p && !!q && p !== q }

/** Le lieu qu'une annonce désigne par `adresse` : parmi les résultats de l'IGN, ceux de la même voie et de la même `commune` ({ code, nom }), ou, sans elle, ceux à 1,5 km au plus d'une des `gares`. { lieu, numero } si un seul convient (`numero` : celui que l'IGN ne connaît pas), sinon { lieu: null, plusieurs, voisine } (`voisine` : la seule voie du même nom mais d'un autre type, à proposer sans la choisir). */
export function reconnaitre(trouves, adresse, commune, gares) {
  const voie = simple(adresse.replace(/^\s*\d{1,4}\s*(?:(?:bis|ter|quater)\s+)?/i, '')), numero = adresse.match(/^\s*(\d{1,4})/)?.[1] ?? null, paris = commune?.code.startsWith('751')
  const L = trouves.filter(x => x.genre === 'adresse').map(x => { const m = x.nom.match(/^(?:(\d+)\S*(?: (?:bis|ter|quater))? )?(.*), (\d{5}) (.*)$/i); return m && { x, n: m[1] ?? null, voie: simple(m[2]), cp: m[3], ville: simple(m[4]) } }).filter(Boolean)
    .filter(r => commune ? paris ? r.cp.slice(-2) === commune.code.slice(-2) : r.ville === simple(commune.nom) : !gares.length || gares.some(g => Math.hypot(g.la - r.x.la, (g.lo - r.x.lo) * .66) < .0135))
  let bons = L.filter(r => r.voie === voie); if (!bons.length) bons = L.filter(r => proche(r.voie, voie))
  const voisines = new Set(bons.map(r => r.voie)), autres = bons.filter(r => autreVoie(r.voie, voie)); bons = bons.filter(r => !autres.includes(r))
  if (!bons.length && autres.length) return { lieu: null, plusieurs: false, voisine: voisines.size === 1 ? (autres.find(r => r.n === numero) ?? autres[0]).x.nom : null }
  const exacts = bons.filter(r => r.n === numero), choix = exacts.length ? exacts : bons.filter(r => r.n === null), noms = new Set(choix.map(r => simple(r.x.nom)))
  return noms.size === 1 ? { lieu: choix[0].x, numero: exacts.length ? null : numero } : { lieu: null, plusieurs: noms.size > 1 }
}
/** Cherche l'adresse d'une annonce auprès de l'IGN (voir `reconnaitre`) ; échoue s'il ne répond pas. */
export async function localiser(adresse, commune, gares) {
  const ville = commune ? commune.code.startsWith('751') ? `750${commune.code.slice(-2)} Paris` : commune.nom : gares.find(g => g.commune)?.commune ?? ''
  return reconnaitre(await geocoder(`${adresse} ${ville}`, AbortSignal.timeout(6000)), adresse, commune, gares)
}

const ABREGES = new Set(['ave', 'bld', 'blvd', 'rue', 'les', 'des', 'sur'])
/** Chaque mot du texte commence-t-il un mot du nom ? Les mots de deux lettres ne comptent pas, ni les élisions ni le « b » de « 12 b » ; le « f » de « Station F », si. Sinon le résultat est un à-peu-près (« Villa Marcelle » pour « Marseille »), à ne pas choisir d'office. */
export function proche(nom, texte) {
  const mots = simple(nom).split(' ')
  return simple(texte).split(' ').every((m, i, M) => m.length < 3 && !/\d/.test(m) && (m.length === 2 || /[adlns]/.test(m) || /\d/.test(M[i - 1])) || ABREGES.has(m) || mots.some(n => n.startsWith(m)))
}
const debute = (c, texte) => [simple(c.nom), sansGare(c.nom)].some(n => n.startsWith(sansGare(texte)))
/** Quatre choix au plus pour un texte ambigu : ceux dont le nom commence ainsi, les villes d'abord (« Boulogne » : Boulogne-Billancourt, puis ses stations) ; à défaut, les premiers trouvés. */
export function aProposer(choix, texte) {
  const L = choix.filter(c => debute(c, texte)), ville = c => c.genre === 'commune'
  return (L.length ? L.sort((p, q) => ville(q) - ville(p)) : choix).slice(0, L.length ? 4 : 3)
}
/** Le seul résultat qui porte tous les mots du texte en entier, quand celui-ci nomme une voie : « rue de la Paix Paris » n'est pas à Cormeilles-en-Parisis. */
function entier(choix, texte) {
  const M = simple(texte).split(' ').filter(m => m.length > 2 && !ABREGES.has(m) || /\d/.test(m)), L = typeVoie(texte) ? choix.filter(c => c.genre === 'adresse' && M.every(m => simple(c.nom).split(' ').includes(m))) : []
  return L.length === 1 ? L[0] : undefined
}
/** « gare de X » et « X gare » : X. */
const sansGare = t => simple(t).replace(/^gare( (de la|de l|des|du|de|d))?( |$)| gare$/, '')
const sansArticle = t => sansGare(t).replace(/^((la|le|les|l|saint|sainte) )+/, '')
/** « Air France » n'est pas le gymnase d'Air France. */
const ANNEXE = /^(gymnase|stade|parking|of|cfa|gare sncf)\b/
/** Assez sûr pour être pris sans confirmation : un seul mot doit être tout le nom, ou le début d'une gare. « Chartres » n'est pas « Pont de Chartres, Massy », ni « Orléans gare » la porte d'Orléans. */
export function sur(c, texte) {
  if (c.site) return c.exact // « Safran » a plusieurs sites
  if (ANNEXE.test(simple(c.nom)) && !ANNEXE.test(simple(texte))) return false
  if (autreVoie(c.nom, texte)) return false
  const court = sansGare(texte), mots = court.split(' ').filter(m => m.length > 2 && !ABREGES.has(m))
  if (nomme(complet(c), texte) || nomme(c.nom, court) || c.genre === 'adresse' && pareil(c.nom, texte)) return true
  if (!mots.length || !proche(c.lignes ? alias(c.nom) : c.nom, court)) return false
  return mots.length > 1 || (c.lignes ? sansArticle(c.nom).startsWith(sansArticle(court)) : sansArticle(c.nom.split(',')[0]) === sansArticle(court))
}
/** Une entreprise dont la page connaît un site que le texte ne nomme pas en entier (« Thales ») en a d'autres : le lieu de l'IGN qui porte ce seul nom n'est pas à prendre d'office. */
const sansHomonyme = (choix, texte) => choix.some(c => c.site && !c.exact) && !choix.some(c => c.exact) ? choix.filter(c => c.genre !== 'lieu' || c.site || sansArticle(c.nom.split(',')[0]) !== sansArticle(texte)) : choix
/** Le résultat à présélectionner, que la touche Entrée prendra ; undefined s'il faut choisir. « Roissy » peut être Roissy-en-Brie ou l'aéroport. */
export function premierSur(choix, texte) {
  choix = sansHomonyme(choix, texte)
  const c = evident(choix, texte) ?? choix.find(c => sur(c, texte) && !(c.lignes && ailleurs(c, choix, texte))), court = sansArticle(texte)
  return c?.lignes && !court.includes(' ') && sansArticle(c.nom).startsWith(court + ' ') && choix.some(x => x !== c && x.lignes && proche(alias(x.nom), court)) ? undefined : c
}
/** La gare a le nom d'une ville où elle n'est pas : « Montreuil » est aussi un arrêt de Versailles. */
const ailleurs = (g, choix, texte) => { const t = sansGare(texte), a = c => simple(c.commune ?? (c.genre === 'commune' ? c.nom.split(',')[0] : '')) === t; return !!g.commune && !a(g) && choix.some(a) }
/** Le seul résultat que le texte peut désigner, à prendre sans demander ; undefined s'il y en a plusieurs (« 22 avenue Montaigne » existe dans huit communes) ou aucun. */
export function evident(choix, texte) {
  choix = sansHomonyme(choix, texte)
  const seul = L => L.length === 1 ? L[0] : undefined
  const dit = c => simple(complet(c)) === simple(texte) || (nomme(c.nom, texte) || !!c.lignes && nomme(c.nom, sansGare(texte))) && !(c.lignes && ailleurs(c, choix, texte))
  const gares = choix.filter(c => c.lignes && dit(c)), ville = choix.find(c => c.genre === 'commune' && nomme(c.nom, sansGare(texte))), exacts = choix.filter(c => dit(c) || c.genre === 'adresse' && pareil(c.nom, texte))
  if (!gares.length && ville) return ville
  const site = choix.filter(c => c.site && c.exact); if (!gares.length && site.length) return seul(site)
  if (!gares.length && choix.some(c => c.lignes && simple(c.nom).startsWith(simple(texte)))) return // « Charles de Gaulle » : l'Étoile, ou un lieu de ce nom à Thiais ?
  return seul(gares.length ? gares : exacts.length ? exacts : choix.filter(c => proche(c.nom, texte)).length > 1 ? [entier(choix, texte)].filter(Boolean) : choix.filter(c => sur(c, texte)))
}
/** Noms d'usage des gares de l'aéroport : « Roissy », « CDG », « Charles de Gaulle ». */
const alias = nom => simple(nom).replace(/^aeroport (cdg|charles de gaulle)/, 'aeroport roissy charles de gaulle cdg')
/** `nom` commence par `t`, à une lettre changée, oubliée ou en trop, jamais la première. */
function presque(nom, t) { let i = 0; while (i < t.length && t[i] === nom[i]) i++; return i > 0 && [[i + 1, i + 1], [i + 1, i], [i, i + 1]].some(([j, k]) => nom.startsWith(t.slice(j), k)) }
/** Les trois gares ou stations qui répondent le mieux au texte ; « gare de X » trouve aussi la gare nommée « X », trains d'abord. */
export function chercherGares(gares, texte) {
  const t = simple(texte), court = sansGare(t), textes = court.length > 1 && court !== t ? [t, court] : [t]
  const train = g => textes.length > 1 && g.lignes.some(l => l[1] === 2), contient = g => textes.some(x => (' ' + simple(g.nom)).includes(' ' + x)), exact = g => textes.includes(simple(g.nom)), debut = g => textes.some(x => simple(g.nom).startsWith(x))
  const chez = g => !!g.commune && textes.includes(simple(g.commune)), usage = g => alias(g.nom) !== simple(g.nom) && proche(alias(g.nom), court) // la ville du texte ; « Roissy », c'est d'abord l'aéroport
  const justes = gares.filter(g => contient(g) || redit(g, texte) || court.length > 2 && proche(alias(g.nom), court))
  return (justes.length || court.length < 6 ? justes : gares.filter(g => presque(sansGare(simple(g.nom)), court))) // « chatlet »
    .sort((a, b) => (court.length > 2 && usage(b)) - (court.length > 2 && usage(a)) || contient(b) - contient(a) || chez(b) - chez(a) || train(b) - train(a) || exact(b) - exact(a) || debut(b) - debut(a) || b.lignes.length - a.lignes.length || a.nom.length - b.nom.length).slice(0, 3)
}

/** Les huit propositions pour un texte : gares du réseau, puis IGN ; la commune que le texte nomme passe devant ses gares, sauf si l'une porte son nom. */
export function reunir(locales, trouves, texte) {
  const L = trier(trouves, locales, texte), k = L.findIndex(x => x.genre === 'commune' && nomme(x.nom, sansGare(texte)))
  return (k < 0 || locales.some(g => nomme(g.nom, sansGare(texte)) && !ailleurs(g, [L[k]], texte)) ? [...locales, ...L] : [L[k], ...locales, ...L.toSpliced(k, 1)]).slice(0, 8)
}
/** Les propositions, l'IGN interrogé. */
export async function proposer(gares, texte, signal) {
  const L = await geocoder(texte, signal), rues = L.filter(x => x.genre === 'adresse' && pareil(x.nom, texte))
  // une rue présente dans plus de communes que l'IGN n'en rend : « 5 rue de la Paix » oublierait celle de Paris
  if (rues.length > 5 && rues.every(x => rang(x))) L.push(...(await geocoder(texte + ' Paris', signal)).filter(x => !rang(x) && pareil(x.nom, texte)))
  return reunir(locales(gares, texte), L, texte)
}
/** Ce que la page connaît sans l'IGN : gares et grands sites de travail, celui que le texte nomme en tête. */
const locales = (gares, texte) => { const S = chercherSites(texte).filter(s => !s.gare || !gares.length), G = chercherGares(gares, texte).map(g => ({ ...g, genre: desservie(g.lignes) })); return [...S.filter(s => s.exact), ...G, ...S.filter(s => !s.exact)] }
/** Une proposition sur deux lignes : le nom, puis la commune et ce que c'est. */
const lignes = c => { const [nom, ...reste] = c.nom.split(', '); return c.lignes ? [c.nom, [c.commune, c.genre].filter(Boolean).join(' · ')] : [nom, c.genre === 'commune' ? `${reste.join(', ').slice(0, 5)} · commune` : reste.join(', ')] }

/** Le texte porte un numéro que le résultat choisi n'a pas : l'IGN ne le connaît pas, le calcul part de la rue. Rend ce numéro. */
export const numeroPerdu = (c, texte) => { const n = c.genre === 'adresse' && texte.match(/^\s*(\d{1,4})(?!\d)/)?.[1]; const mots = simple(c.nom).split(' '); return n && !mots[0].startsWith(n) && !mots.includes(n) ? n : null }

/** « train A, D, R · métro 1, 14 » : les lignes d'une gare, par mode ; les bus seulement s'il n'y a rien d'autre. */
export function desservie(lignes) {
  const par = [2, 1, 0, 3].map(m => [m, lignes.filter(l => l[1] === m).map(l => l[0])]).filter(([, L]) => L.length)
  return par.filter(([m]) => m !== 3 || par.length === 1).map(([m, L]) => `${MODES[m]} ${L.slice(0, 5).join(', ')}`).join(' · ')
}

/** Que saisir quand le nom ne suffit pas : l'IGN connaît les adresses, peu les entreprises et les écoles. */
const AUTREMENT = 'Pour une entreprise ou une école, tapez sa rue et sa ville, ou la gare la plus proche.'

/** Un champ obligatoire resté vide : le message, l'état lu à voix haute, et le curseur dessus. La saisie efface les deux. */
export function manque(champ, texte) { document.getElementById(`${champ.id}-note`).textContent = texte; champ.setAttribute('aria-invalid', true); champ.focus() }

/** Branche `champ` (input) ; `gares()` : liste connue à cet instant ; `choisir({ nom, la, lo })`. Rend `ecrire(nom)`. Un texte quitté sans choix n'est jamais effacé en silence : pris s'il ne désigne qu'un lieu, signalé sinon. */
export function brancher(champ, liste, gares, choisir) {
  let choix = [], actif = -1, attente = 0, requete = null, valide = '', approche = '', enPanne = false, enCours = false
  let designe = false, conclure = false, retard = 0, relache = null // choix fait aux flèches ; conclure dès la fin de la recherche ; message en attente ; doigt posé sur la liste
  liste.addEventListener('pointerdown', () => { relache = new Promise(r => { for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(r, 60), { once: true }) }) })
  liste.addEventListener('mousedown', e => e.preventDefault()) // le champ garde le clavier
  const note = h('p', { class: 'a-choisir', id: `${champ.id}-note`, role: 'status' })
  champ.parentElement.append(note); champ.setAttribute('aria-describedby', note.id)
  const dire = texte => { clearTimeout(retard); note.textContent = texte; champ.setAttribute('aria-invalid', !!texte) }
  /** Les choix possibles, sous le champ qu'on vient de quitter : un seul geste suffit. */
  const offrir = L => note.append(' ', ...L.map(c => h('button', { type: 'button', class: 'lien', onclick: () => prendre(c, true) }, lignes(c)[0], h('small', {}, ` ${c.lignes ? c.commune && c.commune !== c.nom ? c.commune : 'gare' : lignes(c)[1]}`))))
  const rappeler = () => { dire(''); note.textContent = approche } // une précision sur le lieu gardé, pas une erreur
  const fermer = () => { liste.hidden = true; champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); actif = -1 }
  const annuler = () => { clearTimeout(attente); requete?.abort(); requete = null; enCours = conclure = false }
  /** `geste` : choisi par la personne, et non déduit du texte laissé dans le champ. */
  const prendre = (c, geste = false) => {
    const n = numeroPerdu(c, champ.value); approche = n ? `Le n° ${n} est inconnu de l’IGN : le calcul part d’un point de la rue.` : ''
    annuler(); valide = champ.value = complet(c); fermer(); rappeler(); choisir({ nom: complet(c), la: +c.la.toFixed(5), lo: +c.lo.toFixed(5) }, geste)
  }
  const activer = k => {
    actif = k
    liste.querySelectorAll('[role=option]').forEach((e, j) => { e.setAttribute('aria-selected', j === k); if (j === k) { champ.setAttribute('aria-activedescendant', e.id); e.scrollIntoView({ block: 'nearest' }) } })
  }
  const montrer = () => {
    liste.replaceChildren(...choix.map((c, k) => h('li', { role: 'option', id: `${liste.id}-${k}`, 'aria-selected': 'false', onclick: () => prendre(c, true) }, ...lignes(c).map((t, i) => h(i ? 'small' : 'span', {}, t)))))
    if (!choix.length) liste.append(h('li', { class: 'vide' }, enCours || !gares().length ? 'Recherche…' : enPanne ? 'Le service d’adresses ne répond pas. Essayez le nom d’une gare ou d’une station.' : `Aucun lieu trouvé en Île-de-France. ${AUTREMENT}${valide ? ` La recherche garde « ${valide} ».` : ''}`))
    else if (enPanne) liste.append(h('li', { class: 'vide' }, 'Service d’adresses indisponible : gares et stations seulement.'))
    liste.hidden = false; champ.setAttribute('aria-expanded', 'true')
    const premier = choix.indexOf(premierSur(choix, developper(champ.value)))
    if (premier >= 0) activer(premier)
    else if (choix.length) { actif = -1; champ.removeAttribute('aria-activedescendant'); if (!enCours) liste.prepend(h('li', { class: 'vide' }, choix.some(c => sur(c, developper(champ.value))) ? 'Plusieurs lieux possibles : choisissez, ou précisez.' : 'Aucun lieu de ce nom exact en Île-de-France. Choisissez un résultat approchant. ' + AUTREMENT)) }
  }
  /** Le champ est quitté avec un texte que personne n'a choisi. */
  const trancher = () => {
    const texte = champ.value.trim(), c = designe ? choix[actif] : evident(choix, developper(texte))
    if (c) return prendre(c)
    fermer()
    const reste = valide ? ` En attendant, la recherche garde « ${valide} ».` : '', L = aProposer(choix, developper(texte)), plusieurs = L.length > 1 && L.every(x => debute(x, developper(texte)))
    // après le clic en cours : le message décale la page, et le bouton visé ne doit pas bouger sous le doigt
    retard = setTimeout(() => {
      dire((L.length ? plusieurs ? `Quel lieu pour « ${texte} » ?` : `« ${texte} » n’est pas un lieu connu. Est-ce l’un de ceux-ci ?` : enPanne ? `Le service d’adresses ne répond pas : « ${texte} » n’a pas pu être cherché.` : `Aucun lieu trouvé en Île-de-France pour « ${texte} ». ${AUTREMENT}`) + reste)
      offrir(L)
    }, 250)
  }
  const chercher = () => {
    annuler(); clearTimeout(retard); designe = false
    const texte = developper(champ.value.trim()), t = simple(texte)
    if (t.length < 2) { choix = []; return fermer() }
    choix = locales(gares(), texte); enPanne = false; enCours = texte.length > 2; montrer()
    if (!enCours) return
    attente = setTimeout(async () => {
      const r = requete = new AbortController(), limite = setTimeout(() => r.abort('lent'), 6000)
      let L = null; try { L = await proposer(gares(), texte, r.signal) } catch { enPanne = requete === r }
      await relache // la liste ne change pas sous le doigt
      clearTimeout(limite)
      if (requete !== r) return
      if (L) choix = L
      const vise = choix[actif], presse = conclure; enCours = conclure = false
      if (document.activeElement !== champ) return trancher()
      const c = presse && evident(choix, texte)
      if (c) return prendre(c, true)
      montrer(); if (designe && choix.includes(vise)) activer(choix.indexOf(vise))
    }, 250)
  }
  champ.addEventListener('input', () => { dire(''); chercher(); if (valide && !champ.value.trim()) note.textContent = `Les résultats restent ceux de « ${valide} » jusqu’au prochain choix.` })
  champ.addEventListener('keydown', e => {
    if (liste.hidden) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (choix.length) { designe = true; activer(actif < 0 ? e.key === 'ArrowDown' ? 0 : choix.length - 1 : (actif + (e.key === 'ArrowDown' ? 1 : -1) + choix.length) % choix.length) } }
    else if (e.key === 'Enter') { e.preventDefault(); if (choix[actif]) prendre(choix[actif], true); else if (enCours) conclure = true; else if (choix.length) { activer(0); const t = liste.querySelector('.vide'); if (t) t.textContent = 'Pas encore choisi. Entrée encore une fois pour prendre le premier, ou les flèches.' } } // montré, pas choisi : une seconde Entrée le prend
    else if (e.key === 'Escape') { e.preventDefault(); annuler(); fermer() } // le texte tapé reste ; quitter le champ le tranchera
  })
  champ.addEventListener('focus', () => { champ.select(); if (champ.value !== valide) chercher() })
  champ.addEventListener('blur', () => {
    if (champ.value.trim() === valide || !champ.value.trim()) { const vide = valide && !champ.value.trim(); annuler(); champ.value = valide; fermer(); rappeler(); if (vide) note.textContent = 'Champ laissé vide : l’adresse d’avant est remise.'; return }
    if (!enCours) return trancher()
    if (designe) return prendre(choix[actif])
    fermer() // la recherche en cours tranchera
  })
  const poser = nom => { annuler(); if (nom !== valide) approche = ''; valide = champ.value = nom; rappeler() }
  /** Les gares viennent d'arriver : ce qui a été tapé avant est cherché à nouveau. */
  poser.relancer = () => { const t = champ.value.trim(); if (!t || t === valide) return; const presse = conclure; chercher(); conclure = presse; if (document.activeElement !== champ) fermer() }
  return poser
}

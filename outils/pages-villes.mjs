// Écrit une vraie page par ville, lisible sans script et par les moteurs de recherche : photos, loyers, durées vers dix grands lieux de travail, environs. Écrit aussi leurs liens dans l'accueil et le plan du site. node outils/pages-villes.mjs, à relancer quand les données changent.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SITE } from './apercus.mjs'
import { liste } from './credits.mjs'
import { ACCUEIL, euros, sur } from './exemple.mjs'
import { publie, recherche } from './publie.mjs'
import { simple } from '../public/src/adresse.mjs'
import { lireAlentours } from '../public/src/alentours.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'
import { fourchette, parisien } from '../public/src/compromis.mjs'
import { choix, encadree, encre, mode } from '../public/src/lieu.mjs'
import { a_, de_ } from '../public/src/mots.mjs'
import { bienici } from '../public/src/offres.mjs'
import { lireQuotidien, reperes, titre } from '../public/src/quotidien.mjs'
import { MAISON, couleur, duree, echelle, morceaux } from '../public/src/trace.mjs'

export const PUBLIC = new URL('../public/', import.meta.url), DOSSIER = new URL('habiter/', PUBLIC), PLAN = new URL('sitemap.xml', PUBLIC)
/** Les villes, dans l'ordre de l'accueil, et leurs photos à montrer, la plus belle d'abord : rang (1 : celle de la liste) et ce qu'on y voit, d'après sa page sur Commons ; rien si elle ne le dit pas. */
export const PAGES = new Map(Object.entries({
  '92048 Meudon': ['1 Avenue Jacqueminot', '3 Étang de Villebon', '4 Allée des Tilleuls'],
  '93048 Montreuil': ['2 Rue du Capitaine-Dreyfus', '1'],
  '78646 Versailles': ['2 Passage des Deux-Portes', '3 Temple de l’Amour', '1 Rue Royale'],
  '92050 Nanterre': ['1 Les Terrasses', '2 Place Voltaire', '4 La Seine'],
  '93070 Saint-Ouen': ['1 Marché Paul-Bert', '3 Cours des Lavandières', '4 Place du Général-de-Gaulle'],
  '94046 Maisons-Alfort': ['1 Île de Charentonneau', '2 Parc du Moulin-Brûlé', '3 Jardin des Arcades', '4 La Marne au petit matin'],
  '91377 Massy': ['1 Bassin des Goachères', '3 La Bièvre', '2 Parc de la Tuilerie', '4 Rue Gabriel-Péri'],
  '95018 Argenteuil': ['2 Square du Chevalier-de-Saint-Georges', '3 Place Georges-Braque', '1 Avenue Legrand'],
  '78586 Sartrouville': ['1 Avenue Roger-Salengro', '3 Avenue Jean-Jaurès', '2 Quai du Pecq'],
  '77337 Noisiel': ['1 Ancienne chocolaterie Menier', '2 Grande allée du Bois', '3 Allée Roland-Barthes', '4 Place Émile-Menier'],
}).map(([k, L]) => [k.slice(0, 5), L.map(l => ({ rang: +l[0], quoi: l.slice(2) }))])), VILLES = [...PAGES.keys()]
/** Dix grands lieux de travail : la gare qu'on y prend, ou l'école au milieu du plateau de Saclay. */
export const POLES = [['La Défense', 48.8922, 2.23704], ['Opéra Saint-Lazare', 48.875, 2.32865], ['Gare de Lyon', 48.84589, 2.37366], ['Montparnasse', 48.84392, 2.32439], ['Issy, Val de Seine', 48.82968, 2.2631], ['La Plaine Saint-Denis', 48.91808, 2.36246],
  ['Plateau de Saclay', 48.71279, 2.21075], ['Vélizy', 48.78491, 2.21999], ['Orly, Pont de Rungis', 48.74835, 2.37321], ['Aéroport de Roissy', 49.00979, 2.56141]].map(([nom, la, lo]) => ({ nom, la, lo }))
export const TAILLES = [[30, '1 pièce'], [45, '2 pièces'], [65, '3 pièces']], HEURE = 32400, ECART = 10 // minutes gagnées depuis un autre quartier de la ville, pour qu'il soit cité
export const PART = .08, DEPARTS = 5, A_PIED = 10 // un quartier compte s'il loge 8 % des locataires de la ville ; cinq au plus ; on y part de moins de dix minutes de sa gare
const DEPARTEMENTS = { 75: 'À Paris', 77: 'En Seine-et-Marne', 78: 'Dans les Yvelines', 91: 'Dans l’Essonne', 92: 'Dans les Hauts-de-Seine', 93: 'En Seine-Saint-Denis', 94: 'Dans le Val-de-Marne', 95: 'Dans le Val-d’Oise' }
const SENS = ['à l’est', 'au nord-est', 'au nord', 'au nord-ouest', 'à l’ouest', 'au sud-ouest', 'au sud', 'au sud-est'], NOTRE_DAME = [48.853, 2.3488]
const PHOTOS = liste(), dizaine = v => Math.round(v / 10) * 10, nommer = c => c.nom.replace(/ Arrondissement$/, '')
export const fichier = nom => `${simple(nom).replace(/[^a-z0-9]+/g, '-')}.html`
/** « Dans les Hauts-de-Seine, à 9 km du centre de Paris, au sud-ouest. » */
export function situer(code, la, lo) {
  const x = (lo - NOTRE_DAME[1]) * 73.2, y = (la - NOTRE_DAME[0]) * 111.2
  return `${DEPARTEMENTS[code.slice(0, 2)]}, à ${Math.round(Math.hypot(x, y))}\u00a0km du centre de Paris, ${SENS[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8]}.`
}

/** Ce que disent les pages des communes `codes`. Un départ par gare de la ville autour de laquelle on loue, la plus entourée de locataires d'abord ; on y part du carré de 200 m qui en loge le plus. */
export async function calculer(R, codes = VILLES) {
  const { lieux } = R, D = []; for (const q of POLES) D.push(await R.trajets(q, HEURE))
  const autour = lireAlentours(publie('alentours.bin.gz')), voisins = lireQuotidien(publie('quotidien.bin.gz')), loyers = TAILLES.map(([s]) => R.loyers(s)), gares = new Map()
  for (const g of R.gares()) { const c = R.commune(g), ici = c === null ? null : lieux.communes[c].code; for (const code of codes) if (code === ici || g.nom.startsWith(`${lieux.communes.find(c => c.code === code).nom} - `)) gares.set(code, [...gares.get(code) ?? [], g]) } // Maisons-Alfort - Alfortville est bâtie juste de l’autre côté
  return Promise.all(codes.map(async code => {
    const I = [...lieux.commune.keys()].filter(i => lieux.communes[lieux.commune[i]].code === code && lieux.locataires[i] >= LOCATAIRES_MIN), siennes = new Set((gares.get(code) ?? []).map(g => g.nom)), total = I.reduce((s, i) => s + lieux.locataires[i], 0), Q = new Map()
    for (const i of I) { const r = R.repere(R.lieu(i)); if (!siennes.has(r.nom)) continue; const q = Q.get(r.nom) ?? { n: 0, i: null }; q.n += lieux.locataires[i]; if (r.minutes <= A_PIED && (q.i === null || lieux.locataires[i] > lieux.locataires[q.i])) q.i = i; Q.set(r.nom, q) }
    const places = [...Q.values()].filter(q => q.i !== null && q.n >= PART * total).sort((a, b) => b.n - a.n).slice(0, DEPARTS).map(q => q.i), i = places[0]
    const c = lieux.commune[i], commune = nommer(lieux.communes[c]), { postal } = lieux.communes[c], lignes = new Map(), centre = L => I.reduce((s, j) => s + L[j] * lieux.locataires[j], 0) / total, la = centre(lieux.la), lo = centre(lieux.lo); for (const g of gares.get(code) ?? []) for (const [ligne, type] of g.lignes) if (ligne !== 'TER') lignes.set(`${type}${ligne}`, { ligne, type })
    const departs = []
    for (const j of places) {
      const poles = []; for (const [k, q] of POLES.entries()) { const m = places.reduce((m, n) => D[k][n] < D[k][m] ? n : m); poles.push({ ...q, minutes: D[k][j], trajet: await R.itineraire(q, HEURE, R.lieu(j)), mieux: D[k][j] - D[k][m] >= ECART ? { minutes: D[k][m], gare: R.repere(R.lieu(m)).nom } : null }) }
      departs.push({ i: j, repere: R.repere(R.lieu(j)), poles: poles.sort((p, q) => p.minutes - q.minutes), voisins: voisins(j) ?? { tables: 0, proches: {} }, autour: autour(j) })
    }
    return { code, commune, postal, photos: PAGES.get(code).map(({ rang: n, quoi }) => ({ fichier: n > 1 ? `${code}-${n}` : code, quoi, ...n > 1 ? PHOTOS[code].autres[n - 2] : PHOTOS[code] })), ou: situer(code, la, lo), departs, lignes: [...lignes.values()].sort((a, b) => b.type - a.type || a.ligne.localeCompare(b.ligne, 'fr', { numeric: true })),
      loyers: TAILLES.map(([surface, pieces], k) => ({ surface, pieces, loyer: loyers[k].mois[i], ...fourchette(loyers[k].detail[c].loi) })),
      choix: choix(loyers[1].detail[c].reloues(Infinity), { surface: 45, location: 'tous', budget: Infinity, commune }), la, lo }
  }))
}

const pastille = x => `<span class="ligne${x.type === 1 ? ' rond' : ''}" style="background:${couleur(x)};color:${encre(couleur(x))}">${sur(x.ligne)}</span>`
/** « RER C, Train N, Tram T2 » : chaque genre une seule fois, suivi de ses lignes. */
function desservie(L) {
  const G = new Map(); for (const x of L) G.set(mode(x), [...G.get(mode(x)) ?? [], x])
  return G.size ? `<p class="desserte">${[...G].map(([m, l]) => `<span class="bloc">${m} ${l.map(pastille).join('')}</span>`).join(' ')}</p>` : ''
}
const credit = (f, quoi = '') => `<p class="credit">${quoi && `<b>${sur(quoi)}</b> `}<a href="${sur(f.page)}" title="${sur(f.licence === 'Public domain' ? 'domaine public' : f.licence)}">Photo ${sur(f.auteur)}</a></p>`
const figure = (f, nom, k) => `<figure><img src="photos/${f.fichier}-m.webp" srcset="photos/${f.fichier}-m.webp 600w, photos/${f.fichier}.webp 1200w" sizes="100vw" width="600" height="400" alt="${sur(f.quoi ? `${f.quoi}, ${nom}` : nom)}" ${k ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async">${credit(f, f.quoi)}</figure>`
const bras = (t, max) => `<span class="bras" aria-hidden="true"><span style="width:${(100 * t.minutes / max).toFixed(1)}%">${morceaux(t).map(x => `<i${x.ligne ? '' : ' class="w"'} style="flex-grow:${x.m.toFixed(1)}${x.ligne ? `;background:${couleur(x)}` : ''}"></i>`).join('')}</span></span>`
const ville = v => `<li><a href="habiter/${fichier(v.commune)}"><img src="photos/${v.photos[0].fichier}-m.webp" width="600" height="400" alt="" loading="lazy" decoding="async"><b class="nom">${sur(v.commune)}</b> ${euros(v.loyers[1].loyer)} les 45\u00a0m²</a>${credit(v.photos[0])}</li>`

const gare = (nom, commune) => nom === commune ? `la gare ${sur(de_(nom))}` : sur(nom)
/** L'autre quartier d'où la plupart des trajets sont plus courts : dit une fois, au lieu d'être répété sous chaque durée. */
function ailleurs(d) { const N = new Map(); for (const { mieux } of d.poles) if (mieux) N.set(mieux.gare, (N.get(mieux.gare) ?? 0) + 1); const [gare, n] = [...N].sort((a, b) => b[1] - a[1])[0] ?? []; return n > 3 ? { gare, n } : null }
/** Les lignes d'un trajet, dans l'ordre. */
const prises = t => morceaux(t).filter(x => x.ligne).map(pastille).join('')
/** Les dix durées depuis un quartier, chacune à cocher. */
const depart = (d, k, commune, max) => { const mieux = ailleurs(d); return `<div class="depuis d${k}" data-i="${d.i}">
      <p class="depart">Pour arriver à 9\u00a0h un mardi, depuis un quartier à ${duree(Math.max(1, d.repere.minutes))} à pied de la station ${sur(d.repere.nom)}.${mieux ? ` Depuis ${gare(mieux.gare, commune)}, au moins ${ECART}\u00a0min de moins pour ${mieux.n < POLES.length ? `${mieux.n}\u00a0destinations sur ${POLES.length}` : 'toutes ces destinations'}.` : ''}</p>
      ${d.poles.map(p => `<label><input type="checkbox" value="${p.la},${p.lo}" data-nom="${sur(p.nom)}" data-minutes="${p.minutes}"><span>${sur(p.nom)}</span> <b>${duree(p.minutes)}</b> ${bras(p.trajet, max)}<small>${prises(p.trajet)}${p.mieux && p.mieux.gare !== mieux?.gare ? ` <span>${duree(p.mieux.minutes)} depuis ${gare(p.mieux.gare, commune)}</span>` : ''}</small></label>`).join('\n      ')}
      </div>` }
function environs(d, k) { const L = reperes(d.voisins, d.autour); return L.length ? `<section class="autour depuis d${k}"><h2>${titre(d.voisins.tables)}</h2><p class="depart">Près de la station ${sur(d.repere.nom)}</p><ol>${L.map(({ nom, m }) => `<li style="--m:${m}"><span><b>${duree(m)}</b> ${sur(nom)}</span></li>`).join('')}</ol></section>` : '' }

/** La page de la ville `v` ; `V` : toutes celles qui ont la leur, dont les trois plus proches sont citées. */
export function page(v, V) {
  const { code, commune: nom, photos, departs, loyers } = v, { poles } = departs[0], max = echelle(departs.flatMap(d => d.poles.map(p => p.minutes))), deux = loyers[1], adresse = `${SITE}habiter/${fichier(nom)}`, cite = [...poles].filter(p => p.minutes < 60).slice(0, 2)
  const quoi = `Habiter ${a_(nom)}`, resume = `${a_(nom).replace(/^à/, 'À').replace(/^au/, 'Au')}, un 2 pièces de 45 m² se loue environ ${euros(deux.loyer)} par mois. ${cite.map(p => `${p.nom} : ${duree(p.minutes)}`).join('. ')} depuis la station ${departs[0].repere.nom}.`.replace(/\u00a0/g, ' ')
  const pres = V.filter(x => x !== v).sort((p, q) => Math.hypot(p.la - v.la, (p.lo - v.lo) * .66) - Math.hypot(q.la - v.la, (q.lo - v.lo) * .66)).slice(0, 3)
  return `<!doctype html>
<html lang="fr" data-ecran="lieu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base href="../">
<title>${sur(quoi)}\u00a0: loyers, trajets et photos</title>
<meta name="description" content="${sur(resume)}">
<link rel="canonical" href="${adresse}">
<meta name="theme-color" content="#ffffff">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Deux trajets, un loyer">
<meta property="og:title" content="${sur(quoi)}\u00a0?">
<meta property="og:description" content="${sur(resume)}">
<meta property="og:url" content="${adresse}">
<meta property="og:image" content="${SITE}apercus/${code}.jpg">
<meta property="og:image:width" content="800">
<meta property="og:image:height" content="420">
<meta property="og:image:alt" content="${sur(nom)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icone.svg" type="image/svg+xml">
<link rel="preload" href="polices/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="polices/schibsted.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="ville.css">
<script type="module" src="src/page-ville.mjs"></script>
</head>
<body>
<main id="lieu" class="ville">
  <div class="grande"><div class="bande">${photos.map((f, k) => figure(f, nom, k)).join('\n    ')}</div>
    <a class="retour marque" href="./">Deux trajets, un loyer</a></div>
  <article class="corps">
    <h1 class="nom">${sur(nom)}</h1>
    <section class="essentiel">
      <p class="situation">${v.ou}</p>
      ${desservie(v.lignes)}
      <h2>Loyers estimés, charges comprises</h2>
      <ul class="tarifs">${loyers.map(l => `<li>${l.pieces}, <br>${l.surface}\u00a0m² <b>${euros(l.loyer)}</b> de ${euros(dizaine(l.bas)).replace('\u00a0€', '')} <br>à\u00a0${euros(dizaine(l.haut))}</li>`).join('')}</ul>${parisien(nom, 45) ? '\n      <p class="prudence">À Paris, ces loyers sont peut-être trop bas.</p>' : ''}
      <a class="second" href="${sur(bienici([{ commune: nom, postal: v.postal }], { surface: 45 }))}" target="_blank" rel="noopener noreferrer">Annonces de 45\u00a0m² et plus sur Bien’ici</a>
    </section>
    <form class="poles" data-nom="${sur(nom)}" data-loyers="${loyers.map(l => l.loyer).join()}">
      <fieldset><legend>${sur(de_(nom).replace(/^d/, 'D'))} à votre travail</legend>
      ${departs.length > 1 ? `<div class="gares" role="radiogroup" aria-label="Station de départ">${departs.map((d, k) => `<label><input type="radio" name="gare" value="${k}"${k ? '' : ' checked'}><span>${sur(d.repere.nom)}</span></label>`).join('')}</div>` : ''}
      ${departs.map((d, k) => depart(d, k, nom, max)).join('\n      ')}
      </fieldset>
      <a class="bouton" href="./"><span>Chercher avec vos adresses</span></a>
    </form>
    ${departs.map(environs).join('\n    ')}
    <section class="choix"><h2>${v.choix[1].replace(/\.$/, '')}</h2>${encadree(code) ? '<p>La loi limite le loyer ici. <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F1314">Vérifiez avant de signer</a>.</p>' : ''}</section>
  </article>
  <nav class="pres" aria-labelledby="pres"><h2 id="pres">D’autres villes</h2><ul>${pres.map(ville).join('')}</ul></nav>
</main>
<footer>
  <p><a href="methode.html">D’où viennent ces chiffres</a> <a href="credits.html">Crédits photo</a></p>
  <p>Données : Île-de-France Mobilités, <a href="https://www.openstreetmap.org/copyright">© contributeurs OpenStreetMap</a>, Estimations ANIL à partir des données du Groupe SeLoger et de leboncoin, Insee. <a href="methode.html#sources">Sources et licences</a>.</p>
</footer>
</body>
</html>
`
}
/** L'accueil `t`, avec un lien vers chaque page. */
export const poser = (t, V) => t.replace(/(<!-- villes[^\n]*-->\n)[^]*?( *<!-- fin des villes -->)/, (_, a, b) => `${a}  <nav class="villes" aria-labelledby="villes"><h2 id="villes">Ou commencez par une ville</h2><ul>${V.map(v => `<li><a class="nom" href="habiter/${fichier(v.commune)}">${sur(v.commune)}</a></li>`).join('')}</ul></nav>\n${b}`)
export const plan = V => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...V.map(v => `habiter/${fichier(v.commune)}`), 'methode.html', 'credits.html'].map(u => `<url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const V = await calculer(recherche(false)), noms = new Set(V.map(v => fichier(v.commune))); mkdirSync(DOSSIER, { recursive: true })
  for (const f of readdirSync(DOSSIER)) if (f.endsWith('.html') && !noms.has(f)) rmSync(new URL(f, DOSSIER))
  for (const v of V) { writeFileSync(new URL(fichier(v.commune), DOSSIER), page(v, V)); for (const d of v.departs) console.log(v.commune, d.repere.nom, d.repere.minutes, d.poles.map(p => `${p.nom} ${p.minutes}`).join(', ')) }
  writeFileSync(ACCUEIL, poser(readFileSync(ACCUEIL, 'utf8'), V)); writeFileSync(PLAN, plan(V))
}

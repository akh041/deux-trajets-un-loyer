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
export const VILLES = ['92048', '93048', '78646', '92050', '93070', '94046', '91377', '95018', '78586', '77337']
/** Dix grands lieux de travail : la gare qu'on y prend, ou l'école au milieu du plateau de Saclay. */
export const POLES = [['La Défense', 48.8922, 2.23704], ['Opéra Saint-Lazare', 48.875, 2.32865], ['Gare de Lyon', 48.84589, 2.37366], ['Montparnasse', 48.84392, 2.32439], ['Issy, Val de Seine', 48.82968, 2.2631], ['La Plaine Saint-Denis', 48.91808, 2.36246],
  ['Plateau de Saclay', 48.71279, 2.21075], ['Vélizy', 48.78491, 2.21999], ['Orly, Pont de Rungis', 48.74835, 2.37321], ['Aéroport de Roissy', 49.00979, 2.56141]].map(([nom, la, lo]) => ({ nom, la, lo }))
export const TAILLES = [[30, '1 pièce'], [45, '2 pièces'], [65, '3 pièces']], HEURE = 32400, ECART = 10 // minutes gagnées depuis un autre quartier de la ville, pour qu'il soit cité
const DEPARTEMENTS = { 75: 'À Paris', 77: 'En Seine-et-Marne', 78: 'Dans les Yvelines', 91: 'Dans l’Essonne', 92: 'Dans les Hauts-de-Seine', 93: 'En Seine-Saint-Denis', 94: 'Dans le Val-de-Marne', 95: 'Dans le Val-d’Oise' }
const SENS = ['à l’est', 'au nord-est', 'au nord', 'au nord-ouest', 'à l’ouest', 'au sud-ouest', 'au sud', 'au sud-est'], NOTRE_DAME = [48.853, 2.3488]
const PHOTOS = liste(), dizaine = v => Math.round(v / 10) * 10, nommer = c => c.nom.replace(/ Arrondissement$/, '')
export const fichier = nom => `${simple(nom).replace(/[^a-z0-9]+/g, '-')}.html`
/** « Dans les Hauts-de-Seine, à 9 km du centre de Paris, au sud-ouest. » */
export function situer(code, la, lo) {
  const x = (lo - NOTRE_DAME[1]) * 73.2, y = (la - NOTRE_DAME[0]) * 111.2
  return `${DEPARTEMENTS[code.slice(0, 2)]}, à ${Math.round(Math.hypot(x, y))}\u00a0km du centre de Paris, ${SENS[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8]}.`
}

/** Ce que disent les pages des communes `codes`. Le quartier de départ est celui d'où la somme des dix durées est la plus courte, parmi ceux où l'on loue. */
export async function calculer(R, codes = VILLES) {
  const { lieux } = R, D = []; for (const q of POLES) D.push(await R.trajets(q, HEURE))
  const autour = lireAlentours(publie('alentours.bin.gz')), voisins = lireQuotidien(publie('quotidien.bin.gz')), loyers = TAILLES.map(([s]) => R.loyers(s)), gares = new Map()
  for (const g of R.gares()) { const c = R.commune(g); if (c === null) continue; const { code } = lieux.communes[c]; gares.set(code, [...gares.get(code) ?? [], g]) }
  return Promise.all(codes.map(async code => {
    const somme = i => D.reduce((s, d) => s + d[i], 0), I = [...lieux.commune.keys()].filter(i => lieux.communes[lieux.commune[i]].code === code && lieux.locataires[i] >= LOCATAIRES_MIN), i = I.reduce((m, j) => somme(j) < somme(m) ? j : m)
    const c = lieux.commune[i], commune = nommer(lieux.communes[c]), { postal } = lieux.communes[c], chez = R.lieu(i), lignes = new Map(); for (const g of gares.get(code) ?? []) for (const [ligne, type] of g.lignes) if (ligne !== 'TER') lignes.set(`${type}${ligne}`, { ligne, type })
    const T = []; for (const [k, q] of POLES.entries()) { const j = I.reduce((m, n) => D[k][n] < D[k][m] ? n : m), mieux = D[k][i] - D[k][j] >= ECART && { minutes: D[k][j], gare: R.repere(R.lieu(j)).nom }; T.push({ ...q, minutes: D[k][i], trajet: await R.itineraire(q, HEURE, chez), mieux: mieux && mieux.gare !== R.repere(chez).nom ? mieux : null }) }
    return { code, i, commune, postal, fiche: PHOTOS[code], ou: situer(code, lieux.la[i], lieux.lo[i]), repere: R.repere(chez), lignes: [...lignes.values()].sort((a, b) => b.type - a.type || a.ligne.localeCompare(b.ligne, 'fr', { numeric: true })),
      loyers: TAILLES.map(([surface, pieces], k) => ({ surface, pieces, loyer: loyers[k].mois[i], ...fourchette(loyers[k].detail[c].loi) })), poles: T.sort((p, q) => p.minutes - q.minutes),
      choix: choix(loyers[1].detail[c].reloues(Infinity), { surface: 45, location: 'tous', budget: Infinity, commune }), voisins: voisins(i) ?? { tables: 0, proches: {} }, autour: autour(i), la: lieux.la[i], lo: lieux.lo[i] }
  }))
}

const pastille = x => `<span class="ligne${x.type === 1 ? ' rond' : ''}" style="background:${couleur(x)};color:${encre(couleur(x))}">${sur(x.ligne)}</span>`
/** « RER C, Train N, Tram T2 » : chaque genre une seule fois, suivi de ses lignes. */
function desservie(L) {
  const G = new Map(); for (const x of L) G.set(mode(x), [...G.get(mode(x)) ?? [], x])
  return G.size ? `<p class="desserte">${[...G].map(([m, l]) => `<span class="bloc">${m} ${l.map(pastille).join('')}</span>`).join(' ')}</p>` : ''
}
const credit = f => `<p class="credit"><a href="${sur(f.page)}" title="${sur(f.licence === 'Public domain' ? 'domaine public' : f.licence)}">Photo ${sur(f.auteur)}</a></p>`
const figure = (f, code, nom, k) => `<figure><img src="photos/${code}-m.webp" srcset="photos/${code}-m.webp 600w, photos/${code}.webp 1200w" sizes="100vw" width="600" height="400" alt="${k ? '' : sur(nom)}" ${k ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async">${credit(f)}</figure>`
const bras = (t, max) => `<span class="bras" aria-hidden="true"><span style="width:${(100 * t.minutes / max).toFixed(1)}%">${morceaux(t).map(x => `<i${x.ligne ? '' : ' class="w"'} style="flex-grow:${x.m.toFixed(1)}${x.ligne ? `;background:${couleur(x)}` : ''}"></i>`).join('')}</span></span>`
const ville = v => `<li><a href="habiter/${fichier(v.commune)}"><img src="photos/${v.code}-m.webp" width="600" height="400" alt="" loading="lazy" decoding="async"><b class="nom">${sur(v.commune)}</b> ${euros(v.loyers[1].loyer)} les 45\u00a0m²</a>${credit(v.fiche)}</li>`

/** La page de la ville `v` ; `V` : toutes celles qui ont la leur, dont les trois plus proches sont citées. */
export function page(v, V) {
  const { code, commune: nom, fiche, poles, loyers } = v, F = [fiche, ...fiche.autres ?? []], max = echelle(poles.map(p => p.minutes)), deux = loyers[1], adresse = `${SITE}habiter/${fichier(nom)}`, cite = [...poles].filter(p => p.minutes < 60).slice(0, 2)
  const quoi = `Habiter ${a_(nom)}`, resume = `${a_(nom).replace(/^à/, 'À').replace(/^au/, 'Au')}, un 2 pièces de 45 m² se loue environ ${euros(deux.loyer)} par mois. ${cite.map(p => `${p.nom} : ${duree(p.minutes)}`).join('. ')}.`.replace(/\u00a0/g, ' ')
  const pres = V.filter(x => x !== v).sort((p, q) => Math.hypot(p.la - v.la, (p.lo - v.lo) * .66) - Math.hypot(q.la - v.la, (q.lo - v.lo) * .66)).slice(0, 3), R = reperes(v.voisins, v.autour), r = v.repere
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
  <div class="grande"><div class="bande">${F.map((f, k) => figure(f, k ? `${code}-${k + 1}` : code, nom, k)).join('\n    ')}</div>
    <a class="retour marque" href="./">Deux trajets, un loyer</a></div>
  <article class="corps">
    <h1 class="nom">${sur(nom)}</h1>
    <section class="essentiel">
      <p class="situation">${v.ou}</p>
      ${desservie(v.lignes)}
      <h2>Loyers estimés, charges comprises</h2>
      <ul class="tarifs">${loyers.map(l => `<li>${l.pieces}, <br>${l.surface}\u00a0m² <b>${euros(l.loyer)}</b> de ${euros(dizaine(l.bas)).replace('\u00a0€', '')} <br>à\u00a0${euros(dizaine(l.haut))}</li>`).join('')}</ul>${parisien(nom, 45) ? '\n      <p class="prudence">À Paris, ces loyers sont peut-être trop bas.</p>' : ''}
      <a class="second" href="${sur(bienici([{ commune: nom, postal: v.postal }], { surface: 45 }))}" target="_blank" rel="noopener noreferrer">Voir les annonces sur Bien’ici</a>
    </section>
    <form class="poles" data-i="${v.i}" data-nom="${sur(nom)}" data-loyers="${loyers.map(l => l.loyer).join()}">
      <fieldset><legend>${sur(de_(nom).replace(/^d/, 'D'))} à votre travail</legend>
      <p class="depart">Pour arriver à 9\u00a0h un mardi, depuis un quartier à ${duree(Math.max(1, r.minutes))} à pied de ${r.lignes.length ? 'la station' : 'l’arrêt'} ${sur(r.nom)}.</p>
      ${poles.map(p => `<label><input type="checkbox" value="${p.la},${p.lo}" data-nom="${sur(p.nom)}" data-minutes="${p.minutes}"><span>${sur(p.nom)}</span> <b>${duree(p.minutes)}</b> ${bras(p.trajet, max)}${p.mieux ? `<small>${duree(p.mieux.minutes)} depuis ${p.mieux.gare === nom ? `la gare ${sur(de_(nom))}` : sur(p.mieux.gare)}</small>` : ''}</label>`).join('\n      ')}
      </fieldset>
      <a class="bouton" href="./"><span>Chercher avec vos adresses</span></a>
    </form>
    ${R.length ? `<section class="autour"><h2>${titre(v.voisins.tables)}</h2><ol>${R.map(({ nom, m }) => `<li style="--m:${m}"><span><b>${duree(m)}</b> ${sur(nom)}</span></li>`).join('')}</ol></section>` : ''}
    <section class="choix"><h2>${v.choix[0]}</h2><p>${v.choix[1]}</p>${encadree(code) ? '<p>La loi limite le loyer ici. <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F1314">Vérifiez avant de signer</a>.</p>' : ''}</section>
  </article>
  <nav class="pres" aria-labelledby="pres"><h2 id="pres">Pas loin</h2><ul>${pres.map(ville).join('')}</ul></nav>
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
  for (const v of V) { writeFileSync(new URL(fichier(v.commune), DOSSIER), page(v, V)); console.log(v.commune, v.repere.nom, v.loyers.map(l => l.loyer).join('/'), v.poles.map(p => `${p.nom} ${p.minutes}`).join(', ')) }
  writeFileSync(ACCUEIL, poser(readFileSync(ACCUEIL, 'utf8'), V)); writeFileSync(PLAN, plan(V))
}

// Écrit une vraie page par ville, lisible sans script et par les moteurs de recherche : photos, loyers, durées vers dix grands lieux de travail, environs. Écrit aussi leurs liens dans l'accueil et le plan du site. node outils/pages-villes.mjs, à relancer quand les données changent.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SITE } from './apercus.mjs'
import { liste } from './credits.mjs'
import { ACCUEIL, euros, sur } from './exemple.mjs'
import { publie, recherche } from './publie.mjs'
import { simple } from '../public/src/adresse.mjs'
import { lireAlentours } from '../public/src/alentours.mjs'
import { atouts } from '../public/src/atouts.mjs'
import { versDegres } from '../public/src/lieux.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'
import { fourchette, parisien } from '../public/src/compromis.mjs'
import { choix, encadree, encre, mode } from '../public/src/lieu.mjs'
import { a_, de_, lettres } from '../public/src/mots.mjs'
import { bienici } from '../public/src/offres.mjs'
import { lireQuotidien, reperes, titre } from '../public/src/quotidien.mjs'
import { REPERES, gagne } from '../public/src/page-ville.mjs'
import { MAISON, couleur, duree, echelle, morceaux } from '../public/src/trace.mjs'
import { PLEINE } from '../public/src/photos.mjs'

export const PUBLIC = new URL('../public/', import.meta.url), DOSSIER = new URL('habiter/', PUBLIC), PLAN = new URL('sitemap.xml', PUBLIC)
/** Les villes, dans l'ordre de l'accueil, et leurs photos à montrer, la plus belle d'abord : rang (1 : celle de la liste) et ce qu'on y voit, d'après sa page sur Commons ; rien si elle ne le dit pas. */
export const PAGES = new Map(Object.entries({
  '92048 Meudon': ['1 Avenue Jacqueminot', '3 Étang de Villebon', '4 Allée des Tilleuls'],
  '93048 Montreuil': ['2 Rue du Capitaine-Dreyfus', '1 Nouveau Théâtre de Montreuil'],
  '78646 Versailles': ['2 Passage des Deux-Portes', '3 Temple de l’Amour', '1 Rue Royale'],
  '92050 Nanterre': ['1 Les Terrasses', '2 Place Voltaire', '4 La Seine'],
  '93070 Saint-Ouen': ['1 Marché Paul-Bert', '3 Cours des Lavandières', '4 Place du Général-de-Gaulle'],
  '94046 Maisons-Alfort': ['1 Île de Charentonneau', '3 Jardin des Arcades', '2 Parc du Moulin-Brûlé', '4 La Marne au petit matin'],
  '91377 Massy': ['1 Bassin des Goachères', '4 Rue Gabriel-Péri', '3 La Bièvre', '2 Parc de la Tuilerie'],
  '95018 Argenteuil': ['2 Square du Chevalier-de-Saint-Georges', '3 Place Georges-Braque', '1 Avenue Legrand'],
  '78586 Sartrouville': ['1 Avenue Roger-Salengro', '3 Avenue Jean-Jaurès', '2 Quai du Pecq'],
  '77337 Noisiel': ['1 Ancienne chocolaterie Menier', '2 Grande allée du Bois', '3 Allée Roland-Barthes', '4 Place Émile-Menier'],
  '75110 Paris 10e Arrondissement': ['1 Canal Saint-Martin', '3 Boulevard de Magenta', '2 Passerelle des Douanes'],
  '75112 Paris 12e Arrondissement': ['1 Rue Crémieux', '2 Square Trousseau', '3 Fontaine du Château-d’Eau'],
  '78172 Conflans-Sainte-Honorine': ['1 La Seine vers la passerelle Saint-Nicolas', '3 Serre du parc du Prieuré', '2'],
  '78640 Vélizy-Villacoublay': ['1 Église Saint-Denis', '2 Forêt de Meudon', '3 Avenue du Général-de-Gaulle'],
  '78686 Viroflay': ['3 Impasse de la Marquette', '2 Place du Général-de-Gaulle', '1 Place de la Bataille-de-Stalingrad'],
  '91027 Athis-Mons': ['1 Hôtel de ville', '2 Devant la gare', '3 L’Orge'],
  '91286 Grigny': ['1 Gare de Grigny-Centre', '2 Étang de la Place Verte', '3 La Grande Borne'],
  '91471 Orsay': ['1 Lac du Mail', '2 Carrières de la Troche', '3 L’Yvette'],
  '91687 Viry-Châtillon': ['1 Hôtel de ville', '2 Avenue des Érables', '3 Lac de Viry-Châtillon'],
  '92007 Bagneux': ['1 Maison de Richelieu', '2 Avenue Albert-Petit', '3 Avenue Louis-Pasteur'],
  '92072 Sèvres': ['2 Parc de Brimborion', '1 Passerelle des Soupirais', '3 Halles de l’Espace Loisirs', '4 Grande Rue'],
  '92073 Suresnes': ['2 Village anglais', '1 Square des Bels-Ébats', '3 Quais de Suresnes', '4 Parc des Landes'],
  '93001 Aubervilliers': ['1 Centre commercial Le Millénaire', '3 Avenue des Ponceaux', '2 Boulevard Anatole-France'],
  '93008 Bobigny': ['2 Canal de l’Ourcq', '1 Dalle du Chemin-Vert', '4 Rue Anne-Frank', '3 Rue de la Purée'],
  '93010 Bondy': ['1 Canal de l’Ourcq', '2 Square François-Mitterrand', '3 Parc de la Mare-à-Veuve'],
  '93029 Drancy': ['3 Rue René-Deschamp', '1 Rue Henri-Rouanet', '2 Avenue François-Marceau'],
  '93031 Épinay-sur-Seine': ['1 Promenade d’Épinay', '2 Allée Aimé-Césaire', '3 Place François-Mitterrand', '4 Allée Verte'],
  '93051 Noisy-le-Grand': ['2 La Marne', '3 Arènes de Picasso', '1 Nouveau centre-ville'],
  '93053 Noisy-le-Sec': ['1 Canal de l’Ourcq', '3 La Galerie, centre d’art contemporain', '2 Rue de Merlan'],
  '93066 Saint-Denis': ['1 Canal Saint-Denis', '3 Marché de Saint-Denis', '2 Rue Gabriel-Péri'],
  '94003 Arcueil': ['1 Église Saint-Denys', '2 La Bièvre', '3 Rue de Reims', '4 Avenue Laplace'],
  '94022 Choisy-le-Roi': ['1 Parc interdépartemental des sports', '2 Parc interdépartemental des sports', '3 Allée des Flandres'],
  '94076 Villejuif': ['2 Parc des Hautes-Bruyères', '1 Coulée verte Bièvre-Lilas', '3 Rue Sacco-et-Vanzetti'],
  '94081 Vitry-sur-Seine': ['1 Pont du Port-à-l’Anglais', '2 Musée d’art contemporain', '3 Habitations Désiré-Granet'],
  '95219 Ermont': ['1 Boulevard Pasteur', '3 Parc de l’Audience', '2 Rue de Stalingrad'],
}).map(([k, L]) => [k.slice(0, 5), L.map(l => ({ rang: +l[0], quoi: l.slice(2) }))])), VILLES = [...PAGES.keys()]
/** Dix grands lieux de travail : la gare qu'on y prend, ou l'école au milieu du plateau de Saclay. */
export const POLES = [['La Défense', 48.8922, 2.23704], ['Opéra Saint-Lazare', 48.875, 2.32865], ['Gare de Lyon', 48.84589, 2.37366], ['Montparnasse', 48.84392, 2.32439], ['Issy, Val de Seine', 48.82968, 2.2631], ['La Plaine Saint-Denis', 48.91808, 2.36246],
  ['Plateau de Saclay', 48.71279, 2.21075], ['Vélizy', 48.78491, 2.21999], ['Pont de Rungis, Orly', 48.74835, 2.37321], ['Aéroport de Roissy', 49.00979, 2.56141]].map(([nom, la, lo]) => ({ nom, la, lo }))
/** Les lignes annoncées qui changeront les durées d'une ville, et qui l'a dit : à relire quand elles ouvrent. */
const METRO18 = { ligne: '18', teinte: '#00a88f', quand: 'd’ici fin mars 2027', dit: 'décembre 2026', source: 'https://www.economiematin.fr/ligne-18-grand-paris-express-massy-saclay-report-premier-trimestre-2027' }
const METRO15 = { ligne: '15', teinte: '#b90845', vers: 'Issy et Noisy-Champs', quand: 'à l’automne 2027', dit: 'juin 2026', source: 'https://www.batiweb.com/actualites/urbanisme/grand-paris-express-un-retard-annonce-sur-l-ouverture-de-la-ligne-15-sud-48997' }
export const A_VENIR = { 91377: { ...METRO18, vers: 'le plateau de Saclay' }, 91471: { ...METRO18, vers: 'Massy' }, 92007: METRO15, 93051: { ...METRO15, vers: 'Créteil et Issy' }, 94003: METRO15, 94046: METRO15, 94076: METRO15, 94081: METRO15 }
export const TAILLES = [[30, '1 pièce'], [45, '2 pièces'], [65, '3 pièces']], HEURE = 32400, ECART = 10, PRES = 5 // minutes gagnées depuis un autre quartier de la ville, ou plus près de la même station, pour qu'on le dise
export const PART = .08, DEPARTS = 5, A_PIED = 10 // un quartier compte s'il loge 8 % des locataires de la ville (à Saint-Denis, aucun : les plus grands) ; cinq au plus ; on y part de moins de dix minutes de sa gare
const DEPARTEMENTS = { 75: 'À Paris', 77: 'En Seine-et-Marne', 78: 'Dans les Yvelines', 91: 'Dans l’Essonne', 92: 'Dans les Hauts-de-Seine', 93: 'En Seine-Saint-Denis', 94: 'Dans le Val-de-Marne', 95: 'Dans le Val-d’Oise' }
const SENS = ['à l’est', 'au nord-est', 'au nord', 'au nord-ouest', 'à l’ouest', 'au sud-ouest', 'au sud', 'au sud-est'], NOTRE_DAME = [48.853, 2.3488]
const PHOTOS = liste(), dizaine = v => Math.round(v / 10) * 10, nommer = c => c.nom.replace(/ Arrondissement$/, '')
export const fichier = nom => `${simple(nom).replace(/[^a-z0-9]+/g, '-')}.html`
/** Kilomètres à l'est et au nord de Notre-Dame. */
const ecart = (la, lo) => [(lo - NOTRE_DAME[1]) * 73.2, (la - NOTRE_DAME[0]) * 111.2]
/** « Dans les Hauts-de-Seine, à 9 km du centre de Paris, au sud-ouest. » */
export function situer(code, la, lo) {
  const [x, y] = ecart(la, lo)
  return `${DEPARTEMENTS[code.slice(0, 2)]}, à ${Math.round(Math.hypot(x, y))}\u00a0km ${code.startsWith('75') ? 'de Notre-Dame' : 'du centre de Paris'}, ${SENS[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8]}.`
}

/** Deux gares voisines (Saint-Denis - Porte de Paris et Pierre de Geyter) : leurs repères s'écartent jusqu'à se lire tous les deux. */
function ecarter(P) {
  for (let n = 0; n < 50; n++) for (const [k, p] of P.entries()) for (const q of P.slice(0, k)) { const x = p[0] - q[0], y = p[1] - q[1], d = Math.hypot(x, y) || 1, e = (44 - d) / 2; if (e > 0) { p[0] += x / d * e; p[1] += y / d * e; q[0] -= x / d * e; q[1] -= y / d * e } }
  return P.map(p => p.map(Math.round))
}
/** Le dessin de la petite carte : 520 sur 380. */
export const L_CARTE = 520, H_CARTE = 380
const BORD = 300, DEMI = 22 // mètres laissés autour des carrés, et la moitié d'un repère
/** Ce que montre la carte d'une ville, d'après ses seuls carrés `I` : le fond (outils/fonds.mjs) est dessiné d'avance, un nouvel horaire ne doit pas la déplacer. Le milieu en mètres de la grille, et `z`, unités du dessin par mètre. */
export function cadrer({ est, nord }, I) {
  const bouts = T => { const V = I.map(i => T[i]); return [Math.min(...V) - BORD, Math.max(...V) + BORD] }, [x0, x1] = bouts(est), [y0, y1] = bouts(nord)
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(L_CARTE / (x1 - x0), H_CARTE / (y1 - y0)) }
}
/** La ville vue de haut : ses carrés de 200 m où l'on loue (`I`), plus foncés là où l'on loue le plus, et les points `P` ({ la, lo }). */
function dessiner(lieux, I, P) {
  const { est, nord, la, lo, locataires } = lieux, metres = p => { // des degrés aux mètres de la grille, depuis le carré le plus proche
    const j = I.reduce((m, i) => Math.hypot(la[i] - p.la, (lo[i] - p.lo) * .66) < Math.hypot(la[m] - p.la, (lo[m] - p.lo) * .66) ? i : m), [y, x] = versDegres(est[j], nord[j]), [ye, xe] = versDegres(est[j] + 100, nord[j]), [yn, xn] = versDegres(est[j], nord[j] + 100)
    const a = xe - x, b = xn - x, c = ye - y, d = yn - y, D = a * d - b * c, u = p.lo - x, v = p.la - y; return [est[j] + 100 * (d * u - b * v) / D, nord[j] + 100 * (a * v - c * u) / D]
  }
  const cadre = cadrer(lieux, I), { x, y, z } = cadre, poser = (e, n) => [(e - x) * z + L_CARTE / 2, (y - n) * z + H_CARTE / 2], cote = (200 * z - 1).toFixed(1), dedans = (v, max) => Math.min(max - DEMI, Math.max(DEMI, v))
  const seuils = [...I].map(i => locataires[i]).sort((a, b) => a - b), ton = n => n >= seuils[Math.floor(seuils.length * .8)] ? 2 : n >= seuils[Math.floor(seuils.length * .45)] ? 1 : 0
  return { cadre, l: L_CARTE, h: H_CARTE, cote, carres: [0, 1, 2].map(k => I.filter(i => ton(locataires[i]) === k).map(i => `M${poser(est[i] - 100, nord[i] + 100).map(v => v.toFixed(1)).join(' ')}h${cote}v${cote}h-${cote}z`).join('')), points: ecarter(P.map(p => poser(...metres(p)))).map(([a, b]) => [dedans(a, L_CARTE), dedans(b, H_CARTE)]) }
}

/** À Paris, les loyers d'une même ville changent d'une zone à l'autre : chacun, du plus haut au plus bas, avec la station autour de laquelle il compte le plus de locataires, parmi celles où il est le plus courant. `mois` : le loyer de chaque lieu. */
function zones(R, I, mois) {
  const G = new Map(); for (const i of I) { const g = R.repere(R.lieu(i)); if (!g || g.minutes > A_PIED) continue; const Z = G.get(g.nom) ?? new Map(); Z.set(mois[i], (Z.get(mois[i]) ?? 0) + R.lieux.locataires[i]); G.set(g.nom, Z) }
  return [...new Set(I.map(i => mois[i]))].sort((a, b) => b - a).flatMap(loyer => { const [m] = [...G].filter(([, Z]) => Math.max(...Z.values()) === Z.get(loyer)).sort((a, b) => b[1].get(loyer) - a[1].get(loyer)); return m ? [{ loyer, gare: m[0] }] : [] })
}

/** Ce que disent les pages des communes `codes`. Un départ par gare de la ville autour de laquelle on loue, celle d'où les dix trajets sont les plus courts d'abord ; on y part du carré de 200 m qui loge le plus de locataires. */
export async function calculer(R, codes = VILLES) {
  const { lieux } = R, D = []; for (const q of POLES) D.push(await R.trajets(q, HEURE))
  const autour = lireAlentours(publie('alentours.bin.gz')), voisins = lireQuotidien(publie('quotidien.bin.gz')), loyers = TAILLES.map(([s]) => R.loyers(s)), gares = new Map(), ville = new Map(codes.map(code => [code, [...lieux.commune.keys()].filter(i => lieux.communes[lieux.commune[i]].code === code && lieux.locataires[i] >= LOCATAIRES_MIN)]))
  for (const g of R.gares()) { const c = R.commune(g), ici = c === null ? null : lieux.communes[c].code; for (const code of codes) if (code === ici || g.nom.startsWith(`${lieux.communes.find(c => c.code === code).nom} - `) && ville.get(code).some(i => Math.hypot(lieux.la[i] - g.la, (lieux.lo[i] - g.lo) * .66) < .009)) gares.set(code, [...gares.get(code) ?? [], g]) } // Maisons-Alfort - Alfortville est bâtie juste de l’autre côté ; Sèvres - Babylone, loin de Sèvres
  return Promise.all(codes.map(async code => {
    const I = ville.get(code), siennes = new Set((gares.get(code) ?? []).map(g => g.nom)), total = I.reduce((s, i) => s + lieux.locataires[i], 0), Q = new Map()
    for (const i of I) { const r = R.repere(R.lieu(i)); if (!siennes.has(r?.nom)) continue; const q = Q.get(r.nom) ?? { n: 0, i: null }; q.n += lieux.locataires[i]; if (r.minutes <= A_PIED && (q.i === null || lieux.locataires[i] > lieux.locataires[q.i])) q.i = i; Q.set(r.nom, q) }
    const grands = [...Q.values()].filter(q => q.i !== null).sort((a, b) => b.n - a.n).slice(0, DEPARTS), places = grands.filter(q => q.n >= PART * total || grands[0].n < PART * total).map(q => q.i), total10 = n => D.reduce((s, d) => s + d[n], 0); places.sort((a, b) => total10(a) - total10(b)); const i = places[0]
    const c = lieux.commune[i], commune = nommer(lieux.communes[c]), { postal } = lieux.communes[c], lignes = new Map(), centre = L => I.reduce((s, j) => s + L[j] * lieux.locataires[j], 0) / total, la = centre(lieux.la), lo = centre(lieux.lo); for (const g of gares.get(code) ?? []) for (const [ligne, type] of g.lignes) if (ligne !== 'TER') lignes.set(`${type}${ligne}`, { ligne, type })
    const departs = [], appeler = nom => lieux.communes.some(c => c.nom === nom && c.code !== code) ? `Gare ${de_(nom)}` : nom // « Montreuil » est aussi une gare de Versailles
    for (const j of places) {
      const poles = []; for (const [k, q] of POLES.entries()) { const m = places.reduce((m, n) => D[k][n] < D[k][m] ? n : m); poles.push({ ...q, minutes: D[k][j], trajet: await R.itineraire(q, HEURE, R.lieu(j)), mieux: D[k][j] - D[k][m] >= ECART ? { minutes: D[k][m], gare: appeler(R.repere(R.lieu(m)).nom) } : null }) }
      // un quartier plus près de la même station, et celui des trois trajets de la fiche où il fait gagner le plus
      const r = R.repere(R.lieu(j)), v = I.reduce((m, n) => { const q = R.repere(R.lieu(n)); return q?.nom === r.nom && q.minutes < m.pied ? { i: n, pied: q.minutes } : m }, { i: j, pied: r.minutes }), pres = REPERES.map(nom => { const d = D[POLES.findIndex(q => q.nom === nom)]; return { ...v, nom, minutes: d[v.i], gain: d[j] - d[v.i] } }).reduce((m, x) => x.gain > m.gain ? x : m)
      const k = lieux.commune[j]; departs.push({ i: j, pres: pres.gain >= PRES ? pres : null, loyers: TAILLES.map(([surface, pieces], t) => ({ surface, pieces, loyer: loyers[t].mois[j], ...fourchette(loyers[t].detail[k].loi) })), repere: { ...R.repere(R.lieu(j)), nom: appeler(R.repere(R.lieu(j)).nom) }, point: gares.get(code).find(g => g.nom === R.repere(R.lieu(j)).nom), poles: poles.sort((p, q) => p.minutes - q.minutes), voisins: voisins(j) ?? { tables: 0, proches: {} }, autour: autour(j) })
    }
    return { code, commune, postal, photos: PAGES.get(code).map(({ rang: n, quoi }) => ({ fichier: n > 1 ? `${code}-${n}` : code, quoi, ...n > 1 ? PHOTOS[code].autres[n - 2] : PHOTOS[code] })), ou: situer(code, la, lo), departs, carres: I.map(i => [lieux.la[i], lieux.lo[i]]), dessin: dessiner(lieux, I, departs.map(d => d.point)), lignes: [...lignes.values()].sort((a, b) => b.type - a.type || a.ligne.localeCompare(b.ligne, 'fr', { numeric: true })),
      zones: code.startsWith('75') ? zones(R, I, loyers[1].mois) : [],
      loyers: departs[0].loyers, // à Paris, ils changent d'un quartier à l'autre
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
const figure = (f, nom, k) => `<figure><img src="photos/${f.fichier}-m.webp" srcset="photos/${f.fichier}-m.webp 600w, photos/${f.fichier}.webp 1200w${f.grand ? `, photos/${f.fichier}-g.webp ${f.grand}w` : ''}" sizes="${PLEINE}" width="600" height="400" alt="${sur(f.quoi ? `${f.quoi}, ${nom}` : nom)}" ${k ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async">${credit(f, f.quoi)}</figure>`
const bras = (t, max) => `<span class="bras" aria-hidden="true"><span style="width:${(100 * t.minutes / max).toFixed(1)}%">${morceaux(t).map(x => `<i${x.ligne ? '' : ' class="w"'} style="flex-grow:${x.m.toFixed(1)}${x.ligne ? `;background:${couleur(x)}` : ''}"></i>`).join('')}</span></span>`
const ville = v => `<li><a href="habiter/${fichier(v.commune)}"><img src="photos/${v.photos[0].fichier}-m.webp" width="600" height="400" alt="" loading="lazy" decoding="async"><b class="nom">${sur(v.commune)}</b> ${euros(v.loyers[1].loyer)} les 45\u00a0m²</a>${credit(v.photos[0])}</li>`

const gare = (nom, commune) => nom === commune ? `la gare ${sur(de_(nom))}` : sur(nom)
const station = nom => nom.startsWith('Gare ') ? `de la gare ${sur(nom.slice(5))}` : `de la station ${sur(nom)}`
/** Les quartiers d'où l'on part : où ils sont, deux choses à deux pas, et leurs durées vers trois lieux de travail ; la page y met ceux que l'on coche. */
function quartiers({ commune, departs, dessin: { l, h, carres, points }, code }) {
  const un = departs.length < 2, loin = A_VENIR[code], temps = departs.map(d => REPERES.map(nom => d.poles.find(p => p.nom === nom).minutes))
  const ligne = (d, k) => `<div class="gare"><label>${un ? '' : `<input type="radio" name="gare" value="${k}"${k ? '' : ' checked'}>`}<i aria-hidden="true">${k + 1}</i><b>${sur(d.repere.nom)}</b> <small><span>À ${duree(Math.max(1, d.repere.minutes))} de la station</span> ${atouts(d.autour, d.voisins, 0, Infinity, 2).map(a => `<span>${sur(a[1])}</span>`).join(' ')}</small> <span class="temps">${REPERES.map((nom, j) => `<span${gagne(temps.map(t => t[j]), k) ? ' class="mieux"' : ''}><b>${duree(temps[k][j])}</b> ${sur(nom)}</span>`).join(' ')}</span></label>${un ? '' : ` <a href="habiter/${fichier(commune)}#travail">Ses dix trajets</a>`}</div>`
  return `<section class="quartiers"><h2>Où habiter ${sur(a_(commune))}</h2>
      <div class="plan"><img src="fonds/${code}.webp" width="${2 * l}" height="${2 * h}" alt="" loading="lazy" decoding="async"><svg viewBox="0 0 ${l} ${h}" aria-hidden="true">${carres.map((d, k) => d && `<path class="t${k}" d="${d}"/>`).join('')}${points.map(([x, y], k) => `<g class="p${k}" data-gare="${k}"><circle cx="${x}" cy="${y}" r="19"/><text x="${x}" y="${y + 8}">${k + 1}</text></g>`).reverse().join('')}</svg></div>
      <p class="tonalite"><span class="tons" aria-hidden="true"><i></i><i></i><i></i></span>Plus c’est foncé, plus on y loue. <span class="source">Fond de carte\u00a0: IGN</span></p>
      <div class="gares"${un ? '' : ` role="radiogroup" aria-label="Quartier de départ"`}>${departs.map(ligne).join('')}</div>${loin ? `
      <p class="venir">Le métro <span class="ligne rond" style="background:${loin.teinte};color:${encre(loin.teinte)}">${loin.ligne}</span> vers ${loin.vers} doit ouvrir <a href="${loin.source}">${loin.quand}</a>, selon une annonce de ${loin.dit}. Ces durées ne le comptent pas.</p>` : ''}
    </section>`
}
/** L'autre quartier d'où la plupart des trajets sont plus courts : dit une fois, au lieu d'être répété sous chaque durée. */
function ailleurs(d) { const N = new Map(); for (const { mieux } of d.poles) if (mieux) N.set(mieux.gare, (N.get(mieux.gare) ?? 0) + 1); const [gare, n] = [...N].sort((a, b) => b[1] - a[1])[0] ?? []; return n > 3 ? { gare, n } : null }
/** Les lignes d'un trajet, dans l'ordre. */
const prises = t => morceaux(t).filter(x => x.ligne).filter((x, k, L) => x.ligne !== L[k - 1]?.ligne || x.type !== L[k - 1].type).map(pastille).join('')
/** Les dix durées depuis un quartier, chacune à cocher. */
const depart = (d, k, commune, max) => { const mieux = ailleurs(d); return `<div class="depuis d${k}" data-i="${d.i}">
      <p class="depart">Pour arriver à 9\u00a0h un mardi, depuis un quartier à ${duree(Math.max(1, d.repere.minutes))} à pied ${station(d.repere.nom)}.${d.pres ? ` Plus près, à ${duree(Math.max(1, d.pres.pied))} à pied, ${sur(d.pres.nom)} n’est plus qu’à ${duree(d.pres.minutes)}.` : ''}${mieux ? ` Depuis ${gare(mieux.gare, commune)}, au moins ${ECART}\u00a0min de moins pour ${mieux.n < POLES.length ? `${mieux.n}\u00a0destinations sur ${POLES.length}` : 'toutes ces destinations'}.` : ''}</p>
      ${d.poles.map(p => `<label><input type="checkbox" value="${p.la},${p.lo}" data-nom="${sur(p.nom)}" data-minutes="${p.minutes}"><span>${sur(p.nom)}</span> <b>${duree(p.minutes)}</b> ${bras(p.trajet, max)}<small>${prises(p.trajet)}${p.mieux && p.mieux.gare !== mieux?.gare ? ` <span>${duree(p.mieux.minutes)} depuis ${gare(p.mieux.gare, commune)}</span>` : ''}</small></label>`).join('\n      ')}
      </div>` }
function environs(d, k) { const L = reperes(d.voisins, d.autour); return L.length ? `<section class="autour depuis d${k}"><h2>${titre(d.voisins.tables)}</h2><p class="depart">Près ${station(d.repere.nom)}</p><ol>${L.map(({ nom, m }) => `<li style="--m:${m}"><span><b>${duree(m)}</b> ${sur(nom)}</span></li>`).join('')}</ol></section>` : '' }

const tarifs = L => `<ul class="tarifs">${L.map(l => `<li>${l.pieces}, <br>${l.surface}\u00a0m² <b>${euros(l.loyer)}</b> de ${euros(dizaine(l.bas)).replace('\u00a0€', '')} <br>à\u00a0${euros(dizaine(l.haut))}</li>`).join('')}</ul>`

/** La page de la ville `v` ; `V` : toutes celles qui ont la leur, dont les trois plus proches sont citées. */
export function page(v, V) {
  const { code, commune: nom, photos, departs, loyers } = v, { poles } = departs[0], max = echelle(departs.flatMap(d => d.poles.map(p => p.minutes))), deux = loyers[1], adresse = `${SITE}habiter/${fichier(nom)}`, cite = [...poles].filter(p => p.minutes < 60).slice(0, 2)
  const quoi = `Habiter ${a_(nom)}`, resume = `${a_(nom).replace(/^à/, 'À').replace(/^au/, 'Au')}, un 2 pièces de 45 m² se loue environ ${euros(deux.loyer)} par mois. ${cite.map(p => `${p.nom} : ${duree(p.minutes)}`).join('. ')} depuis un quartier proche ${station(departs[0].repere.nom)}.`.replace(/\u00a0/g, ' ')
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
    <h1 class="nom" style="${lettres(nom)}">${sur(nom)}</h1>
    <section class="essentiel">
      <p class="situation">${v.ou}</p>
      ${desservie(v.lignes)}
      <h2>Loyers estimés, charges comprises</h2>
      ${new Set(departs.map(d => tarifs(d.loyers))).size > 1 ? departs.map((d, k) => `<div class="tarif depuis d${k}">${tarifs(d.loyers)}</div>`).join('\n      ') : tarifs(loyers)}${v.zones.length > 1 ? `\n      <p class="zones">Un 45\u00a0m² selon le quartier\u00a0: ${v.zones.map(z => `<span><b>${euros(z.loyer)}</b> vers ${sur(z.gare)}</span>`).join(', ')}.</p>` : ''}${parisien(nom, 45) ? '\n      <p class="prudence">À Paris, ces loyers sont peut-être trop bas.</p>' : ''}
      <a class="second" href="${sur(bienici([{ commune: nom, postal: v.postal }], { surface: 45 }))}" target="_blank" rel="noopener noreferrer">Annonces de 45\u00a0m² et plus sur Bien’ici</a>
    </section>
    ${quartiers(v)}
    <form class="poles" data-nom="${sur(nom)}" data-loyers="${loyers.map((_, k) => Math.max(...departs.map(d => d.loyers[k].loyer))).join()}">
      <fieldset><legend id="travail" tabindex="-1">${sur(de_(nom).replace(/^d/, 'D'))} à votre travail</legend>
      <p class="combien">Un lieu de travail, ou deux au plus</p>
      ${departs.map((d, k) => depart(d, k, nom, max)).join('\n      ')}
      </fieldset>
      <div class="pied"><p class="limite">Deux lieux au plus\u00a0: décochez-en un pour en changer.</p><a class="bouton" href="./"><span>Chercher avec vos adresses</span></a></div>
    </form>
    ${departs.map(environs).join('\n    ')}
    <section class="choix"><h2>${v.choix[1].replace(/\.$/, '')}</h2>${encadree(code) ? '<p>La loi limite le loyer ici. <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F1314">Vérifiez avant de signer</a>.</p>' : ''}</section>
  </article>
  <nav class="pres" aria-labelledby="pres"><h2 id="pres">D’autres villes</h2><ul>${pres.map(ville).join('')}</ul></nav>
</main>
<footer>
  <p><a href="methode.html">D’où viennent ces chiffres</a> <a href="credits.html">Crédits photo</a></p>
  <p>Données : Île-de-France Mobilités, <a href="https://www.openstreetmap.org/copyright">© contributeurs OpenStreetMap</a>, Estimations ANIL à partir des données du Groupe SeLoger et de leboncoin, Insee, IGN. <a href="methode.html#sources">Sources et licences</a>.</p>
</footer>
</body>
</html>
`
}
const COTES = ['À Paris', 'À l’ouest', 'Au nord', 'À l’est', 'Au sud']
/** Le côté de Paris où se trouve une ville : son rang dans COTES. */
const versOu = ({ code, la, lo }) => { const [x, y] = ecart(la, lo); return code.startsWith('75') ? 0 : Math.abs(x) > Math.abs(y) ? x < 0 ? 1 : 3 : y > 0 ? 2 : 4 }
/** L'accueil `t`, avec un lien vers chaque page, le moins cher d'abord de chaque côté de Paris. */
export const poser = (t, V) => t.replace(/(<!-- villes[^\n]*-->\n)[^]*?( *<!-- fin des villes -->)/, (_, a, b) => `${a}  <nav class="villes" aria-labelledby="villes"><h2 id="villes">Ou commencez par une ville</h2><p>Loyer estimé d’un 2\u00a0pièces de 45\u00a0m², par mois</p>
${COTES.map((cote, k) => [cote, V.filter(v => versOu(v) === k).sort((a, b) => a.loyers[1].loyer - b.loyers[1].loyer || a.commune.localeCompare(b.commune, 'fr', { numeric: true }))]).filter(([, L]) => L.length).map(([cote, L]) => `  <section><h3>${cote}</h3><ul>${L.map(v => `<li><a href="habiter/${fichier(v.commune)}"><b class="nom">${sur(v.commune)}</b> ${euros(v.loyers[1].loyer)}${parisien(v.commune, 45) ? ', peut-être plus' : ''}</a></li>`).join('')}</ul></section>`).join('\n')}
  </nav>\n${b}`)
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

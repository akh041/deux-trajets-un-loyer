// Écrit dans l'accueil un exemple, à deux et en solo : les premiers endroits de la vraie liste, et ce qu'ils changent par rapport à un logement de départ. node outils/exemple.mjs, à relancer quand les données changent.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { liste } from './credits.mjs'
import { recherche } from './publie.mjs'
import { changement, dire } from '../public/src/aujourdhui.mjs'
import { cartes, nettes } from '../public/src/classement.mjs'
import { MINUTE, parisien } from '../public/src/compromis.mjs'
import { ecrire, joursDe, limite, lire } from '../public/src/lien.mjs'
import { journee } from '../public/src/recherche.mjs'
import { MAISON, couleur, duree, echelle, morceaux } from '../public/src/trace.mjs'

export const ACCUEIL = new URL('../public/index.html', import.meta.url)
const REPUBLIQUE = { la: 48.8675, lo: 2.3638, nom: 'République' }
export const EXEMPLES = [
  { classe: 'a-deux', lien: 'a=48.8918,2.2379,La Défense&b=48.8243,2.2733,Mairie d’Issy&s=45&l=1500&ta=60&tb=60', titre: 'L’un à La Défense, l’autre à la mairie d’Issy', logement: 'un 2\u00a0pièces de 45\u00a0m²', depart: REPUBLIQUE },
  { classe: 'en-solo', lien: 'a=48.8353,2.2405,Mairie de Boulogne&seul=1&s=30&l=1000&ta=60', titre: 'Un boulot à la mairie de Boulogne', logement: 'un studio de 30\u00a0m²', depart: REPUBLIQUE }
]
const PHOTOS = liste()

/** Les trois premiers endroits de la liste qui ont une photo, et le logement de départ, estimé comme eux : { E, avant, lieux }, chacun avec { a, b, loyer, trajets }. */
export async function calculer(R, { lien, depart }) {
  const E = lire(lien), J = joursDe(E), vers = async q => journee(await R.trajets(q, E.heure), null), JA = await vers(E.a), JB = E.b ? await vers(E.b) : journee(JA.moyenne.map(() => 0), null)
  const { mois, hauts, rares, detail } = R.loyers(E.surface, E.location), limites = { budget: limite(E, 'budget'), maxA: limite(E, 'maxA'), maxB: limite(E, 'maxB') }
  const r = R.comparer(JA.moyenne, JB.moyenne, mois, limites, { a: JA.pire, b: JB.pire }, rares, { a: MINUTE, b: MINUTE }, hauts, E.seul, J), cas = { a: E.a, b: E.b, heure: E.heure, retour: null, critere: null, detail, mois, lieux: r.lieux, front: r.front, A: JA.moyenne, B: JB.moyenne }
  const P = r.propositions.map(p => { const { code, nom } = R.lieux.communes[R.lieux.commune[p.i]]; return { i: p.i, a: p.a, b: p.b, loyer: p.l, code, commune: nom.replace(/ Arrondissement$/, '') } })
  const lieux = nettes(cartes(P, E.tri, E.seul, J), E.seul).filter(p => PHOTOS[p.code]).slice(0, 3)
  for (const p of lieux) { p.trajets = (await R.itineraires(cas, R.lieu(p.i))).trajets; p.quartier = R.quartier(p.i) }
  const { p, trajets, commune } = await R.evaluer(cas, depart, null)
  return { E, avant: { a: p.a, b: p.b, loyer: p.l, trajets, commune: R.lieux.communes[commune].nom }, lieux }
}

export const sur = t => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
export const euros = v => `${new Intl.NumberFormat('fr-FR').format(v).replace(/\s/g, '\u00a0')}\u00a0€`
/** Le même tracé que `tracer` et `dessiner` (trace.mjs), écrit en texte : l'accueil se lit sans attendre le moteur. */
function trace(p, noms, max) {
  const durees = [p.a, p.b], bras = k => `<div class="bras${noms.length > 1 && !k ? ' g' : ''}" aria-hidden="true"><span style="width:${(100 * durees[k] / max).toFixed(2)}%">${morceaux(p.trajets[k]).map(x => `<i${x.ligne ? '' : ' class="w"'} style="flex-grow:${x.m.toFixed(2)}${x.ligne ? `;background:${couleur(x)}` : ''}"></i>`).join('')}</span></div>`
  return `<div class="trace${noms.length > 1 ? '' : ' seule'}">${noms.map((_, k) => bras(k)).join('')}<span class="chez" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="${MAISON}"/></svg></span>${noms.map((n, k) => `<p><b>${duree(durees[k])}</b> ${sur(n)}</p>`).join('')}</div>`
}
export function ecrireExemple({ classe, lien, titre, logement, depart }, { E, avant, lieux }) {
  const noms = [E.a, E.b].filter(Boolean).map(l => l.nom), max = echelle([avant, ...lieux].flatMap(p => noms.length > 1 ? [p.a, p.b] : [p.a])), J = joursDe(E), adresse = plus => sur('#' + ecrire({ ...E, ...plus }))
  const carte = p => `    <li style="--nom:${p.commune.length}"><a class="carte" href="${adresse({ i: p.i })}"><div class="im"><img src="photos/${p.code}-m.webp" srcset="photos/${p.code}-m.webp 600w, photos/${p.code}.webp 1200w" sizes="(max-width:899px) 200px, 33vw" width="600" height="400" alt="" loading="lazy" decoding="async" fetchpriority="low"></div>
      <h3 class="nom">${sur(p.commune)}</h3>${p.quartier ? `<p class="pres-de">${sur(p.quartier)}</p>` : ''}<p class="loyer"><b>${euros(p.loyer)}</b> par mois${parisien(p.commune, E.surface) ? ', peut-être plus' : ''}</p>
      ${trace(p, noms, max)}
      <div class="change">${dire(changement(p, avant, J), E.seul).map(([fort, suite]) => `<p><b>${fort}</b> ${suite}</p>`).join('')}</div></a>
      <p class="credit"><a href="${sur(PHOTOS[p.code].page)}" title="${sur(PHOTOS[p.code].licence === 'Public domain' ? 'domaine public' : PHOTOS[p.code].licence)}">Photo ${sur(PHOTOS[p.code].auteur)}</a></p></li>`
  return `  <section class="exemple ${classe}" aria-labelledby="exemple-${classe}">
    <div class="tete-exemple"><p>Un exemple, loyers estimés</p><h2 class="nom" id="exemple-${classe}">${titre}</h2></div>
    <div class="depart"><p><b>Aujourd’hui, à ${sur(depart.nom)}</b> ${logement}</p><p class="loyer"><b>${euros(avant.loyer)}</b> par mois${parisien(avant.commune, E.surface) ? ', peut-être plus' : ''}</p>
      ${trace(avant, noms, max)}</div>
    <ol>
${lieux.map(carte).join('\n')}
    </ol>
    <p class="fin-exemple"><a class="second" href="${adresse({})}">Voir toute la liste</a> <button type="button" class="bouton vers-ou">Chercher avec ${noms.length > 1 ? 'vos adresses' : 'votre adresse'}</button></p>
  </section>`
}
/** Le premier endroit de l'exemple, en petit, à côté du formulaire : ce que donne le site se voit sans défiler. */
export function ecrirePreuve({ classe, depart }, { E, avant, lieux: [p] }) {
  const noms = [E.a, E.b].filter(Boolean).map(l => l.nom), max = echelle(noms.length > 1 ? [p.a, p.b] : [p.a]), gain = dire(changement(p, avant, joursDe(E)), E.seul).map(([fort, suite]) => `<b>${fort}</b> ${suite}`)
  return `  <a class="preuve ${classe}" href="${sur('#' + ecrire({ ...E, i: p.i }))}"><p class="par-exemple">Par exemple, en Île-de-France</p>
    <p class="ville-loyer"><b class="nom">${sur(p.commune)}</b> <span><b>${euros(p.loyer)}</b> par\u00a0mois, estimé${parisien(p.commune, E.surface) ? ', peut-être plus' : ''}</span></p>
    ${trace(p, noms, max)}
    <p class="gain">Plutôt qu’à ${sur(depart.nom)}\u00a0: ${gain.join(', ')}.</p></a>`
}
/** L'accueil `t`, ses exemples remplacés par `S`, et leurs versions courtes par `C`. */
export const poser = (t, S, C) => t.replace(/(<!-- exemples[^\n]*-->\n)[^]*?(\n *<!-- fin des exemples -->)/, (_, a, b) => a + S.join('\n') + b).replace(/(<!-- preuves[^\n]*-->\n)[^]*?(\n *<!-- fin des preuves -->)/, (_, a, b) => a + C.join('\n') + b)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const R = recherche(false), S = [], C = []
  for (const x of EXEMPLES) { const c = await calculer(R, x); S.push(ecrireExemple(x, c)); C.push(ecrirePreuve(x, c)); console.log(x.classe, 'départ', c.avant.loyer, c.avant.a, c.avant.b, '|', c.lieux.map(p => `${p.commune} ${p.loyer} ${p.a}/${p.b}`).join(', ')) }
  writeFileSync(ACCUEIL, poser(readFileSync(ACCUEIL, 'utf8'), S, C))
}

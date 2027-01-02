// L'écran « Favoris » : les endroits gardés sur cet appareil, ou une sélection reçue par un lien. Chargé au premier besoin.
import { donner, parAvis } from './avis.mjs'
import { enumerer } from './favoris.mjs'
import { h, remplir } from './dom.mjs'
import { comparer } from './comparatif.mjs'
import { joursDe, limite } from './lien.mjs'
import { inegaux, ordre } from './classement.mjs'
import { quotidien } from './quotidien.mjs'
import { dessiner, echelle } from './trace.mjs'

const $ = id => document.getElementById(id)
/** Chaque favori retrouvé dans les données : son quartier, ou un autre de la même commune si les données ont changé ; une commune disparue est laissée. */
export function retrouver(L, { codes, commune, lieux }) {
  const rang = new Map(lieux.length ? Array.from(lieux, (i, k) => [i, k]) : [])
  return L.flatMap(f => { const k = rang.get(f.i); if (k !== undefined && codes[commune[k]] === f.code) return [f]; const c = codes.indexOf(f.code), autre = c < 0 ? -1 : commune.indexOf(c); return autre < 0 ? [] : [{ ...f, i: lieux[autre] }] })
}
/** L'étiquette de chacun, comparé aux autres favoris `P` et aux limites de la recherche `E`. */
export function etiqueter(P, E) {
  const n = P.length, J = joursDe(E), premier = f => { const v = Math.min(...P.map(f)), L = P.filter(p => f(p) === v); return n > 1 && L.length === 1 ? L[0] : null }, moins = premier(p => p.loyer), pres = premier(p => J.a * p.a + J.b * p.b)
  return P.map(p => ({ ...p, mot: p.loyer > limite(E, 'budget') ? 'Au-dessus du budget' : p.a > limite(E, 'maxA') || p.b > limite(E, 'maxB') ? 'Trajet trop long' : p === moins ? `Le moins cher des ${n}` : p === pres ? `${inegaux(J) ? 'Le moins de trajet' : 'Le plus près'} des ${n}` : null }))
}

let plan = null, montres = null // la carte, et ce qu'elle doit montrer
/** Les favoris sur une carte, avec les trajets du premier ; toucher un loyer amène à sa fiche, et la fiche survolée montre ses trajets. */
async function situer(P, T, buts) {
  const e = $('plan-favoris'), moi = montres = {}, fiche = i => $('gardes').querySelector(`li[data-i="${i}"]`); e.hidden = false
  try {
    const { Carte } = await import('./carte.mjs'), c = await (plan ??= Carte.creer(e, { doux: true, auClic: i => { e.montrer(i); fiche(i)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }) } })); if (montres !== moi) return
    e.montrer = i => c.choisir(i); c.poser(buts, P, T); c.cadrer({ top: 60, bottom: 40, left: 60, right: 60 }); c.choisir(P[0].i)
    $('gardes').onpointerover = x => { const i = x.pointerType === 'mouse' && x.target.closest('li[data-i]')?.dataset.i; if (i) c.choisir(+i) }
  } catch (x) { console.warn(x); plan = null; if (montres === moi) e.hidden = true }
}

/**
 * `L` : les favoris à montrer, `recus` : ils viennent d'un lien ; `calculer()` : la recherche, `detailler(i)` : un lieu, `carte(p, k)` : sa carte ;
 * `vignette(p)`, `vers(p)` : sa petite photo et le lien de sa page ; `avis` : le carnet des avis (avis.mjs), null pour une seule personne ; `tenu(code)`, `garderTout()`, `envoyer(P, dire)`, `liens` : { liste, miens }. Rend une fonction à rappeler quand un cœur change.
 */
export async function montrer({ E, donnees, L, recus, calculer, detailler, carte, vignette, vers, actuel, tenu, avis, garderTout, envoyer, liens }) {
  const place = $('gardes'), cote = $('cote'), dire = h('p', { class: 'envoi', role: 'status' }), F = retrouver(L, donnees); let P = F, voisins = () => null, pret = false
  const comparatif = () => comparer(cote, P.filter(p => recus || tenu(p.code)), { E, voisins, vignette, vers, pret })
  const entete = () => {
    const reste = F.filter(f => !tenu(f.code)).length, n = F.length, s = n > 1 ? 's' : ''
    $('favoris-titre').textContent = recus ? `${n} endroit${s} pour vous` : 'Mes favoris'
    if (!n) return remplir($('favoris-dit'), h('p', {}, 'Touchez le cœur d’un endroit pour le garder ici. Vous pourrez ensuite envoyer votre sélection.'), h('a', { class: 'bouton', href: liens.liste }, 'Voir les endroits'))
    const dits = avis ? avis.miens(F).length : 0, deux = avis ? P.filter(p => p.commune && avis.de(p.code).vous === 'oui' && avis.de(p.code).autre === 'oui') : []
    const accord = deux.length > 0 && h('p', { class: 'accord' }, `Deux oui pour ${enumerer(deux.map(p => p.commune))}.`), demande = avis && !dits && h('p', {}, recus ? 'Donnez votre avis sous chaque endroit, puis renvoyez-le.' : 'Donnez votre avis sous chaque endroit, il partira avec le lien.')
    const surface = `Loyers estimés pour ${E.surface}\u00a0m².`
    remplir($('favoris-dit'), ...recus
      ? [accord, h('p', {}, `On vous a envoyé cette sélection. ${surface}`), demande, dits > 0 && h('button', { type: 'button', class: 'bouton', onclick: () => envoyer(P, dire) }, 'Renvoyer avec votre avis'), dits > 0 && dire, reste ? h('button', { type: 'button', class: dits ? 'second' : 'bouton', onclick: garderTout }, n === 1 ? 'Garder cet endroit' : reste < n ? 'Garder aussi les autres' : `Garder ces ${n} endroits`) : h('p', {}, h('b', {}, 'Tout est dans vos favoris. '), h('a', { href: liens.miens }, 'Les voir')), h('p', { class: 'ailleurs' }, h('a', { href: liens.liste }, 'Voir d’autres endroits'))]
      : [accord, h('p', {}, surface), demande, reste === n ? h('p', {}, 'Vous avez tout retiré. Touchez un cœur pour remettre un endroit.') : h('button', { type: 'button', class: 'bouton', onclick: () => envoyer(P.filter(p => tenu(p.code)), dire) }, n - reste === 1 ? 'Envoyer cet endroit' : `Envoyer ces ${n - reste} endroits`), dire, reste < n && h('p', { class: 'ailleurs' }, `Le lien contient aussi ${E.seul ? 'votre lieu de travail' : 'vos lieux de travail'}${dits ? ' et votre avis' : ''}.`)])
  }
  comparatif(); entete(); if (!F.length) { remplir(place); $('plan-favoris').hidden = true; return entete }; $('plan-favoris').hidden = false
  if (!place.children.length) remplir(place, F.map(() => h('li', { class: 'attente' })))
  await calculer(); const D = []; for (const f of F) { const d = await detailler(f.i); if (!actuel()) return entete; D.push(d) }
  P = etiqueter(D.map(d => d.lieu).sort(ordre(E.tri, E.seul, joursDe(E))), E); if (avis) P = parAvis(P, avis.de)
  const T = new Map(D.map(d => [d.lieu.i, d.trajets])), max = echelle(P.flatMap(p => [p.a, p.b]).filter(v => v < Infinity))
  remplir(place, P.map(carte)); [...place.children].forEach((li, k) => li.querySelectorAll('.bras').forEach((e, j) => dessiner(e, T.get(P[k].i)[j], j ? P[k].b : P[k].a, max)))
  if (avis) [...place.children].forEach((li, k) => li.append(donner(P[k], avis.de, (code, a) => { avis.noter(code, a); entete() })))
  pret = true; entete(); comparatif(); situer(P, T, [E.a, E.b].filter(Boolean)); quotidien().then(q => { if (actuel()) { voisins = q; comparatif() } })
  return () => { entete(); comparatif() }
}

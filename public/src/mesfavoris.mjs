// L'écran « Favoris » : les endroits gardés sur cet appareil, ou une sélection reçue par un lien. Chargé au premier besoin.
import { h, remplir } from './dom.mjs'
import { limite } from './lien.mjs'
import { ordre } from './classement.mjs'
import { dessiner, echelle } from './trace.mjs'

const $ = id => document.getElementById(id)
/** Chaque favori retrouvé dans les données : son quartier, ou un autre de la même commune si les données ont changé ; une commune disparue est laissée. */
export function retrouver(L, { codes, commune, lieux }) {
  const rang = new Map(lieux.length ? Array.from(lieux, (i, k) => [i, k]) : [])
  return L.flatMap(f => { const k = rang.get(f.i); if (k !== undefined && codes[commune[k]] === f.code) return [f]; const c = codes.indexOf(f.code), autre = c < 0 ? -1 : commune.indexOf(c); return autre < 0 ? [] : [{ ...f, i: lieux[autre] }] })
}
/** L'étiquette de chacun, comparé aux autres favoris `P` et aux limites de la recherche `E`. */
export function etiqueter(P, E) {
  const n = P.length, premier = f => { const v = Math.min(...P.map(f)), L = P.filter(p => f(p) === v); return n > 1 && L.length === 1 ? L[0] : null }, moins = premier(p => p.loyer), pres = premier(p => p.a + p.b)
  return P.map(p => ({ ...p, mot: p.loyer > limite(E, 'budget') ? 'Au-dessus du budget' : p.a > limite(E, 'maxA') || p.b > limite(E, 'maxB') ? 'Trajet trop long' : p === moins ? `Le moins cher des ${n}` : p === pres ? `Le plus près des ${n}` : null }))
}

/**
 * `L` : les favoris à montrer, `recus` : ils viennent d'un lien ; `calculer()` : la recherche, `detailler(i)` : un lieu, `carte(p, k)` : sa carte ;
 * `tenu(code)`, `garderTout()`, `envoyer(P, dire)`, `liens` : { liste, miens }. Rend une fonction à rappeler quand un cœur change.
 */
export async function montrer({ E, donnees, L, recus, calculer, detailler, carte, actuel, tenu, garderTout, envoyer, liens }) {
  const place = $('gardes'), dire = h('p', { class: 'envoi', role: 'status' }), F = retrouver(L, donnees); let P = F
  const entete = () => {
    const reste = F.filter(f => !tenu(f.code)).length, n = F.length, s = n > 1 ? 's' : ''
    $('favoris-titre').textContent = recus ? `${n} endroit${s} pour vous` : 'Mes favoris'
    if (!n) return remplir($('favoris-dit'), h('p', {}, 'Touchez le cœur d’un endroit pour le garder ici. Vous pourrez ensuite envoyer votre sélection.'), h('a', { class: 'bouton', href: liens.liste }, 'Voir les endroits'))
    const surface = `Loyers estimés pour ${E.surface}\u00a0m².`
    remplir($('favoris-dit'), ...recus
      ? [h('p', {}, `On vous a envoyé cette sélection. ${surface}`), reste ? h('button', { type: 'button', class: 'bouton', onclick: garderTout }, n === 1 ? 'Garder cet endroit' : reste < n ? 'Garder aussi les autres' : `Garder ces ${n} endroits`) : h('p', {}, h('b', {}, 'Tout est dans vos favoris. '), h('a', { href: liens.miens }, 'Les voir')), h('p', { class: 'ailleurs' }, h('a', { href: liens.liste }, 'Voir d’autres endroits'))]
      : [h('p', {}, surface), reste === n ? h('p', {}, 'Vous avez tout retiré. Touchez un cœur pour remettre un endroit.') : h('button', { type: 'button', class: 'bouton', onclick: () => envoyer(P.filter(p => tenu(p.code)), dire) }, n - reste === 1 ? 'Envoyer cet endroit' : `Envoyer ces ${n - reste} endroits`), dire, reste < n && h('p', { class: 'ailleurs' }, `Le lien contient aussi ${E.seul ? 'votre lieu de travail' : 'vos lieux de travail'}.`)])
  }
  entete(); if (!F.length) { remplir(place); return entete }
  if (!place.children.length) remplir(place, F.map(() => h('li', { class: 'attente' })))
  await calculer(); const D = []; for (const f of F) { const d = await detailler(f.i); if (!actuel()) return entete; D.push(d) }
  P = etiqueter(D.map(d => d.lieu).sort(ordre(E.tri, E.seul)), E)
  const T = new Map(D.map(d => [d.lieu.i, d.trajets])), max = echelle(P.flatMap(p => [p.a, p.b]).filter(v => v < Infinity))
  remplir(place, P.map(carte)); [...place.children].forEach((li, k) => li.querySelectorAll('.bras').forEach((e, j) => dessiner(e, T.get(P[k].i)[j], j ? P[k].b : P[k].a, max)))
  return entete
}

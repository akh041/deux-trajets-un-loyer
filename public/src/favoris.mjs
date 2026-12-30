// Les endroits gardés d'un cœur, sur cet appareil, et l'envoi d'un lien. Un favori est { code, i } : une commune et le quartier montré ce jour-là, un seul par commune, comme dans la liste.
import { h, remplir } from './dom.mjs'
import { a_ } from './mots.mjs'

export const FAVORIS_MAX = 20
const CLE = 'deux-trajets-un-loyer:favoris'
/** « 94080.1234-75112.56 » -> favoris ; ce qui est illisible, en double ou de trop est laissé. */
export function lireFavoris(texte) {
  const L = new Map()
  for (const m of (texte ?? '').split('-')) { const [, code, i] = m.match(/^(\d{5})\.(\d{1,7})$/) ?? []; if (code && !L.has(code) && L.size < FAVORIS_MAX) L.set(code, { code, i: +i }) }
  return [...L.values()]
}
export const ecrireFavoris = L => L.map(f => `${f.code}.${f.i}`).join('-')
export const memes = (L, M) => L.length === M.length && L.every(f => M.some(g => g.code === f.code))

/** Une liste gardée sur l'appareil. `coffre` rend le stockage du navigateur ; s'il refuse, elle dure le temps de la visite. */
export function ranger(coffre, cle, { lire, ecrire }) {
  let secours = []
  return {
    tous() { try { const t = coffre().getItem(cle); return t === null ? secours : lire(t) } catch { return secours } },
    ecrire(L) { secours = L; try { coffre().setItem(cle, ecrire(L)) } catch {} }
  }
}
/** Le tiroir des favoris. */
export function tiroir(coffre) {
  const { tous, ecrire: noter } = ranger(coffre, CLE, { lire: lireFavoris, ecrire: ecrireFavoris }), ecrire = L => noter(L.slice(0, FAVORIS_MAX))
  const a = code => tous().some(f => f.code === code)
  return {
    tous, a,
    /** Ajoute ceux dont la commune manque ; false s'ils ne tiennent pas tous. */
    ajouter(L) { const M = tous(), N = L.filter(f => !a(f.code)); ecrire([...M, ...N]); return M.length + N.length <= FAVORIS_MAX },
    retirer(code) { ecrire(tous().filter(f => f.code !== code)) }
  }
}

const SVG = 'http://www.w3.org/2000/svg'
const dessinCoeur = () => { const s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M12 20.500 3.600 12.200a5.300 5.300 0 0 1 7.500-7.500l.9.9.9-.9a5.300 5.300 0 0 1 7.500 7.500z'); s.append(p); return s }
/** Le bouton en forme de cœur de l'endroit `p` ; `mots` : avec « Garder » écrit à côté. */
export function coeur(p, tenu, clic, mots = false) {
  const e = h('button', { type: 'button', class: mots ? 'coeur second' : 'coeur', 'data-code': p.code, 'data-nom': p.commune, onclick: () => clic(p) }, dessinCoeur(), mots && h('span', {}))
  marquer(e, tenu); return e
}
/** Vide ou plein, à l'œil comme à l'oreille. */
export function marquer(e, tenu) {
  const mots = e.querySelector('span'); e.setAttribute('aria-pressed', tenu)
  if (mots) mots.textContent = tenu ? 'Gardé' : 'Garder'; else e.setAttribute('aria-label', `Garder ${e.dataset.nom}`)
}

/** « Vincennes, Pantin et Massy », et au-delà de quatre « … et 3 autres ». */
export function enumerer(noms) {
  const L = noms.length > 5 ? [...noms.slice(0, 4), `${noms.length - 4} autres`] : noms
  return L.length > 1 ? `${L.slice(0, -1).join(', ')} et ${L.at(-1)}` : L[0] ?? ''
}
/** Ce que dit le message : `L` : les endroits { commune }, `details` : une phrase de plus quand il n'y en a qu'un. */
export const message = (L, details) => L.length === 1 ? `Habiter ${a_(L[0].commune)} ? ${details}` : `${L.length} endroits où habiter : ${enumerer(L.map(p => p.commune))}.`
/** L'adresse à envoyer. Celle d'une commune en photo passe par sa page d'aperçu (outils/apercus.mjs), que les messageries savent lire ; le reste, après le #, n'est vu que du navigateur. */
export const adresse = (base, code, recherche) => new URL(`${code ? `lieux/${code}.html` : './'}#${recherche}`, base).href

/** Envoie un lien : le menu de partage sur un téléphone, la copie ailleurs. `dire` : l'élément où écrire ce qui s'est passé. */
export async function envoyer({ url, text }, dire) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ text, url }) } catch (e) { if (e.name === 'AbortError') return }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); remplir(dire, h('b', {}, 'Lien copié.'), ' Collez-le dans un message.') }
  catch { const champ = h('input', { type: 'text', readonly: true, value: url, 'aria-label': 'Lien à copier' }); remplir(dire, 'Copiez ce lien.', h('span', { class: 'champ' }, champ)); champ.select() }
}

// L'image d'un lieu : sa photo, ou à défaut le dessin de ses quartiers habités. Jamais la photo d'un autre endroit.
import { h } from './dom.mjs'

/** Code de commune -> { titre, auteur, licence, lien, page, autres } ; `autres` : ses photos suivantes, dans les fichiers <code>-2, <code>-3… ; vide si la liste ne se charge pas : tous les lieux ont alors leur dessin. */
export const credits = fetch(new URL('../photos/credits.json', import.meta.url)).then(r => r.ok ? r.json() : {}).catch(() => ({}))

/** `code` : celui de la commune, suivi de « -2 » pour sa deuxième photo. `sizes` : largeur affichée ; annoncée plus petite sur téléphone, pour y rester à la version de 40 Ko. `grand` : largeur du fichier des grands écrans, s'il existe. */
export const photo = (code, sizes, tot = false, grand = 0) => h('img', { src: `photos/${code}-m.webp`, srcset: `photos/${code}-m.webp 600w, photos/${code}.webp 1200w${grand ? `, photos/${code}-g.webp ${grand}w` : ''}`, sizes, width: 600, height: 400, alt: '', loading: tot ? 'eager' : 'lazy', decoding: 'async', fetchpriority: tot && 'high' })

/** Une photo sur toute la largeur ; un téléphone, même à trois points par pixel, en reste à 1 200 px. */
export const PLEINE = '(max-width:599px) 390px, 100vw'

/** Le crédit d'une photo : son auteur mène à la page d'origine, et `ou`, s'il est connu, dit où elle a été prise : un arrondissement est grand ; la licence est au survol, et liée dans credits.html. */
export const credit = ({ ou, auteur, licence, page }) => h('p', { class: 'credit' }, h('a', { href: page, title: licence === 'Public domain' ? 'domaine public' : licence }, `${ou ? `${ou}, photo` : 'Photo'} ${auteur}`))

/** Les deux boutons qui passent les photos de la bande `e`, et le rang de celle qu'on voit. */
export function boutons(e, commune) {
  const n = e.children.length, rang = h('span', {}, `1/${n}`), ici = () => Math.round(e.scrollLeft / e.clientWidth)
  const toutes = () => { for (const v of e.children) v.firstChild.loading = 'eager' } // dès le premier geste : la suivante ne doit pas arriver grise
  const aller = pas => { toutes(); e.scrollTo({ left: (ici() + pas + n) % n * e.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }) }
  e.addEventListener('scroll', () => { rang.textContent = `${ici() + 1}/${n}` }); e.addEventListener('pointerenter', toutes, { once: true })
  return h('div', { class: 'passer', role: 'group', 'aria-label': `Photos de ${commune}` }, h('button', { type: 'button', 'aria-label': 'Photo précédente', onclick: () => aller(-1) }), rang, h('button', { type: 'button', 'aria-label': 'Photo suivante', onclick: () => aller(1) }))
}
/** Les photos d'une commune, à faire glisser ou à passer avec les deux boutons, chacune avec son crédit. */
export function bande(code, fiche, commune) {
  const L = [fiche, ...fiche.autres ?? []], e = h('div', { class: 'bande' }, L.map((f, k) => h('figure', {}, photo(k ? `${code}-${k + 1}` : code, PLEINE, !k, f.grand), credit(f))))
  return L.length < 2 ? [e] : [e, boutons(e, commune)]
}

/** Dit ce que montre le dessin, là où une photo a son crédit. */
export const legende = () => h('p', { class: 'credit' }, 'Pas de photo, voici les quartiers habités')

const TERRE = '#eaf0e0', FORET = '#8fc487'
/** Les carrés de 200 m où l'on loue dans la commune `code` (`D` : données prêtes du moteur, voir ouvrier.mjs), dessinés à l'échelle. */
export function dessin(code, { codes, commune, coins }) {
  const c = codes.indexOf(code), K = []; commune.forEach((x, k) => { if (x === c) K.push(k) })
  const e = h('canvas', { width: 1200, height: 800 }), g = e.getContext('2d')
  g.fillStyle = TERRE; g.fillRect(0, 0, 1200, 800); if (!K.length) return e
  const P = K.map(k => [0, 1, 2, 3].map(j => [coins[8 * k + 2 * j] * .658, -coins[8 * k + 2 * j + 1]])), plat = P.flat() // .658 : cosinus de la latitude de Paris
  const [x0, x1, y0, y1] = [0, 1].flatMap(d => [Math.min(...plat.map(p => p[d])), Math.max(...plat.map(p => p[d]))])
  const z = Math.min(1000 / (x1 - x0), 520 / (y1 - y0), 22000), X = x => 600 + (x - (x0 + x1) / 2) * z, Y = y => 340 + (y - (y0 + y1) / 2) * z // un peu haut : le nom mord sur le bas
  g.fillStyle = FORET
  for (const Q of P) { g.beginPath(); Q.forEach(([x, y], j) => g[j ? 'lineTo' : 'moveTo'](X(x), Y(y))); g.fill() }
  return e
}

// Tout le choix d'un coup d'œil : un point par commune, le loyer en hauteur, le trajet moyen en largeur. En bas à gauche, c'est moins cher et plus près.
import { semaine } from './classement.mjs'
import { h, remplir } from './dom.mjs'
import { duree, maison } from './trace.mjs'

/** Minutes d'un trajet, en moyenne sur tous ceux de la semaine ; pour une seule personne, le sien. */
export const moyenne = (p, J, seul) => { if (seul) return p.a; const s = semaine(p, J); return (s.a + s.b) / (2 * (J.a + J.b)) }
/** Le moins cher et le plus près des points { loyer, x }, et ce qui les sépare en euros et en minutes entières ; null si c'est le même, ou s'ils se valent. */
export function gain(P) {
  const moins = [...P].sort((p, q) => p.loyer - q.loyer || p.x - q.x)[0], pres = [...P].sort((p, q) => p.x - q.x || p.loyer - q.loyer)[0]
  const euros = pres.loyer - moins.loyer, minutes = Math.round(moins.x) - Math.round(pres.x)
  return euros > 0 && minutes > 0 ? { moins, pres, euros, minutes } : null
}
/** Les bornes du graphique. Le logement actuel `ici` n'y entre que s'il ne tasse pas tout le reste. */
export function bornes(P, ici) {
  const B = L => { const [x0, x1, y0, y1] = [Math.min(...L.map(p => p.x)), Math.max(...L.map(p => p.x)), Math.min(...L.map(p => p.loyer)), Math.max(...L.map(p => p.loyer))], dx = Math.max(10, x1 - x0), dy = Math.max(100, y1 - y0); return { x0: Math.max(0, x0 - .1 * dx), x1: x1 + .05 * dx, y0: Math.max(0, y0 - .16 * dy), y1: y1 + .07 * dy } }
  const seuls = B(P); if (!ici || !Number.isFinite(ici.x) || !Number.isFinite(ici.loyer)) return { ...seuls, ici: false }
  const avec = B([...P, ici]), tient = avec.x1 - avec.x0 <= 1.7 * (seuls.x1 - seuls.x0) && avec.y1 - avec.y0 <= 1.7 * (seuls.y1 - seuls.y0)
  return { ...tient ? avec : seuls, ici: tient }
}
/** Graduations rondes de `a` à `b`, prises dans `pas`, écartées d'au moins `ecart` pixels sur `taille`. */
export function graduations(a, b, taille, ecart, pas) {
  const p = pas.find(p => p / (b - a) * taille >= ecart) ?? pas.at(-1), L = []
  for (let v = Math.ceil(a / p) * p; v <= b; v += p) L.push(v)
  return L
}
const D = 9 // du centre d'un point au bord de son étiquette
const COTES = { basgauche: (l, t, d) => [6 - l - d, d], gauche: (l, t, d) => [-l - d - 2, -t / 2], bas: (l, t, d) => [-l / 2, d + 2], haut: (l, t, d) => [-l / 2, -t - d - 2], droite: (l, t, d) => [d + 2, -t / 2], hautdroite: (l, t, d) => [d - 6, -t - d], basdroite: (l, t, d) => [d - 6, d], hautgauche: (l, t, d) => [6 - l - d, -t - d] }
const commun = (a, b, m = 2) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + m) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + m)
/**
 * Où poser les étiquettes, sans qu'une en couvre une autre ni sorte du `cadre` [x0, y0, x1, y1]. `L`, par ordre d'importance : { x, y, tailles: [[l, t], …] de la préférée à la plus petite, tenu }.
 * `d` : la distance du centre à l'étiquette. `points` : tous les points { x, y, r, poids }, qu'une étiquette ne couvre pas, sauf si elle est `tenu` et qu'il n'y a pas d'autre place. `pris` : les boîtes déjà occupées. Rend { taille, boite } ou null.
 */
export function placer(L, points, cadre, pris = []) {
  const posees = [...pris]
  return L.map(({ x, y, tailles, tenu, d = D }) => {
    let mieux = null
    tailles.forEach(([l, t], taille) => {
      if (mieux?.cout === 0) return
      for (const c in COTES) {
        const [dx, dy] = COTES[c](l, t, d), g = c === 'haut' || c === 'bas' ? Math.max(d - l / 2, Math.min(l / 2 - d, Math.max(cadre[0] - x - dx, Math.min(0, cadre[2] - x - dx - l)))) : 0, b = [x + dx + g, y + dy, x + dx + g + l, y + dy + t]
        if (b[0] < cadre[0] || b[1] < cadre[1] || b[2] > cadre[2] || b[3] > cadre[3] || posees.some(q => commun(b, q, 4) > 0)) continue
        const cout = points.reduce((s, p) => p.x === x && p.y === y ? s : s + (p.poids ?? 1) * commun(b, [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]), 0)
        if (cout === 0 || tenu && (!mieux || cout < mieux.cout)) { mieux = { taille, boite: b, cout }; if (!cout) break }
      }
    })
    if (mieux) posees.push(mieux.boite)
    return mieux && { taille: mieux.taille, boite: mieux.boite }
  })
}

const nombre = new Intl.NumberFormat('fr-FR'), euros = v => `${nombre.format(v).replace(/\s/g, '\u00a0')}\u00a0€`
const SVG = 'http://www.w3.org/2000/svg', s = (balise, attributs) => { const e = document.createElementNS(SVG, balise); for (const k in attributs) e.setAttribute(k, attributs[k]); return e }
const ENCRE = '#0f1613', AUTRE = '#9aa8a6', VERT = '#0d3f2e'

export class Graphique {
  /** `suivre(i)` : un point survolé ou touché ; `toucher(i)` : un point touché, à montrer aussi dans la liste. */
  constructor(element, { suivre, toucher }) {
    Object.assign(this, { element, suivre, toucher, choisi: null, v: null })
    new ResizeObserver(() => this.dessiner()).observe(element)
    const ou = e => { const r = this.zone?.getBoundingClientRect(); return r && this.proche(e.clientX - r.left, e.clientY - r.top, e.pointerType === 'mouse' ? 22 : 34) }
    element.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.target.closest('.dit')) return; const p = ou(e); element.classList.toggle('vise', !!p); if (p && p.i !== this.choisi) this.montrer(p, suivre) })
    element.addEventListener('click', e => {
      if (e.target.closest('a')) return // au clavier, ou sur l'étiquette : le lien mène à la page du lieu
      const p = ou(e); if (p) this.montrer(p, toucher)
    })
    element.addEventListener('focusin', e => { const a = e.target.closest('.points a'), p = a && this.points.find(p => p.i === +a.dataset.i); if (p && p.i !== this.choisi) this.montrer(p, suivre) })
    element.addEventListener('keydown', e => {
      const a = e.target.closest('.points a'), L = a && [...a.closest('ul').querySelectorAll('a')], k = a && L.indexOf(a), vers = a && { ArrowRight: k + 1, ArrowUp: k + 1, ArrowLeft: k - 1, ArrowDown: k - 1, Home: 0, End: L.length - 1 }[e.key]
      if (vers === undefined || vers === null) return
      e.preventDefault(); L[Math.max(0, Math.min(L.length - 1, vers))].focus()
    })
  }
  montrer(p, dire) { this.choisir(p.i); if (p.rang !== 'autre') dire(p.i) }
  /** Le point le plus proche, à `r` pixels au plus ; à égalité de place, celui de la liste. */
  proche(x, y, r) { let m = null, d = r; for (const p of this.points ?? []) { const e = Math.hypot(p.px - x, p.py - y) + (p.rang === 'autre' ? 4 : 0); if (e < d) { d = e; m = p } } return m }
  /**
   * `meilleurs` : les communes que montre la liste, dans son ordre, et `autres`, toutes { i, code, commune, a, b, loyer } ; `photo(p)` : sa vignette, ou null ; `vers(p)` : le lien de sa page ;
   * `ici` : promesse du logement actuel { a, b, loyer }, ou de null.
   */
  poser({ meilleurs, autres, J, seul, photo, vers, ici }) {
    const v = this.v = { meilleurs, autres, J, seul, photo, vers, ici: null }, x = p => moyenne(p, J, seul)
    this.P = [...meilleurs.map(p => ({ ...p, x: x(p), rang: 'meilleur' })), ...autres.map(p => ({ ...p, x: x(p), rang: 'autre' }))]
    this.dessiner()
    ici.then(t => { if (t && this.v === v && t.loyer !== null && Number.isFinite(x(t))) { v.ici = { x: x(t), loyer: t.loyer }; this.dessiner() } }).catch(() => {})
  }
  choisir(i) { if (this.choisi === i && this.dit?.isConnected) return; this.choisi = i; this.dire() }
  dessiner() {
    const { element: e, v } = this; if (!v || !e.clientWidth || !e.clientHeight) return
    const tenu = e.contains(document.activeElement) ? document.activeElement.dataset.i : null
    const M = this.P.filter(p => p.rang === 'meilleur'), A = this.P.filter(p => p.rang === 'autre'), g = gain(M)
    const tete = h('div', { class: 'tete' }, h(innerWidth < 900 ? 'h1' : 'h2', {}, g ? `${euros(g.euros)} de plus, ${g.minutes}\u00a0min de moins par\u00a0trajet` : 'Loyer et trajet'), g && h('p', {}, `De ${g.moins.commune} à ${g.pres.commune}`),
      h('p', { class: 'legende' }, h('span', {}, `${M.length} dans la\u00a0liste`), A.length > 0 && h('span', { class: 'autres' }, `${A.length}\u00a0autre${A.length > 1 ? 's' : ''}`)))
    const zone = this.zone = h('div', { class: 'zone' }); remplir(e, tete, zone)
    const l = zone.clientWidth, t = zone.clientHeight, G = 66, B = v.seul ? 30 : 50, b = bornes(this.P, v.ici), X = x => G + (x - b.x0) / (b.x1 - b.x0) * (l - G - 12), Y = y => t - B - (y - b.y0) / (b.y1 - b.y0) * (t - B - 6)
    const fond = s('svg', { width: l, height: t, 'aria-hidden': 'true' }), cercle = (p, r, c) => s('circle', { cx: p.px, cy: p.py, r, fill: c, stroke: '#fff', 'stroke-width': 1.5 }), pris = []
    this.points = this.P.map(p => Object.assign(p, { px: X(p.x), py: Y(p.loyer) })); this.cadre = [G - 4, 2, l - 2, t - B - 2]
    if (b.ici) { // moins cher et plus près qu'aujourd'hui : tout ce qui est dans ce coin
      const x = X(v.ici.x), y = Y(v.ici.loyer); fond.append(s('rect', { x: G - 4, y, width: x - G + 4, height: t - B - y, fill: '#e6efe2' }))
    }
    for (const y of graduations(b.y0, b.y1, t - B, 38, [50, 100, 200, 500, 1000])) { fond.append(s('line', { x1: G - 4, x2: l, y1: Y(y), y2: Y(y), stroke: '#dfe6e8' })); if (Y(y) > 8) zone.append(h('span', { class: 'cran y', 'aria-hidden': 'true', style: `top:${Y(y)}px` }, euros(y))) }
    for (const x of graduations(b.x0, b.x1, l - G, 58, [5, 10, 15, 20, 30, 60])) if (X(x) > G + 14 && X(x) < l - 22) zone.append(h('span', { class: 'cran x', 'aria-hidden': 'true', style: `left:${X(x)}px` }, duree(x)))
    zone.append(h('span', { class: `cran x nom-axe${v.seul ? '' : ' moyen'}`, 'aria-hidden': 'true' }, v.seul ? 'Trajet' : 'Trajet moyen des deux'))
    for (const p of A) fond.append(cercle(p, 4.5, AUTRE)); for (const p of [...M].reverse()) fond.append(cercle(p, 7, ENCRE))
    this.fort = cercle({ px: -50, py: -50 }, 10, VERT); fond.append(this.fort); zone.prepend(fond)
    const obstacles = this.obstacles = this.points.map(p => ({ x: p.px, y: p.py, ...p.rang === 'autre' ? { r: 4 } : { r: 7, poids: 4 } })), L = []
    if (b.ici) {
      const x = X(v.ici.x), y = Y(v.ici.loyer); zone.append(h('span', { class: 'maison', 'aria-hidden': 'true', style: `left:${x}px;top:${y}px` }, maison())); pris.push([x - 15, y - 15, x + 15, y + 15])
      L.push({ x, y, d: 20, tenu: true, formes: [h('span', { class: 'nomme' }, 'Aujourd’hui')] })
    }
    // le premier de la liste, le moins cher et le plus près : en photo s'il y a la place ; les autres par leur nom, tant que rien ne se couvre
    const phares = [...new Set([M[0], g?.moins, g?.pres].filter(Boolean))]
    for (const p of [...phares, ...M.filter(p => !phares.includes(p))]) {
      const phare = phares.includes(p), im = phare && v.photo(p), mots = () => [h('b', {}, p.commune), phare && h('span', {}, euros(p.loyer))]
      L.push({ x: p.px, y: p.py, p, tenu: phare, formes: [im && h('span', { class: 'nomme image' }, im, h('span', {}, mots())), h('span', { class: 'nomme' }, mots()), phare && h('span', { class: 'nomme' }, h('b', {}, p.commune))].filter(Boolean) })
    }
    for (const x of L) for (const f of x.formes) { f.setAttribute('aria-hidden', 'true'); zone.append(f) }
    const R = placer(L.map(({ x, y, d, tenu, formes }) => ({ x, y, d, tenu, tailles: formes.map(f => [f.offsetWidth, f.offsetHeight]) })), obstacles, this.cadre, pris)
    this.noms = []
    L.forEach((x, k) => x.formes.forEach((f, j) => { const r = R[k]; if (r?.taille !== j) return f.remove(); f.style.left = `${r.boite[0]}px`; f.style.top = `${r.boite[1]}px`; this.noms.push({ f, b: r.boite, p: x.p }) }))
    const tri = [...M].sort((p, q) => p.loyer - q.loyer || q.x - p.x)
    zone.append(h('ul', { class: 'points', 'aria-label': `${seulOuDeux(v.seul)}, du moins cher au plus cher. Les flèches passent d’un endroit à l’autre.` }, tri.map((p, k) => h('li', {}, h('a', { href: v.vers(p), 'data-i': p.i, tabindex: k ? -1 : 0, style: `left:${p.px}px;top:${p.py}px`, 'aria-label': this.mots(p) })))))
    this.dit = null; this.dire(); if (tenu) zone.querySelector(`.points a[data-i="${tenu}"]`)?.focus({ preventScroll: true })
  }
  mots(p) { return `${p.commune}, ${euros(p.loyer)} par mois, ${this.v.seul ? duree(p.a) : `${duree(p.a)} et ${duree(p.b)}`}` }
  /** L'étiquette du point choisi, par-dessus ; les noms qu'elle couvrirait s'effacent le temps qu'elle est là. */
  dire() {
    if (!this.zone) return
    this.dit?.remove(); const p = this.points.find(p => p.i === this.choisi), { v, fort } = this
    for (const a of this.zone.querySelectorAll('.points a')) if (p?.rang === 'meilleur') a.tabIndex = +a.dataset.i === p.i ? 0 : -1
    for (const n of this.noms) n.f.hidden = false
    fort.setAttribute('cx', p?.px ?? -50); fort.setAttribute('cy', p?.py ?? -50); if (!p) return
    const e = this.dit = h('a', { class: 'dit', href: v.vers(p), tabindex: -1, 'aria-hidden': 'true' }, h('b', {}, p.commune), h('span', {}, h('span', {}, euros(p.loyer)), h('span', { class: 'virgule' }, ', '), h('span', {}, v.seul ? duree(p.a) : `${duree(p.a)} et ${duree(p.b)}`)))
    for (const n of this.noms) if (n.p === p) n.f.hidden = true
    this.zone.append(e)
    const formes = ['', 'etroit', 'bref'], tailles = formes.map(f => { e.className = `dit ${f}`; return [e.offsetWidth, e.offsetHeight] }), noirs = this.obstacles.filter(o => o.poids), poser = (d, tenu, T, O = this.obstacles) => placer([{ x: p.px, y: p.py, d, tenu, tailles: T }], O, this.cadre)[0]
    const L = tailles.slice(0, 2), seul = () => { const r = poser(D, false, tailles.slice(2), noirs) ?? poser(18, false, tailles.slice(2), noirs); return r && { ...r, taille: 2 } }
    // un peu plus loin, sur trois lignes, ou le nom seul, plutôt que sur un point de la liste
    const r = poser(D, false, L) ?? poser(18, false, L) ?? poser(27, false, L) ?? poser(D, false, L, noirs) ?? seul() ?? poser(D, true, L); if (!r) return e.remove()
    e.className = `dit ${formes[r.taille]}`
    e.style.left = `${r.boite[0]}px`; e.style.top = `${r.boite[1]}px`
    for (const n of this.noms) if (commun(n.b, r.boite) > 0) n.f.hidden = true
  }
}
const seulOuDeux = seul => seul ? 'Loyer et trajet de chaque endroit' : 'Loyer et trajets de chaque endroit'

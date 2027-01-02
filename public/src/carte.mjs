// La carte : fond de l'IGN recoloré, les loyers posés sur les villes, et les deux trajets du lieu choisi. Chargée au premier besoin.
import * as ml from '../externe/maplibre-gl/maplibre-gl.mjs'
import { h, remplir } from './dom.mjs'
import { couleur } from './trace.mjs'
import { centre, espacer, ranger, glisse } from './etiquettes.mjs'

const FOND = 'https://data.geopf.fr/annexes/ressources/vectorTiles/styles/PLAN.IGN/gris.json', ENCRE = '#0f1613'
const GARDE = { ocs_vegetation_surf: ['fill-color', '#b5dcae'], hydro_surf: ['fill-color', '#64b7ee'], hydro_reseau: ['line-color', '#64b7ee'], routier_route: ['line-color', '#ffffff'] }
const euros = v => `${new Intl.NumberFormat('fr-FR').format(v).replace(/\s/g, '\u00a0')}\u00a0€`

/** Du fond gris de l'IGN, on ne garde que les bois, l'eau, les routes et les noms de villes. */
function recolorer(S) {
  S.layers = S.layers.flatMap(c => {
    const g = GARDE[c['source-layer']]
    if (g && c.type === g[0].split('-')[0] && !/ext[ée]rieur/.test(c.id)) return [{ ...c, paint: { ...c.paint, [g[0]]: g[1], ...c.type === 'fill' && { 'fill-outline-color': g[1], 'fill-opacity': 1 } } }]
    if (c['source-layer'] !== 'toponyme_localite_ponc' || c.type !== 'symbol' || !c.layout?.['text-field']) return []
    const { 'icon-image': _, ...layout } = c.layout
    return [{ ...c, layout, paint: { 'text-color': '#4d5a55', 'text-halo-color': '#eaf0e0', 'text-halo-width': 1.5 } }]
  })
  S.layers.unshift({ id: 'terre', type: 'background', paint: { 'background-color': '#eaf0e0' } }); return S
}
let fond = null
/** Le fond, demandé une fois ; sans lui, les trajets restent dessinés sur un aplat. */
const style = async () => structuredClone(await (fond ??= fetch(FOND, { signal: AbortSignal.timeout(15000) }).then(r => { if (!r.ok) throw new Error(r.status); return r.json() }).then(recolorer)
  .catch(() => { fond = null; return { version: 8, sources: {}, layers: [{ id: 'terre', type: 'background', paint: { 'background-color': '#eaf0e0' } }] } })))
let feuille = null
const habiller = () => feuille ??= new Promise(r => document.head.prepend(h('link', { rel: 'stylesheet', href: new URL('../externe/maplibre-gl/maplibre-gl.css', import.meta.url).href, onload: r, onerror: r })))

const pointilles = (p, q) => ({ type: 'Feature', properties: { pied: 1 }, geometry: { type: 'LineString', coordinates: [p, q] } })
/** Un trajet de `chez` à `but`, en traits : la marche en pointillés, chaque train dans sa couleur, par ses arrêts. */
function traits(chez, but, t) {
  if (!t) return []
  const F = []; let ici = chez
  for (const e of t.etapes) { if (ici[0] !== e.points[0][0] || ici[1] !== e.points[0][1]) F.push(pointilles(ici, e.points[0])); F.push({ type: 'Feature', properties: { c: couleur(e), gare: 1 }, geometry: { type: 'LineString', coordinates: e.points } }); ici = e.points.at(-1) }
  return [...F, pointilles(ici, but), ...t.etapes.flatMap(e => [e.points[0], e.points.at(-1)]).map(p => ({ type: 'Feature', properties: { arret: 1 }, geometry: { type: 'Point', coordinates: p } }))]
}

export class Carte {
  /** `fixe` : une image qui ne se déplace pas ; `doux` : au milieu d'une page, la molette et le doigt font défiler la page, pas la carte ; `auClic(i)` : un loyer touché. */
  static async creer(element, options = {}) { const c = new Carte(); await c.preparer(element, options); return c }
  async preparer(element, { fixe = false, doux = false, auClic }) {
    this.doux = doux
    const [S] = await Promise.all([style(), habiller()])
    this.auClic = auClic; this.pins = []; this.buts = []; this.choisi = null
    const m = this.m = new ml.Map({
      container: element, style: S, bounds: [[2.1, 48.72], [2.6, 49]], minZoom: 7, maxZoom: 16, maxBounds: [[0.6, 47.5], [4.4, 49.9]], interactive: !fixe, dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: false, fadeDuration: 0,
      locale: { 'NavigationControl.ZoomIn': 'Zoomer', 'NavigationControl.ZoomOut': 'Dézoomer', 'Map.Title': 'Carte des lieux proposés' }
    })
    if (!fixe) { m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation(); const doigt = matchMedia('(pointer:coarse)').matches; if (doux) { m.scrollZoom.disable(); if (doigt) m.dragPan.disable() } if (!doigt || doux) m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right') }
    m.addControl(new ml.AttributionControl({ compact: false, customAttribution: '© IGN, arrêts Île-de-France Mobilités' }), 'top-left')
    m.on('zoom', () => this.degager()); m.on('moveend', () => this.degager()); m.on('resize', () => this.degager())
    m.on('idle', () => { element.dataset.dessinee = '' })
    await new Promise(r => m.isStyleLoaded() ? r() : m.once('style.load', r))
    m.addSource('trajets', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, attribution: '' })
    const noms = m.getStyle().layers.find(c => c.type === 'symbol')?.id // les trajets passent sous les noms de villes
    const trait = (id, filter, paint) => m.addLayer({ id, type: 'line', source: 'trajets', filter, layout: { 'line-join': 'round' }, paint }, noms)
    trait('bord', ['has', 'c'], { 'line-color': '#fff', 'line-width': 10 }); trait('pied', ['has', 'pied'], { 'line-color': ENCRE, 'line-width': 3, 'line-dasharray': [1.5, 1] }); trait('train', ['has', 'c'], { 'line-color': ['get', 'c'], 'line-width': 6 })
    m.addLayer({ id: 'arrets', type: 'circle', source: 'trajets', filter: ['has', 'arret'], paint: { 'circle-radius': 4, 'circle-color': '#fff', 'circle-stroke-color': ENCRE, 'circle-stroke-width': 2.5 } })
    // Des images vides sous nos étiquettes et nos repères : les noms de villes du fond, qui cèdent devant elles, ne dépassent pas de dessous
    m.addSource('places', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
    m.addLayer({ id: 'places', type: 'symbol', source: 'places', layout: { 'icon-image': ['get', 'vide'], 'icon-offset': ['get', 'vers'], 'icon-allow-overlap': true, 'icon-padding': 1 } })
  }
  repere(classe, p, balise = 'span', attributs = {}) {
    const mot = h(balise, attributs), e = h('div', { class: `pin ${classe}` }, mot)
    return { p, e, mot, r: new ml.Marker({ element: e }).setLngLat([p.lo, p.la]).addTo(this.m) }
  }
  /** `buts` : les lieux de travail { nom, la, lo } ; `lieux` : les propositions, par ordre d'intérêt ; `trajets` : Map i -> [vers le premier, vers le second]. */
  poser(buts, lieux, trajets) {
    for (const x of [...this.pins, ...this.buts]) x.r.remove()
    this.trajets = trajets; this.travail = buts
    this.buts = buts.filter((b, k) => !k || b.la !== buts[0].la || b.lo !== buts[0].lo).map(b => { const x = this.repere('but', b); x.mot.textContent = b.nom.split(',')[0]; return x })
    this.pins = lieux.map(p => { const x = this.repere('prix', p, 'button', { type: 'button', tabindex: -1 }); x.e.addEventListener('click', e => { e.stopPropagation(); this.auClic?.(p.i) }); return x }) // au clavier, la liste mène aux mêmes lieux
    this.choisi = null
  }
  /** Montre un lieu et ses deux trajets. */
  choisir(i) {
    if (this.choisi === i) return
    this.choisi = i; const x = this.pins.find(x => x.p.i === i), T = x && this.trajets.get(i); this.arrets = (T ?? []).flatMap(t => (t?.etapes ?? []).flatMap(e => [e.points[0], e.points.at(-1)]))
    for (const y of this.pins) { y.e.classList.toggle('oui', y === x); remplir(y.mot, h('b', {}, y.p.commune), ' ', h('span', {}, euros(y.p.loyer))) }
    this.m.getSource('trajets').setData({ type: 'FeatureCollection', features: T ? T.flatMap((t, k) => traits([x.p.lo, x.p.la], [this.travail[k].lo, this.travail[k].la], t)) : [] })
    this.degager()
    if (!x || !this.marges) return
    // trop près du bord, ou sous la fiche : son étiquette serait coupée
    const { x: gx, y: gy } = this.m.project([x.p.lo, x.p.la]), e = this.m.getContainer(), g = this.marges
    if (gx < 30 || gx > e.clientWidth - 30 || gy < 50 || gy > e.clientHeight - Math.max(30, g.bottom - 30)) this.cadrer(g)
  }
  degager() {
    const e = this.m.getContainer(), bas = this.marges?.bottom ?? 0, cadre = { l: e.clientWidth, t: e.clientHeight - (bas > 100 ? bas - 24 : 0) }, ou = new Map([...this.pins, ...this.buts].map(x => [x, this.m.project([x.p.lo, x.p.la])]))
    // Le lieu choisi, puis les autres par ordre d'intérêt : un point qui mordrait sur un autre attend qu'on s'approche, sauf parmi les favoris, tous montrés ; un lieu de travail au même endroit garde son nom, sans son carré
    const oui = this.pins.find(x => x.p.i === this.choisi), tous = [...oui ? [oui] : [], ...this.pins.filter(x => x !== oui)], libre = espacer(tous.map(x => ({ x: ou.get(x).x, y: ou.get(x).y, r: x === oui ? 12 : 8 }))).map(l => l || this.doux)
    tous.forEach((x, k) => x.e.classList.toggle('attend', !libre[k])); const vus = tous.filter((x, k) => libre[k])
    for (const b of this.buts) b.e.classList.toggle('sans', vus.some(x => Math.hypot(ou.get(x).x - ou.get(b).x, ou.get(x).y - ou.get(b).y) < (x === oui ? 22 : 15)))
    const L = [...oui ? [oui] : [], ...this.buts, ...vus.filter(x => x !== oui)]
    const P = L.map(x => { const { x: a, y: b } = ou.get(x), reste = x === oui || this.buts.includes(x); return { x: a, y: b, ...this.taille(x), reste, tenu: this.doux, cotes: ['haut', 'bas', 'droite', 'gauche'] } }), cotes = ranger(P, cadre)
    L.forEach((x, k) => { x.e.dataset.cote = cotes[k] ?? 'point'; x.e.style.setProperty('--glisse', `${glisse(P[k], cotes[k], cadre)}px`) })
    // Sans étiquette et sous celle d'un autre, un point n'est plus qu'un bout de rond : il attend aussi
    if (!this.doux) L.forEach((x, k) => cotes[k] || x.e.classList.toggle('attend', P.some((q, j) => { if (!cotes[j]) return false; const [dx, dy] = centre(q, cotes[j], cadre); return Math.abs(q.x + dx - P[k].x) < q.l / 2 + 6 && Math.abs(q.y + dy - P[k].y) < q.t / 2 + 6 })))
    this.reserver([...L.flatMap((x, k) => [[x.p, 22, 22, 0, 0], ...cotes[k] ? [[x.p, P[k].l, P[k].t, ...centre(P[k], cotes[k], cadre)]] : []]), ...(this.arrets ?? []).map(([lo, la]) => [{ lo, la }, 14, 14, 0, 0])])
  }
  /** Garde libres des places { lo, la }, largeur, hauteur, décalage du centre à droite et en bas. */
  reserver(L) {
    const features = L.map(([p, l, t, x, y]) => {
      const vide = `vide-${l = Math.ceil(l)}-${t = Math.ceil(t)}`; if (!this.m.hasImage(vide)) this.m.addImage(vide, { width: l, height: t, data: new Uint8Array(4 * l * t) })
      return { type: 'Feature', properties: { vide, vers: [Math.round(x), Math.round(y)] }, geometry: { type: 'Point', coordinates: [p.lo, p.la] } }
    }), cle = JSON.stringify(features); if (cle === this.places) return
    this.places = cle; this.m.getSource('places').setData({ type: 'FeatureCollection', features })
  }
  /** Taille de l'étiquette, mesurée une fois par texte ; celle du lieu choisi est plus grande. */
  taille(x) { const t = x.mot.textContent + x.e.classList.contains('oui'); if (x.texte !== t) { const c = x.e.dataset.cote; x.e.dataset.cote = 'haut'; x.dim = { l: x.mot.offsetWidth, t: x.mot.offsetHeight }; x.texte = t; x.e.dataset.cote = c ?? 'haut' } return x.dim }
  /** Cadre les lieux de travail et les propositions, ou le seul lieu choisi avec ses trajets. `marges` : ce que la page pose par-dessus. */
  cadrer(marges, seul = false) {
    this.marges = marges; this.m.resize() // la carte a pu être cachée depuis : sans cela, elle se cadre sur son ancienne taille
    const P = [...this.buts, ...this.pins].map(x => [x.p.lo, x.p.la]); if (seul) for (const t of this.trajets.get(this.choisi) ?? []) for (const e of t?.etapes ?? []) P.push(...e.points)
    this.m.fitBounds(P.reduce((b, p) => b.extend(p), new ml.LngLatBounds()), { padding: marges, maxZoom: 14, animate: false }); this.degager()
  }
  fermer() { this.m.remove() }
}

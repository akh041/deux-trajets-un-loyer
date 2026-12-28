// Carte : fond de l'IGN, carrés de 200 m dessinés en WebGL sous les noms de lieux, repères des adresses et des propositions.
import * as ml from '../externe/maplibre-gl/maplibre-gl.mjs'
import { placer } from './etiquettes.mjs'

const FOND = 'https://data.geopf.fr/annexes/ressources/vectorTiles/styles/PLAN.IGN/gris.json'
/** Du meilleur (foncé) au moins bon (clair) : une seule teinte. */
export const TEINTES = ['#5c0f45', '#98246b', '#cc5590', '#e893b8', '#f6cfe0']
const rvb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), RAMPE = TEINTES.map(rvb)

async function style() {
  try {
    const r = await fetch(FOND, { signal: AbortSignal.timeout(15000) })
    if (!r.ok) throw new Error(r.status)
    return await r.json()
  } catch { return { version: 8, sources: {}, layers: [{ id: 'fond', type: 'background', paint: { 'background-color': '#eceae6' } }] } }
}

/** Calque de carrés : quatre coins fixes par lieu, une couleur par lieu ; un carré transparent n'est pas dessiné. */
class Carres {
  id = 'carres'; type = 'custom'; renderingMode = '2d'
  constructor(coins) {
    this.n = coins.length / 8
    this.origine = ml.MercatorCoordinate.fromLngLat([2.35, 48.86])
    this.position = new Float32Array(coins.length)
    for (let i = 0; i < coins.length; i += 2) {
      const m = ml.MercatorCoordinate.fromLngLat([coins[i], coins[i + 1]])
      this.position[i] = (m.x - this.origine.x) * 2 ** 16; this.position[i + 1] = (m.y - this.origine.y) * 2 ** 16
    }
    this.couleur = new Uint8Array(this.n * 4)
  }
  onAdd(carte, gl) {
    this.carte = carte
    const S = (type, texte) => { const s = gl.createShader(type); gl.shaderSource(s, texte); gl.compileShader(s); return s }
    const p = this.programme = gl.createProgram()
    gl.attachShader(p, S(gl.VERTEX_SHADER, `#version 300 es
      uniform mat4 m; in vec4 ab; in vec4 cd; in vec4 couleur; out vec4 c;
      void main() { int k = gl_VertexID; vec2 p = k == 0 ? ab.xy : k == 1 ? ab.zw : k == 2 ? cd.zw : cd.xy; gl_Position = couleur.a == 0. ? vec4(2., 2., 2., 1.) : m * vec4(p, 0., 1.); c = vec4(couleur.rgb * couleur.a, couleur.a); }`))
    gl.attachShader(p, S(gl.FRAGMENT_SHADER, `#version 300 es
      precision mediump float; in vec4 c; out vec4 f; void main() { f = c; }`))
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    this.m = gl.getUniformLocation(p, 'm'); this.vao = gl.createVertexArray(); this.tampon = gl.createBuffer()
    gl.bindVertexArray(this.vao)
    const attribut = (nom, type, normal, pas, debut) => { const a = gl.getAttribLocation(p, nom); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, type, normal, pas, debut); gl.vertexAttribDivisor(a, 1) }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, this.position, gl.STATIC_DRAW)
    attribut('ab', gl.FLOAT, false, 32, 0); attribut('cd', gl.FLOAT, false, 32, 16)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tampon); gl.bufferData(gl.ARRAY_BUFFER, this.couleur, gl.DYNAMIC_DRAW)
    attribut('couleur', gl.UNSIGNED_BYTE, true, 0, 0)
    gl.bindVertexArray(null); this.change = false
  }
  render(gl, { defaultProjectionData: { mainMatrix: M } }) {
    // Origine déplacée à Paris : la précision simple suffit alors à tous les zooms
    const { x, y } = this.origine, e = 2 ** -16, m = Float32Array.from(M, (v, i) => i < 8 ? v * e : i < 12 ? v : M[i - 12] * x + M[i - 8] * y + v)
    gl.useProgram(this.programme); gl.uniformMatrix4fv(this.m, false, m); gl.bindVertexArray(this.vao)
    if (this.change) { gl.bindBuffer(gl.ARRAY_BUFFER, this.tampon); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.couleur); this.change = false }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); gl.bindVertexArray(null)
  }
}

const MARGES = { top: 64, left: 40, right: 50, bottom: 40 }
const cadre = points => points.reduce((b, { la, lo }) => b.extend([lo, la]), new ml.LngLatBounds())

export class Carte {
  /** `auSurvol(k)` rend le contenu de l'infobulle du carré k ; `auClic(k, point)`, k valant -1 s'il n'y a pas de carré à cet endroit ; `autour` : points à montrer d'emblée. */
  static async creer(element, options) { const c = new Carte(); await c.preparer(element, options); return c }
  async preparer(element, { auSurvol, auClic, autour = [] }) {
    const doigt = this.doigt = matchMedia('(pointer: coarse)').matches // pas de survol au doigt : l'infobulle posée par `annoncer` reste
    const m = this.m = new ml.Map({
      container: element, style: await style(), bounds: autour.length > 1 ? cadre(autour) : [[1.95, 48.62], [2.75, 49.05]], fitBoundsOptions: { padding: MARGES, maxZoom: 13 }, minZoom: 7, maxZoom: 16, maxBounds: [[0.6, 47.5], [4.4, 49.9]],
      dragRotate: false, pitchWithRotate: false, touchPitch: false, cooperativeGestures: doigt, attributionControl: false,
      locale: { 'CooperativeGesturesHandler.MobileHelpText': 'Utilisez deux doigts pour déplacer la carte', 'NavigationControl.ZoomIn': 'Zoomer', 'NavigationControl.ZoomOut': 'Dézoomer', 'AttributionControl.ToggleAttribution': 'Afficher les sources', 'Map.Title': 'Carte des lieux possibles', 'Popup.Close': 'Fermer' }
    })
    m.touchZoomRotate.disableRotation(); m.keyboard.disableRotation()
    m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')
    m.addControl(new ml.AttributionControl({ compact: true, customAttribution: '© IGN · © contributeurs OpenStreetMap · Île-de-France Mobilités · ANIL · Insee' }), 'bottom-right')
    if (element.clientWidth < 900) m.once('idle', () => element.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))
    this.bulle = new ml.Popup({ closeButton: false, closeOnClick: false, offset: 10, maxWidth: '260px', className: 'bulle' })
    this.reperes = []; this.adresses = []
    m.on('mousemove', e => {
      if (doigt || e.originalEvent.target !== m.getCanvas()) return // au-dessus d'un repère ou de l'infobulle
      const k = this.sous(e.lngLat)
      m.getCanvas().style.cursor = k < 0 ? '' : 'pointer'
      if (k < 0) this.bulle.remove(); else this.bulle.setLngLat(this.centre(k)).setDOMContent(auSurvol(k)).addTo(m)
    })
    m.on('zoomend', () => this.degager())
    for (const t of ['dragstart', 'zoomstart']) m.on(t, e => { if (!e.seule) this.bougee = true }) // une fois prise en main, la carte ne bouge plus seule
    m.on('mouseout', () => { if (!doigt) this.bulle.remove() })
    m.on('click', e => { const r = doigt && this.repereSous(e.point); if (r) r.click(); else if (this.carres) auClic(this.sous(e.lngLat, true), { la: e.lngLat.lat, lo: e.lngLat.lng }) })
    await new Promise(r => m.isStyleLoaded() ? r() : m.once('style.load', r))
  }
  /** Coins [longitude, latitude] × 4 de chaque carré. */
  poser(coins) {
    this.coins = coins; this.carres = new Carres(coins)
    const noms = this.m.getStyle().layers.find(l => l.type === 'symbol')
    this.m.addLayer(this.carres, noms?.id)
  }
  centre(k) { const c = this.coins, o = 8 * k; return [(c[o] + c[o + 4]) / 2, (c[o + 1] + c[o + 5]) / 2] }
  /** Carré le plus proche du point, à 160 m au plus, parmi les visibles ou parmi tous ; -1 sinon. */
  sous({ lng, lat }, tous = false) {
    if (!this.carres) return -1
    let r = -1, d = (160 / 111320) ** 2
    for (let k = 0; k < this.carres.n; k++) if (tous || this.carres.couleur[4 * k + 3]) { const [x, y] = this.centre(k), e = ((x - lng) * .658) ** 2 + (y - lat) ** 2; if (e < d) { d = e; r = k } }
    return r
  }
  /** valeurs[k] (NaN : carré absent), colorées de `min` (foncé) à `max` (clair). */
  colorer(valeurs, min, max) {
    const { couleur } = this.carres
    valeurs.forEach((v, k) => {
      if (Number.isNaN(v)) { couleur[4 * k + 3] = 0; return }
      const x = Math.min(1, Math.max(0, (v - min) / (max - min || 1))) * (RAMPE.length - 1), i = Math.min(RAMPE.length - 2, Math.floor(x))
      for (let c = 0; c < 3; c++) couleur[4 * k + c] = RAMPE[i][c] + (x - i) * (RAMPE[i + 1][c] - RAMPE[i][c])
      couleur[4 * k + 3] = 205
    })
    this.carres.change = true; this.m.triggerRepaint()
  }
  effacer() { if (this.carres) { this.carres.couleur.fill(0); this.carres.change = true; this.m.triggerRepaint() } this.proposer([]); this.choisir(null); this.bulle.remove() }
  /** Étiquettes du travail de A, de celui de B, de l'annonce ouverte, puis des autres annonces ({ …, etiquette, ecartee }) ; une adresse absente n'en a pas. */
  situer(adresses) {
    for (const r of this.adresses) r.remove()
    this.adresses = adresses.flatMap((a, k) => {
      if (!a) return []
      const e = document.createElement('div')
      e.className = 'adresse ' + (['a', 'b', 'ici'][k] ?? 'gardee') + (a.ecartee ? ' ecartee' : ''); e.textContent = ['A', 'B', 'Ici'][k] ?? a.etiquette; e.title = a.nom
      return [new ml.Marker({ element: e }).setLngLat([a.lo, a.la]).addTo(this.m)]
    })
    this.degager()
  }
  /** Rend chaque numéro lisible et cliquable : ceux qui se recouvrent s'écartent de quelques pixels, et les étiquettes d'adresses vont du côté le plus libre, reliées à leur point par un trait. */
  degager() {
    const vrais = this.reperes.map(({ r }) => this.m.project(r.getLngLat())), pris = vrais.map(({ x, y }) => ({ x, y })), pas = Math.min(26, ...this.reperes.map(({ r }) => r.getElement().offsetWidth)) + 1
    for (let tour = 0; tour < 40; tour++) for (let i = 0; i < pris.length; i++) for (let j = 0; j < i; j++) {
      let x = pris[i].x - pris[j].x, y = pris[i].y - pris[j].y, d = Math.max(Math.abs(x), Math.abs(y)) // par carrés : c’est ainsi que se mesure une cible tactile
      if (d >= pas - .5) continue
      if (d < 1) { x = 1; y = 0; d = 1 } // au même endroit : côte à côte
      const e = (pas - d) / 2 / d
      pris[i].x += e * x; pris[i].y += e * y; pris[j].x -= e * x; pris[j].y -= e * y
    }
    this.reperes.forEach(({ r }, k) => r.setOffset([pris[k].x - vrais[k].x, pris[k].y - vrais[k].y]))
    const places = placer(this.adresses.map(r => { const { x, y } = this.m.project(r.getLngLat()); return { x, y, large: r.getElement().offsetWidth / 2 || 17 } }), pris, pas / 2 + 3.5, { large: this.m.getContainer().clientWidth, haut: this.m.getContainer().clientHeight })
    this.adresses.forEach((r, k) => {
      const { x, y, d, angle } = places[k], s = r.getElement().style
      r.setOffset([x, y]); s.setProperty('--trait', d + 'px'); s.setProperty('--angle', angle + 180 + 'deg')
    })
  }
  /** Propositions numérotées ; `choisir(i)` au clic. */
  proposer(P, choisir) {
    for (const { r } of this.reperes) r.remove()
    this.reperes = P.map((p, n) => {
      const e = document.createElement('button')
      e.className = 'repere'; e.tabIndex = -1; e.textContent = n + 1; // au clavier, la liste mène aux mêmes fiches
      e.setAttribute('aria-label', `Proposition ${n + 1}, ${p.commune}`)
      e.addEventListener('click', v => { v.stopPropagation(); choisir(p.i) })
      return { i: p.i, r: new ml.Marker({ element: e }).setLngLat([p.lo, p.la]).addTo(this.m) }
    })
    this.degager()
  }
  /** Repère numéroté dont le centre est le plus proche, à 22 px au plus : un doigt tombe souvent à côté. */
  repereSous({ x, y }) {
    let mieux = null, d = 22
    for (const { r } of this.reperes) { const p = this.m.project(r.getLngLat()).add(r.getOffset()), e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; mieux = r.getElement() } }
    return mieux
  }
  /** Montre un point s'il est hors du cadre. */
  voir({ la, lo }) { if (!this.m.getBounds().contains([lo, la])) this.m.easeTo({ center: [lo, la] }) }
  /** Trace le contour des carrés `ks` (aucun : l'efface), et le montre en entier d'assez près. */
  entourer(ks, montrer = false) {
    const bords = new Map(), coin = o => [this.coins[o], this.coins[o + 1]], cle = p => p.map(v => v.toFixed(5)).join()
    // un côté commun à deux carrés n'est pas au bord
    for (const k of ks) for (let c = 0; c < 4; c++) { const p = coin(8 * k + 2 * c), q = coin(8 * k + 2 * ((c + 1) % 4)), n = [cle(p), cle(q)].sort().join(' '); bords.has(n) ? bords.set(n, null) : bords.set(n, [p, q]) }
    const data = { type: 'MultiLineString', coordinates: [...bords.values()].filter(Boolean) }, source = this.m.getSource('contour')
    if (source) source.setData(data)
    else if (ks.length) {
      this.m.addSource('contour', { type: 'geojson', data, attribution: '' })
      for (const [id, couleur, large] of [['contour-fond', '#fff', 5], ['contour', '#221a26', 2.5]]) this.m.addLayer({ id, type: 'line', source: 'contour', layout: { 'line-cap': 'round' }, paint: { 'line-color': couleur, 'line-width': large } })
    }
    if (!montrer || !ks.length) return
    const P = ks.map(k => this.centre(k))
    this.m.fitBounds(P.reduce((b, p) => b.extend(p), new ml.LngLatBounds()), { padding: 60, maxZoom: 12 }, { seule: true })
  }
  choisir(p) {
    this.choix?.remove(); this.choix = null
    let connu = false
    for (const { i, r } of this.reperes) { r.getElement().classList.toggle('choisi', i === p?.i); connu ||= i === p?.i }
    if (!p) return
    if (!connu) { const e = document.createElement('div'); e.className = 'repere choisi libre'; this.choix = new ml.Marker({ element: e }).setLngLat([p.lo, p.la]).addTo(this.m) }
    this.voir(p)
  }
  /** Infobulle qui reste, pour les écrans où la fiche est hors de vue. */
  annoncer({ la, lo }, contenu) {
    const boite = this.m.getContainer(); if (boite.clientHeight < 300) { boite.classList.add('grande'); this.m.resize() } // la petite carte de l'exemple couperait la bulle et son bouton
    this.bulle.setLngLat([lo, la]).setDOMContent(contenu).addTo(this.m)
  }
  /** Centres des carrés colorés. */
  zone() { const L = []; for (let k = 0; k < (this.carres?.n ?? 0); k++) if (this.carres.couleur[4 * k + 3]) L.push(this.centre(k)); return L }
  /** Vrai si la zone colorée sort du cadre, sauf si la personne a déplacé la carte. */
  deborde(points) { const vue = this.m.getBounds(); return !this.bougee && [...points.map(({ la, lo }) => [lo, la]), ...this.zone()].some(p => !vue.contains(p)) }
  /** Montre les points et toute la zone colorée, au plus près ; `cache` : { large, haut } de la légende posée dans le coin en bas à gauche, qui ne doit rien couvrir. */
  cadrer(points, cache) {
    const L = [...points.map(({ la, lo }) => [lo, la]), ...this.zone()]
    if (!L.length) return
    const b = L.reduce((b, p) => b.extend(p), new ml.LngLatBounds()), { clientWidth: l, clientHeight: h } = this.m.getContainer(), M = L.map(p => ml.MercatorCoordinate.fromLngLat(p))
    const vue = padding => this.m.cameraForBounds(b, { padding, maxZoom: 13 })
    const couvre = ({ center, zoom }) => { const o = ml.MercatorCoordinate.fromLngLat(center), e = 512 * 2 ** zoom; return M.some(({ x, y }) => (x - o.x) * e + l / 2 < cache.large && (y - o.y) * e + h / 2 > h - cache.haut) }
    if (h < 300) { const petite = { top: 34, left: 20, right: 20, bottom: 12 }; const c = this.m.cameraForBounds(b, { padding: petite, maxZoom: 13 }); if (c) { this.bougee = false; this.m.easeTo({ ...c, duration: 0 }, { seule: true }) } return }
    let choix = vue(MARGES)
    if (cache && (!choix || couvre(choix))) choix = [vue({ ...MARGES, bottom: cache.haut }), vue({ ...MARGES, left: cache.large })].filter(Boolean).sort((x, y) => y.zoom - x.zoom)[0]
    if (!choix) return
    this.bougee = false
    this.m.easeTo({ ...choix, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500 }, { seule: true })
  }
}

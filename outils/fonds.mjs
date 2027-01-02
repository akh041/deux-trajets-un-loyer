// Dessine d'avance le fond de la petite carte de chaque page de ville (bois, eau, rues, voies, noms) avec les tuiles « Plan IGN » : public/fonds/<code>.webp. À relancer seulement si une ville s'ajoute ou si ses carrés changent ; un nouvel horaire n'y touche pas.
// npm i --no-save playwright-core ; node outils/servir.mjs 8123 ; NAVIGATEUR=<chemin de Chrome ou d'Edge> node outils/fonds.mjs [codes]. PLAYWRIGHT=<url du module> s'il est installé ailleurs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { H_CARTE, L_CARTE, PUBLIC, VILLES, calculer } from './pages-villes.mjs'
import { recherche } from './publie.mjs'
import { versDegres } from '../public/src/lieux.mjs'

export const FONDS = new URL('fonds/', PUBLIC), CADRES = new URL('fonds.json', import.meta.url) // le cadre de chaque image déjà dessinée, relu par les tests
const SITE = process.env.SITE ?? 'http://127.0.0.1:8123/', rad = Math.PI / 180

/** Dans la page : un fond, rendu en WebP. Les noms coupés par un bord, ou à moitié cachés par un repère, sont retirés. */
async function dessinerFond({ site, l, h, la, lo, zoom, cap, villes, points, carres }) {
  const ml = await import(`${site}externe/maplibre-gl/maplibre-gl.mjs`), EAU = '#64b7ee', BOIS = '#cfe6c6', TERRE = '#eaf0e0', FR = ['Source Sans Pro Regular']
  const S = window.style ??= await (await fetch('https://data.geopf.fr/annexes/ressources/vectorTiles/styles/PLAN.IGN/gris.json')).json(), ign = Object.keys(S.sources)[0]
  const ouvrir = async (style, plus, k = 1) => {
    const e = document.createElement('div'); e.style.cssText = `width:${l * k}px;height:${h * k}px`; document.body.replaceChildren(e)
    const m = new ml.Map({ container: e, style, center: [lo, la], zoom: zoom + plus, bearing: cap, pixelRatio: k > 1 ? .2 : 1, interactive: false, attributionControl: false, fadeDuration: 0, canvasContextAttributes: { preserveDrawingBuffer: true } })
    const pause = ms => new Promise(r => setTimeout(r, ms)), pret = async () => { const debut = Date.now(); for (let suite = 0; suite < 3;) { await pause(60); suite = m.loaded() && m.areTilesLoaded() ? suite + 1 : 0; if (Date.now() - debut > 15000) throw new Error(`fond trop long à venir (carte ${m.loaded()}, tuiles ${m.areTilesLoaded()})`) } m.redraw() }; await pret(); return { m, pret }
  }
  // à cette échelle, l'IGN ne nomme ni l'eau ni les quartiers : leurs noms sont lus dans ses tuiles plus fines, ceux des quartiers dans la ville seulement
  const plus = Math.max(0, 14.05 - zoom), fin = await ouvrir({ version: 8, sources: S.sources, glyphs: S.glyphs, layers: ['toponyme_hydro_lin', 'toponyme_localite_ponc'].map((c, k) => ({ id: c, type: k ? 'circle' : 'line', source: ign, 'source-layer': c, paint: k ? { 'circle-opacity': 0 } : { 'line-opacity': 0 } })) }, plus, 2 ** plus)
  const lus = c => fin.m.querySourceFeatures(ign, { sourceLayer: c }).map(f => ({ type: 'Feature', properties: { ...f.properties }, geometry: f.geometry }))
  const cours = lus('toponyme_hydro_lin').filter(f => /^(la |l['’]|le |canal|bras|rivière)/i.test(f.properties.texte ?? '')), quartiers = lus('toponyme_localite_ponc').filter(f => !/COMMUNE/.test(f.properties.symbo ?? '') && /^TYPO_A_[3-6]$/.test(f.properties.txt_typo ?? '') && f.geometry.type === 'Point' && carres.some(([la, lo]) => Math.hypot(la - f.geometry.coordinates[1], (lo - f.geometry.coordinates[0]) * .66) < .002))
  fin.m.remove()
  const point = (p, properties) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [p.lo, p.la] } }), F = features => ({ type: 'geojson', data: { type: 'FeatureCollection', features } }), grand = t => t[0].toUpperCase() + t.slice(1).replace(/'/g, '’')
  const nommes = L => L.map(f => ({ ...f, properties: { nom: grand(f.properties.texte) } }))
  const mot = (id, taille, encre, halo, plus = {}) => ({ id, type: 'symbol', source: id, layout: { 'text-field': ['get', 'nom'], 'text-font': FR, 'text-size': taille, 'text-padding': 12, 'text-max-width': 7, 'text-line-height': 1, ...plus }, paint: { 'text-color': encre, 'text-halo-color': halo, 'text-halo-width': 4 } })
  const style = {
    version: 8, glyphs: S.glyphs, sources: { ...S.sources, cours: F([]), quartiers: F(nommes(quartiers)), villes: F(villes.map(v => point(v, { nom: v.nom, rang: -v.n }))), reperes: F(points.map(p => point(p, { nom: 'OO' }))) },
    layers: [{ id: 'terre', type: 'background', paint: { 'background-color': TERRE } }, ...S.layers.flatMap(c => {
      const s = c['source-layer'], plein = { ocs_vegetation_surf: BOIS, hydro_surf: EAU }[s]
      if (plein && c.type === 'fill') return [{ ...c, paint: { 'fill-color': plein, 'fill-outline-color': plein } }]
      if (c.type === 'line' && (s === 'hydro_reseau' || s === 'routier_route')) return [{ ...c, paint: { ...c.paint, 'line-color': s === 'routier_route' ? '#ffffff' : EAU } }]
      return s === 'ferre' && / voie normale$/.test(c.id) ? [{ ...c, paint: { 'line-color': '#8b9691', 'line-width': 2.5 } }] : []
    }), mot('quartiers', 38, '#4d5a55', '#f3f7ec'), mot('cours', 34, '#0b4f7d', '#d6ecfa', { 'text-rotate': ['get', 'angle'], 'text-max-width': 40, 'text-allow-overlap': true }), mot('villes', 42, '#0f1613', '#f3f7ec', { 'symbol-sort-key': ['get', 'rang'] }),
      { id: 'reperes', type: 'symbol', source: 'reperes', layout: { 'text-field': 'OO', 'text-font': FR, 'text-size': 64, 'text-allow-overlap': true }, paint: { 'text-opacity': 0 } }]
  }
  const { m, pret } = await ouvrir(style, 0), couches = ['villes', 'quartiers'], retires = { villes: new Set(), quartiers: new Set() }
  // chaque cours d'eau nommé une fois, là où son tracé est le plus droit, loin des bords et des repères
  const R = points.map(p => m.project([p.lo, p.la])), places = new Map()
  for (const { properties: { nom }, geometry: g } of nommes(cours)) for (const L of g.type === 'LineString' ? [g.coordinates] : g.coordinates) {
    const P = L.map(c => m.project(c)), large = nom.length * 17 + 10
    for (let i = 0; i < P.length; i++) { const j = P.findIndex((q, k) => k > i && Math.hypot(q.x - P[i].x, q.y - P[i].y) >= large); if (j < 0) continue
      const a = P[i], b = P[j], d = Math.hypot(b.x - a.x, b.y - a.y), ecart = Math.max(...P.slice(i, j + 1).map(q => Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) / d)), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2
      const dx = Math.abs(b.x - a.x) / d * large / 2 + 24, dy = Math.abs(b.y - a.y) / d * large / 2 + 24; if (d > large * 1.6 || ecart > 26 || x < dx || y < dy || x > l - dx || y > h - dy || R.some(p => Math.hypot(p.x - x, p.y - y) < 48 + large / 2)) continue
      const note = ecart + Math.abs(Math.atan((b.y - a.y) / (b.x - a.x || 1e-6))) * 12; if (note < (places.get(nom)?.note ?? Infinity)) places.set(nom, { note, angle: Math.atan((b.y - a.y) / (b.x - a.x || 1e-6)) * 180 / Math.PI, p: m.unproject([x, y]) })
    }
  }
  m.getSource('cours').setData({ type: 'FeatureCollection', features: [...places].map(([nom, { angle, p }]) => point({ lo: p.lng, la: p.lat }, { nom, angle })) }); await pret()
  for (let n = 0; n < 12; n++) {
    const coupes = [[[0, 0], [l, 3]], [[0, h - 3], [l, h]], [[0, 0], [3, h]], [[l - 3, 0], [l, h]]].flatMap(b => m.queryRenderedFeatures(b, { layers: couches })); if (!coupes.length) break
    for (const f of coupes) retires[f.layer.id].add(f.properties.nom)
    for (const c of couches) m.setFilter(c, ['!', ['in', ['get', 'nom'], ['literal', [...retires[c]]]]]); m.triggerRepaint(); await pret()
  }
  const noms = [...couches, 'cours'].map(c => [...new Set(m.queryRenderedFeatures({ layers: [c] }).map(f => f.properties.nom))]), image = m.getCanvas().toDataURL('image/webp', .75); m.remove(); return { image, noms }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright-core'), codes = process.argv[2]?.split(',') ?? VILLES, R = recherche(false), { lieux } = R, V = await calculer(R, codes), cadres = existsSync(CADRES) ? JSON.parse(readFileSync(CADRES, 'utf8')) : {}
  /** Les villes voisines, chacune nommée au milieu de ce qu'on en voit ; `n` : ses locataires visibles. */
  const voisines = (code, { x, y, z }) => {
    const C = new Map(); for (const [i, c] of lieux.commune.entries()) {
      const { code: k, nom } = lieux.communes[c], demi = Math.min(nom.length, 14) * 11 + 14; if (k === code) continue
      if (Math.abs(lieux.est[i] - x) * 2 * z < L_CARTE - demi && Math.abs(lieux.nord[i] - y) * 2 * z < H_CARTE - 50) { const v = C.get(c) ?? { nom: nom.replace(/ Arrondissement$/, ''), n: 0, k: 0, la: 0, lo: 0 }, n = lieux.locataires[i]; v.k++; v.n += n; v.la += n * lieux.la[i]; v.lo += n * lieux.lo[i]; C.set(c, v) }
    }
    return [...C.values()].filter(v => v.n && v.k > 2).map(v => ({ nom: v.nom, n: v.n, la: v.la / v.n, lo: v.lo / v.n }))
  }
  mkdirSync(FONDS, { recursive: true })
  const noter = () => writeFileSync(CADRES, JSON.stringify(Object.fromEntries(VILLES.filter(c => cadres[c]).map(c => [c, cadres[c]])), null, 1) + '\n')
  const n = await chromium.launch({ executablePath: process.env.NAVIGATEUR, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  try {
    const file = [...V]; await Promise.all([0, 1, 2].map(async () => {
      const p = await (await n.newContext({ viewport: { width: 2 * L_CARTE, height: 2 * H_CARTE } })).newPage(); await p.goto(`${SITE}credits.html`)
      for (let v; v = file.shift();) {
        const { x, y, z } = v.dessin.cadre, [la, lo] = versDegres(x, y), [haut, cote] = versDegres(x, y + 1000), cap = Math.atan2((cote - lo) * Math.cos(la * rad), haut - la) / rad // le nord de la grille penche de 6 degrés à Paris
        const demande = { site: SITE, l: 2 * L_CARTE, h: 2 * H_CARTE, la, lo, cap, zoom: Math.log2(2 * z * 40075016.686 / 512 * Math.cos(la * rad)), villes: voisines(v.code, v.dessin.cadre), carres: v.carres, points: v.departs.map(d => ({ la: d.point.la, lo: d.point.lo })) }
        let rendu; for (let essai = 1; !rendu; essai++) try { rendu = await p.evaluate(dessinerFond, demande) } catch (e) { console.log(v.commune, essai > 3 ? 'ABANDON' : 'nouvel essai', e.message.split('\n')[0]); if (essai > 3) break } // l'IGN laisse parfois une tuile sans réponse
        if (!rendu) { process.exitCode = 1; continue } // à redemander seule : node outils/fonds.mjs <code>
        const { image, noms } = rendu
        const b = Buffer.from(image.split(',')[1], 'base64'); writeFileSync(new URL(`${v.code}.webp`, FONDS), b); cadres[v.code] = [x, y, z]; noter(); console.log(v.commune, Math.round(b.length / 1024), 'Ko', noms.map(l => l.join(', ')).join(' | '))
      }
    }))
  } finally { await n.close() }
}

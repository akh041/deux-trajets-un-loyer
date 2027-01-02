// Ce qu'on trouve à pied d'un carré de 200 m : bords de l'eau, grand parc, bois, marché. La table est faite par outils/alentours.mjs.
import { sections } from './reseau.mjs'

/** Table publiée -> fonction : carré -> [{ nom, pluriel, fort, m }], une ou deux choses à `m` minutes de marche, ou [] s'il n'y a rien à en dire. `proches(carré)` : { eau, parc }, le bord de l'eau et le grand parc ou bois les plus proches, s'il y en a à 12 min au plus. */
export function lireAlentours(ab) {
  const { meta: { lieux }, s } = sections(ab), rang = new Map(); let i = 0; s.ecart.forEach((d, k) => rang.set(i += d, k))
  const chose = (n, m) => { const [nom, pluriel, fort] = lieux[n]; return { nom, pluriel: !!pluriel, fort: !!fort, m } }
  const lire = i => { const k = rang.get(i); return k === undefined ? [] : [chose(s.un[k], s.minUn[k]), ...s.deux[k] ? [chose(s.deux[k] - 1, s.minDeux[k])] : []] }
  const proche = (q, m, k) => q[k] ? chose(q[k] - 1, m[k]) : null
  lire.proches = i => { const k = rang.get(i); return k === undefined ? {} : { eau: proche(s.eau, s.minEau, k), parc: proche(s.parc, s.minParc, k) } }
  return lire
}

let table = null
/** La table, chargée une fois ; sans elle, on ne dit rien. */
export const alentours = () => table ??= fetch(new URL('../donnees/alentours.bin.gz', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() }).then(lireAlentours).catch(e => { console.warn(e); table = null; return () => [] })

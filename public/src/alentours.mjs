// Ce qu'on trouve à pied d'un carré de 200 m : bords de l'eau, grand parc, bois, marché. La table est faite par outils/alentours.mjs.
import { sections } from './reseau.mjs'

/** Table publiée -> fonction : carré -> [{ nom, pluriel, fort, m }], une ou deux choses à `m` minutes de marche, ou [] s'il n'y a rien à en dire. */
export function lireAlentours(ab) {
  const { meta: { lieux }, s } = sections(ab), rang = new Map(); let i = 0; s.ecart.forEach((d, k) => rang.set(i += d, k))
  const chose = (n, m) => { const [nom, pluriel, fort] = lieux[n]; return { nom, pluriel: !!pluriel, fort: !!fort, m } }
  return i => { const k = rang.get(i); return k === undefined ? [] : [chose(s.un[k], s.minUn[k]), ...s.deux[k] ? [chose(s.deux[k] - 1, s.minDeux[k])] : []] }
}
const min = m => `${m}\u00a0min`
/** « Depuis ce quartier, les bords de Marne sont à 6 min à pied et un marché à 4 min. » */
export const phrase = ([p, q]) => `Depuis ce quartier, ${p.nom} ${p.pluriel ? 'sont' : 'est'} à ${min(p.m)} à pied${q ? ` et ${q.nom} à ${min(q.m)}` : ''}.`
/** Le rivage, le grand parc ou le bois tout proche, en quelques mots pour une photo : « Bords de Marne à 6 min ». */
export function etiquette([p]) {
  if (!p?.fort || p.m > 10) return null
  const n = p.nom.replace(/^(les |le |la |l’)/, ''); return `${n[0].toUpperCase()}${n.slice(1)} à ${min(p.m)}`
}

let table = null
/** La table, chargée une fois ; sans elle, on ne dit rien. */
export const alentours = () => table ??= fetch(new URL('../donnees/alentours.bin.gz', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() }).then(lireAlentours).catch(e => { console.warn(e); table = null; return () => [] })

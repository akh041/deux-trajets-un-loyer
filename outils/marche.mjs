// Correspondances à pied par les rues, entrées de gare comprises. usage : node marche.mjs voies.osm.pbf [secondes_max] [partie/parties]
// Avec « partie/parties », calcule un morceau ; sans, assemble les morceaux présents ou calcule tout. Sortie : public/donnees/marche.bin(.gz)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { graphe, Marcheur, plan } from './pietons.mjs'
import { lire } from '../src/reseau.mjs'

const ici = f => fileURLToPath(new URL('../' + f, import.meta.url))

/** Marche entre des points quelconques et les arrêts. */
export class Pietons {
  constructor(g, pbf) {
    const M = this.M = new Marcheur(graphe(pbf, ici('construit/pietons.bin'))), entrees = new Map()
    for (const l of readFileSync(ici('construit/entrees.csv'), 'utf8').trim().split(/\r?\n/).slice(1)) {
      const [s, la, lo, e, x] = l.split(','); if (!entrees.has(+s)) entrees.set(+s, [])
      entrees.get(+s).push([+la, +lo, e, x])
    }
    // portes[0] pour entrer dans la station, portes[1] pour en sortir : nœuds de rue et secondes
    this.portes = [0, 1].map(sens => Array.from({ length: g.S }, (_, s) =>
      (entrees.get(s) || [[g.la[s] / 1e5, g.lo[s] / 1e5, '0', '0']]).filter(p => p[2 + sens] !== '')
        .flatMap(p => M.accrocher(...plan(p[0], p[1])).map(d => ({ n: d.n, t: d.t + +p[2 + sens] })))))
    this.parNoeud = this.portes.map(P => { const m = new Map(); P.forEach((ds, s) => { for (const d of ds) m.has(d.n) ? m.get(d.n).push(s, d.t) : m.set(d.n, [s, d.t]) }); return m })
  }
  /** Depuis des nœuds [{n, t}] : Map arrêt -> secondes. sens 0 : on va prendre un véhicule ; 1 : on en vient (rues supposées symétriques). */
  arrets(departs, max, sens = 0) {
    const { M } = this, r = new Map(), P = this.parNoeud[sens]
    M.explorer(departs, max)
    for (const n of M.vus) { const c = P.get(n); if (c) for (let i = 0; i < c.length; i += 2) { const t = M.cout[n] + c[i + 1]; if (t <= max && t < (r.get(c[i]) ?? Infinity)) r.set(c[i], t) } }
    return r
  }
  autour(la, lo, max, sens) { return [...this.arrets(this.M.accrocher(...plan(la, lo)), max, sens)].map(([s, t]) => [s, Math.round(t)]) }
}

export function chargerReseau(marche) { const b = readFileSync(ici('public/donnees/reseau.bin')); return lire(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), marche) }

/** Liens calculés, morceaux mis bout à bout, limités à `max` secondes : [de, vers, secondes, …]. */
export function lireLiens(max = Infinity) {
  const morceaux = readdirSync(ici('construit')).filter(f => f.startsWith('liens-')).sort(), L = []
  if (morceaux.length !== +morceaux[0]?.match(/-(\d+)\.bin/)[1]) throw new Error('morceaux de liens incomplets ou mélangés : ' + morceaux)
  for (const f of morceaux) { const b = readFileSync(ici('construit/' + f)), m = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); for (let i = 0; i < m.length; i += 3) if (m[i + 2] <= max) L.push(m[i], m[i + 1], m[i + 2]) }
  return L
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [pbf, max = '900', part = '0/1'] = process.argv.slice(2), [i, n] = part.split('/').map(Number)
  const g = chargerReseau(null), W = new Pietons(g, pbf), T = Date.now(), L = []
  for (let s = Math.floor(g.S * i / n); s < Math.floor(g.S * (i + 1) / n); s++)
    for (const [v, t] of W.arrets(W.portes[1][s], +max)) if (v !== s) L.push(s, v, Math.round(t))
  writeFileSync(ici(`construit/liens-${i}-${n}.bin`), Buffer.from(Uint16Array.from(L).buffer))
  console.log(part, L.length / 3, 'liens', Date.now() - T, 'ms', 'sans rue', W.portes[1].filter(p => !p.length).length)
}

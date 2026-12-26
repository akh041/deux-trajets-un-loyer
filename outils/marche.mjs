// Correspondances à pied par les rues, entrées de gare comprises.
// 1. node marche.mjs voies.osm.pbf [secondes_max] [i/n] : calcule le morceau i sur n, dans construit/
// 2. node marche.mjs assembler [secondes_max] : écrit public/donnees/marche.bin.gz, triplets uint16 (de, vers, secondes) absents des correspondances officielles
// Entre les quais d'une même gare, le temps vient de construit/quais.csv (outils/reseau.py, d'après public/mesures/changements.csv), pas des rues.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { construit, donnees, ouvrir, tampon } from './periode.mjs'
import { rues, enGraphe } from './pietons.mjs'
import { Marcheur, plan } from '../public/src/marche.mjs'
import { monter, sections } from '../public/src/reseau.mjs'

/** Par arrêt, ses entrées [latitude, longitude, secondes pour entrer, pour sortir] ('' : sens interdit) ; à défaut, l'arrêt lui-même. */
export function lireEntrees(g) {
  const r = Array.from({ length: g.S }, () => [])
  for (const l of readFileSync(construit('entrees.csv'), 'utf8').trim().split(/\r?\n/).slice(1)) { const [s, la, lo, e, x] = l.split(','); r[+s].push([+la, +lo, e, x]) }
  return r.map((l, s) => l.length ? l : [[g.la[s] / 1e5, g.lo[s] / 1e5, '0', '0']])
}

/** Marche entre des points quelconques et les arrêts. */
export class Pietons {
  constructor(g, pbf) {
    const M = this.M = new Marcheur(enGraphe(rues(pbf))), entrees = lireEntrees(g)
    // portes[0] pour entrer dans la station, portes[1] pour en sortir : nœuds de rue et secondes
    this.portes = [0, 1].map(sens => Array.from({ length: g.S }, (_, s) =>
      entrees[s].filter(p => p[2 + sens] !== '')
        .flatMap(p => M.accrocher(...plan(p[0], p[1])).map(d => ({ ...d, t: d.t + +p[2 + sens] })))))
    this.parNoeud = this.portes.map(P => { const m = new Map(); P.forEach((ds, s) => { for (const d of ds) m.has(d.n) ? m.get(d.n).push([s, d]) : m.set(d.n, [[s, d]]) }); return m })
  }
  /** Depuis des bouts de rue [{ n, t, p }] : Map arrêt -> secondes. sens 0 : on va prendre un véhicule ; 1 : on en vient (rues supposées symétriques). */
  arrets(departs, max, sens = 0) {
    const { M } = this, r = new Map(), P = this.parNoeud[sens]
    M.explorer(departs, max)
    for (const e of M.vus) for (const [s, d] of P.get(e % M.N) || []) { const t = M.temps(d); if (t <= max && t < (r.get(s) ?? Infinity)) r.set(s, t) }
    return r
  }
  autour(la, lo, max, sens) { return [...this.arrets(this.M.accrocher(...plan(la, lo)), max, sens)].map(([s, t]) => [s, Math.round(t)]) }
}

export function chargerReseau(marche) { return monter(sections(ouvrir(construit('reseau.bin'))), marche) }

/** Liens calculés, morceaux mis bout à bout, limités à `max` secondes sauf entre quais d'une même gare : [de, vers, secondes, …], trié par `de`. */
export function lireLiens(max = Infinity) {
  const morceaux = readdirSync(construit()).filter(f => f.startsWith('liens-')).sort(), L = []
  if (morceaux.length !== +morceaux[0]?.match(/-(\d+)\.bin/)[1]) throw new Error('morceaux de liens incomplets ou mélangés : ' + morceaux)
  const quais = readFileSync(construit('quais.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',').map(Number)), internes = new Set(quais.map(([a, b]) => a + '-' + b))
  for (const f of morceaux) { const m = new Uint16Array(tampon(readFileSync(construit(f)))); for (let i = 0; i < m.length; i += 3) if (m[i + 2] <= max && !internes.has(m[i] + '-' + m[i + 1])) L.push([m[i], m[i + 1], m[i + 2]]) }
  return [...L, ...quais].sort((a, b) => a[0] - b[0]).flat()
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [pbf, max = '900', part = '0/1'] = process.argv.slice(2), [i, n] = part.split('/').map(Number), g = chargerReseau(null)
  if (pbf === 'assembler') {
    const m = lireLiens(+max), L = []
    for (let j = 0; j < m.length; j += 3) if (!g.lienVers.subarray(g.lien0[m[j]], g.lien0[m[j] + 1]).includes(m[j + 1])) L.push(m[j], m[j + 1], m[j + 2])
    const z = gzipSync(Buffer.from(Uint16Array.from(L).buffer), { level: 9 })
    writeFileSync(donnees('marche.bin.gz'), z)
    console.log(L.length / 3, 'liens ajoutés à', g.lienVers.length, 'officiels,', z.length, 'octets')
    process.exit()
  }
  const W = new Pietons(g, pbf), T = Date.now(), L = []
  for (let s = Math.floor(g.S * i / n); s < Math.floor(g.S * (i + 1) / n); s++)
    for (const [v, t] of W.arrets(W.portes[1][s], +max)) if (v !== s) L.push(s, v, Math.round(t))
  writeFileSync(construit(`liens-${i}-${n}.bin`), Buffer.from(Uint16Array.from(L).buffer))
  console.log(part, L.length / 3, 'liens', Date.now() - T, 'ms', 'sans rue', W.portes[1].filter(p => !p.length).length)
}

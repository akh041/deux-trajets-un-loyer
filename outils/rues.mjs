// Découpe le graphe piéton en tuiles pour le navigateur : public/donnees/rues/ et public/donnees/portes.bin.gz.
// PERIODE=soir : seulement public/donnees/soir/portes.bin.gz ; --portes=1 : seulement les portes, quand les horaires changent et pas les rues. usage : node rues.mjs voies.osm.pbf [--portes=1] [--cote=m] [--sortie=dossier] [--essai=1 : mesure sans écrire]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { SOIR, ici } from './periode.mjs'
import { rues, enGraphe } from './pietons.mjs'
import { lireEntrees, chargerReseau } from './marche.mjs'
import { Marcheur, PAS, plan } from '../public/src/marche.mjs'
import { OP, tuilesAutour } from '../public/src/rues.mjs'

export function conteneur(meta, secs) {
  let tete = Buffer.from(JSON.stringify({ ...meta, secs: secs.map(([a, t, v]) => [a, t, v.length]) }))
  tete = Buffer.concat([tete, Buffer.alloc(-(tete.length + 4) & 3, 32)])
  const taille = Buffer.alloc(4); taille.writeUInt32LE(tete.length)
  return gzipSync(Buffer.concat([taille, tete, ...secs.flatMap(([, , v]) => { const b = Buffer.from(v.buffer, v.byteOffset, v.byteLength); return [b, Buffer.alloc(-b.length & 3)] })]), { level: 9 })
}

/** Range les rues par tuile (celle de leur milieu) : Map nom -> { gz, ordre : nœud -> numéro local }. */
export function decouper(s, cote) {
  const { X, Y, feu, E, quantum } = s, c = cote / quantum, tuiles = new Map(), nb = new Uint8Array(X.length), nom = i => Math.floor((X[E[i]] + X[E[i + 1]]) / 2 / c) + '_' + Math.floor((Y[E[i]] + Y[E[i + 1]]) / 2 / c)
  for (let i = 0; i < E.length; i += 3) { const n = nom(i); let l = tuiles.get(n); if (!l) tuiles.set(n, l = []); l.push(i) }
  const derniere = new Map()
  for (const [n, l] of tuiles) for (const i of l) for (const v of [E[i], E[i + 1]]) if (derniere.get(v) !== n) { derniere.set(v, n); nb[v] = Math.min(2, nb[v] + 1) }
  const r = new Map()
  for (const [n, l] of tuiles) {
    const [u, v] = n.split('_').map(Number), x0 = Math.round((u + .5) * c), y0 = Math.round((v + .5) * c)
    const adj = new Map(), pris = new Set(), ordre = new Map(), op = [], dx = [], dy = [], ref = []
    for (const i of l) for (const a of [E[i], E[i + 1]]) adj.has(a) ? adj.get(a).push(i) : adj.set(a, [i])
    let x = x0, y = y0
    const zig = v => { const z = v < 0 ? -2 * v - 1 : 2 * v; if (z > 65535) throw new Error('rue trop longue dans ' + n); return z }
    const poser = (a, o) => {
      if (ordre.has(a)) { op.push(o); ref.push(ordre.size - 1 - ordre.get(a)); return }
      op.push(o | OP.nouveau | (feu[a] ? OP.feu : 0) | (nb[a] > 1 ? OP.bord : 0))
      dx.push(zig(X[a] - x)); dy.push(zig(Y[a] - y)); x = X[a]; y = Y[a]; ordre.set(a, ordre.size)
    }
    const libre = a => adj.get(a).find(i => !pris.has(i))
    // chaînes : on repart du dernier nœud qui a encore une rue à décrire, sinon d'un nouveau départ
    for (const d of [...adj.keys()].sort((a, b) => adj.get(a).length % 2 === adj.get(b).length % 2 ? 0 : adj.get(b).length % 2 - adj.get(a).length % 2)) {
      const pile = [d]
      while (pile.length) {
        let a = pile.at(-1), i = libre(a)
        if (i === undefined) { pile.pop(); continue }
        poser(a, 0)
        for (; i !== undefined; i = libre(a)) {
          pris.add(i); const b = E[i] === a ? E[i + 1] : E[i]
          poser(b, OP.rue | (E[i + 2] & 1 ? OP.escalier : 0) | (E[i + 2] & 2 ? OP.prive : 0) | (E[i + 2] & 4 ? OP.sous : 0)); pile.push(a = b)
        }
      }
    }
    if (ordre.size > 65535) throw new Error('tuile trop pleine : ' + n)
    const oct = (t, d) => ['uint8', Uint8Array.from(t, v => v >> d & 255)]
    r.set(n, { ordre, gz: conteneur({ quantum, x: x0, y: y0 }, [['op', 'uint8', Uint8Array.from(op)], ['dxb', ...oct(dx, 0)], ['dxh', ...oct(dx, 8)], ['dyb', ...oct(dy, 0)], ['dyh', ...oct(dy, 8)], ['refb', ...oct(ref, 0)], ['refh', ...oct(ref, 8)]]) })
  }
  return r
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const o = Object.fromEntries(process.argv.filter(a => a.startsWith('--')).map(a => a.slice(2).split('='))), T = Date.now()
  const cote = +(o.cote ?? 1000), s = rues(process.argv[2]), tuiles = decouper(s, cote)
  const total = [...tuiles.values()].reduce((a, t) => a + t.gz.length, 0)
  const poids = (la, lo) => tuilesAutour(...plan(la, lo), 1800 * PAS.vitesse, cote).reduce((a, n) => a + (tuiles.get(n)?.gz.length ?? 0), 0)
  console.log(JSON.stringify(o), s.X.length, 'nœuds', s.E.length / 3, 'rues', tuiles.size, 'tuiles', (total / 1e6).toFixed(1), 'Mo ; Châtelet', poids(48.8586, 2.347) >> 10, 'Ko, République', poids(48.8674, 2.3636) >> 10, 'Ko, La Défense', poids(48.892, 2.238) >> 10, 'Ko, Massy', poids(48.7256, 2.2586) >> 10, 'Ko ;', Date.now() - T, 'ms')
  if (o.essai) process.exit()

  const M = new Marcheur(enGraphe(s)), reseau = chargerReseau(null), noms = [...tuiles.keys()].sort(), L = []
  const rang = new Map(noms.map((n, i) => [n, i])), zig = v => v < 0 ? -2 * v - 1 : 2 * v
  for (const [arret, l] of lireEntrees(reseau).entries()) for (const [la, lo, e, x] of l) {
    const [A, B] = M.accrocher(...plan(la, lo)); if (!A) continue
    const c = cote / s.quantum, n = Math.floor((s.X[A.n] + s.X[B.n]) / 2 / c) + '_' + Math.floor((s.Y[A.n] + s.Y[B.n]) / 2 / c), { ordre } = tuiles.get(n), a = ordre.get(A.n)
    L.push([rang.get(n), arret, a, zig(ordre.get(B.n) - a), Math.round(A.t), Math.round(B.t), A.p, e === '' ? 65535 : Math.round(e), x === '' ? 65535 : Math.round(x)])
  }
  L.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1])
  // octets faibles puis forts : gzip y gagne
  const secs = ['tuile', 'arret', 'a', 'b', 'ta', 'tb', 'p', 'entrer', 'sortir'].flatMap((nom, i) => [0, 8].map(d => [nom + d, 'uint8', Uint8Array.from(L, l => l[i] >> d & 255)]))
  const portes = conteneur({ tuiles: noms }, secs)
  const sortie = ici(o.sortie ?? 'public/donnees')
  if (SOIR || o.portes) { // les tuiles sont déjà là
    if (JSON.parse(readFileSync(sortie + '/rues/index.json')).tuiles.join() !== noms.join()) throw new Error('refaire les tuiles d’abord : sans PERIODE ni --portes')
    writeFileSync(sortie + (SOIR ? '/soir' : '') + '/portes.bin.gz', portes)
    console.log(L.length, 'portes,', portes.length, 'octets')
    process.exit()
  }
  mkdirSync(sortie + '/rues', { recursive: true })
  for (const [n, t] of tuiles) writeFileSync(`${sortie}/rues/${n}.bin.gz`, t.gz)
  writeFileSync(sortie + '/rues/index.json', JSON.stringify({ cote, tuiles: noms }))
  writeFileSync(sortie + '/portes.bin.gz', portes)
  console.log(L.length, 'portes,', portes.length, 'octets ;', Date.now() - T, 'ms')
}

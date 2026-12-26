// À vélo jusqu'à la gare : secondes entre chaque lieu proposable et les gares de train à 15 minutes au plus, dans le sens du matin (vers la gare) ou du soir.
//   node velo.mjs calculer voies.osm.pbf : écrit outils/velo.json.gz (30 s, 2 Go). À refaire si les rues ou les lieux changent, ou si une gare ouvre.
//   [PERIODE=soir] node velo.mjs coder    : en tire donnees/[soir/]velo.serre, avec les numéros d'arrêts de l'horaire publié. À refaire à chaque horaire.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { SOIR, construit, donnees, ici, ouvrir } from './periode.mjs'
import { chargerReseau, lireEntrees } from './marche.mjs'
import { ecrire } from './serrer.mjs'
import { lireLieux } from '../public/src/lieux.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'
import { modeleAcces } from '../public/src/serre.mjs'

export const MAX = 900, PAS = 10, FIGE = ici('outils/velo.json.gz')
const TRAIN = 2

/** Gares de train de la période : identifiant -> arrêts, une gare pouvant avoir plusieurs quais (« id#k »). */
export function gares(g) {
  const ids = readFileSync(construit('arrets.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',')[1]), train = new Uint8Array(g.S), r = new Map()
  for (let p = 0; p < g.P; p++) if (g.meta.routes[g.ligne[p]][1] === TRAIN) for (let i = 0; i < g.n[p]; i++) train[g.arret[g.ps0[p] + i]] = 1
  ids.forEach((id, s) => { if (!train[s]) return; const k = id.split('#')[0].split(':').pop(); r.has(k) ? r.get(k).push(s) : r.set(k, [s]) })
  return r
}
/** Entrées de la gare d'arrêts `arrets`, accrochées aux rues, avec les secondes entre l'entrée et le quai. */
export function acces(C, plan, entrees, arrets) {
  const colonne = SOIR ? 3 : 2, lues = arrets.flatMap(s => entrees[s].filter(p => p[colonne] !== '').map(p => [p[0], p[1], p[colonne]].join()))
  return [...new Set(lues)].map(t => { const [la, lo, s] = t.split(',').map(Number), r = C.accrocher(...plan(la, lo)); return r && { ...r, d: r.d + s } }).filter(Boolean)
}

async function calculer(pbf) {
  const { graphe, Cycliste } = await import('./cyclable.mjs'), { plan } = await import('../public/src/marche.mjs')
  const g = chargerReseau(null), entrees = lireEntrees(g), C = new Cycliste(graphe(pbf)), lieux = lireLieux(ouvrir(ici('public/donnees/lieux.bin.gz')))
  const louables = [...lieux.locataires.keys()].filter(i => lieux.locataires[i] >= LOCATAIRES_MIN), XY = louables.map(i => plan(lieux.la[i], lieux.lo[i])), P = XY.map(p => C.accrocher(...p)), T = {}; let sansRue = 0, n = 0
  for (const [id, arrets] of gares(g)) {
    const portes = acces(C, plan, entrees, arrets); if (!portes.length) { sansRue++; continue }
    C.explorer(portes, MAX, !SOIR); const t = []
    P.forEach((p, i) => { const s = C.temps(p, !SOIR); if (s <= MAX) t.push(louables[i], Math.round(s / PAS)) })
    if (t.length) { T[id] = t; n += t.length / 2 }
  }
  console.log(SOIR ? 'soir' : 'matin', Object.keys(T).length, 'gares,', sansRue, 'sans rue connue ;', n, 'accès')
  return { L: lieux.L, T }
}

function coder() {
  const { L, matin, soir } = JSON.parse(Buffer.from(ouvrir(FIGE))), T = SOIR ? soir : matin, g = chargerReseau(null), lieux = lireLieux(ouvrir(ici('public/donnees/lieux.bin.gz'))), ici_ = gares(g)
  if (L !== lieux.L) throw new Error('les lieux ont changé : refaire « velo.mjs calculer »')
  const communes = [...new Set([...Object.keys(matin), ...Object.keys(soir)])].sort((a, b) => a - b), liste = communes.map(id => ici_.get(id) ?? []) // même ordre le matin et le soir : la gare k est la même
  const parLieu = Array.from({ length: L }, () => [])
  communes.forEach((id, k) => { if (liste[k].length) for (let i = 0, t = T[id] ?? []; i < t.length; i += 2) parLieu[t[i]].push([liste[k][0], t[i + 1]]) })
  const tout = parLieu.map(a => a.sort((x, y) => x[0] - y[0])).flat()
  const neuves = [...ici_.keys()].filter(id => !communes.includes(id)), fermees = communes.filter((id, k) => T[id] && !liste[k].length)
  const taille = ecrire(donnees('velo.serre'), { pas: PAS, min: LOCATAIRES_MIN, gares: liste }, { nombre: Uint8Array.from(parLieu, a => a.length), arret: Uint16Array.from(tout, a => a[0]), marche: Uint8Array.from(tout, a => a[1]) }, modeleAcces(lieux, g))
  console.log(donnees('velo.serre'), taille, 'octets,', tout.length, 'accès ; gares sans temps connu :', neuves.length, '; sans train ce jour-là :', fermees.length)
}

const [mode, pbf] = process.argv.slice(2)
if (mode === 'coder') coder()
else if (mode === 'calculer') { // une période par processus : periode.mjs la lit au démarrage
  if (SOIR || process.env.MOITIE) process.stdout.write('\n' + JSON.stringify(await calculer(pbf)))
  else {
    const { execFileSync } = await import('node:child_process'), { fileURLToPath } = await import('node:url')
    const lire = env => JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url), 'calculer', pbf], { env: { ...process.env, ...env }, maxBuffer: 2 ** 28 }).toString().trim().split('\n').pop())
    const m = lire({ MOITIE: '1' }), s = lire({ PERIODE: 'soir' })
    writeFileSync(FIGE, gzipSync(JSON.stringify({ L: m.L, matin: m.T, soir: s.T }), { level: 9 })); console.log(FIGE, readFileSync(FIGE).length, 'octets,', Object.keys(m.T).length, 'gares le matin,', Object.keys(s.T).length, 'le soir')
  }
}

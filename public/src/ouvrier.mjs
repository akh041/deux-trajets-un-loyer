// Web Worker : charge les données une fois, puis répond aux recherches sans bloquer la page.
import { lire } from './reseau.mjs'
import { lireAcces, lireLieux, versDegres } from './lieux.mjs'
import { lirePortes } from './rues.mjs'
import { Recherche, chiffrer } from './recherche.mjs'

const DONNEES = new URL('../donnees/', import.meta.url)
async function charger(nom) {
  const r = await fetch(new URL(nom, DONNEES))
  if (!r.ok) throw new Error(`${nom} : ${r.status}`)
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
const tuiles = new Map()
/** Une tuile déjà demandée n'est pas rechargée ; un échec n'est pas retenu. */
const tuile = nom => tuiles.get(nom) ?? (tuiles.set(nom, charger(`rues/${nom}.bin.gz`).catch(e => { tuiles.delete(nom); throw e })), tuiles.get(nom))

const pret = (async () => {
  let lus = 0
  const suivre = p => p.then(v => { postMessage({ type: 'progres', part: ++lus / 6 }); return v })
  const [reseau, marche, lieux, acces, portes, index] = await Promise.all([
    ...['reseau.bin.gz', 'marche.bin.gz', 'lieux.bin.gz', 'acces.bin.gz', 'portes.bin.gz'].map(charger),
    fetch(new URL('rues/index.json', DONNEES)).then(r => r.json())
  ].map(suivre))
  const R = new Recherche({ reseau: lire(reseau, new Uint16Array(marche)), lieux: lireLieux(lieux), acces: lireAcces(acces), rues: { index, portes: lirePortes(portes), ouvrir: tuile } })
  const { est, nord, commune, communes } = R.lieux, n = R.louables.length, coins = new Float64Array(n * 8)
  R.louables.forEach((i, k) => [[-100, -100], [100, -100], [100, 100], [-100, 100]].forEach(([x, y], c) => { const [la, lo] = versDegres(est[i] + x, nord[i] + y); coins[8 * k + 2 * c] = lo; coins[8 * k + 2 * c + 1] = la }))
  postMessage({
    type: 'pret', date: R.reseau.meta.date, gares: R.gares(), communes: communes.map(c => nomCommune(c.nom)),
    lieux: Int32Array.from(R.louables), commune: Uint16Array.from(R.louables, i => commune[i]), coins
  }, [coins.buffer])
  return R
})()
pret.catch(e => postMessage({ type: 'panne', message: String(e.message ?? e) }))
const nomCommune = n => n.replace(/ Arrondissement$/, '')

const memoire = new Map()
/** Trajets vers une adresse, gardés pour les dix dernières. */
async function trajets(R, adresse, heure) {
  const cle = [adresse.la, adresse.lo, heure].join()
  const t = memoire.get(cle) ?? await R.trajets(adresse, heure)
  memoire.delete(cle); memoire.set(cle, t)
  if (memoire.size > 10) memoire.delete(memoire.keys().next().value)
  return t
}

const reponses = {
  async chercher(R, { a, b, heure, surface, limites }) {
    const debut = performance.now(), A = await trajets(R, a, heure), B = await trajets(R, b, heure), { detail, mois } = R.loyers(surface)
    const r = R.comparer(A, B, mois, limites), voir = p => decrire(R, p, detail)
    etat = { A, B, detail, mois, front: r.front, choix: new Set(r.propositions.map(p => p.i)) }
    const minutes = T => Uint16Array.from(R.louables, i => Math.min(T[i], 65535))
    return {
      possibles: r.possibles, nonBattus: r.front.length, etiquettes: r.etiquettes, propositions: r.propositions.map(voir), a: minutes(A), b: minutes(B), loyer: Uint16Array.from(R.louables, i => mois[i]),
      couverts: [a, b].map(q => R.couvre(q)), joignables: [A, B].map(T => R.louables.some(i => T[i] < Infinity)), debloquer: r.possibles ? null : R.debloquer(A, B, mois, limites), duree: performance.now() - debut
    }
  },
  /** Les lieux non battus que la sélection ne montre pas. */
  async autres(R) { const { front, choix, detail } = etat; return front.filter(p => !choix.has(p.i)).map(p => decrire(R, chiffrer(front, p), detail)) },
  /** Trajets détaillés d'un lieu et, s'il n'est pas proposé, sa place par rapport au front. */
  async detailler(R, { a, b, heure, i }) {
    const { A, B, detail, mois, front, choix } = etat
    const lieu = decrire(R, { a: A[i], b: B[i], l: mois[i], i }, detail)
    // Celui qui le bat du plus, chaque minute comptée 10 €
    const mieux = front.filter(q => q.a <= A[i] && q.b <= B[i] && q.l <= mois[i] && (q.a < A[i] || q.b < B[i] || q.l < mois[i]))
      .reduce((m, q) => { const g = 10 * (A[i] - q.a + B[i] - q.b) + mois[i] - q.l; return !m || g > m.g ? { g, q } : m }, null)
    return { lieu, propose: choix.has(i), mieux: mieux && decrire(R, mieux.q, detail), trajets: [await R.itineraire(a, heure, i), await R.itineraire(b, heure, i)] }
  }
}
let etat = null

function decrire(R, p, detail) {
  const c = R.lieux.commune[p.i], d = detail[c], source = R.lieux.communes[c], vers = m => m && { minutes: m.minutes, euros: m.euros, i: m.vers.i, a: m.vers.a, b: m.vers.b, commune: nomCommune(R.lieux.communes[R.lieux.commune[m.vers.i]].nom), repere: R.repere(m.vers.i) }
  return {
    i: p.i, la: R.lieux.la[p.i], lo: R.lieux.lo[p.i], a: p.a, b: p.b, loyer: p.l, egaux: p.egaux?.length ?? 1, commune: nomCommune(source.nom), repere: R.repere(p.i),
    bas: d.bas, haut: d.haut, m2: d.m2, extrapole: d.extrapole, voisines: [source.petit.voisines, source.grand.voisines], minuteA: vers(p.minuteA), minuteB: vers(p.minuteB), minuteTotal: vers(p.minuteTotal)
  }
}

let file = Promise.resolve() // une réponse à la fois : `detailler` lit l'état laissé par la dernière recherche
onmessage = ({ data }) => {
  file = file.then(async () => {
    try { postMessage({ type: 'reponse', id: data.id, r: await reponses[data.type](await pret, data) }) }
    catch (e) { postMessage({ type: 'reponse', id: data.id, erreur: String(e.message ?? e) }) }
  })
}

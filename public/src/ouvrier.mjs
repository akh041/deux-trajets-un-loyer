// Web Worker : charge les données une fois, puis répond aux recherches sans bloquer la page.
import { lire } from './reseau.mjs'
import { lireAcces, lireLieux, versDegres } from './lieux.mjs'
import { lirePortes } from './rues.mjs'
import { Recherche, chiffrer } from './recherche.mjs'
import { battants } from './compromis.mjs'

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
    etat = { a, b, heure, A, B, detail, mois, lieux: r.lieux, front: r.front, choix: new Set(r.propositions.map(p => p.i)) }
    const minutes = T => Uint16Array.from(R.louables, i => Math.min(T[i], 65535))
    return {
      possibles: r.possibles, nonBattus: r.front.length, etiquettes: r.etiquettes, propositions: r.propositions.map(voir), a: minutes(A), b: minutes(B), loyer: Uint16Array.from(R.louables, i => mois[i]),
      couverts: [a, b].map(q => R.couvre(q)), joignables: [A, B].map(T => R.louables.some(i => T[i] < Infinity)), debloquer: r.possibles ? null : R.debloquer(A, B, mois, limites), duree: performance.now() - debut
    }
  },
  /** Les lieux non battus que la sélection ne montre pas. */
  async autres(R) { const { front, choix, detail } = etat; return front.filter(p => !choix.has(p.i)).map(p => decrire(R, chiffrer(front, p), detail)) },
  /** Trajets détaillés d'un lieu et, s'il n'est pas proposé, sa place par rapport au front. */
  async detailler(R, { i }) {
    const { a, b, heure, A, B, detail, mois, front, choix } = etat, p = { a: A[i], b: B[i], l: mois[i], i }, [mieux] = battants(front, p), chez = R.lieu(i)
    return { lieu: decrire(R, p, detail), propose: choix.has(i), mieux: mieux && decrire(R, mieux, detail), trajets: [await R.itineraire(a, heure, chez), await R.itineraire(b, heure, chez)] }
  },
  /** Une annonce face à la dernière recherche ; null hors de la zone couverte. */
  async evaluer(R, { ici, prix }) {
    const r = await R.evaluer(etat, ici, prix)
    if (!r) return null
    const { p, commune, estime, chez, trajets, nombre, mieux } = r
    return { ...p, estime, trajets, nombre, repere: R.repere(chez), ...loyerDe(R, commune, etat.detail), mieux: mieux.map(q => decrire(R, q, etat.detail)) }
  }
}
let etat = null

/** Nom d'une commune, fourchette de son loyer et provenance de l'estimation. */
function loyerDe(R, c, detail) {
  const { bas, haut, m2, extrapole } = detail[c], { nom, petit, grand } = R.lieux.communes[c]
  return { commune: nomCommune(nom), bas, haut, m2, extrapole, voisines: [petit.voisines, grand.voisines] }
}
function decrire(R, p, detail) {
  const vers = m => m && { minutes: m.minutes, euros: m.euros, i: m.vers.i, a: m.vers.a, b: m.vers.b, commune: nomCommune(R.lieux.communes[R.lieux.commune[m.vers.i]].nom), repere: R.repere(R.lieu(m.vers.i)) }
  return {
    i: p.i, la: R.lieux.la[p.i], lo: R.lieux.lo[p.i], a: p.a, b: p.b, loyer: p.l, egaux: p.egaux?.length ?? 1, repere: R.repere(R.lieu(p.i)), ...loyerDe(R, R.lieux.commune[p.i], detail),
    minuteA: vers(p.minuteA), minuteB: vers(p.minuteB), minuteTotal: vers(p.minuteTotal)
  }
}

let file = Promise.resolve() // une réponse à la fois : `detailler` lit l'état laissé par la dernière recherche
onmessage = ({ data }) => {
  file = file.then(async () => {
    try { postMessage({ type: 'reponse', id: data.id, r: await reponses[data.type](await pret, data) }) }
    catch (e) { postMessage({ type: 'reponse', id: data.id, erreur: String(e.message ?? e) }) }
  })
}

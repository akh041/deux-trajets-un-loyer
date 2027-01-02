// Web Worker : charge les données une fois, puis répond aux recherches sans bloquer la page.
import { lire } from './reseau.mjs'
import { lireAcces, lireLieux, versDegres } from './lieux.mjs'
import { lirePortes, tuilesDe } from './rues.mjs'
import { MARCHE_MAX } from './trajets.mjs'
import { Recherche, chiffrer, journee } from './recherche.mjs'
import { ASSEZ } from './issues.mjs'
import { PARIS, battants, fourchette, portee, surfacePour } from './compromis.mjs'
import { lireRetards } from './retards.mjs'
import { ouvrirEbauche } from './ebauche.mjs'
import { Jours, rejouer } from './jours.mjs'

const DONNEES = new URL('../donnees/', import.meta.url)
async function charger(nom) {
  const r = await fetch(new URL(nom, DONNEES))
  if (!r.ok) throw new Error(`${nom} : ${r.status}`)
  return nom.endsWith('.gz') ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : r.arrayBuffer()
}
const tuiles = new Map()
/** Une tuile déjà demandée n'est pas rechargée ; un échec n'est pas retenu. */
const tuile = nom => tuiles.get(nom) ?? (tuiles.set(nom, charger(`rues/${nom}.bin.gz`).catch(e => { tuiles.delete(nom); throw e })), tuiles.get(nom))

let premieres; const adresses = new Promise(r => { premieres = r })
/** Ce que la page a besoin de savoir d'une `Recherche` avant de poser une question. */
function presenter(type, R, plus) {
  const { est, nord, commune, communes } = R.lieux, n = R.louables.length, coins = new Float64Array(n * 8)
  R.louables.forEach((i, k) => [[-100, -100], [100, -100], [100, 100], [-100, 100]].forEach(([x, y], c) => { const [la, lo] = versDegres(est[i] + x, nord[i] + y); coins[8 * k + 2 * c] = lo; coins[8 * k + 2 * c + 1] = la }))
  postMessage({ type, date: R.reseau.meta.date, communes: communes.map(c => nomCommune(c.nom)), codes: communes.map(c => c.code), postaux: communes.map(c => c.postal), lieux: Int32Array.from(R.louables), commune: Uint16Array.from(R.louables, i => commune[i]), coins, ...plus }, [coins.buffer])
  return R
}
/** Compte les chargements finis, sur `n`. */
const compter = n => { let lus = 0; return p => p.then(v => { postMessage({ type: 'progres', part: ++lus / n }); return v }) }
let lireLesLieux = null
const lieuxLus = () => lireLesLieux ??= charger('lieux.bin.gz').then(lireLieux)
/** La première réponse d'un réseau lent (voir ebauche.mjs), null ailleurs ou si elle ne se charge pas. */
let ebauche = adresses.then(async ({ points, lente }) => {
  if (!lente || !points.length) return null
  const suivre = compter(4)
  return presenter('ebauche', await ouvrirEbauche({ charger, ouvrir: tuile, lieux: suivre(lieuxLus()), points, suivre }))
}).catch(e => { console.warn(e); lireLesLieux = null; return null })
const pret = (async () => {
  await ebauche // sur un réseau lent, elle passe d'abord
  const suivre = compter(7)
  const plan = fetch(new URL('rues/index.json', DONNEES)).then(r => r.json())
  const [reseau, marche, L, acces, portes, index] = await Promise.all([
    ...['reseau.serre', 'marche.bin.gz'].map(charger), lieuxLus(), ...['acces.serre', 'portes.bin.gz'].map(charger),
    plan,
    Promise.all([plan, adresses]).then(([index, { points }]) => Promise.allSettled(points.flatMap(({ la, lo }) => tuilesDe(la, lo, MARCHE_MAX, index)).map(tuile))) // un échec sera redit par la recherche
  ].map(suivre))
  const g = lire(reseau, new Uint16Array(marche))
  const R = new Recherche({ reseau: g, lieux: L, acces: lireAcces(acces, L, g), rues: { index, portes: lirePortes(portes), ouvrir: tuile } })
  ebauche = null
  return presenter('pret', R, { gares: R.gares() })
})()
pret.catch(e => postMessage({ type: 'panne', message: String(e.message ?? e) }))
const nomCommune = n => n.replace(/ Arrondissement$/, '')

let soir = null
/** Charge le retour, une seule fois ; un échec n'est pas retenu. */
const chargerSoir = () => soir ??= (async () => {
  let lus = 0
  const R = await pret, [reseau, marche, acces, portes] = await Promise.all(['reseau.serre', 'marche.bin.gz', 'acces.serre', 'portes.bin.gz'].map(n => charger('soir/' + n).then(v => { postMessage({ type: 'progres', soir: true, part: ++lus / 4 }); return v })))
  const g = lire(reseau, new Uint16Array(marche))
  R.ajouterSoir({ reseau: g, acces: lireAcces(acces, R.lieux, g), portes: lirePortes(portes) })
})().catch(e => { soir = null; throw e })

const velo = new Map()
/** Charge le vélo, matin et soir séparément : { aVelo, matin, soir } ; un échec n'est pas retenu. */
async function chargerVelo(R, retour) {
  const M = await import('./velo.mjs')
  const table = (dossier, T) => velo.get(dossier) ?? (velo.set(dossier, charger(dossier + 'velo.serre').then(f => M.lireVelo(f, R.lieux, T.reseau)).catch(e => { velo.delete(dossier); throw e })), velo.get(dossier))
  const [matin, soir] = await Promise.all([table('', R), retour ? table('soir/', R.soir) : null])
  return { aVelo: M.aVelo, matin, soir }
}
/** Trajets à vélo puis en train depuis `ici`, pour chacun de `qui` ('a', 'b') : { a, b } (voir velo.mjs), null si une autre recherche a pris la place. */
async function parVelo(R, { ici, qui }) {
  const cas = etat; if (!cas) return null
  const { aVelo, matin, soir } = await chargerVelo(R, cas.retour), r = {}
  for (const q of qui) { if (cas !== etat) return null; r[q] = await aVelo(R, matin, soir, cas, cas[q], ici) }
  return r
}

const jours = new Map()
/** Les jours rejoués d'un `Trajets` (`dossier` : '' le matin, 'soir/'), chargés une seule fois ; un échec n'est pas retenu. */
const chargerJours = (T, dossier) => jours.get(dossier) ?? (jours.set(dossier, charger(dossier + 'retards.bin.gz').then(f => new Jours(T, lireRetards(f, T.reseau))).catch(e => { jours.delete(dossier); throw e })), jours.get(dossier))
const { port1, port2 } = new MessageChannel(), attente = []
port1.onmessage = () => attente.shift()()
/** Laisse passer les messages en attente. */
const souffler = () => new Promise(r => { attente.push(r); port2.postMessage(null) })
/** Bilan des jours rejoués de chacun des `lieux` face à la dernière recherche : [{ jours, battus, rival, a: [aller, retour], b }] (voir jours.mjs) ; null si une autre recherche l'a remplacée entre-temps. */
async function rejouerJours(R, lieux) {
  const cas = etat, change = () => cas !== etat
  if (!cas) return null
  const J = await chargerJours(R, ''), JS = cas.retour ? await chargerJours(R.soir, 'soir/') : null
  if (change()) return null
  const bilans = async (cas, domiciles) => (await rejouer(R, J, JS, cas, domiciles, async () => { await souffler(); if (change()) throw REMPLACEE })).map(({ battus, rival, a, b }) => ({ jours: battus.length, battus: battus.reduce((s, v) => s + v, 0), rival: rival && { ...nommer(R, rival), jours: rival.jours }, a, b }))
  try {
    const domiciles = []
    for (const i of lieux) { const chez = R.lieu(i), chezSoir = cas.retour && R.soir.lieu(i); domiciles.push({ chez, chezSoir, l: cas.mois[i], ...await R.itineraires(cas, chez, chezSoir) }) }
    return await bilans(cas, domiciles)
  } catch (e) { if (e !== REMPLACEE) throw e; return null }
}
const REMPLACEE = Symbol('recherche remplacée')

const memoire = new Map()
/** Durées vers une adresse (`T` : `R`) ou depuis elle (`R.soir`), gardées pour les vingt derniers calculs. `critere` : null à l'heure choisie, sinon 'souvent' ou 'parfois', pour les lieux de `choix`. */
async function trajets(T, adresse, heure, critere, choix) {
  const cle = [adresse.la, adresse.lo, heure, T.signe, !!critere, T.rues.max].join() // `max` : une ébauche
  const t = memoire.get(cle) ?? await (critere ? T.resumes(adresse, heure, choix) : T.trajets(adresse, heure))
  memoire.delete(cle); memoire.set(cle, t)
  if (memoire.size > 20) memoire.delete(memoire.keys().next().value)
  return critere ? t[critere] : t
}

/** Ce que la page montre d'une comparaison `r` (voir `comparer`). */
const liste = (R, { etiquettes, visite: V, propositions }, detail) => ({
  etiquettes, propositions: propositions.map(p => decrire(R, p, detail)),
  visite: V && { ...V, premier: nommer(R, V.premier), second: nommer(R, V.second), risque: V.risque && { ...V.risque, sur: nommer(R, V.risque.sur) }, seuils: Object.fromEntries(Object.entries(V.seuils).map(([q, s]) => [q, { ...s, avant: nommer(R, s.avant), apres: nommer(R, s.apres) }])) }
})

const reponses = {
  /** `b` : null pour une seule personne, dont le second trajet vaut alors zéro partout. `retour` : heure de départ du travail, ou null pour ne compter que l'aller. `critere` : voir `trajets`. `ajustement` : facteur de tous les loyers. `minute`, `jours` : voir `comparer`. */
  async chercher(R, { a, b, heure, retour, critere = null, surface, location, ajustement = 1, limites, minute, jours }) {
    const debut = performance.now(), vers = async q => journee(await trajets(R, q, heure, critere, R.louables), retour ? await trajets(R.soir, q, retour, critere, R.louables) : null), JA = await vers(a), rien = JA.moyenne.map(() => 0), JB = b ? await vers(b) : journee(rien, retour ? rien : null), A = JA.moyenne, B = JB.moyenne, { detail, mois, hauts, rares } = R.loyers(surface, location, ajustement)
    const r = R.comparer(A, B, mois, limites, { a: JA.pire, b: JB.pire }, rares, minute, hauts, !b, jours)
    etat = { a, b, heure, retour, critere, surface, location, ajustement, limites, pire: { a: JA.pire, b: JB.pire }, A, B, JA, JB, detail, mois, hauts, rares, lieux: r.lieux, front: r.front, aussi: r.aussi, choix: new Set(r.propositions.map(p => p.i)) }; surfaces = new Map([[`${surface} ${location}`, etat]]); jugees = new Map()
    const ici = new Set(r.lieux.map(i => R.lieux.commune[i])).size, minutes = T => Uint16Array.from(R.louables, i => Math.min(T[i], 65535))
    return {
      retour, critere, pire: retour ? { a: minutes(JA.pire), b: minutes(JB.pire) } : null, possibles: r.possibles, ecartes: r.ecartes, aussi: r.aussi.length, rares: r.ecartes ? Uint8Array.from(R.louables, i => rares[i]) : null, nonBattus: r.front.length, ...liste(R, r, detail), a: minutes(A), b: minutes(B), loyer: Uint16Array.from(R.louables, i => mois[i]),
      couverts: [a, b].filter(Boolean).map(q => R.couvre(q)), joignables: (b ? [A, B] : [A]).map(T => R.louables.some(i => T[i] < Infinity)), endroits: ici, issues: ici < ASSEZ ? await R.issues({ a: JA.pire, b: JB.pire }, surface, location, ajustement, limites, ici) : null, duree: performance.now() - debut
    }
  },
  /** Trajets détaillés d'un lieu et, s'il n'est pas proposé, sa place par rapport au front ; le prix d'une minute seulement s'il n'est pas battu. */
  async detailler(R, { i }) {
    const { A, B, detail, mois, front, choix } = etat, egal = front.find(q => q.egaux.includes(i)), p = egal ? chiffrer(front, { ...egal, i }) : { a: A[i], b: B[i], l: mois[i], i }, [mieux] = battants(front, p), voisin = R.aCote(i, mois)
    return { lieu: decrire(R, p, detail), propose: choix.has(i), aCote: voisin && { ...voisin, commune: nomCommune(voisin.commune) }, mieux: mieux && decrire(R, mieux, detail), ...await R.itineraires(etat, ...domicile(R, i)), horaires: await R.horaires(etat, ...domicile(R, i)) }
  },
  /** Ce que la page montre de chacun des `lieux` de la dernière recherche. */
  decrire: (R, { lieux }) => lieux.map(i => decrire(R, { a: etat.A[i], b: etat.B[i], l: etat.mois[i], i }, etat.detail)),
  /** Pour chaque trajet de l'aller depuis le lieu `i`, un trajet à peine plus long où l'on change moins, ou null (voir `plusSimple`). */
  async simple(R, { i }) { const { a, b, heure } = etat, chez = R.lieu(i), L = []; for (const q of [a, b]) if (q) L.push(await R.plusSimple(q, heure, chez, await R.itineraire(q, heure, chez))); return L },
  /** Les deux trajets de l'aller, étape par étape, depuis chacun des `lieux` : [[de A, de B], …]. */
  async tracer(R, { lieux }) { const cas = { ...etat, retour: null }, T = []; for (const i of lieux) T.push((await R.itineraires(cas, R.lieu(i))).trajets); return T },
  /** Des annonces [{ ici, prix, surface, location }] face à la dernière recherche, chacune jugée seule ; null pour celles qui sont hors de la zone couverte ; `zone: true` pour celles sans adresse (voir `evaluerZone`). */
  async evaluer(R, { annonces: demandees }) {
    const L = []
    for (const x of demandees) {
      const cle = JSON.stringify(x)
      if (!jugees.has(cle)) jugees.set(cle, await (x.ici.zone ? evaluerZone : evaluerUne)(R, x))
      L.push(jugees.get(cle))
    }
    return L.map(x => x.reponse)
  },
  /** Les adresses des fichiers lus jusqu'ici. */
  chargees: () => performance.getEntriesByType('resource').map(e => e.name),
  /** Les marches que dit une annonce, face aux nôtres depuis `ici` (voir pied.mjs). */
  async marches(R, { ici, dites }) { return (await import('./pied.mjs')).marches(R, ici, dites) }
}
/** { min, max } : les surfaces dont `prix` est le loyer estimé dans les `communes` (voir `surfacePour`) ; null sans prix. */
const tailles = (R, communes, prix, location) => { if (!prix) return null; const T = communes.map(c => surfacePour(R.lieux.communes[c], prix, location, etat.ajustement)); return { min: Math.min(...T), max: Math.max(...T) } }
/** Une annonce sans adresse, connue par les `gares` et la `commune` de `ici.zone` : { reponse: { zone: true, probleme } }, ou son jugement et ses `lieux` (voir quartier.mjs). */
async function evaluerZone(R, { ici, prix, surface, location, sansSurface }) {
  const { quartier, jugerQuartier } = await import('./quartier.mjs'), { lieux, probleme, elargi, pieds } = await quartier(R, ici.zone)
  if (probleme) return { reponse: { zone: true, probleme } }
  const cas = aSurface(R, surface, location), C = [...new Set(lieux.map(i => R.lieux.commune[i]))], r = jugerQuartier(R, cas, lieux, prix, pieds), D = C.map(c => loyerDe(R, c, cas.detail, prix)), P = D.map(d => d.portee)
  return { reponse: { ...r, taille: sansSurface && tailles(R, C, prix, location), zone: true, probleme, elargi, lieux, bas: Math.min(...D.map(d => d.bas)), haut: Math.max(...D.map(d => d.haut)), portee: P[0] === null ? null : { min: Math.min(...P), max: Math.max(...P) }, possibles: cas.lieux.length, partout: r.partout.map(q => decrire(R, q, cas.detail)) } }
}
/** La dernière recherche, refaite au plus une fois pour chaque surface et chaque location. */
function aSurface(R, surface, location) {
  const cle = `${surface} ${location}`
  if (!surfaces.has(cle)) surfaces.set(cle, R.aSurface(etat, surface, location))
  return surfaces.get(cle)
}
/** Une annonce jugée : { reponse }. */
async function evaluerUne(R, { ici, prix, surface, location, sansSurface }) {
  const cas = aSurface(R, surface, location), r = await R.evaluer(cas, ici, prix)
  if (!r) return { reponse: null }
  const { p, jours, commune, estime, chez, trajets, retours, horaires, nombre, mieux } = r
  return {
    reponse: { ...p, taille: sansSurface && tailles(R, [commune], prix, location), jours, estime, trajets, retours, horaires, nombre, possibles: cas.lieux.length, repere: R.repere(chez), ...loyerDe(R, commune, cas.detail, prix), mieux: mieux.map(q => decrire(R, q, cas.detail)) }
  }
}
let etat = null, surfaces, jugees // dernière recherche ; la même à d'autres surfaces ou locations, et ses annonces déjà jugées
const domicile = (R, i) => [R.lieu(i), etat.retour && R.soir.lieu(i)]

/** Nom d'une commune, fourchette de son loyer, `portee` (part des annonces à `prix` ou moins, le budget par défaut ; null sans limite) et provenance de l'estimation ; `offres` : annonces comptées par l'ANIL ; `reloues` : appartements reloués par mois, dans le budget et à tout prix (voir compromis.mjs) ; `cher` : à Paris, le loyer de la source la plus chère (`loyer`), et la `portee` à ce niveau. */
function loyerDe(R, c, detail, prix = null) {
  prix ??= etat.limites.budget
  const { loi, m2, extrapole, offres, reloues } = detail[c], { code, nom, postal, facteur, petit, grand } = R.lieux.communes[c]
  const cher = detail[c].cher ? { loyer: detail[c].cher, portee: prix < Infinity ? portee(loi, prix / PARIS.a) : null } : null
  return { cher, code, commune: nomCommune(nom), postal, ...fourchette(loi), portee: prix < Infinity ? portee(loi, prix) : null, m2, extrapole, offres, reloues: { budget: reloues(etat.limites.budget ?? Infinity), tous: reloues(Infinity) }, facteur, voisines: [petit.voisines, grand.voisines] }
}
/** De quoi citer un lieu du front ailleurs que sur sa fiche ; null s'il n'y en a pas. */
const nommer = (R, p) => p && { i: p.i, a: p.a, b: p.b, loyer: p.l, commune: nomCommune(R.lieux.communes[R.lieux.commune[p.i]].nom), repere: R.repere(R.lieu(p.i)) }
function decrire(R, p, detail) {
  const repere = R.repere(R.lieu(p.i))
  const vers = m => m && { minutes: m.minutes, euros: m.euros, ...nommer(R, m.vers) }
  const { JA, JB, retour } = etat
  return {
    jours: retour ? { a: [JA.aller[p.i], JA.retour[p.i]], b: [JB.aller[p.i], JB.retour[p.i]] } : null, // minutes à l'aller et au retour
    i: p.i, la: R.lieux.la[p.i], lo: R.lieux.lo[p.i], a: p.a, b: p.b, loyer: p.l, egaux: p.egaux?.length ?? 1, repere, quartier: R.quartier(p.i, repere), ...loyerDe(R, R.lieux.commune[p.i], detail),
    minuteA: vers(p.minuteA), minuteB: vers(p.minuteB), minuteTotal: vers(p.minuteTotal), aubaine: vers(p.aubaine), moinsCher: vers(p.moinsCher),
    jumeaux: (p.jumeaux ?? []).map(q => ({ i: q.i, a: q.a, b: q.b, minutes: R.repere(R.lieu(q.i)).minutes }))
  }
}

let file = Promise.resolve() // une réponse à la fois : `detailler` lit l'état laissé par la dernière recherche
const repondre = async (id, travail) => {
  try { postMessage({ type: 'reponse', id, r: await travail() }) }
  catch (e) { postMessage({ type: 'reponse', id, erreur: String(e.message ?? e) }) }
}
onmessage = ({ data }) => {
  if (data.type === 'adresses') premieres(data)
  else if (data.type === 'soir') repondre(data.id, chargerSoir) // hors de la file : la page reste utilisable pendant ce chargement
  else if (data.type === 'rejouer') repondre(data.id, async () => { const R = await pret; await file; return rejouerJours(R, data.lieux) }) // hors de la file aussi : une fiche ouverte pendant ce calcul n'attend pas
  else if (data.type === 'velo') repondre(data.id, async () => { const R = await pret; await file; return parVelo(R, data) })
  else file = file.then(() => repondre(data.id, async () => reponses[data.type](data.ebauche && await ebauche || await pret, data)))
}

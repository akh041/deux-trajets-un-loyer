// Jours rejoués, refaits sans rien emprunter à jours.mjs : retards posés course par course, puis relaxation répétée de toutes les courses.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ici, ouvrir } from '../outils/periode.mjs'
import { lire } from '../public/src/reseau.mjs'
import { MARGE } from '../public/src/raptor.mjs'
import { lireAcces, lireLieux } from '../public/src/lieux.mjs'
import { lirePortes } from '../public/src/rues.mjs'
import { lireRetards } from '../public/src/retards.mjs'
import { Recherche, journee } from '../public/src/recherche.mjs'
import { Jours, rejouer } from '../public/src/jours.mjs'

const lu = f => ouvrir(ici('public/donnees/' + f))
const periode = d => ({ reseau: lire(lu(d + 'reseau.bin.gz'), new Uint16Array(lu(d + 'marche.bin.gz'))), acces: lireAcces(lu(d + 'acces.bin.gz')), portes: lirePortes(lu(d + 'portes.bin.gz')) })

/** Horaires du jour j : { arr, dep }. */
function decaler(g, r, j) {
  const arr = Array.from(g.arr), dep = Array.from(g.dep), J = r.jours.length, passage = new Map(Array.from(r.evenement, (e, k) => [e, k]))
  for (let p = 0; p < g.P; p++) for (let c = 0; c < g.nc[p]; c++) for (let i = 0; i < g.n[p]; i++) {
    const e = g.ev0[p] + c * g.n[p] + i, k = passage.get(e)
    if (k === undefined) continue
    const m = r.minutes[k * J + j], s = m === 0 || m === 63 ? 0 : 60 * m + 30
    arr[e] += s; dep[e] += s
    if (i && arr[e] < dep[e - 1]) arr[e] = dep[e - 1]
    if (dep[e] < arr[e]) dep[e] = arr[e]
  }
  return { arr: Int32Array.from(arr), dep: Int32Array.from(dep) }
}
const courses = (g, f) => { for (let p = 0; p < g.P; p++) for (let c = 0; c < g.nc[p]; c++) f(g.ps0[p], g.ev0[p] + c * g.n[p], g.n[p]) }
/** Matin : dernière montée utile à chaque arrêt pour être au but à `heure`. */
function avant(g, { arr, dep }, sortie, heure) {
  const monte = new Float64Array(g.S).fill(-Infinity), part = monte.slice()
  for (const [s, w] of sortie) part[s] = Math.max(part[s], heure - w)
  for (let change = true; change;) {
    change = false
    courses(g, (a, e, N) => { for (let i = N - 1, utile = false; i >= 0; i--) { const s = g.arret[a + i], f = g.droits[a + i]; if (utile && f & 1 && dep[e + i] > monte[s]) { monte[s] = dep[e + i]; change = true } if (f & 2 && arr[e + i] <= part[s]) utile = true } })
    for (let s = 0; s < g.S; s++) { part[s] = Math.max(part[s], monte[s] - MARGE); for (let j = g.lien0[s]; j < g.lien0[s + 1]; j++) part[s] = Math.max(part[s], monte[g.lienVers[j]] - g.lienDuree[j] - MARGE) }
  }
  return monte
}
/** Soir : première descente à chaque arrêt en partant à `heure`. */
function apres(g, { arr, dep }, entree, heure) {
  const pret = new Float64Array(g.S).fill(Infinity), descend = pret.slice()
  for (const [s, w] of entree) pret[s] = Math.min(pret[s], heure + w)
  for (let change = true; change;) {
    change = false
    courses(g, (a, e, N) => { for (let i = 0, assis = false; i < N; i++) { const s = g.arret[a + i], f = g.droits[a + i]; if (assis && f & 2 && arr[e + i] < descend[s]) { descend[s] = arr[e + i]; change = true } if (f & 1 && dep[e + i] >= pret[s]) assis = true } })
    for (let s = 0; s < g.S; s++) if (descend[s] < Infinity) { pret[s] = Math.min(pret[s], descend[s] + MARGE); for (let j = g.lien0[s]; j < g.lien0[s + 1]; j++) { const v = g.lienVers[j]; pret[v] = Math.min(pret[v], descend[s] + g.lienDuree[j] + MARGE) } }
  }
  return descend
}
/** Arrivée de qui suit un trajet : à chaque étape, toutes les courses du réseau qui passent aux deux arrêts. */
function suivre(g, { arr, dep }, { etapes, marches }, depart) {
  let t = depart + marches[0]
  etapes.forEach(({ arrets: [de, a] }, n) => {
    const ici = n ? etapes[n - 1].arrets[1] : de
    if (ici !== de) t += g.lienDuree[Array.from(g.lienVers.subarray(g.lien0[ici], g.lien0[ici + 1])).indexOf(de) + g.lien0[ici]]
    let mieux = Infinity
    courses(g, (o, e, N) => { for (let i = 0; i < N; i++) if (g.arret[o + i] === de && g.droits[o + i] & 1 && dep[e + i] >= t) for (let k = i + 1; k < N; k++) if (g.arret[o + k] === a && g.droits[o + k] & 2) mieux = Math.min(mieux, arr[e + k]) })
    t = mieux
  })
  return t + marches[1]
}
/** Une liaison par motif où un train parti avant un autre arrive après lui : [arrêt de montée, de descente, départ du premier]. */
function depassements(g, { arr, dep }, melange) {
  const r = []
  for (let p = 0; p < g.P; p++) if (melange[p]) motif: {
    const N = g.n[p], e = (c, i) => g.ev0[p] + c * N + i, f = i => g.droits[g.ps0[p] + i]
    for (let c = 1; c < g.nc[p]; c++) for (let i = 0; i < N; i++) for (let k = i + 1; k < N; k++) if (f(i) & 1 && f(k) & 2 && dep[e(c - 1, i)] <= dep[e(c, i)] && arr[e(c - 1, k)] > arr[e(c, k)]) { r.push([g.arret[g.ps0[p] + i], g.arret[g.ps0[p] + k], dep[e(c - 1, i)]]); break motif }
  }
  return r
}

/** Compare un cas réel, aux jours `jours`, à ces méthodes naïves. */
export async function verifier(t, { a, b, heure, retour, limites, jours }) {
  const { reseau, acces, portes } = periode(''), R = new Recherche({ reseau, acces, lieux: lireLieux(lu('lieux.bin.gz')), rues: { index: JSON.parse(readFileSync(ici('public/donnees/rues/index.json'))), portes, ouvrir: async n => lu(`rues/${n}.bin.gz`) } })
  if (retour) R.ajouterSoir(periode('soir/'))
  const retards = [lireRetards(lu('retards.bin.gz'), R.reseau), retour && lireRetards(lu('soir/retards.bin.gz'), R.soir.reseau)], J = new Jours(R, retards[0]), JS = retour && new Jours(R.soir, retards[1])
  const JA = journee(await R.trajets(a, heure), retour ? await R.soir.trajets(a, retour) : null), JB = journee(await R.trajets(b, heure), retour ? await R.soir.trajets(b, retour) : null), { mois } = R.loyers(45)
  const { lieux, propositions } = R.comparer(JA.moyenne, JB.moyenne, mois, limites, { a: JA.pire, b: JB.pire }), domiciles = []
  // les propositions, puis des lieux battus d'avance
  for (const i of [...propositions.map(p => p.i), ...lieux.filter((_, k) => k % 900 === 0)]) { const chez = R.lieu(i), chezSoir = retour && R.soir.lieu(i); domiciles.push({ i, chez, chezSoir, l: mois[i], ...await R.itineraires({ a, b, heure, retour }, chez, chezSoir) }) }
  const resultat = await rejouer(R, J, JS, { a, b, heure, retour, lieux, mois }, domiciles)
  let paires = 0, suivis = 0, battus = 0, doubles = 0, depasses = 0; const connus = [0, 0], vus = new Map() // jours à l'heure et en retard, à 5 min près, parmi les jours suivis à la main
  for (const j of jours) {
    const durees = []
    for (const q of [a, b]) {
      const parSens = []
      for (const [T, jr, r, h] of [[R, J, retards[0], heure], ...retour ? [[R.soir, JS, retards[1], retour]] : []]) {
        const reel = decaler(T.reseau, r, j), { rues, sortie } = await T.but(q, h), soir = T !== R, lent = soir ? apres(T.reseau, reel, sortie, h) : avant(T.reseau, reel, sortie, h)
        jr.poser(j)
        for (const k of ['arr', 'dep']) assert.equal(reel[k].findIndex((v, e) => v !== jr.reel[k][e]), -1, `horaires du jour ${j}`); doubles += jr.reel.melange.reduce((s, v) => s + v)
        for (const [de, a, depart] of depassements(T.reseau, reel, jr.reel.melange)) { const trajet = { etapes: [{ arrets: [de, a] }], marches: [0, 0] }; assert.equal(jr.suivre(trajet, depart), suivre(T.reseau, reel, trajet, depart), `dépassement entre ${de} et ${a}`); depasses++ }
        const vite = jr.montees(sortie, h)
        for (let s = 0; s < T.reseau.S; s++) if (Number.isFinite(lent[s]) || Math.abs(vite[s]) < 1e8) { paires++; if (vite[s] !== (soir ? -lent[s] : lent[s])) assert.fail(`jour ${j}, arrêt ${s} : ${vite[s]} au lieu de ${lent[s]}`) }
        const porte = i => { const c = T.lieu(i), s = Math.min(rues.vers(c.la, c.lo), ...c.arrets.map(([x, w]) => (soir ? lent[x] + w - h : h - lent[x] + w))); return s < 21600 ? Math.ceil(s / 60) : Infinity }
        parSens.push(new Map(lieux.map(i => [i, porte(i)])))
        const cote = q === a ? 0 : 1
        for (const d of domiciles.filter((_, x) => x % 4 === j % 4)) {
          const trajet = (soir ? d.retours : d.trajets)[cote], limite = soir ? trajet.arrivee : h, tard = x => Math.max(0, Math.ceil((suivre(T.reseau, reel, trajet, trajet.depart - 60 * x) - limite) / 60)), v = jr.suivi(trajet, limite)
          assert.equal(v.retard, tard(0)); suivis++; const cle = [domiciles.indexOf(d), cote, +soir].join(), vu = vus.get(cle) ?? [0, 0]; vu[+(tard(0) > 5)]++; vus.set(cle, vu)
          if (v.avance < Infinity) { assert.equal(tard(v.avance), 0); if (v.avance) assert.ok(tard(v.avance - 1) > 0) } else assert.ok(tard(60) > 0)
        }
      }
      durees.push(i => { const v = parSens.map(m => m.get(i)); return Math.ceil(v.reduce((s, x) => s + x) / v.length) })
    }
    const P = lieux.map(i => [durees[0](i), durees[1](i), mois[i]])
    domiciles.forEach((d, x) => {
      const p = [durees[0](d.i), durees[1](d.i), d.l], bat = P.some(q => q.every((v, k) => v <= p[k]) && q.some((v, k) => v < p[k]))
      assert.equal(!!resultat[x].battus[j], bat, `jour ${j}, lieu ${d.i}`); battus += bat
    })
  }
  // un trajet est « connu » s'il prend un train des lignes suivies ; sinon, rien ne peut le retarder
  resultat.forEach((r, x) => ['a', 'b'].forEach((q, k) => r[q].forEach((s, n) => {
    const { reseau: g } = n ? R.soir : R, suivies = new Set(Array.from(retards[n].evenement)), { etapes } = (n ? domiciles[x].retours : domiciles[x].trajets)[k]; let connu = false
    for (const { arrets: [de, a] } of etapes) courses(g, (o, e, N) => { if (!connu && suivies.has(e)) for (let i = 0; i < N; i++) if (g.arret[o + i] === de && g.droits[o + i] & 1) for (let m = i + 1; m < N; m++) if (g.arret[o + m] === a && g.droits[o + m] & 2) connu = true })
    // réserve : lignes sans aucun passage suivi, puis lignes suivies prises ou quittées dans une gare sans horaires observés
    const absente = (ligne, gare) => (retards[n].nonVues[ligne] ?? []).includes(g.meta.noms[gare]), horaire = new Set(), estime = new Set()
    for (const { ligne, type, arrets } of etapes) if (type !== 2 || ligne === 'TER') horaire.add(`${ligne} ${type}`); else if (arrets.some(x => absente(ligne, x))) estime.add(ligne)
    assert.deepEqual([s.suppose.horaire.map(x => x.join(' ')).sort(), s.suppose.estime.toSorted()], [[...horaire].sort(), [...estime].sort()])
    assert.ok(s.aTemps === 60 ? s.enRetard === 0 : s.enRetard >= 6); const [bons, tards] = vus.get([x, k, n].join()) ?? [0, 0]; assert.ok(s.aTemps >= bons && 60 - s.aTemps >= tards); if (s.aTemps < 30) assert.ok(s.enRetard >= s.souvent)
    assert.equal(s.connu, connu); connus[+connu]++; if (!connu) assert.ok(s.aTemps === 60 && s.parfois === 0 && s.avance === 0)
  })))
  assert.ok(connus[1] > 5)
  for (const r of resultat) for (const s of [...r.a, ...r.b]) assert.ok(s.jours === 60 && s.aTemps <= 60 && s.souvent <= s.parfois)
  t.diagnostic(`${paires} paires, ${suivis} trajets suivis, ${connus[1]} trajets sur ${connus[0] + connus[1]} avec un train suivi, ${battus} fois battu sur ${jours.length * domiciles.length}, motifs où des trains se doublent : ${doubles}, dépassements suivis : ${depasses}`)
  assert.ok(paires > 50000 && suivis > 10 && doubles > 0 && depasses > 5 && battus > 0 && battus < jours.length * domiciles.length)
}

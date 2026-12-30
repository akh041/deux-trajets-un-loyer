import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { loyer } from '../public/src/compromis.mjs'

const R = recherche(false)
const defense = { la: 48.8919, lo: 2.2385 }, champs = { la: 48.8433, lo: 2.5837 }

test('l’itinéraire affiché dure ce que la carte annonce, et ses étapes s’enchaînent', async () => {
  const a = await R.trajets(defense, 32400)
  let vus = 0
  for (let k = 0; k < R.louables.length; k += 379) {
    const i = R.louables[k], t = await R.itineraire(defense, 32400, R.lieu(i))
    assert.equal(t ? t.minutes : Infinity, a[i], 'lieu ' + i)
    if (!t?.etapes.length) continue
    vus++
    assert.equal(Math.floor(t.depart / 60) + t.minutes, 540, 'départ et durée affichés donnent l’heure d’arrivée')
    assert.ok(t.etapes.every(e => e.vers))
    let h = t.depart + t.marches[0]
    for (const e of t.etapes) { assert.ok(e.dep >= h && e.arr > e.dep, JSON.stringify(t)); h = e.arr }
    assert.ok(h + t.marches[1] <= 32400)
  }
  assert.ok(vus > 30)
})

test('les valeurs proposées pour débloquer une recherche suffisent tout juste', async () => {
  const a = await R.trajets(defense, 32400), b = await R.trajets(champs, 32400), { mois } = R.loyers(45), o = { maxA: 30, maxB: 25, budget: 800 }
  assert.equal(R.comparer(a, b, mois, o).possibles, 0)
  const { ensemble, ...d } = R.debloquer(a, b, mois, o)
  assert.ok(R.comparer(a, b, mois, ensemble).possibles > 0)
  assert.ok(Object.values(d).some(v => v !== null))
  for (const k in d) if (d[k] !== null) {
    assert.ok(R.comparer(a, b, mois, { ...o, [k]: d[k] }).possibles > 0)
    assert.equal(R.comparer(a, b, mois, { ...o, [k]: d[k] - 1 }).possibles, 0)
  }
})

test('une annonce au centre d’un carré a les mêmes trajets que ce carré, et son verdict est celui d’un examen de tous les lieux', async () => {
  const A = await R.trajets(defense, 32400), B = await R.trajets(champs, 32400), { detail, mois } = R.loyers(45)
  const limites = { maxA: 60, maxB: 60, budget: 1700 }, r = R.comparer(A, B, mois, limites), etat = { a: defense, b: champs, heure: 32400, detail, lieux: r.lieux, front: r.front, A, B, mois }
  let battues = 0, libres = 0, ecarts = 0, vus = 0
  for (const i of [...R.louables.filter((_, k) => k % 900 === 0), ...r.front.slice(0, 5).map(p => p.i)]) for (const prix of [undefined, 640, 3000]) {
    const v = await R.evaluer(etat, { la: R.lieux.la[i], lo: R.lieux.lo[i] }, prix), l = prix ?? mois[i]
    vus++; if (v.p.a !== A[i] || v.p.b !== B[i]) ecarts++
    assert.ok([[v.p.a, A[i]], [v.p.b, B[i]]].every(([x, y]) => x === y || Math.abs(x - y) <= 1), `lieu ${i} : ${v.p.a} ${v.p.b} au lieu de ${A[i]} ${B[i]}`)
    assert.equal(v.p.l, l)
    let n = 0
    for (const j of R.louables) if (A[j] <= 60 && B[j] <= 60 && mois[j] <= 1700 && A[j] <= v.p.a && B[j] <= v.p.b && mois[j] <= l && (A[j] < v.p.a || B[j] < v.p.b || mois[j] < l)) n++
    assert.equal(v.nombre, n); assert.equal(v.mieux.length > 0, n > 0)
    n ? battues++ : libres++
  }
  console.log({ vus, ecarts, battues, libres })
  assert.ok(battues > 5 && libres > 5)
})

test('la commune d’une adresse suit son nom, à défaut le carré habité le plus proche', () => {
  const nom = q => R.lieux.communes[R.commune(q)]?.nom
  assert.equal(nom({ la: 48.8472, lo: 2.4105, nom: '1 Avenue de Paris, 94300 Vincennes' }), 'Vincennes')
  assert.equal(nom({ la: 48.8472, lo: 2.4105, nom: 'Boulevard Soult, 75012 Paris' }), 'Paris 12e Arrondissement')
  assert.equal(nom({ la: 48.8530, lo: 2.3499, nom: 'Notre-Dame' }), 'Paris 4e Arrondissement')
  assert.equal(R.commune({ la: 49.26, lo: 2.47 }), null)
})

test('repères et gares', () => {
  const G = R.gares(), chatelet = G.filter(g => g.nom === 'Châtelet')
  assert.ok(G.length > 900)
  assert.equal(chatelet.length, 1)
  assert.ok(!G.some(g => g.nom === 'Creil') && G.some(g => g.nom === 'Montereau'), 'une gare sans rue connue n’est pas proposée')
  assert.ok(!R.couvre({ la: 49.26419, lo: 2.46893 }) && R.couvre(defense))
  assert.deepEqual(chatelet[0].lignes.map(l => l[0]), ['1', '4', '7', '11', '14'])
  for (let k = 0; k < R.louables.length; k += 500) assert.ok(R.repere(R.lieu(R.louables[k]))?.nom)
})

test('une annonce d’une autre surface est jugée face aux loyers de cette surface', async () => {
  const A = await R.trajets(defense, 32400), B = await R.trajets(champs, 32400), limites = { maxA: 60, maxB: 60, budget: 1100 }, { detail, mois } = R.loyers(45)
  const r = R.comparer(A, B, mois, limites), etat = { a: defense, b: champs, heure: 32400, detail, lieux: r.lieux, front: r.front, A, B, mois, limites, pire: { a: A, b: B } }
  const petit = R.loyers(25).mois, cas = R.aSurface(etat, 25)
  assert.ok(cas.lieux.length > r.lieux.length, 'plus petit, donc plus de lieux dans le budget')
  for (const i of r.front.slice(0, 5).map(p => p.i)) {
    const { p, nombre, estime } = await R.evaluer(cas, { la: R.lieux.la[i], lo: R.lieux.lo[i] })
    let n = 0
    for (const j of R.louables) if (A[j] <= 60 && B[j] <= 60 && petit[j] <= 1100 && A[j] <= p.a && B[j] <= p.b && petit[j] <= p.l && (A[j] < p.a || B[j] < p.b || petit[j] < p.l)) n++
    assert.equal(estime, petit[i]); assert.equal(nombre, n)
  }
})

test('vide ou meublé : le même loyer sert à la liste, au budget, au prix de la minute et au verdict d’une annonce', async () => {
  const A = await R.trajets(defense, 32400), B = await R.trajets(champs, 32400), limites = { maxA: 60, maxB: 60, budget: 1300 }, vus = {}
  for (const location of ['vide', 'tous', 'meuble']) {
    const { detail, mois } = R.loyers(45, location), r = R.comparer(A, B, mois, limites), etat = { a: defense, b: champs, heure: 32400, surface: 45, location, detail, lieux: r.lieux, front: r.front, A, B, mois, limites, pire: { a: A, b: B } }
    for (const i of R.louables) assert.equal(mois[i], Math.round(loyer(R.lieux.communes[R.lieux.commune[i]], 45, location).mois / 10) * 10)
    assert.deepEqual([...r.lieux].sort((i, j) => i - j), Array.from(R.louables).filter(i => A[i] <= 60 && B[i] <= 60 && mois[i] <= 1300).sort((i, j) => i - j), 'budget')
    for (const p of r.propositions) assert.equal(p.l, mois[p.i], 'loyer affiché')
    const i = r.propositions[0].i; assert.equal((await R.evaluer(etat, { la: R.lieux.la[i], lo: R.lieux.lo[i] })).estime, mois[i], 'verdict')
    // une annonce meublée, dans cette recherche : jugée comme si toute la recherche était meublée
    assert.deepEqual(R.aSurface(etat, 45, 'meuble').mois, R.loyers(45, 'meuble').mois); assert.deepEqual(R.aSurface(etat, 45).mois, mois)
    vus[location] = r.lieux.length
  }
  assert.ok(vus.vide > vus.tous && vus.tous > vus.meuble, JSON.stringify(vus))
})

test('à côté : le loyer le plus éloigné à moins de 500 m, et rien sous 15 % d’écart', () => {
  const { mois } = R.loyers(40), { est, nord, commune, communes } = R.lieux; let vus = 0
  for (let k = 0; k < R.louables.length; k += 97) {
    const i = R.louables[k], r = R.aCote(i, mois), pres = R.louables.filter(j => Math.hypot(est[j] - est[i], nord[j] - nord[i]) <= 500).map(j => Math.max(mois[j] / mois[i], mois[i] / mois[j])), max = Math.max(...pres)
    assert.equal(!!r, max >= 1.15); if (r) { vus++; assert.equal(Math.max(r.l / mois[i], mois[i] / r.l), max); assert.ok(communes.some(c => c.nom === r.commune)) }
  }
  assert.ok(vus > 0 && vus < R.louables.length / 97 / 2, `${vus} lieux signalés`)
})

test('le trajet plus simple : moins de véhicules, 5 min de plus au plus par changement évité, et aucun plus court ne ferait aussi bien', async () => {
  const opera = { la: 48.8706, lo: 2.332 }, court = { la: 48.8443, lo: 2.3743 }
  const savigny = R.lieu(14694), t = await R.itineraire(opera, 32400, savigny), s = await R.plusSimple(opera, 32400, savigny, t)
  assert.deepEqual([t.minutes, t.etapes.length, s.minutes, s.lignes.map(l => l.ligne)], [46, 4, 52, ['C', '8']])
  let vus = 0, sans = 0
  for (const but of [opera, court]) for (let k = 0; k < R.louables.length; k += 379) {
    const chez = R.lieu(R.louables[k]), t = await R.itineraire(but, 32400, chez), s = await R.plusSimple(but, 32400, chez, t)
    if ((t?.etapes.length ?? 0) < 2) { assert.equal(s, null); continue }
    if (!s) { sans++; continue }
    vus++
    const n = t.etapes.length - s.lignes.length, plus = s.minutes - t.minutes
    assert.ok(n >= 1 && plus >= 1 && plus <= 5 * n, JSON.stringify([t.minutes, t.etapes.length, s]))
    assert.ok(s.lignes.every(l => l.ligne && l.type !== undefined))
  }
  assert.ok(vus > 5 && sans > 5, `${vus} et ${sans}`)
})

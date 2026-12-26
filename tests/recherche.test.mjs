import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { lire } from '../public/src/reseau.mjs'
import { lireAcces, lireLieux } from '../public/src/lieux.mjs'
import { lirePortes } from '../public/src/rues.mjs'
import { Recherche } from '../public/src/recherche.mjs'

const brut = f => readFileSync(new URL('../public/donnees/' + f, import.meta.url))
const ouvrir = f => { const b = gunzipSync(brut(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }
const R = new Recherche({
  reseau: lire(ouvrir('reseau.bin.gz'), new Uint16Array(ouvrir('marche.bin.gz'))), lieux: lireLieux(ouvrir('lieux.bin.gz')), acces: lireAcces(ouvrir('acces.bin.gz')),
  rues: { index: JSON.parse(brut('rues/index.json')), portes: lirePortes(ouvrir('portes.bin.gz')), ouvrir: async n => ouvrir(`rues/${n}.bin.gz`) }
})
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

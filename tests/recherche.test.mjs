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
    const i = R.louables[k], t = await R.itineraire(defense, 32400, i)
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

test('repères et gares', () => {
  const G = R.gares(), chatelet = G.filter(g => g.nom === 'Châtelet')
  assert.ok(G.length > 900)
  assert.equal(chatelet.length, 1)
  assert.ok(!G.some(g => g.nom === 'Creil') && G.some(g => g.nom === 'Montereau'), 'une gare sans rue connue n’est pas proposée')
  assert.ok(!R.couvre({ la: 49.26419, lo: 2.46893 }) && R.couvre(defense))
  assert.deepEqual(chatelet[0].lignes.map(l => l[0]), ['1', '4', '7', '11', '14'])
  for (let k = 0; k < R.louables.length; k += 500) assert.ok(R.repere(R.louables[k])?.nom)
})

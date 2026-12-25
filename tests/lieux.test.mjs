import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { lireLieux, lireAcces, departs, versDegres } from '../public/src/lieux.mjs'
import { lire } from '../public/src/reseau.mjs'

const donnees = f => { const b = gunzipSync(readFileSync(new URL('../public/donnees/' + f, import.meta.url))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }
const lieux = lireLieux(donnees('lieux.bin.gz')), acces = lireAcces(donnees('acces.bin.gz')), g = lire(donnees('reseau.bin.gz'))

test('projection : point de contrôle publié par l’EPSG', () => {
  const [la, lo] = versDegres(3962799.45, 2999718.85)
  assert.ok(Math.abs(la - 50) < 1e-6 && Math.abs(lo - 5) < 1e-6, `${la} ${lo}`)
})

test('chaque commune et arrondissement a des lieux et deux loyers dans leur intervalle', () => {
  assert.equal(lieux.communes.length, 1285)
  assert.equal(new Set(lieux.commune).size, 1285)
  for (const c of lieux.communes) for (const l of [c.petit, c.grand]) assert.ok(5 < l.bas && l.bas < l.m2 && l.m2 < l.haut && l.haut < 100, c.nom)
})

test('la table d’accès correspond aux lieux et au réseau, et ses durées restent plausibles', () => {
  assert.equal(acces.debut.length, lieux.L + 1)
  for (let i = 0; i < lieux.L; i++) for (let j = acces.debut[i]; j < acces.debut[i + 1]; j++) {
    const s = acces.arret[j], m = Math.hypot(g.la[s] / 1e5 - lieux.la[i], (g.lo[s] / 1e5 - lieux.lo[i]) * Math.cos(lieux.la[i] * Math.PI / 180)) * 111195
    // jamais plus vite qu'en ligne droite à 4,5 km/h, à 250 m près pour les entrées de gare éloignées du quai
    if (acces.marche[j] > 1800 || acces.marche[j] * 1.25 < m - 250) assert.fail(`lieu ${i}, arrêt ${s} : ${acces.marche[j]} s pour ${m | 0} m`)
  }
})

test('départ d’un lieu : le meilleur arrêt, marche déduite', () => {
  const table = { debut: Int32Array.of(0, 2, 2), arret: Uint16Array.of(0, 1), marche: Uint16Array.of(600, 60) }
  assert.deepEqual([...departs(table, Int32Array.of(30000, 29000))], [29400, -Infinity])
})

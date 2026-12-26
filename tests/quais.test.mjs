// Les marches entre quais d'une même gare (public/mesures/changements.csv) se retrouvent dans le réseau publié, matin et soir.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { lire, retourner } from '../public/src/reseau.mjs'

const lu = f => readFileSync(new URL('../public/' + f, import.meta.url)), ouvrir = f => { const b = gunzipSync(lu(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }
const table = lu('mesures/changements.csv').toString().trim().split(/\r?\n/).slice(1).map(l => l.match(/^(\d+),"(.*)",(\w+),(\w+),(\d+),(\w+)$/).slice(2)).map(([gare, a, b, s]) => ({ gare, a, b, s: +s }))

for (const dossier of ['', 'soir/']) test('marche entre quais ' + (dossier ? 'le soir' : 'le matin'), t => {
  const g = lire(ouvrir(`donnees/${dossier}reseau.bin.gz`), new Uint16Array(ouvrir(`donnees/${dossier}marche.bin.gz`))), inverse = retourner(g), arrets = new Map() // « gare|ligne » -> arrêts où passe ce train
  for (let p = 0; p < g.P; p++) { const [ligne, type] = g.meta.routes[g.ligne[p]]; if (type === 2) for (let i = g.ps0[p]; i < g.ps0[p] + g.n[p]; i++) { const k = g.meta.noms[g.arret[i]] + '|' + ligne; if (!arrets.has(k)) arrets.set(k, new Set()); arrets.get(k).add(g.arret[i]) } }
  const duree = (r, x, y) => { for (let j = r.lien0[x]; j < r.lien0[x + 1]; j++) if (r.lienVers[j] === y) return r.lienDuree[j] }
  let marches = 0, communs = 0
  for (const { gare, a, b, s } of table) {
    const A = arrets.get(gare + '|' + a), B = arrets.get(gare + '|' + b)
    if (!A || !B) continue
    if (!s) { assert.ok([...A].some(x => B.has(x)), `${gare} ${a} ${b} : quais communs séparés`); communs++; continue }
    marches++
    assert.ok(![...A].some(x => B.has(x)), `${gare} : ${a} et ${b} partagent encore un arrêt`)
    // un groupe de lignes sur les mêmes quais prend la moyenne de ses temps : quelques secondes d'écart au plus
    for (const r of [g, inverse]) for (const [x, y] of [[...A].flatMap(x => [...B].map(y => [x, y])), [...B].flatMap(x => [...A].map(y => [x, y]))].flat())
      assert.ok(Math.abs(duree(r, x, y) - s) <= 10, `${gare} ${a} ${b} : ${duree(r, x, y)} s au lieu de ${s}`)
  }
  t.diagnostic(`${marches} couples de lignes avec marche, ${communs} sur les mêmes quais`)
  assert.ok(marches >= 60)
})

// Les marches entre quais d'une même gare (public/mesures/changements.csv) se retrouvent dans le réseau publié, matin et soir.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { publie } from '../outils/publie.mjs'
import { lire, retourner } from '../public/src/reseau.mjs'
import { lirePortes } from '../public/src/rues.mjs'

const lu = f => readFileSync(new URL('../public/' + f, import.meta.url))
const table = lu('mesures/changements.csv').toString().trim().split(/\r?\n/).slice(1).map(l => l.match(/^(\d+),"(.*)",(\w+),(\w+),(\d+),(\w+)$/).slice(2)).map(([gare, a, b, s]) => ({ gare, a, b, s: +s }))

for (const dossier of ['', 'soir/']) test('marche entre quais ' + (dossier ? 'le soir' : 'le matin'), t => {
  const g = lire(publie(dossier + 'reseau.serre'), new Uint16Array(publie(dossier + 'marche.bin.gz'))), inverse = retourner(g), arrets = new Map() // « gare|ligne » -> arrêts où passe ce train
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

// L'horaire pose l'arrêt du RER A et du D de la gare de Lyon sur les voies de surface, à 200 et 170 m de leurs quais : la marche mesurée (public/mesures/sorties.csv) remplace alors le temps officiel ; la ligne R, bien placée, garde le sien.
for (const dossier of ['', 'soir/']) test('sortir de la gare de Lyon ' + (dossier ? 'le soir' : 'le matin'), () => {
  const g = lire(publie(dossier + 'reseau.serre')), portes = [...lirePortes(publie(dossier + 'portes.bin.gz')).values()].flat()
  const lignes = lu('mesures/sorties.csv').toString().trim().split(/\r?\n/).slice(1).map(l => l.split(',')).filter(l => l[1] === 'Gare de Lyon')
  for (const [ligne, colonne] of [['A', 6], ['D', 6], ['R', 5]]) {
    const arrets = new Set(); for (let p = 0; p < g.P; p++) { const [l, type] = g.meta.routes[g.ligne[p]]; if (type === 2 && l === ligne) for (let i = g.ps0[p]; i < g.ps0[p] + g.n[p]; i++) if (g.meta.noms[g.arret[i]] === 'Gare de Lyon') arrets.add(g.arret[i]) }
    assert.equal(arrets.size, 1)
    const temps = new Set(portes.filter(p => arrets.has(p.arret)).map(p => p.station[1])), voulus = lignes.filter(l => l[2] === ligne)
    assert.equal(voulus.length, 11)
    for (const l of voulus) assert.ok([...temps].some(t => Math.abs(t - l[colonne]) <= 2), `${ligne}, ${l[4]} : ${l[colonne]} s absent de ${[...temps]}`)
  }
})

// La station écrite à côté de la commune : deux endroits d'une même ville, aux durées différentes, ne se confondent plus.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'

const R = recherche(false), { commune, communes, locataires } = R.lieux
const lieux = nom => R.louables.filter(i => communes[commune[i]].nom === nom), station = i => R.repere(R.lieu(i))

test('à Créteil, seul un lieu proche de la station habituelle se passe de nom', () => {
  const L = lieux('Créteil'), N = new Map(); for (const i of L) N.set(station(i)?.nom, (N.get(station(i)?.nom) ?? 0) + locataires[i])
  const habituelle = [...N].sort((a, b) => b[1] - a[1])[0][0]; let nommes = 0
  for (const i of L) {
    const r = station(i), dit = R.quartier(i)
    if (!r.lignes.length || r.nom === habituelle && r.minutes <= 10) { assert.equal(dit, null); continue }
    nommes++; if (r.minutes <= 10) assert.equal(dit, r.nom); else assert.ok(dit.startsWith(`à ${r.minutes}\u00a0min d`) && dit.endsWith(r.nom.replace(/^Le /, '')), dit)
  }
  assert.ok(nommes > 10, `${nommes}`)
})
test('la revue : Créteil, à pied de Créteil - Université ou à 18 minutes, ce n’est plus la même carte', () => {
  const pres = lieux('Créteil').filter(i => station(i).nom === 'Créteil - Université'), dits = new Set(pres.map(i => R.quartier(i)))
  assert.ok(dits.has(null) && dits.has('à 18\u00a0min de Créteil - Université'))
})
test('à Paris, toujours la station ; ailleurs, jamais le nom de la commune répété', () => {
  for (const i of lieux('Paris 13e Arrondissement')) assert.equal(R.quartier(i), station(i).nom)
  for (const i of lieux('Colombes')) assert.notEqual(R.quartier(i), 'Colombes')
})

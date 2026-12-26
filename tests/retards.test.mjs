import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ici } from '../outils/periode.mjs'
import { publie } from '../outils/publie.mjs'
import { lire } from '../public/src/reseau.mjs'
import { INCONNU, lireRetards } from '../public/src/retards.mjs'

const mesures = readFileSync(ici('public/mesures/retards-2025.csv'), 'utf8').trim().split('\n').map(l => l.split(',')), [titres, ...lignes] = mesures
for (const [periode, dossier, de, a] of [['matin', '', 7, 10], ['soir', 'soir/', 17.5, 20.5]]) test(`jours rejoués du ${periode} : placés sur le bon train, taux de retard de 2025 retrouvés à 1 point près`, () => {
  const lu = f => publie(dossier + f), g = lire(lu('reseau.serre')), r = lireRetards(lu('retards.bin.gz'), g), J = r.jours.length
  assert.equal(new Set(r.jours).size, 60)
  assert.deepEqual(Object.entries(r.nonVues).map(([l, v]) => [l, v.length]), [['A', 35], ['B', 30], ['E', 3]])
  for (const [l, v] of Object.entries(r.nonVues)) for (const n of v) assert.ok(g.meta.noms.includes(n), `${l} ${n}`)
  const compte = {}, vues = new Set()
  let motif = 0
  r.evenement.forEach((e, k) => {
    while (g.ev0[motif + 1] <= e) motif++
    const nom = g.meta.routes[g.ligne[motif]][0], rang = (e - g.ev0[motif]) % g.n[motif], t = g.arr[e], c = compte[nom] ??= { n: 0, tard: 0 }
    vues.add(nom)
    for (let j = 0; j < J; j++) assert.ok(r.minutes[k * J + j] <= INCONNU)
    if (nom === 'A' || nom === 'B' || nom === 'E' || t < de * 3600 || t >= a * 3600 || periode === 'matin' && !rang) return // A, B, E : une partie des gares n'a pas d'observation
    for (let j = 0; j < J; j++) { const m = r.minutes[k * J + j]; if (m < INCONNU) { c.n++; c.tard += m >= 5 } }
  })
  assert.equal(vues.size, 14)
  for (const [nom, { n, tard }] of Object.entries(compte)) if (n) {
    const annee = Number(lignes.find(l => l[0] === nom && l[1] === periode)[titres.indexOf('retard5_annee_2025')])
    assert.ok(Math.abs(100 * tard / n - annee) <= 1, `${nom} ${100 * tard / n} contre ${annee}`)
  }
  assert.throws(() => lireRetards(lu('retards.bin.gz'), { ...g, P: g.P - 400 }), /autre horaire/)
})

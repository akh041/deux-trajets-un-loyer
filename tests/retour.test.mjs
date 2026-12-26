// Une recherche qui compte l'aller et le retour, comparée à un examen de toutes les paires de lieux.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { lire } from '../public/src/reseau.mjs'
import { lireAcces, lireLieux } from '../public/src/lieux.mjs'
import { lirePortes } from '../public/src/rues.mjs'
import { Recherche, journee } from '../public/src/recherche.mjs'

const brut = f => readFileSync(new URL('../public/donnees/' + f, import.meta.url))
const ouvrir = f => { const b = gunzipSync(brut(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }
const periode = d => ({ reseau: lire(ouvrir(d + 'reseau.bin.gz'), new Uint16Array(ouvrir(d + 'marche.bin.gz'))), acces: lireAcces(ouvrir(d + 'acces.bin.gz')), portes: lirePortes(ouvrir(d + 'portes.bin.gz')) })
const { reseau, acces, portes } = periode('')
const R = new Recherche({ reseau, acces, lieux: lireLieux(ouvrir('lieux.bin.gz')), rues: { index: JSON.parse(brut('rues/index.json')), portes, ouvrir: async n => ouvrir(`rues/${n}.bin.gz`) } })
R.ajouterSoir(periode('soir/'))

const defense = { la: 48.8919, lo: 2.2385 }, champs = { la: 48.8433, lo: 2.5837 }, massy = { la: 48.7247, lo: 2.2590 }, denis = { la: 48.9362, lo: 2.3574 }
const recherche = async (a, b, heure, retour, limites) => {
  const J = async q => journee(await R.trajets(q, heure), await R.soir.trajets(q, retour)), JA = await J(a), JB = await J(b), { detail, mois } = R.loyers(45)
  const r = R.comparer(JA.moyenne, JB.moyenne, mois, limites, { a: JA.pire, b: JB.pire })
  return { a, b, heure, retour, limites, JA, JB, A: JA.moyenne, B: JB.moyenne, detail, mois, lieux: r.lieux, front: r.front, r }
}
/** Lieux possibles d'après les quatre trajets bruts, sans passer par `journee`. */
const possibles = ({ JA, JB, mois, limites: { maxA, maxB, budget } }) => R.louables.filter(i => [JA.aller, JA.retour].every(T => T[i] <= maxA) && [JB.aller, JB.retour].every(T => T[i] <= maxB) && mois[i] <= budget)
  .map(i => ({ i, a: Math.ceil((JA.aller[i] + JA.retour[i]) / 2), b: Math.ceil((JB.aller[i] + JB.retour[i]) / 2), l: mois[i] }))
const bat = (q, p) => q.a <= p.a && q.b <= p.b && q.l <= p.l && (q.a < p.a || q.b < p.b || q.l < p.l)
const cas = [await recherche(defense, champs, 32400, 64800, { maxA: 60, maxB: 60, budget: 1700 }), await recherche(massy, denis, 30600, 68400, { maxA: 75, maxB: 70, budget: 1300 })]

test('avec le retour : front identique à la force brute, plafonds tenus à l’aller et au retour', t => {
  for (const c of cas) {
    const P = possibles(c), cle = p => [p.a, p.b, p.l].join(), attendu = [...new Set(P.filter(p => !P.some(q => bat(q, p))).map(cle))].sort()
    assert.equal(c.r.possibles, P.length); assert.ok(P.length > 300)
    assert.deepEqual(c.front.map(cle).sort(), attendu)
    const matin = R.comparer(c.JA.aller, c.JB.aller, c.mois, c.limites)
    assert.notDeepEqual(matin.propositions.map(p => p.i), c.r.propositions.map(p => p.i), 'le retour change la réponse')
    t.diagnostic(`${P.length} lieux possibles (${matin.possibles} sans le retour), ${attendu.length} non battus`)
  }
})

test('avec le retour : trajets détaillés et annonce d’accord avec la recherche', async () => {
  const [c] = cas
  let battues = 0, libres = 0
  for (const i of [...R.louables.filter((_, k) => k % 1500 === 0), ...c.front.slice(0, 4).map(p => p.i)]) {
    const { trajets, retours } = await R.itineraires(c, R.lieu(i), R.soir.lieu(i)), m = t => t?.minutes ?? Infinity
    assert.deepEqual([...trajets, ...retours].map(m), [c.JA.aller[i], c.JB.aller[i], c.JA.retour[i], c.JB.retour[i]])
    for (const prix of [undefined, 640, 3000]) {
      const v = await R.evaluer(c, { la: R.lieux.la[i], lo: R.lieux.lo[i] }, prix)
      ;[[v.jours.a[0], c.JA.aller[i]], [v.jours.a[1], c.JA.retour[i]], [v.jours.b[0], c.JB.aller[i]], [v.jours.b[1], c.JB.retour[i]]].forEach(([x, y]) => assert.ok(x === y || Math.abs(x - y) <= 1, `lieu ${i} : ${x} au lieu de ${y}`))
      const n = possibles(c).filter(q => bat(q, v.p)).length
      assert.equal(v.nombre, n); assert.equal(v.mieux.length > 0, n > 0); n ? battues++ : libres++
    }
  }
  assert.ok(battues > 5 && libres > 5, `${battues} ${libres}`)
})

test('avec le retour : les plafonds proposés pour débloquer suffisent tout juste', () => {
  const [{ JA, JB, A, B, mois }] = cas, o = { maxA: 30, maxB: 25, budget: 800 }, essai = l => R.comparer(A, B, mois, l, { a: JA.pire, b: JB.pire }).possibles
  assert.equal(essai(o), 0)
  const { ensemble, ...d } = R.debloquer(JA.pire, JB.pire, mois, o)
  assert.ok(essai(ensemble) > 0)
  for (const k in d) if (d[k] !== null) { assert.ok(essai({ ...o, [k]: d[k] }) > 0); assert.equal(essai({ ...o, [k]: d[k] - 1 }), 0) }
})

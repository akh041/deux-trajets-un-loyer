import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { lireAlentours } from '../public/src/alentours.mjs'
import { atouts } from '../public/src/atouts.mjs'
import { cartes, ordre } from '../public/src/classement.mjs'
import { ENVIES, enPlus, lireEnvies, phrase, trouver } from '../public/src/envies.mjs'
import { cle, ecrire, lire, retourner } from '../public/src/lien.mjs'
import { lireQuotidien } from '../public/src/quotidien.mjs'

const table = (nom, f) => { const b = gunzipSync(readFileSync(new URL(`../public/donnees/${nom}.bin.gz`, import.meta.url))); return f(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const hasard = g => () => (g = g * 48271 % 2147483647) / 2147483647
const J = { a: 5, b: 5 }, TRIS = ['moins', 'equilibre', 'pres'], toutes = ENVIES.map(e => e.cle)
const tirage = (r, seul) => Array.from({ length: 150 }, (_, i) => ({ i: 1000 + i, code: 'c' + Math.floor(r() * 30), a: 5 + Math.floor(r() * 40), b: seul ? 0 : 5 + Math.floor(r() * 40), loyer: 600 + 10 * Math.floor(r() * 80), n: Math.floor(r() * 4) }))

test('envies : le lien les garde, le calcul n’en dépend pas, un ancien lien n’en a pas', () => {
  const base = 'a=48.84,2.37,Gare de Lyon&b=48.87,2.33,Opéra&s=45&l=1500&ta=60&tb=60&h=32400', E = lire(base), F = lire(base + '&env=eau.casino.parc')
  assert.deepEqual(E.envies, []); assert.ok(!ecrire(E).includes('env')); assert.deepEqual(F.envies, ['parc', 'eau'])
  assert.deepEqual(lire(ecrire(F)).envies, ['parc', 'eau']); assert.equal(cle(E), cle(F)); assert.deepEqual(retourner(F).envies, F.envies); assert.deepEqual(lireEnvies(null), [])
})

test('envies : sans envie, ou si aucun endroit ne l’a, l’ordre et les étiquettes ne changent pas', () => {
  for (let g = 1; g <= 40; g++) for (const seul of [false, true]) {
    const P = tirage(hasard(g), seul)
    assert.deepEqual(enPlus(P.map(p => ({ ...p, n: 0 })), seul, J), [])
    for (const tri of TRIS) {
      const vues = new Set(), attendu = [...P].sort(ordre(tri, seul, J)).filter(p => !vues.has(p.code) && vues.add(p.code)).map(p => p.i), C = cartes(P, tri, seul, J)
      assert.deepEqual(C.map(p => p.i), attendu); assert.deepEqual(cartes(P.map(p => ({ ...p, envies: [] })), tri, seul, J).map(p => [p.i, p.mot]), C.map(p => [p.i, p.mot]))
    }
  }
})

test('envies : celui qui en a le plus passe devant, et c’est le meilleur de tous ceux qui en ont autant', () => {
  for (let g = 1; g <= 60; g++) for (const seul of [false, true]) {
    const T = tirage(hasard(g), seul), plus = enPlus(T, seul, J), P = T.filter(p => plus.includes(p.i)).map(p => ({ ...p, envies: Array(p.n).fill(0) })), max = Math.max(...T.map(p => p.n))
    for (const tri of TRIS) {
      const C = cartes(P, tri, seul, J), o = ordre(tri, seul, J), mieux = T.filter(p => p.n === max).sort(o)[0] // parmi tous les lieux, pas seulement les proposés
      assert.equal(C[0].n, max); assert.equal(o(C[0], mieux), 0)
      C.forEach((p, k) => assert.ok(!k || C[k - 1].n > p.n || C[k - 1].n === p.n && o(C[k - 1], p) <= 0))
      if (!seul) for (const p of C) assert.ok(!T.some(q => q.n >= p.n && q.a <= p.a && q.b <= p.b && q.loyer <= p.loyer && (q.a < p.a || q.b < p.b || q.loyer < p.loyer)), 'une carte est battue par un lieu qui a autant d’envies')
    }
  }
})

test('envies : chaque repère dit vrai, d’après les tables publiées', () => {
  const autour = table('alentours', lireAlentours), voisins = table('quotidien', lireQuotidien), vus = Object.fromEntries(toutes.map(c => [c, 0])); let n = 0
  for (let i = 0; i < 60000; i++) {
    const v = voisins(i); if (!v) continue
    const p = autour.proches(i), T = trouver(toutes, p, v), a = c => T.find(e => e.cle === c); n++; for (const e of T) vus[e.cle]++
    assert.equal(!!a('cafes'), v.tables >= 30); assert.equal(!!a('marche'), v.proches.marche <= 10); assert.equal(!!a('ecole'), v.proches.ecole <= 5); assert.equal(!!a('eau'), p.eau?.m <= 10); assert.equal(!!a('parc'), p.parc?.m <= 10)
    for (const e of T) { const m = e.texte.match(/à (\d+)\u00a0min$/); assert.ok(e.cle === 'cafes' ? !m : +m[1] <= 10, e.texte); assert.ok(!/undefined|NaN/.test(e.texte)) }
    const fort = autour(i).find(o => o.fort && /^Bords|^Canal/.test(o.nom.replace(/^(les |le )/, ''))); if (fort) assert.ok(p.eau && p.eau.m <= fort.m, 'l’eau dite sur la carte est au moins aussi loin que la plus proche')
  }
  for (const c of toutes) assert.ok(vus[c] / n > .02 && vus[c] / n < .6, `${c} : ${vus[c]} sur ${n}`) // une envie que tout le monde satisfait ne trie rien
})

test('envies : elles passent devant les autres repères, sans doublon', () => {
  const envies = [{ cle: 'eau', signe: 'eau', texte: 'Bords de Seine à 6\u00a0min' }], voisins = { tables: 42, proches: { marche: 3, pain: 2 } }, autour = [{ nom: 'les bords de Seine', fort: true, m: 6 }]
  const L = atouts(autour, voisins, 30, Infinity, 3, envies); assert.deepEqual(L, [['eau', 'Bords de Seine à 6\u00a0min', true], ['cafe', '40 cafés et restos'], ['cle', '30\u00a0logements par\u00a0mois']])
  assert.deepEqual(atouts(autour, voisins, 30).map(x => x[1]), L.map(x => x[1]))
})

test('envies : la ligne au-dessus de la liste', () => {
  const p = (...c) => ({ commune: 'Créteil', envies: c.map(cle => ({ cle })) }), dire = (E, x) => phrase(E, x).join('')
  assert.equal(dire(['eau'], p('eau')), 'Créteil d’abord, avec bord de l’eau à pied.')
  assert.equal(dire(['parc', 'eau', 'marche'], p('parc', 'marche')), 'Créteil d’abord, avec grand parc et marché à pied. Aucun endroit n’a tout.')
  assert.equal(dire(['parc', 'eau'], p('eau')), 'Créteil d’abord, avec bord de l’eau à pied. Aucun endroit n’a les deux.')
  assert.equal(dire(toutes, p(...toutes)), 'Créteil d’abord, avec vos 5\u00a0envies à pied.'); assert.equal(dire(toutes, p('eau', 'parc')), 'Créteil d’abord, avec 2 de vos 5\u00a0envies à pied.')
  assert.equal(dire(['parc', 'eau'], p()), 'Aucun endroit avec grand parc ou bord de l’eau à pied.')
})

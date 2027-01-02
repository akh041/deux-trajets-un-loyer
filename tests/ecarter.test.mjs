// Écarter un endroit et dire pourquoi le premier est premier : ce qui est retenu sur l'appareil, puis le moteur face à un examen de tous les lieux.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ECARTES_MAX, corbeille, ecrireEcartes, lireEcartes, resserrer } from '../public/src/ecarter.mjs'
import { duree } from '../public/src/trace.mjs'
import { raison, vie } from '../public/src/pourquoi.mjs'
import { cartes } from '../public/src/classement.mjs'
import { lireAlentours } from '../public/src/alentours.mjs'
import { lireQuotidien } from '../public/src/quotidien.mjs'
import { publie, recherche } from '../outils/publie.mjs'

const coffre = () => { const M = new Map(); return { getItem: c => M.get(c) ?? null, setItem: (c, v) => M.set(c, v) } }, A = { la: 48.8918, lo: 2.2379 }, B = { la: 48.8443, lo: 2.3743 }, codes = L => L.map(x => x.code)

test('écartés : gardés avec leur raison, repris, et illisibles laissés', () => {
  const c = coffre(), t = corbeille(() => c), E = { a: A, b: B }
  t.mettre(E, '93027'); t.mettre(E, '94002', 1); t.mettre(E, '93027', 2); assert.deepEqual(corbeille(() => c).pour(E).map(x => [x.code, x.raison]), [['94002', 1], ['93027', 2]], 'retrouvés à la visite suivante')
  assert.deepEqual(codes(t.pour({ a: B, b: A })), ['94002', '93027'], 'l’ordre des deux personnes ne compte pas'); assert.deepEqual(t.pour({ a: A, b: null }), [], 'trop loin de quoi ? cela dépend du travail')
  t.mettre(E, '92050', 3); assert.deepEqual(codes(t.pour({ a: A, b: null })), ['92050'], 'un coin qui ne plaît pas ne plaît nulle part'); t.reprendre({ a: A, b: null }, '92050'); assert.deepEqual(codes(t.pour(E)), ['94002', '93027'])
  const L = lireEcartes('93027.1.k3f-zz-94002.9.a-<b>-75112.0.b'); assert.deepEqual(codes(L), ['93027', '75112']); assert.equal(ecrireEcartes(L), '93027.1.k3f-75112.0.b')
  for (let k = 0; k <= ECARTES_MAX; k++) t.mettre(E, `${10000 + k}`); assert.equal(t.pour(E).length, ECARTES_MAX)
  const sans = corbeille(() => { throw Error('refusé') }); sans.mettre(E, '93027'); assert.deepEqual(codes(sans.pour(E)), ['93027'])
})
test('la raison donne un réglage qui exclut bien l’endroit', () => {
  assert.deepEqual([1000, 1010, 1130].map(loyer => resserrer({ loyer, a: 1, b: 1 }, 1).budget), [950, 1000, 1100])
  assert.deepEqual(resserrer({ loyer: 900, a: 31, b: 28 }, 2), { maxA: 30 }); assert.deepEqual(resserrer({ loyer: 900, a: 20, b: 35 }, 2), { maxB: 30 }); assert.deepEqual(resserrer({ loyer: 900, a: 20, b: 22, jours: { a: [18, 22], b: [21, 41] } }, 2), { maxB: 40 })
  assert.deepEqual([resserrer({ loyer: 420, a: 9, b: 8 }, 1), resserrer({ loyer: 900, a: 9, b: 8 }, 2), resserrer({ loyer: 900, a: 9, b: 8 }, 3), resserrer({ loyer: 900, a: 9, b: 8 }, 0)], [{ budget: 400 }, null, null, null])
})
test('la phrase se tait dès qu’un autre lieu la contredit', () => {
  const p = { i: 1, a: 30, b: 30, loyer: 900 }, dit = (q, tri, o) => raison(1, tri, [p, { i: 2, ...q }], o)
  assert.equal(dit({ a: 20, b: 30, loyer: 950 }, 'equilibre'), 'pour 900\u00a0€ ou moins, nous n’avons rien trouvé de plus près de vos deux boulots.')
  assert.match(dit({ a: 5, b: 50, loyer: 900 }, 'equilibre'), /l’un de vous aurait \d+\smin de trajet ou plus/); assert.equal(dit({ a: 20, b: 20, loyer: 900 }, 'equilibre'), null); assert.equal(dit({ a: 5, b: 50, loyer: 900, hors: true }, 'pres'), null, 'trop loin pour l’un, mais plus près des deux')
  assert.equal(dit({ a: 9, b: 9, loyer: 800, hors: true }, 'moins', { ecartes: true }), 'avec vos temps de trajet, il ne reste rien sous 900\u00a0€.'); assert.equal(dit({ a: 9, b: 9, loyer: 800 }, 'moins'), null); assert.equal(raison(7, 'moins', [p]), null)
})

// Tirage au sort, toujours le même
const R = recherche(false), C = R.lieux.communes, code = i => C[R.lieux.commune[i]].code; let graine = 7; const hasard = n => (graine = Math.imul(graine, 48271) % 2147483647, Math.abs(graine) % n)
test('sur 20 recherches tirées au sort : la phrase est vraie, un lieu écarté ne revient pas et ne bat plus rien', async () => {
  const { mois, hauts, rares, detail } = R.loyers(45), L = [...R.louables], compte = { dites: 0, tues: 0 }
  const bureaux = L.filter(i => /^(75|92|93|94)/.test(code(i)))
  for (let n = 0; n < 20; n++) {
    const seul = n % 5 === 4, [x, y] = [0, 1].map(() => bureaux[hasard(bureaux.length)]), t = async i => R.trajets({ la: R.lieux.la[i], lo: R.lieux.lo[i] }, 32400), a = await t(x), b = seul ? a.map(() => 0) : await t(y), limites = { maxA: 60, maxB: 60, budget: 1500 }
    let sauf = []
    for (let tour = 0; tour < 2; tour++) {
      const r = R.comparer(a, b, mois, { ...limites, sauf }, undefined, rares, undefined, hauts, seul); if (!r.propositions.length) break
      const P = r.propositions.map(p => ({ i: p.i, a: p.a, b: p.b, loyer: p.l, code: code(p.i) })), ouverts = L.filter(i => a[i] < Infinity && b[i] < Infinity && !(r.ecartes && rares[i]) && !sauf.includes(code(i))), dans = ouverts.filter(i => a[i] <= 60 && b[i] <= 60 && mois[i] <= 1500)
      assert.ok(!P.some(p => sauf.includes(p.code)))
      for (const p of r.front) assert.ok(!dans.some(i => a[i] <= p.a && b[i] <= p.b && mois[i] <= p.l && (a[i] < p.a || b[i] < p.b || mois[i] < p.l)), 'le front ne doit rien à ce qui est écarté')
      const lice = ouverts.map(i => ({ i, a: a[i], b: b[i], loyer: mois[i], hors: a[i] > 60 || b[i] > 60 })); let tete
      for (const tri of ['moins', 'equilibre', 'pres']) {
        const [p] = cartes(P, tri, seul), t = raison(p.i, tri, lice, { seul, budget: 1500, ecartes: tour > 0 }); if (tri === 'equilibre') tete = p.code
        if (!t) { compte.tues++; continue } compte.dites++
        const somme = p.a + p.b, faux = tri === 'moins' ? dans.some(i => mois[i] < p.loyer) : /l’un de vous aurait/.test(t) ? !t.includes(`aurait ${duree(Math.max(p.a, p.b))} de`) || ouverts.some(i => mois[i] <= p.loyer && Math.max(a[i], b[i]) < Math.max(p.a, p.b)) : ouverts.some(i => mois[i] <= (tri === 'pres' ? 1500 : p.loyer) && a[i] + b[i] < somme)
        assert.ok(!faux, `${C[R.lieux.commune[p.i]].nom} : ${t}`)
      }
      sauf = [tete]
    }
  }
  console.log(compte); assert.ok(compte.dites > 4 * compte.tues, JSON.stringify(compte))
})
test('ce qu’on aurait à pied, sur 20 lieux tirés au sort : chaque chose est dans les tables, à ces minutes', () => {
  const autour = lireAlentours(publie('alentours.bin.gz')), q = lireQuotidien(publie('quotidien.bin.gz')); let dites = 0
  for (let n = 0; n < 20; n++) {
    const i = R.louables[hasard(R.louables.length)], O = autour(i), Q = q(i) ?? { tables: 0, proches: {} }, t = vie(O, q(i)); if (!t) continue; dites++
    const D = t.match(/^À pied, vous auriez (.+)\.$/)[1].split(/(?<=min) et /); assert.ok(D.length <= 2, t)
    for (const d of D) {
      const cafes = d.match(/^au moins (\d+) cafés et restaurants à 10\u00a0min$/); if (cafes) { assert.ok(Q.tables >= +cafes[1], t); continue }
      const [, nom, m] = d.match(/^(.+) à (\d+)\u00a0min$/); assert.ok(O.some(o => o.nom === nom && o.m === +m) || Q.proches[{ 'un marché': 'marche', 'un parc ou un jardin': 'vert', 'une boulangerie': 'pain' }[nom]] === +m, `${t} ${JSON.stringify([O, Q])}`)
    }
  }
  assert.ok(dites >= 10, `${dites}`); assert.equal(vie([], null), null)
  assert.equal(vie([{ nom: 'les bords de Marne', m: 6 }], { tables: 34, proches: { pain: 2 } }), 'À pied, vous auriez les bords de Marne à 6\u00a0min et au moins 30 cafés et restaurants à 10\u00a0min.')
})

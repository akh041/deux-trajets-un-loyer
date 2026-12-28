// Lieux comparés sur leur durée habituelle ou mauvaise : face à des recherches complètes, puis à un examen de toutes les paires de lieux.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { journee } from '../public/src/recherche.mjs'
import { resumer } from '../public/src/trajets.mjs'
import { choisir } from '../public/src/compromis.mjs'

const R = recherche()

const defense = { la: 48.8919, lo: 2.2385 }, champs = { la: 48.8433, lo: 2.5837 }, massy = { la: 48.7247, lo: 2.2590 }, denis = { la: 48.9362, lo: 2.3574 }
/** Médiane et 9e décile par lieu louable, d'après treize recherches complètes : sans `plage` ni `resumes`. */
const naif = async (T, q, debut) => { const S = []; for (let k = 0; k < 13; k++) S.push(await T.trajets(q, debut + 300 * k)); return new Map(R.louables.map(i => [i, resumer(S.map(t => t[i]))])) }

test('classement sur une plage : durées de tous les lieux louables, front et annonces', async t => {
  let vus = 0
  for (const [a, b, heure, retour, limites] of [[defense, champs, 32400, null, { maxA: 60, maxB: 60, budget: 1700 }], [massy, denis, 30600, 68400, { maxA: 75, maxB: 75, budget: 1300 }]]) {
    const N = {}, C = {}
    for (const [nom, q] of [['a', a], ['b', b]]) {
      N[nom] = [await naif(R, q, heure - 3600), ...retour ? [await naif(R.soir, q, retour)] : []]
      C[nom] = [await R.resumes(q, heure, R.louables), ...retour ? [await R.soir.resumes(q, retour, R.louables)] : []]
      N[nom].forEach((n, k) => n.forEach((s, i) => { for (const c of ['souvent', 'parfois']) { vus++; if (C[nom][k][c][i] !== s[c]) assert.fail(`${nom} ${k} lieu ${i}, ${c} : ${C[nom][k][c][i]} au lieu de ${s[c]}`) } }))
    }
    for (const critere of ['souvent', 'parfois']) {
      const [JA, JB] = ['a', 'b'].map(q => journee(...C[q].map(r => r[critere]))), { detail, mois } = R.loyers(45), A = JA.moyenne, B = JB.moyenne
      const r = R.comparer(A, B, mois, limites, { a: JA.pire, b: JB.pire }), bat = (q, p) => q.a <= p.a && q.b <= p.b && q.l <= p.l && (q.a < p.a || q.b < p.b || q.l < p.l)
      const jours = (q, i) => N[q].map(n => n.get(i)[critere]), moyen = v => Math.ceil(v.reduce((s, x) => s + x) / v.length)
      const P = R.louables.filter(i => jours('a', i).every(v => v <= limites.maxA) && jours('b', i).every(v => v <= limites.maxB) && mois[i] <= limites.budget).map(i => ({ a: moyen(jours('a', i)), b: moyen(jours('b', i)), l: mois[i] }))
      const cle = p => [p.a, p.b, p.l].join(), attendu = [...new Set(P.filter(p => !P.some(q => bat(q, p))).map(cle))].sort()
      assert.equal(r.possibles, P.length); assert.ok(P.length > 100, `${P.length} lieux`); assert.deepEqual(r.front.map(cle).sort(), attendu)
      t.diagnostic(`${critere}${retour ? ', avec retour' : ''} : ${P.length} lieux possibles, ${attendu.length} non battus`)
      // une annonce au centre d'un carré vaut ce carré, à la minute près des marches arrondies
      const recherche = { a, b, heure, retour, critere, limites, A, B, detail, mois, lieux: r.lieux, front: r.front }
      for (const { i } of r.front.slice(0, 5)) {
        const v = await R.evaluer(recherche, { la: R.lieux.la[i], lo: R.lieux.lo[i] }, 1000)
        assert.ok(Math.abs(v.p.a - A[i]) <= 1 && Math.abs(v.p.b - B[i]) <= 1, `lieu ${i} : ${v.p.a} ${v.p.b} au lieu de ${A[i]} ${B[i]}`)
        assert.equal(v.nombre, P.filter(q => bat(q, v.p)).length)
      }
    }
  }
  t.diagnostic(`${vus} durées comparées`)
})

test('propositions : jamais deux fiches de même commune, même gare et même loyer sans titre qui les distingue', async t => {
  const L = [defense, champs, massy, denis, { la: 48.8443, lo: 2.3743 }, { la: 48.7097, lo: 2.1647 }], T = await Promise.all(L.map(q => R.trajets(q, 32400))); let reunis = 0
  for (const surface of [30, 45, 60]) {
    const { mois, rares } = R.loyers(surface), limites = { maxA: 60, maxB: 60, budget: 1700 }
    for (let x = 0; x < L.length; x++) for (let y = x + 1; y < L.length; y++) {
      const c = R.comparer(T[x], T[y], mois, limites, undefined, rares), titres = [...Object.values(c.etiquettes), c.visite.premier.i], vus = new Map(), P = c.propositions
      const temoin = choisir(c.front, p => R.lieux.communes[R.lieux.commune[p.i]].code, undefined, undefined, [c.visite.premier, c.visite.second].filter(Boolean).map(p => c.front.indexOf(p))).choix.map(p => p.i).sort()
      assert.deepEqual(P.flatMap(p => [p.i, ...(p.jumeaux ?? []).map(q => q.i)]).sort(), temoin) // rien n'est perdu
      for (const i of titres) assert.ok(P.some(p => p.i === i))
      for (const p of P) {
        const cle = q => [R.lieux.communes[R.lieux.commune[q.i]].code, R.repere(R.lieu(q.i)).nom, q.l].join('|'), autre = vus.get(cle(p)); vus.set(cle(p), p)
        assert.ok(!autre || titres.includes(p.i) && titres.includes(autre.i)); for (const q of p.jumeaux ?? []) { reunis++; assert.equal(cle(q), cle(p)) }
      }
    }
  }
  assert.ok(reunis > 0); t.diagnostic(`${reunis} lieux réunis à un autre`)
})

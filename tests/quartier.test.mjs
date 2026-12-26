import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { A_PIED, jugerQuartier, quartier } from '../public/src/quartier.mjs'
import { ruesAutour } from '../public/src/rues.mjs'

const R = recherche(false), { communes, commune, locataires, la, lo } = R.lieux, code = i => communes[commune[i]].code
const defense = { la: 48.8919, lo: 2.2385 }, champs = { la: 48.8433, lo: 2.5837 }

test('les carrés d’une gare sont ceux d’où l’on marche jusqu’à elle, carré par carré', async () => {
  let vus = 0, bord = 0, dehors = 0
  for (const nom of ['Voltaire', 'Vincennes', 'Melun', 'Bourg-la-Reine']) {
    const { lieux } = await quartier(R, { gares: [nom] }), zone = new Set(lieux), [g] = R.gares().filter(g => g.nom === nom), quais = new Set(R.quais(g.s))
    assert.ok(lieux.length > 5, nom)
    // naïf, dans l'autre sens : marcher depuis chaque carré jusqu'à chaque accès, station ouverte sans temps de traversée
    const portes = new Map([...R.rues.portes].map(([n, L]) => [n, L.filter(p => quais.has(p.arret)).map(p => ({ ...p, station: [0, 0] }))]).filter(([, L]) => L.length))
    for (const i of R.louables) {
      if (Math.abs(la[i] - g.la) > .016 || Math.abs(lo[i] - g.lo) > .024) { assert.ok(!zone.has(i)); continue }
      const t = Math.min(Infinity, ...(await ruesAutour(la[i], lo[i], 1200, { ...R.rues, portes })).arrets(0).map(a => a[1]))
      vus++; if (Math.abs(t - A_PIED) <= 20) { bord++; continue } // le feu et le virage du premier carrefour, non comptés, diffèrent selon le sens : 18 s au plus
      assert.equal(zone.has(i), t < A_PIED, `${nom}, carré ${i} : ${t} s`); if (t > A_PIED) dehors++
    }
  }
  console.log({ vus, bord, dehors }); assert.ok(vus > 150 && dehors > 50 && bord < vus / 10)
})

test('gare et commune se croisent ; ce qui est introuvable ou ambigu est dit, jamais deviné', async () => {
  const L = async q => (await quartier(R, q)).lieux, p = async q => { const r = await quartier(R, q); assert.equal(r.lieux.length > 0, r.probleme === null); return r.probleme }
  const douze = await L({ commune: '75112' }), nation = await L({ gares: ['Nation'] })
  assert.deepEqual(douze, R.louables.filter(i => code(i) === '75112'))
  assert.ok(nation.some(i => code(i) !== '75112'))
  assert.deepEqual(await L({ gares: ['Nation'], commune: '75112' }), nation.filter(i => code(i) === '75112'))
  const deux = new Set(await L({ gares: ['Picpus'] }))
  assert.deepEqual(await L({ gares: ['Nation', 'Picpus'] }), nation.filter(i => deux.has(i)))
  assert.equal(await p({ gares: ['Saint-Fargeau'] }), 'ambigue')
  assert.equal(await p({ gares: ['Saint-Fargeau'], commune: '75120' }), null)
  assert.equal(await p({ gares: ['Nation'], commune: '77288' }), 'aucun')
  assert.equal(await p({ gares: ['Gare inventée'] }), 'inconnue')
  assert.equal(await p({}), 'rien')
})

test('fourchettes, limites et verdict égaux à un examen de chaque carré contre tous les lieux', async () => {
  const A = await R.trajets(defense, 32400), B = await R.trajets(champs, 32400), { detail, mois } = R.loyers(45), limites = { maxA: 60, maxB: 60, budget: 1300 }
  // un retour fictif, plus long d'un quart d'heure pour B : les limites portent sur le pire des deux
  const pire = { a: A, b: B.map(v => v + 15) }, r = R.comparer(A, B, mois, limites, pire), cas = { A, B, detail, mois, limites, pire, lieux: r.lieux, front: r.front }
  const possibles = R.louables.filter(i => A[i] <= 60 && B[i] + 15 <= 60 && mois[i] <= 1300), verdicts = {}
  assert.equal(possibles.length, r.lieux.length)
  for (const q of [{ gares: ['Nation'] }, { gares: ['Vincennes'] }, { gares: ['Melun'] }, { gares: ['Voltaire'] }, { commune: '94080' }, { commune: '75112' }, { commune: '93048' }]) for (const prix of [undefined, 500, 850, 1290, 2500]) {
    const { lieux } = await quartier(R, q), j = jugerQuartier(R, cas, lieux, prix), classes = { libre: 0, serre: 0, battu: 0 }, hors = { a: 0, b: 0, budget: 0, tout: 0 }
    const bat = (k, a, b, l) => A[k] <= a && B[k] <= b && mois[k] <= l && (A[k] < a || B[k] < b || mois[k] < l)
    let bas = [Infinity, Infinity, Infinity], haut = [0, 0, 0]
    for (const i of lieux) {
      const p = [A[i], B[i], prix ?? mois[i]], M = possibles.filter(k => bat(k, ...p)), gain = k => 10 * (Math.min(p[0], 360) - A[k] + Math.min(p[1], 360) - B[k]) + p[2] - mois[k]
      bas = bas.map((v, k) => Math.min(v, p[k])); haut = haut.map((v, k) => Math.max(v, p[k]))
      const serre = Math.max(...M.map(gain)) < 100 && M.every(k => Math.min(p[0], 360) + Math.min(p[1], 360) - A[k] - B[k] < 5 && p[2] - mois[k] < 50)
      classes[!M.length ? 'libre' : serre ? 'serre' : 'battu']++
      const h = [p[0] > 60, p[1] + 15 > 60, p[2] > 1300]; hors.a += h[0]; hors.b += h[1]; hors.budget += h[2]; hors.tout += h.some(Boolean)
    }
    assert.deepEqual([j.a, j.b, j.l].map(f => f.min), bas); assert.deepEqual([j.a, j.b, j.l].map(f => f.max), haut)
    assert.deepEqual(j.hors, hors); assert.deepEqual(j.classes, classes)
    const seul = Object.keys(classes).filter(c => classes[c]); assert.equal(j.verdict, seul.length === 1 ? seul[0] : null)
    verdicts[j.verdict] = (verdicts[j.verdict] ?? 0) + 1
    assert.equal(j.partout.length > 0, possibles.some(k => bat(k, ...bas)))
    for (const x of j.partout) assert.ok(lieux.every(i => x.i === i || bat(x.i, A[i], B[i], prix ?? mois[i])))
    // au plus un dixième des ménages de chaque côté de la fourchette courante
    const total = lieux.reduce((s, i) => s + locataires[i], 0), part = f => lieux.filter(f).reduce((s, i) => s + locataires[i], 0) / total
    assert.ok(part(i => A[i] < j.a.courant[0]) < .1 && part(i => A[i] > j.a.courant[1]) <= .1 + 1e-9)
  }
  console.log(verdicts); assert.ok(verdicts.battu && verdicts.libre && verdicts.null)
})

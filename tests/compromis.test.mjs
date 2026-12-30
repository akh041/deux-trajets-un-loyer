// Front de Pareto, propositions et prix de la minute, comparés à la force brute sur de petits cas puis sur les vraies données.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lieux, recherche } from '../outils/publie.mjs'
import { ANNONCE, AUBAINE, GOUTS, PAS_LOYER, PRES, aubaine, choisir, cout, fourchette, front, loyer, moinsCher, portee, prixMinute } from '../public/src/compromis.mjs'

let graine = 20270112
const hasard = n => { graine = Math.imul(graine ^ graine >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (graine >>> 0) % n }

/** Triplets non dominés, chaque lieu comparé à tous les autres. */
const naif = (a, b, l, I) => new Set(I.filter(i => !I.some(j => a[j] <= a[i] && b[j] <= b[i] && l[j] <= l[i] && (a[j] < a[i] || b[j] < b[i] || l[j] < l[i]))))
const lieuxDe = F => new Set(F.flatMap(p => p.egaux))

test('front : 0 écart avec la force brute sur 2 000 petits cas, valeurs égales comprises', () => {
  for (let k = 0; k < 2000; k++) {
    const n = 1 + hasard(60), m = 2 + hasard(20), t = () => Array.from({ length: n }, () => hasard(m)), a = t(), b = t(), l = t(), I = [...a.keys()]
    assert.deepEqual(lieuxDe(front(a, b, l, t(), I)), naif(a, b, l, I))
  }
})

test('exemple calculé à la main', () => {
  //          0    1    2    3    4 (battu par 1)  5 (égal à 1, plus de locataires)
  const a = [60, 30, 30, 10, 35, 30], b = [60, 40, 20, 50, 40, 40], l = [600, 800, 1000, 1200, 800, 800]
  const F = front(a, b, l, [1, 1, 1, 1, 1, 9], [0, 1, 2, 3, 4, 5])
  assert.deepEqual(F.map(p => [p.i, p.egaux]), [[0, [0]], [5, [5, 1]], [2, [2]], [3, [3]]])
  const prix = (k, qui) => { const r = prixMinute(F, F[k], qui); return r && [r.prix, r.minutes, r.euros, r.vers.i] }
  assert.deepEqual(prix(0, 'a'), [200 / 30, 30, 200, 5]) // 30 min pour 200 €, contre 50 min pour 600 €
  assert.deepEqual(prix(0, 'b'), [10, 40, 400, 2]) // même prix que 200 € pour 20 min : le plus grand gain l'emporte
  assert.equal(prix(1, 'a'), null) // gagner 20 min coûterait 10 min à l'autre
  assert.deepEqual(prix(1, 'total'), [10, 20, 200, 2])
  assert.equal(prix(3, 'total'), null)
})

test('loyer : passe par les deux estimations de l’ANIL et croît avec la surface', () => {
  const L = lieux()
  for (const c of L.communes) {
    assert.ok(Math.abs(loyer(c, 37).m2 - c.petit.m2) < 1e-9 && Math.abs(loyer(c, 72).m2 - c.grand.m2) < 1e-9)
    for (let s = 20, avant = 0; s <= 100; s++) { const x = loyer(c, s); const { bas, haut } = fourchette(x.loi); assert.ok(x.mois > avant && bas < x.mois && x.mois < haut, `${c.nom} ${s}`); avant = x.mois }
  }
})

test('loyer d’une annonce : vide, meublé ou les deux, à partir de la même estimation', () => {
  const pres = (x, y) => assert.ok(Math.abs(x / y - 1) < 1e-9, `${x} ${y}`)
  for (const c of lieux().communes) for (const s of [20, 37, 52, 100]) {
    const anil = loyer(c, s), v = loyer(c, s, 'vide'), m = loyer(c, s, 'meuble'), t = loyer(c, s, 'tous')
    for (const cle of ['m2', 'mois']) { pres(v[cle], anil[cle] * 109.8 / 108.5); pres(m[cle], v[cle] * 1.15) }
    pres(t.mois, (1 - ANNONCE.part) * v.mois + ANNONCE.part * m.mois) // moyenne des deux, selon leur part dans les annonces
    assert.ok(v.mois < t.mois && t.mois < m.mois)
  }
})

test('part des annonces à portée : suit l’intervalle de l’ANIL, égale à un tirage au hasard, cohérente avec le budget', () => {
  const L = lieux(), pres = (x, y, e, dit) => assert.ok(Math.abs(x - y) < e, `${dit} : ${x} au lieu de ${y}`)
  for (const c of L.communes) for (const [s, brut] of [[37, c.petit], [72, c.grand]]) {
    // bornes de l'ANIL : 95 % des annonces de son échantillon, dont elle a retiré celles à plus de deux écarts-types ; sans ce retrait, 91,5 %
    const { loi } = loyer(c, s), dedans = portee(loi, brut.haut * s) - portee(loi, brut.bas * s)
    pres(dedans, .915, .001, c.nom); pres(portee(loi, brut.m2 * s), .5, .01, c.nom)
    const e = loi.ecart, garde = p => p >= -2 * e && p <= 2 * e // l'échantillon tronqué a bien l'écart-type publié
    if (c === L.communes[0]) { let n = 0, d = 0; for (let x = -6 * e; x < 6 * e; x += e / 500) if (garde(x)) { const w = Math.exp(-x * x / 2 / e / e); n += w * x * x; d += w }; pres(Math.sqrt(n / d) * 3.92, Math.log(brut.haut / brut.bas), .001, 'troncature') }
  }
  let graine = 7; const u = () => (graine = graine * 48271 % 2147483647) / 2147483647
  for (const c of [L.communes[0], L.communes[400], L.communes.at(-1)]) for (const location of ['vide', 'meuble', 'tous']) {
    const { loi, mois } = loyer(c, 45, location), { bas, haut } = fourchette(loi), N = 200000
    let sous = 0, dans = 0
    for (let k = 0; k < N; k++) { // une annonce : meublée ou non, puis son écart au loyer médian
      const [, m] = loi.melange.length < 2 || u() < loi.melange[0][0] ? loi.melange[0] : loi.melange[1], l = m * Math.exp(loi.ecart * Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()))
      sous += l <= mois * 1.07; dans += l >= bas && l <= haut
    }
    pres(portee(loi, mois * 1.07), sous / N, .005, `${c.nom} ${location}`); pres(dans / N, .8, .005, `${c.nom} ${location}`)
    pres(portee(loi, mois), .5, .02, 'au loyer affiché, une annonce sur deux'); assert.ok(portee(loi, 1) < 1e-6 && portee(loi, 1e5) > 1 - 1e-6)
  }
})

test('sur les vraies données : front exact, propositions non dominées, perte annoncée juste', async t => {
  const R = recherche(false)
  const adresses = [[48.8919, 2.2385], [48.8433, 2.5837], [48.7105, 2.1657], [48.8713, 2.3325], [49.0036, 2.5709]].map(([la, lo]) => ({ la, lo }))
  const T = await Promise.all(adresses.map(p => R.trajets(p, 9 * 3600)))
  for (const [x, y, surface, plafonds] of [[0, 1, 45, {}], [2, 3, 60, { maxA: 60, maxB: 50 }], [3, 0, 30, { budget: 900 }], [4, 2, 70, {}]]) {
    const { mois } = R.loyers(surface), r = R.comparer(T[x], T[y], mois, plafonds), { maxA = 1e9, maxB = 1e9, budget = 1e9 } = plafonds
    const I = R.louables.filter(i => T[x][i] < 1e9 && T[y][i] < 1e9), vrai = naif(T[x], T[y], mois, I)
    // un plafond retire des lieux mais ne fait entrer personne dans le front
    assert.deepEqual(lieuxDe(r.front), new Set([...vrai].filter(i => T[x][i] <= maxA && T[y][i] <= maxB && mois[i] <= budget)))
    assert.ok(r.propositions.length > 3)
    for (const p of r.propositions) {
      assert.ok(vrai.has(p.i))
      for (const m of [p.minuteA, p.minuteB]) if (m) assert.ok(m.prix > 0 && m.vers.l > p.l)
    }
    // les étiquettes de la page (« le moins cher », etc.) valent pour tous les lieux possibles, pas seulement pour les propositions
    const permis = I.filter(i => T[x][i] <= maxA && T[y][i] <= maxB && mois[i] <= budget), P = r.propositions
    for (const [nom, f, g] of [['loyer', i => mois[i], p => p.l], ['total', i => T[x][i] + T[y][i], p => p.a + p.b], ['plus long', i => Math.max(T[x][i], T[y][i]), p => Math.max(p.a, p.b)]])
      assert.equal(Math.min(...P.map(g)), permis.reduce((m, i) => Math.min(m, f(i)), Infinity), nom)
    // les jumeaux comptent : même commune, même gare et même loyer que la fiche qui les réunit
    const gardes = r.propositions.flatMap(p => [p, ...p.jumeaux ?? []])
    const perte = Math.max(...GOUTS.map(g => Math.min(...gardes.map(p => cout(p, g))) - Math.min(...r.front.map(p => cout(p, g)))))
    assert.ok(Math.abs(perte - r.regret) < 1e-9 && perte <= PAS_LOYER)
    t.diagnostic(`${r.possibles} lieux, front de ${r.front.length}, ${r.propositions.length} propositions, perte ${perte.toFixed(1)} €/mois au plus`)
  }
})

test('aucun lieu possible : rien, sans erreur', () => assert.deepEqual(choisir(front([], [], [], [], []), () => 0), { choix: [], regret: 0 }))

test('lieu moins cher au total plus court : égal à la force brute, et il allonge toujours l’un des deux trajets', () => {
  for (let n = 0; n < 300; n++) {
    const F = Array.from({ length: 30 }, () => ({ a: 10 + hasard(40), b: 10 + hasard(40), l: 700 + 10 * hasard(80) })), front = F.filter(p => !F.some(q => q.a <= p.a && q.b <= p.b && q.l <= p.l && (q.a < p.a || q.b < p.b || q.l < p.l)))
    for (const p of front) {
      const L = front.filter(q => q.l < p.l && q.a + q.b < p.a + p.b), m = moinsCher(front, p)
      if (!L.length) { assert.equal(m, null); continue }
      assert.equal(p.a + p.b - m.minutes, Math.min(...L.map(q => q.a + q.b))); assert.equal(m.euros, p.l - m.vers.l)
      assert.ok(m.euros > 0 && Math.max(m.vers.a - p.a, m.vers.b - p.b) > 0)
    }
  }
})

test('échange qui saute aux yeux : égal à la force brute, n’allonge aucun trajet ; prix de la minute tiré d’un gain net s’il y en a un', () => {
  let vus = 0
  for (let n = 0; n < 300; n++) {
    const F = Array.from({ length: 30 }, () => ({ a: 10 + hasard(40), b: 10 + hasard(40), l: 700 + 10 * hasard(30) })), front = F.filter(p => !F.some(q => q.a <= p.a && q.b <= p.b && q.l <= p.l && (q.a < p.a || q.b < p.b || q.l < p.l)))
    for (const p of front) {
      const gain = q => p.a + p.b - q.a - q.b, L = front.filter(q => q.a <= p.a && q.b <= p.b && q.l >= p.l && q.l <= p.l + AUBAINE.euros && gain(q) >= AUBAINE.minutes), m = aubaine(front, p)
      if (!L.length) assert.equal(m, null)
      else { vus++; assert.ok(L.includes(m.vers)); assert.equal(10 * m.minutes - m.euros, Math.max(...L.map(q => 10 * gain(q) - q.l + p.l))) }
      const A = front.filter(q => q.b <= p.b && q.a < p.a), nets = A.filter(q => p.a - q.a >= PRES.minutes), r = prixMinute(front, p, 'a')
      if (!A.length) assert.equal(r, null)
      else assert.equal(r.prix, Math.min(...(nets.length ? nets : A).map(q => (q.l - p.l) / (p.a - q.a))))
    }
  }
  assert.ok(vus > 20)
})

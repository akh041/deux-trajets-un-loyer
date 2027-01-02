// Les jours de bureau de chacun : l'ordre à cinq jours est celui d'avant, les autres sont comparés à un calcul naïf sur tous les lieux possibles.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { cartes, ordre, semaine } from '../public/src/classement.mjs'
import { lignes } from '../public/src/comparatif.mjs'
import { cle, ecrire, lire, neuve, passer, retourner } from '../public/src/lien.mjs'
import { raison } from '../public/src/pourquoi.mjs'

const defense = { la: 48.8919, lo: 2.2385, nom: 'La Défense' }, lyon = { la: 48.8443, lo: 2.3743, nom: 'Gare de Lyon' }, massy = { la: 48.7247, lo: 2.2590, nom: 'Massy' }, denis = { la: 48.9362, lo: 2.3574, nom: 'Saint-Denis' }
const TRIS = ['moins', 'equilibre', 'pres']

test('le lien : rien à cinq jours, relu sinon, échangé avec les personnes, et une valeur absurde ne casse rien', () => {
  const E = { ...neuve(), a: defense, b: lyon }; assert.deepEqual([E.joursA, E.joursB], [5, 5]); assert.doesNotMatch(ecrire(E), /j[ab]=/)
  const F = { ...E, joursA: 5, joursB: 2 }; assert.match(ecrire(F), /&jb=2/); assert.doesNotMatch(ecrire(F), /ja=/); assert.deepEqual(lire(ecrire(F)), F); assert.notEqual(cle(E), cle(F))
  const r = retourner(F); assert.deepEqual([r.joursA, r.joursB], [2, 5])
  const seul = { ...F, joursA: 3, ...passer({ ...F, joursA: 3 }, true), b: null }; assert.deepEqual([seul.joursA, seul.joursB], [3, 5]); assert.deepEqual(lire(ecrire(seul)), seul)
  const base = 'a=48.8919,2.2385,x&b=48.8443,2.3743,y'; for (const [t, ...v] of [['ja=0&jb=9', 1, 5], ['ja=x&jb=', 5, 5], ['', 5, 5]]) { const L = lire(`${base}&${t}`); assert.deepEqual([L.joursA, L.joursB], v, t) }
})

test('à cinq jours chacun, l’ordre d’avant ; sinon, celui d’un calcul naïf sur tous les lieux possibles', async t => {
  const R = recherche(), { mois, hauts, rares } = R.loyers(45), code = i => R.lieux.communes[R.lieux.commune[i]].code, T = new Map(); let vus = 0, changes = 0
  for (const q of [defense, lyon, massy, denis]) T.set(q, await R.trajets(q, 32400))
  // Les formules d'avant les jours de bureau, puis les mêmes en loyer et en minutes par jour ouvré, écrites sans rien reprendre du site.
  const avant = { moins: p => [p.loyer, p.a + p.b], equilibre: p => [p.loyer + 10 * (p.a + p.b) + 8 * Math.max(p.a, p.b), p.a + p.b], pres: p => [p.a + p.b, p.loyer] }
  const avantSeul = { ...avant, equilibre: p => [p.loyer + 10 * p.a, p.a] }
  const compare = f => (p, q) => { const [x, y] = f(p), [u, v] = f(q); return Math.abs(x - u) > 1e-7 ? x - u : Math.abs(y - v) > 1e-7 ? y - v : 0 }
  for (const [a, b] of [[defense, lyon], [massy, denis], [defense, null], [massy, null]]) {
    const A = T.get(a), B = b ? T.get(b) : A.map(() => 0), seul = !b, limites = { maxA: 60, maxB: b ? 60 : Infinity, budget: 1500 }
    const tous = R.louables.filter(i => A[i] <= 60 && (seul || B[i] <= 60) && mois[i] <= 1500 && !rares[i]).map(i => ({ i, a: A[i], b: B[i], loyer: mois[i], code: code(i) })); assert.ok(tous.length > 100)
    // à deux, une commune est montrée à son meilleur lieu parmi ceux que rien ne bat ; seul, à son meilleur lieu tout court
    const bat = (q, p) => q.a <= p.a && q.b <= p.b && q.loyer <= p.loyer && (q.a < p.a || q.b < p.b || q.loyer < p.loyer), siens = seul ? tous : tous.filter(p => !tous.some(q => bat(q, p)))
    const propose = J => R.comparer(A, B, mois, limites, undefined, rares, undefined, hauts, seul, J).propositions.map(p => ({ ...p, code: code(p.i), loyer: p.l })), dit = L => L.map(p => [p.i, p.mot])
    const base = propose(undefined); assert.deepEqual(propose({ a: 5, b: 5 }), base)
    for (const tri of TRIS) {
      const f = (seul ? avantSeul : avant)[tri], naif = [...base].sort(compare(f)), C = cartes(base, tri, seul, { a: 5, b: 5 }), villes = [...new Set(naif.map(p => p.code))]
      assert.deepEqual(C.map(p => p.code), villes); assert.deepEqual(dit(C), dit(cartes(base, tri, seul)))
    }
    for (const J of seul ? [{ a: 1, b: 5 }, { a: 3, b: 5 }] : [{ a: 5, b: 2 }, { a: 1, b: 5 }, { a: 3, b: 4 }, { a: 2, b: 2 }]) {
      const P = propose(J), g = tri => p => f0(tri)({ ...p, a: p.a * J.a / 5, b: p.b * J.b / 5 }), f0 = tri => (seul ? avantSeul : avant)[tri]
      for (const tri of TRIS) {
        const mieux = compare(g(tri)), C = cartes(P, tri, seul, J), premier = tous.reduce((m, p) => mieux(p, m) < 0 ? p : m)
        assert.equal(mieux(C[0], premier), 0, `${tri} ${J.a}/${J.b}`)
        for (let k = 1; k < C.length; k++) assert.ok(mieux(C[k - 1], C[k]) <= 0)
        for (const p of C) { vus++; const q = siens.filter(q => q.code === p.code).reduce((m, q) => mieux(q, m) < 0 ? q : m); assert.equal(mieux(p, q), 0, `${tri} ${J.a}/${J.b} ${p.code}`) }
        // chaque étiquette est vraie de tous les lieux possibles
        for (const [mot, t2] of [['Le moins cher', 'moins'], [seul ? 'Loyer et trajet au mieux' : 'Loyer et trajets au mieux', 'equilibre'], [!seul && J.a !== J.b ? 'Le moins de trajet' : 'Le plus près', 'pres']]) for (const p of C.filter(p => p.mot === mot)) assert.ok(!tous.some(q => compare(g(t2))(q, p) < 0), mot)
        if (C[0].i !== cartes(base, tri, seul)[0].i) changes++
        const phrase = raison(C[0].i, tri, tous, { seul, budget: 1500, limite: true, temps: true, jours: J }); if (/moins de trajet par semaine/.test(phrase)) { assert.ok(!seul && J.a !== J.b); if (tri === 'pres') assert.ok(!tous.some(q => J.a * q.a + J.b * q.b < J.a * C[0].a + J.b * C[0].b)) }
      }
    }
  }
  assert.ok(changes > 0, 'les jours ne changent jamais le premier'); t.diagnostic(`${vus} cartes comparées à un calcul naïf, ${changes} premières places changées`)
})

test('minutes par semaine : aller et retour, autant de fois que de jours', () => {
  assert.deepEqual(semaine({ a: 32, b: 20 }, { a: 5, b: 2 }), { a: 320, b: 80 }); assert.deepEqual(semaine({ a: 32, b: 20 }), { a: 320, b: 200 })
})

test('le tableau des favoris : le meilleur de chaque ligne, à égalité tous, et personne quand tout se vaut', () => {
  const E = { ...neuve(), a: defense, b: lyon, joursB: 1 }, lieu = (i, loyer, a, b, budget) => ({ i, loyer, a, b, reloues: { budget }, commune: 'X' })
  const P = [lieu(1, 900, 40, 30, 30), lieu(2, 1100, 20, 60, 30), lieu(3, 900, 30, Infinity, 1)], V = { 1: { tables: 34, proches: { pain: 4 } }, 2: { tables: 2, proches: { pain: 4 } } }
  const L = Object.fromEntries(lignes(P, E, i => V[i] ?? null).map(l => [l.nom.replaceAll('\u00a0', ' '), l.cases.map(c => (c.bon ? '*' : '') + c.texte.replaceAll('\u00a0', ' '))]))
  assert.deepEqual(L['Loyer estimé'], ['*900 €', '1 100 €', '*900 €']); assert.deepEqual(L['Votre trajet'], ['40 min', '*20 min', '30 min']); assert.deepEqual(L['L’autre personne'], ['*30 min', '1 h', 'Aucun trajet'])
  assert.deepEqual(L['Par semaine, à deux'], ['7 h 40', '*5 h 20', 'Aucun trajet']); assert.deepEqual(L.Logements, ['*Beaucoup de choix', '*Beaucoup de choix', 'Très peu de choix'])
  assert.deepEqual(L.Boulangerie, ['4 min', '4 min', 'Inconnu']); assert.deepEqual(L['Cafés, restaurants'], ['*Au moins 30', 'Moins de 5', 'Inconnu'])
  assert.deepEqual(lignes(P, { ...E, seul: true, b: null }, () => null).map(l => l.nom), ['Loyer estimé', 'Votre trajet', 'Par semaine', 'Logements'])
})

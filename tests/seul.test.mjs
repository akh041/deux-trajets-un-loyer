// Pour une seule personne : le même moteur, avec un second trajet nul partout, face à un examen de tous les lieux sur le trajet et le loyer seulement.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { publie, recherche } from '../outils/publie.mjs'
import { journee } from '../public/src/recherche.mjs'
import { cartes, ordre } from '../public/src/classement.mjs'
import { reunir } from '../public/src/carnet.mjs'
import { Jours, rejouer } from '../public/src/jours.mjs'
import { cle, ecrire, lire, neuve, passer } from '../public/src/lien.mjs'
import { lireRetards } from '../public/src/retards.mjs'

const defense = { la: 48.8919, lo: 2.2385, nom: 'La Défense' }, lyon = { la: 48.8443, lo: 2.3743, nom: 'Gare de Lyon' }, massy = { la: 48.7247, lo: 2.2590, nom: 'Massy' }

test('le lien d’une personne seule se relit ; sans ce choix, une adresse qui manque reste à donner', () => {
  const E = { ...neuve(true), a: defense }
  assert.deepEqual([E.seul, E.surface, E.budget, E.maxA, E.b], [true, 30, 1000, 60, null]); assert.deepEqual(lire(ecrire(E)), E); assert.doesNotMatch(ecrire(E), /(^|&)t?b=/)
  assert.equal(lire('a=48.8919,2.2385,x').seul, false)
  assert.equal(lire('a=48.8919,2.2385,x&b=48.8443,2.3743,y&seul=1').seul, false) // deux adresses : deux personnes
  assert.deepEqual([lire('a=48.8919,2.2385,x&b=52.5,13.4,Berlin&seul=1').seul, lire('a=48.8919,2.2385,x&b=52.5,13.4,Berlin').refus], [false, ['b']])
  assert.notEqual(cle(E), cle({ ...E, seul: false }))
})
test('passer d’une recherche à l’autre : la surface et le loyer suivent, sauf si on les a choisis', () => {
  const deux = { ...neuve(), a: defense, b: lyon }, seul = { ...deux, ...passer(deux, true), b: null }
  assert.deepEqual([seul.surface, seul.budget], [30, 1000]); assert.deepEqual(lire(ecrire(seul)), seul)
  const retour = { ...seul, maxA: 45, ...passer({ ...seul, maxA: 45 }, false) }; assert.deepEqual([retour.surface, retour.budget, retour.maxA, retour.maxB], [45, 1500, 45, 45])
  assert.deepEqual([{ ...deux, budget: 1200, surface: 65 }].map(E => ({ ...E, ...passer(E, true) })).map(E => [E.surface, E.budget]), [[65, 1200]]); assert.deepEqual(passer(deux, false), {})
})
test('le compromis d’une personne seule : le loyer et 10 € par minute de trajet, sans le supplément du plus long des deux', () => {
  const P = [{ i: 1, code: 'x', a: 50, b: 0, loyer: 700 }, { i: 2, code: 'y', a: 20, b: 0, loyer: 1050 }, { i: 3, code: 'z', a: 35, b: 0, loyer: 900 }]
  assert.deepEqual(cartes(P, 'equilibre', true).map(p => [p.i, p.mot]), [[1, 'Le meilleur compromis'], [2, 'Le plus près'], [3, null]]) // 1 200 €, puis 1 250 € deux fois : à égalité, le plus près
})
test('annonces gardées : une recherche seule et une recherche à deux se réunissent', () => {
  const r = (b, nom) => ({ a: defense, b, surface: 30, location: 'tous', annonces: [{ ici: { la: 48.8, lo: 2.3, nom }, prix: 800, m2: 30, url: null, location: null, pieces: null, epoque: null, nom: null, etat: null, avisA: null, avisB: null }] })
  for (const [x, y] of [[null, lyon], [lyon, null], [null, null]]) assert.equal(reunir(r(x, 'u'), { ...r(y, 'v'), annonces: r(y, 'v').annonces.map(z => ({ ...z, ici: { ...z.ici, la: 48.9 } })) }).annonces.length, 2)
})

test('front, liste, annonces et jours rejoués égaux à un examen de tous les lieux', async t => {
  const R = recherche(), { detail, mois, hauts, rares } = R.loyers(30)
  for (const [a, heure, retour, limites] of [[defense, 32400, null, { maxA: 60, maxB: Infinity, budget: 1000 }], [massy, 30600, 64800, { maxA: 50, maxB: Infinity, budget: 900 }]]) {
    const JA = journee(await R.trajets(a, heure), retour ? await R.soir.trajets(a, retour) : null), rien = JA.moyenne.map(() => 0), JB = journee(rien, retour ? rien : null), A = JA.moyenne, B = JB.moyenne
    const r = R.comparer(A, B, mois, limites, { a: JA.pire, b: JB.pire }, rares, undefined, hauts, true), code = i => R.lieux.communes[R.lieux.commune[i]].code
    const P = R.louables.filter(i => JA.pire[i] <= limites.maxA && mois[i] <= limites.budget && !rares[i]), bat = (x, y) => x.a <= y.a && x.l <= y.l && (x.a < y.a || x.l < y.l), de = i => ({ a: A[i], l: mois[i] })
    assert.ok(P.length > 100); assert.equal(r.possibles, P.length)
    // le front : exactement les couples (trajet, loyer) que rien ne bat
    const dit = p => `${p.a} ${p.l}`, attendu = [...new Set(P.map(de).filter(p => !P.some(j => bat(de(j), p))).map(dit))].sort(); assert.deepEqual([...new Set(r.front.map(dit))].sort(), attendu)
    // la première carte de chaque ordre est la meilleure de tous les lieux possibles
    const L = r.propositions.map(p => ({ ...p, code: code(p.i), loyer: p.l })), tous = P.map(i => ({ i, a: A[i], b: 0, loyer: mois[i] }))
    for (const tri of ['moins', 'equilibre', 'pres']) { const [x] = cartes(L, tri, true), y = tous.reduce((m, p) => ordre(tri, true)(p, m) < 0 ? p : m); assert.equal(ordre(tri, true)(x, y), 0, tri) }
    // quel que soit le prix de la minute, les trois meilleures communes de tous les lieux possibles ont leur carte
    const montrees = new Set(L.map(p => p.code))
    for (const prix of [0, .5, 1, 2, 4, 7, 10, 15, 25, 40, 80, 1e5]) {
      const par = new Map(); for (const p of tous) { const c = code(p.i), v = p.loyer + prix * p.a + (prix ? 0 : p.a * 1e-6); if (!(v >= par.get(c))) par.set(c, v) }
      const S = [...par].sort((x, y) => x[1] - y[1]), seuil = S[2][1]; for (const [c, v] of S) if (v < seuil) assert.ok(montrees.has(c), `${prix} €/min : ${c}`)
      assert.ok(S.filter(([c, v]) => v <= seuil && montrees.has(c)).length >= 3, `${prix} €/min`)
    }
    for (const c of montrees) for (const tri of ['moins', 'equilibre', 'pres']) assert.equal(ordre(tri, true)(cartes(L, tri, true).find(p => p.code === c), tous.filter(p => code(p.i) === c).reduce((m, p) => ordre(tri, true)(p, m) < 0 ? p : m)), 0)
    const cas = { a, b: null, heure, retour, critere: null, surface: 30, location: 'tous', ajustement: 1, limites, pire: { a: JA.pire, b: JB.pire }, A, B, detail, mois, lieux: r.lieux, front: r.front }
    for (const { i } of r.front.slice(0, 4)) {
      const v = await R.evaluer(cas, { la: R.lieux.la[i], lo: R.lieux.lo[i] }, 1100)
      assert.ok(Math.abs(v.p.a - A[i]) <= 1); assert.equal(v.p.b, 0); assert.equal(v.trajets.length, 1); assert.equal(v.nombre, P.filter(j => bat(de(j), { a: v.p.a, l: 1100 })).length)
    }
    const d = R.debloquer(JA.pire, JB.pire, mois, { maxA: 10, maxB: Infinity, budget: 500 }, rares); assert.equal(d.maxB, null)
    assert.ok(R.louables.some(i => !rares[i] && JA.pire[i] <= d.ensemble.maxA && mois[i] <= d.ensemble.budget))
    // seule, ou à deux au même endroit : les deux trajets sont alors égaux, donc les mêmes lieux battent les mêmes lieux
    const jours = T => new Jours(T, lireRetards(publie(`${T === R ? '' : 'soir/'}retards.bin.gz`), T.reseau)), J = jours(R), JS = retour && jours(R.soir); J.nombre = 4
    const i = r.front[r.front.length >> 1].i, chez = R.lieu(i), chezSoir = retour && R.soir.lieu(i), domicile = async c => [{ chez, chezSoir, l: mois[i] + 60, ...await R.itineraires(c, chez, chezSoir) }], deux = { ...cas, b: a }
    const [x] = await rejouer(R, J, JS, cas, await domicile(cas)), [y] = await rejouer(R, J, JS, deux, await domicile(deux))
    assert.deepEqual([x.battus, x.rival, x.a], [y.battus, y.rival, y.a]); assert.deepEqual(x.b, []); assert.ok(x.battus.some(Boolean))
    t.diagnostic(`${P.length} lieux possibles, ${attendu.length} que rien ne bat, ${montrees.size} communes montrées`)
  }
})

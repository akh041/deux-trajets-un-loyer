// Le lieu à visiter d'abord, le suivant et les valeurs de la minute qui changent ce choix : face à un examen de tous les lieux possibles, sans passer par le front.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { front, reunis, visiter } from '../public/src/compromis.mjs'

let graine = 23
const tirer = n => (graine = graine * 48271 % 2147483647) % n
const EPS = 1e-4
/** Plus petit coût de `L` pour l'endroit `nom` et pour les autres, aux valeurs `v`. */
function examen(L, v, nom) { let dedans = Infinity, dehors = Infinity; for (const p of L) { const c = reunis(p, v); if (p.nom === nom) { if (c < dedans) dedans = c } else if (c < dehors) dehors = c } return { dedans, dehors } }
/** `V` (voir `visiter`, avec des lieux au lieu de rangs) dit-il vrai de la liste `L`, lieux battus compris ? Rend le nombre de seuils essayés. */
function verifier(L, V, v, nom) {
  const moi = nom(V.premier), { dedans, dehors } = examen(L, v, moi), dit = JSON.stringify({ v, V }); let n = 0
  assert.ok(Math.abs(reunis(V.premier, v) - Math.min(dedans, dehors)) < 1e-6, dit)
  if (dehors === Infinity) assert.equal(V.second, null); else { assert.ok(Math.abs(V.ecart - (dehors - dedans)) < 1e-6, dit); assert.ok(Math.abs(reunis(V.second, v) - dehors) < 1e-6 && nom(V.second) !== moi, dit) }
  assert.deepEqual(Object.keys(V.seuils), v.a === v.b ? ['deux'] : ['a', 'b'])
  for (const [q, { de, avant, a, apres }] of Object.entries(V.seuils)) {
    const x = q === 'deux' ? v.a : v[q], a_ = t => q === 'deux' ? { a: t, b: t } : { ...v, [q]: t }, tient = t => { const r = examen(L, a_(t), moi); return r.dedans <= r.dehors + 1e-6 }
    assert.ok(de <= x + 1e-9 && a >= x - 1e-9, dit)
    const haut = Math.min(a, 1000)
    for (let k = 0; k <= 20; k++) assert.ok(tient(de + (haut - de) * k / 20), `${q} ${k} ${dit}`) // jamais dépassé entre les deux
    if (avant) { n++; assert.ok(!tient(de - EPS), dit); assert.ok(Math.abs(reunis(avant, a_(de)) - reunis2(L, a_(de), moi)) < 1e-6 && nom(avant) !== moi, dit) } else assert.equal(de, 0)
    if (apres) { n++; assert.ok(!tient(a + EPS), dit); assert.ok(Math.abs(reunis(apres, a_(a)) - reunis2(L, a_(a), moi)) < 1e-6 && nom(apres) !== moi, dit) } else assert.equal(a, Infinity)
  }
  return n
}
const reunis2 = (L, v, nom) => examen(L, v, nom).dehors
const placer = (F, V) => { const lieu = j => j === null ? null : F[j]; return { ...V, premier: lieu(V.premier), second: lieu(V.second), seuils: Object.fromEntries(Object.entries(V.seuils).map(([q, s]) => [q, { ...s, avant: lieu(s.avant), apres: lieu(s.apres) }])) } }

test('lieu à visiter d’abord : petits cas tirés au hasard, égalités comprises', t => {
  let seuils = 0, seuls = 0
  for (let cas = 0; cas < 4000; cas++) {
    const L = Array.from({ length: 1 + tirer(14) }, (_, i) => ({ a: 5 + tirer(12), b: 5 + tirer(12), l: 600 + 10 * tirer(20), i, nom: 'n' + tirer(5) })), rond = tirer(2), va = rond ? 5 * tirer(6) : tirer(400) / 10, v = { a: va, b: tirer(2) ? va : rond ? 5 * tirer(6) : tirer(400) / 10 }
    // un front par endroit serait plus fin : à valeurs égales, un lieu d'un autre endroit peut être fondu dans `egaux`
    const F = front(L.map(p => p.a), L.map(p => p.b), L.map(p => p.l), L.map(() => 1), L.map(p => p.i)), libres = F.map(p => ({ ...p, nom: L[p.i].nom }))
    const V = placer(libres, visiter(libres, v, p => p.nom)); if (!V.second) seuls++
    seuils += verifier(libres, V, v, p => p.nom)
    assert.ok(Math.abs(reunis(V.premier, v) - Math.min(...L.map(p => reunis(p, v)))) < 1e-6) // le meilleur de tous est toujours sur le front, même quand une minute vaut 0
    assert.ok(!L.some(q => q.a <= V.premier.a && q.b <= V.premier.b && q.l <= V.premier.l && (q.a < V.premier.a || q.b < V.premier.b || q.l < V.premier.l)))
  }
  assert.ok(seuils > 3000 && seuls > 100); t.diagnostic(`${seuils} seuils essayés`); assert.equal(visiter([], { a: 1, b: 1 }, p => p), null)
})

test('lieu à visiter d’abord : au moins 200 recherches réelles, face à tous les lieux possibles', async t => {
  const R = recherche(), G = [[48.8919, 2.2385], [48.8411, 2.5878], [48.7097, 2.1647], [48.8606, 2.3470], [48.7870, 2.0440], [49.0040, 2.5710], [48.6290, 2.4290], [48.8443, 2.3743], [48.7252, 2.2586], [48.8986, 2.3322]]
  const T = await Promise.all(G.map(([la, lo]) => R.trajets({ la, lo }, 32400))), noms = new Map(), nom = p => { if (!noms.has(p.i)) noms.set(p.i, `${R.lieux.communes[R.lieux.commune[p.i]].code}|${R.repere(R.lieu(p.i))?.nom}`); return noms.get(p.i) }
  let n = 0, seuils = 0, fiches = 0
  for (const surface of [20, 30, 45, 60, 80]) {
    const { mois, rares } = R.loyers(surface)
    for (let x = 0; x < G.length; x++) for (let y = x; y < G.length; y++) {
      const limites = { maxA: [45, 60, 90][tirer(3)], maxB: [45, 60, 90][tirer(3)], budget: [1000, 1300, 1700, 2500][tirer(4)] }, v = [undefined, { a: 5, b: 5 }, { a: 20, b: 4 }, { a: tirer(400) / 10, b: tirer(400) / 10 }][tirer(4)]
      const c = R.comparer(T[x], T[y], mois, limites, undefined, rares, v), prix = v ?? { a: 10, b: 10 }
      if (!c.possibles) { assert.equal(c.visite, null); continue }
      const possibles = c.lieux.map(i => ({ a: T[x][i], b: T[y][i], l: mois[i], i })), cout = Math.min(...possibles.map(p => reunis(p, prix))); n++
      assert.ok(Math.abs(reunis(c.visite.premier, prix) - cout) < 1e-6)
      seuils += verifier(c.front.map(p => ({ ...p, nom: nom(p) })), c.visite, prix, nom)
      const P = c.propositions, vues = new Set(P.flatMap(p => [p.i, ...(p.jumeaux ?? []).map(q => q.i)])); assert.ok(P.some(p => p.i === c.visite.premier.i)); if (c.visite.second) assert.ok(vues.has(c.visite.second.i)); assert.ok(P.length <= 15)
      // la fiche du premier lieu ne montre rien de mieux que lui, à ces valeurs
      const p = P.find(p => p.i === c.visite.premier.i); for (const m of [p.aubaine, p.moinsCher, p.minuteA, p.minuteB, p.minuteTotal]) if (m) { fiches++; assert.ok(reunis(m.vers, prix) >= cout - 1e-6) }
    }
  }
  assert.ok(n >= 200, `${n} recherches`); t.diagnostic(`${n} recherches, ${seuils} seuils, ${fiches} échanges affichés`)
})

test('Paris au budget : le premier lieu est signalé, avec le meilleur lieu plus sûr, face à un examen de tous les lieux possibles', async t => {
  const R = recherche(), G = [[48.8919, 2.2385], [48.8411, 2.5878], [48.8606, 2.3470], [48.8443, 2.3743], [48.8986, 2.3322], [48.7252, 2.2586]], T = await Promise.all(G.map(([la, lo]) => R.trajets({ la, lo }, 32400)))
  let n = 0, signales = 0, seuls = 0, battus = 0
  for (const [surface, location] of [[25, 'meuble'], [45, 'tous'], [65, 'vide']]) {
    const { mois, hauts, rares, detail } = R.loyers(surface, location), { commune, communes } = R.lieux
    for (const i of R.louables) assert.equal(hauts[i], communes[commune[i]].code.startsWith('75') ? Math.round(detail[commune[i]].mois * 1.16 / 10) * 10 : mois[i])
    assert.deepEqual(R.loyers(surface, location, 1.05).hauts, R.loyers(surface, location, 1.05).mois) // calé sur de vraies annonces : plus de marge
    for (let x = 0; x < G.length; x++) for (let y = x; y < G.length; y++) for (const budget of [...[26, 29, 32, 35, 38].map(k => k * surface), Infinity]) for (const v of [{ a: 10, b: 10 }, { a: 25, b: 25 }, { a: 40, b: 15 }]) {
      const max = [16, 25, 40][tirer(3)], limites = { maxA: max, maxB: max, budget }, c = R.comparer(T[x], T[y], mois, limites, undefined, rares, v, hauts); if (!c.possibles) continue
      n++; const { premier: p, risque: r } = c.visite; assert.deepEqual({ ...R.comparer(T[x], T[y], mois, limites, undefined, rares, v).visite, risque: r }, { ...c.visite, risque: r }) // l'ordre ne change pas
      if (hauts[p.i] <= budget) { assert.equal(r, undefined); continue }
      signales++; assert.equal(r.loyer, hauts[p.i]); const cout = i => mois[i] + v.a * T[x][i] + v.b * T[y][i], surs = c.lieux.filter(i => hauts[i] <= budget)
      if (!surs.length) { seuls++; assert.equal(r.sur, null); continue }
      assert.ok(hauts[r.sur.i] <= budget && Math.abs(cout(r.sur.i) - Math.min(...surs.map(cout))) < 1e-6); if (!c.front.some(q => q.egaux.includes(r.sur.i))) battus++
    }
  }
  t.diagnostic(`${n} recherches, ${signales} premiers lieux signalés, ${seuls} sans lieu plus sûr, ${battus} lieux plus sûrs hors du front`); assert.ok(n > 150 && signales > 20 && signales - seuls > 10)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lire, ecrire, memeRecherche, reunir } from '../public/src/carnet.mjs'
import { vierge, sansValeurs, ANNONCES_MAX } from '../public/src/annonces.mjs'

const A = { la: 48.89, lo: 2.23, nom: 'La Défense' }, B = { la: 48.84, lo: 2.58, nom: 'Champs' }
const annonce = (k, plus) => ({ ...vierge(), ici: { la: 48.8 + k / 100, lo: 2.35, nom: `Lieu ${k}` }, ...plus })
const recherche = (annonces, plus) => ({ a: A, b: B, surface: 45, annonces, valeurs: sansValeurs(), ...plus })

test('carnet : relu tel qu’écrit, effacé, illisible ou refusé', () => {
  const m = new Map(), coffre = () => ({ getItem: c => m.get(c) ?? null, setItem: (c, v) => m.set(c, v), removeItem: c => m.delete(c) }), interdit = () => { throw new Error('SecurityError') }
  assert.equal(lire(coffre), null)
  assert.ok(ecrire(coffre, { lien: 's=45&nom=é', quand: 12 })); assert.deepEqual(lire(coffre), { lien: 's=45&nom=é', quand: 12 })
  const [cle] = m.keys(); for (const t of ['', '{', 'null', '3', '{"lien":4}', '{"lien":""}']) { m.set(cle, t); assert.equal(lire(coffre), null, t) }
  assert.ok(ecrire(coffre, null)); assert.equal(m.size, 0)
  assert.equal(lire(interdit), null); assert.equal(ecrire(interdit, { lien: 's=45' }), false)
})

test('même recherche : seul l’ordre des annonces est indifférent', () => {
  assert.ok(memeRecherche('a=1&s=45&ici=x&prix=900&ici=y', 'a=1&s=45&ici=y&ici=x&prix=900'))
  for (const t of ['a=1&s=50&ici=x&prix=900&ici=y', 'a=1&s=45&ici=x&ici=y&prix=900', 'a=1&s=45&ici=x&prix=900', 'a=1&s=45&ici=x&prix=900&ici=y&ici=y']) assert.ok(!memeRecherche('a=1&s=45&ici=x&prix=900&ici=y', t), t)
})

test('réunir : une case vide se remplit, une case qui diffère garde la mienne et le dit', () => {
  const m = recherche([annonce(1, { prix: 900, avisA: 'oui' }), annonce(2, { url: 'https://e.fr/2', prix: 1000 })]), copie = structuredClone(m)
  const r = reunir(m, recherche([annonce(1, { prix: 900, avisA: 'non', avisB: 'bof' }), annonce(3, { url: 'https://e.fr/2', prix: 1100 }), annonce(4)], { valeurs: { a: { minute: 8, m2: null }, b: { minute: null, m2: 3 } } }))
  assert.deepEqual(m, copie, 'la recherche d’origine ne change pas')
  assert.deepEqual(r.annonces, [annonce(1, { prix: 900, avisA: 'oui', avisB: 'bof' }), annonce(2, { url: 'https://e.fr/2', prix: 1000 }), annonce(4)])
  assert.deepEqual(r.differences.map(({ x, champ, garde, recu }) => [x.ici.nom, champ, garde, recu]), [['Lieu 1', 'avisA', 'oui', 'non'], ['Lieu 2', 'adresse', 'Lieu 2', 'Lieu 3'], ['Lieu 2', 'prix', 1000, 1100]])
  assert.deepEqual([r.ajoutees.length, r.completees.length, r.valeurs], [1, 1, { a: { minute: 8, m2: null }, b: { minute: null, m2: 3 } }])
})

test('réunir : loyer, lien web ou surface qui diffère, deux annonces ; surface de la recherche reportée', () => {
  const m = recherche([annonce(1, { prix: 900, url: 'https://e.fr/1' })])
  for (const y of [annonce(1, { prix: 950 }), annonce(1, { url: 'https://e.fr/autre' }), annonce(1, { m2: 60 })]) assert.equal(reunir(m, recherche([y])).ajoutees.length, 1)
  const r = reunir(m, recherche([annonce(1), annonce(1, { m2: 45, prix: 900 })], { surface: 60 }))
  assert.deepEqual(r.annonces.map(x => x.m2), [null, 60], 'sans surface dite, celle de la recherche reçue ; à 45 m², la même que la mienne')
})

test('réunir : vide ou meublé suit l’annonce, et la recherche reçue quand l’annonce ne le dit pas', () => {
  const m = recherche([annonce(1, { location: 'vide' }), annonce(2)], { location: 'tous' })
  const r = reunir(m, recherche([annonce(1, { location: 'meuble' }), annonce(2, { location: 'meuble' }), annonce(3), annonce(4, { location: 'vide' })], { location: 'meuble' }))
  assert.deepEqual(r.annonces.map(x => x.location), ['vide', 'meuble', 'meuble', 'vide']); assert.deepEqual(r.differences.map(d => [d.champ, d.garde, d.recu]), [['location', 'vide', 'meuble']])
  assert.equal(reunir(m, recherche([annonce(5)], { location: 'tous' })).annonces.at(-1).location, null, '« peu importe » n’est pas dit de l’annonce')
})

test('réunir : A et B échangés, avis et valeurs suivent la personne', () => {
  const r = reunir(recherche([annonce(1)]), { a: B, b: A, surface: 45, annonces: [annonce(1, { avisA: 'oui', avisB: 'non' }), annonce(2, { avisA: 'bof' })], valeurs: { a: { minute: 5, m2: 1 }, b: { minute: 9, m2: 2 } } })
  assert.deepEqual(r.annonces.map(x => [x.avisA, x.avisB]), [['non', 'oui'], [null, 'bof']]); assert.deepEqual(r.valeurs, { a: { minute: 9, m2: 2 }, b: { minute: 5, m2: 1 } })
})

test('réunir : rien ne se perd sans être compté (2 000 tirages)', () => {
  let g = 7; const alea = n => (g = (g * 48271) % 2147483647) % n, tirer = L => L[alea(L.length)]
  const liste = () => Array.from({ length: alea(ANNONCES_MAX + 1) }, () => annonce(alea(9), { prix: tirer([null, 900, 1000]), m2: tirer([null, 45, 60]), url: tirer([null, null, 'https://e.fr/1', 'https://e.fr/2']), avisA: tirer([null, 'oui', 'non']), etat: tirer([null, 'vue']) }))
  for (let k = 0; k < 2000; k++) {
    const m = recherche(liste()), t = recherche(liste(), { surface: tirer([45, 60]) }), r = reunir(m, t)
    assert.ok(r.annonces.length <= ANNONCES_MAX)
    const reconnues = m.annonces.length + t.annonces.length - r.annonces.length - r.enTrop.length
    assert.ok(reconnues >= 0 && reconnues <= Math.min(m.annonces.length, t.annonces.length)); if (r.enTrop.length) assert.equal(r.annonces.length, ANNONCES_MAX)
    m.annonces.forEach((x, i) => { for (const c in x) if (x[c] !== null) assert.deepEqual(r.annonces[i][c], x[c]) }) // rien de la mienne ne change
    const encore = reunir({ ...m, annonces: r.annonces }, { ...t, annonces: t.annonces.slice(0, 1) }); if (t.annonces.length && r.annonces.length < ANNONCES_MAX) assert.equal(encore.ajoutees.length, 0, 'réunir deux fois n’ajoute rien')
  }
})

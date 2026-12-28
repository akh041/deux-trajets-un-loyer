import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { auPlus, marches, rayon } from '../public/src/pied.mjs'
import { quartier } from '../public/src/quartier.mjs'
import { marcheDepuisGare, ruesAutour } from '../public/src/rues.mjs'
import { lireAnnonce, preparerNoms } from '../public/src/coller.mjs'

const R = recherche(false), G = R.gares(), { la, lo } = R.lieux
const gare = nom => G.find(g => g.nom === nom), dites = t => lireAnnonce(t, noms).marches.map(({ extrait, ...x }) => x)
const noms = preparerNoms(R.lieux.communes.map(c => ({ code: c.code, nom: c.nom })), G)

test('la marche comparée est celle du moteur, dans les deux sens', async () => {
  let vus = 0
  for (const nom of ['Voltaire', 'Vincennes', 'Melun', 'Châtelet', 'Croix de Chavaux']) {
    const g = gare(nom), quais = new Set(R.quais(g.s)), depuis = await marcheDepuisGare(g.la, g.lo, quais, 1200, R.rues)
    const portes = new Map([...R.rues.portes].map(([n, L]) => [n, L.filter(p => quais.has(p.arret)).map(p => ({ ...p, station: [0, 0] }))]).filter(([, L]) => L.length))
    for (const i of R.louables.filter(i => Math.hypot(la[i] - g.la, (lo[i] - g.lo) * .66) < .01)) {
      const ici = { la: la[i], lo: lo[i] }, [m] = await marches(R, ici, [{ gare: nom, min: 5 }]), moteur = Math.min(Infinity, ...(await ruesAutour(ici.la, ici.lo, 1800, { ...R.rues, portes })).arrets(0).map(a => a[1]))
      assert.equal(m.secondes, moteur, `${nom}, carré ${i}`); assert.equal(m.trop, moteur > 60 * auPlus({ min: 5 }))
      const retour = depuis(ici.la, ici.lo); if (retour < 1100) assert.ok(Math.abs(retour - moteur) <= 40, `${nom}, carré ${i} : ${moteur} s, ${retour} s au retour`)
      vus++
    }
  }
  assert.ok(vus > 100, `${vus}`)
})

test('sans gare nommée, la plus proche qui a cette ligne répond', async () => {
  const ici = { la: 48.8475, lo: 2.4390 }, A = await R.autour(ici) // Vincennes
  const temps = ok => Math.min(...G.filter(ok).map(g => A.acces(new Set(R.quais(g.s)))))
  const [rer, un, treize, gareTrain, rien] = await marches(R, ici, [{ type: 2, lignes: ['A'], nom: 'RER A', min: 5 }, { type: 1, lignes: ['1'], nom: 'métro 1', min: 5 }, { type: 1, lignes: ['13'], nom: 'métro 13', min: 5 }, { type: 2, lignes: [], nom: 'gare', m: 300 }, { type: 1, lignes: ['99'], nom: 'métro 99', min: 5 }])
  assert.equal(rer.nom, 'Vincennes'); assert.equal(rer.secondes, temps(g => g.lignes.some(([l, t]) => t === 2 && l === 'A')))
  assert.equal(un.secondes, temps(g => g.lignes.some(([l, t]) => t === 1 && l === '1'))); assert.equal(gareTrain.secondes, rer.secondes)
  assert.equal((await marches(R, ici, [{ type: 1, lignes: ['13'], nom: 'métro 13', m: 2400 }]))[0].trop, false) // au-delà de 30 min, on ne sait plus de combien
  assert.equal(treize.secondes, Infinity); assert.ok(treize.trop); assert.equal(rien, null)
})

test('le texte dit une marche seulement s’il parle d’aller à pied à cette gare', () => {
  for (const [t, attendu] of [
    ['Appartement à 5 min à pied du RER A', [{ type: 2, lignes: ['A'], nom: 'RER A', min: 5 }]], ['Métro Voltaire à 350 m', [{ gare: 'Voltaire', m: 350 }]], ['métro 13 à 4 min', [{ type: 1, lignes: ['13'], nom: 'métro 13', min: 4 }]],
    ['Saint-Lazare en 7 minutes', []], ['à 10 min de La Défense en RER', []], ['gare de Vincennes 5 min à vélo', []], ['RER A à 5 min en bus', []], ['bail de 12 mois, 30 m² au métro Voltaire', []]
  ]) assert.deepEqual(dites(t), attendu, t)
})

test('la zone se resserre au temps annoncé, et le dit quand elle n’y arrive pas', async () => {
  for (const nom of ['Voltaire', 'Vincennes', 'Melun']) {
    const large = (await quartier(R, { gares: [nom] })).lieux, vers = await marcheDepuisGare(gare(nom).la, gare(nom).lo, new Set(R.quais(gare(nom).s)), 720, R.rues); let avant = 0
    for (const x of [{ min: 2 }, { min: 4 }, { m: 300 }]) {
      const r = await quartier(R, { gares: [nom], pied: { [nom]: x } }), attendus = large.filter(i => vers(la[i], lo[i]) <= 60 * rayon(x) + 120)
      assert.deepEqual(r.lieux, attendus.length ? attendus : large); assert.equal(r.elargi, !attendus.length)
      if (x.min) { assert.ok(r.elargi || r.lieux.length >= avant && r.lieux.length < large.length); avant = r.lieux.length }
    }
    assert.deepEqual((await quartier(R, { gares: [nom], pied: { [nom]: { min: 10 } } })).lieux, large)
  }
  const deux = await quartier(R, { gares: ['Nation', 'Porte de Vincennes'], pied: { Nation: { min: 1 }, 'Porte de Vincennes': { min: 1 } } })
  assert.ok(deux.elargi); assert.deepEqual(deux.lieux, (await quartier(R, { gares: ['Nation', 'Porte de Vincennes'] })).lieux)
})

test('une annonce exacte n’alerte pas, un temps divisé par trois alerte', () => {
  for (const min of [1, 2, 5, 8, 10, 15]) { assert.ok(auPlus({ min }) >= min * 1.5); assert.ok(auPlus({ min }) >= rayon({ min }) - 1e-9 || min < 1) }
  assert.ok(auPlus({ min: 5 }) < 14); assert.ok(auPlus({ m: 300 }) < 12)
})

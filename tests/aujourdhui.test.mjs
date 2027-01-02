// Ce que chaque endroit change par rapport au logement actuel, face à un calcul écrit sans rien reprendre du site : chaque trajet demandé au moteur depuis les deux adresses, puis multiplié par les jours.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recherche } from '../outils/publie.mjs'
import { changement, dire, douteux, lireLoyer, logements, logis, partage, valider } from '../public/src/aujourdhui.mjs'
import { journee } from '../public/src/recherche.mjs'
import { ecrire, lire, neuve, retourner } from '../public/src/lien.mjs'

const defense = { la: 48.8919, lo: 2.2385, nom: 'La Défense' }, lyon = { la: 48.8443, lo: 2.3743, nom: 'Gare de Lyon' }, massy = { la: 48.7247, lo: 2.2590, nom: 'Massy' }
const creteil = { la: 48.7903, lo: 2.4555, nom: 'Créteil' }, denis = { la: 48.9362, lo: 2.3574, nom: 'Saint-Denis' }, NB = '\u00a0'

test('trois recherches : les mêmes heures et les mêmes euros qu’un calcul naïf, en mieux comme en moins bien', async () => {
  const R = recherche(), { mois, detail } = R.loyers(45), sens = new Set(); let vus = 0
  for (const { a, b, J, retour, avant } of [
    { a: defense, b: lyon, J: { a: 5, b: 5 }, retour: null, avant: [creteil, creteil, 1100] },
    { a: massy, b: defense, J: { a: 5, b: 2 }, retour: 64800, avant: [denis, massy, 1450] }, // logements séparés, jours inégaux, retour compté
    { a: lyon, b: null, J: { a: 3, b: 5 }, retour: null, avant: [denis, null, 640] }
  ]) {
    const vers = async q => journee(await R.trajets(q, 32400), retour ? await R.soir.trajets(q, retour) : null), A = (await vers(a)).moyenne, B = b ? (await vers(b)).moyenne : A.map(() => 0)
    const cas = { a, b, heure: 32400, retour, detail, mois, lieux: [], front: [], A, B }, evalue = async l => (await R.evaluer(cas, l, null)).p
    const site = { a: (await evalue(avant[0])).a, b: b ? (await evalue(avant[1])).b : 0, loyer: avant[2] }
    const un = async (chez, q) => { const m = (await R.itineraire(q, 32400, await R.porte(chez))).minutes; return retour ? Math.round((m + (await R.soir.itineraire(q, retour, await R.soir.porte(chez))).minutes) / 2) : m }
    const naif = [await un(avant[0], a), b ? await un(avant[1], b) : 0]
    for (let k = 0; k < R.louables.length; k += 211) {
      const i = R.louables[k]; if (!(A[i] < Infinity && B[i] < Infinity)) continue
      const c = changement({ a: A[i], b: B[i], loyer: mois[i] }, site, J), va = 10 * J.a / 5 * (A[i] - naif[0]), vb = b ? 10 * J.b / 5 * (B[i] - naif[1]) : 0
      assert.ok(Math.abs(c.a - va) < 1e-6 && Math.abs(c.b - vb) < 1e-6 && Math.abs(c.minutes - va - vb) < 1e-6, JSON.stringify([i, c, va, vb])); assert.equal(c.euros, mois[i] - avant[2])
      vus++; sens.add(Math.sign(c.minutes)); sens.add(10 * Math.sign(c.euros))
    }
  }
  assert.ok(vus > 60, `${vus}`); for (const s of [-1, 1, -10, 10]) assert.ok(sens.has(s), `${s}`)
})

test('les mots : moins, plus ou pareil, à deux ou seul, et rien sur ce qu’on ne sait pas', () => {
  assert.deepEqual(dire({ minutes: -243, euros: -112 }), [[`4${NB}h de trajet en moins`, 'par semaine à deux'], [`110${NB}€ de moins`, 'par mois']])
  assert.deepEqual(dire({ minutes: 52, euros: 1204 }, true), [[`50${NB}min de trajet en plus`, 'par semaine'], [`1${NB}200${NB}€ de plus`, 'par mois']])
  assert.deepEqual(dire({ minutes: 4, euros: -4 }), [['Autant de trajet', 'qu’aujourd’hui'], ['Même loyer', 'qu’aujourd’hui']])
  assert.deepEqual(dire({ minutes: -243, euros: 112 }, false, true), [[`−4${NB}h de trajet`, 'par semaine à deux'], [`+110${NB}€`, 'par mois']])
  assert.deepEqual(dire({ minutes: null, euros: null }), [])
  const p = { a: 30, b: 20, loyer: 900 }
  for (const a of [Infinity, NaN]) assert.deepEqual(changement(p, { a, b: 20, loyer: null }), { a: null, b: null, minutes: null, euros: null })
  assert.equal(changement({ ...p, b: Infinity }, { a: 10, b: 20, loyer: 0 }).minutes, null); assert.equal(changement(p, { a: NaN, b: NaN, loyer: 0 }).euros, 900)
  assert.equal(partage({ a: 60, b: -300 }), `Vous, 1${NB}h de plus. L’autre personne, 5${NB}h de moins.`); assert.equal(partage({ a: 0, b: -300 }), `Vous, autant qu’aujourd’hui. L’autre personne, 5${NB}h de moins.`)
  for (const [c, seul] of [[{ a: -60, b: -300 }], [{ a: 3, b: -2 }], [{ a: null, b: null }], [{ a: 60, b: 0 }, true]]) assert.equal(partage(c, seul), null)
})

test('un seul logement ou deux : il faut tout savoir pour compter', () => {
  const E = { a: creteil, loyer: 700, separes: true, b: denis, loyerB: 0 }
  assert.deepEqual(logements(E), { adresses: [creteil, denis], loyer: 700 }); assert.deepEqual(logements(E, true), { adresses: [creteil], loyer: 700 })
  assert.deepEqual(logements({ ...E, b: null, loyerB: null }), { adresses: null, loyer: null }); assert.deepEqual(logements({ ...E, separes: false }), { adresses: [creteil], loyer: 700 })
  assert.deepEqual(['1 250 €', '1250,40', '1.250', '1 250,50 €', '1250 euros', '0', '', 'mille', '-5', '99999'].map(lireLoyer), [1250, 1250, 1250, 1251, 1250, 0, null, null, null, null])
})

test('gardé sur l’appareil, effaçable, jamais dans un lien', () => {
  const M = new Map(), coffre = () => ({ getItem: k => M.get(k) ?? null, setItem: (k, v) => M.set(k, v), removeItem: k => M.delete(k) }), L = logis(coffre), x = { a: creteil, loyer: 987, separes: true, b: denis, loyerB: 654 }
  assert.equal(L.lire(), null); L.ecrire(x); assert.deepEqual(logis(coffre).lire(), x); L.ecrire(null); assert.equal(M.size, 0); assert.equal(L.lire(), null)
  M.set('deux-trajets-un-loyer:aujourdhui', '{"a":{"la":"x"},"loyer":-3}'); assert.equal(L.lire(), null); M.set('deux-trajets-un-loyer:aujourdhui', 'abîmé'); assert.equal(L.lire(), null)
  const refuse = logis(() => { throw new Error('refusé') }); refuse.ecrire(x); assert.deepEqual(refuse.lire(), x); assert.equal(valider(null), null)
  const E = { ...neuve(), a: defense, b: lyon }, avec = { ...E, ...x, a: E.a, b: E.b, chez: x, aujourdhui: x }
  for (const t of [ecrire(avec), ecrire(retourner(avec))]) assert.doesNotMatch(t, /987|654|teil|Saint-Denis|48\.79|48\.93/)
  assert.equal(ecrire(avec), ecrire(E)); assert.deepEqual(lire(ecrire(E)), E)
})

test('un loyer de 12 € se fait confirmer ; ne rien payer, ou payer un vrai loyer, non', () => {
  assert.deepEqual(['12', '0', '99 €', '100', '1 250 €'].map(t => douteux(lireLoyer(t))), [true, false, true, false, false])
})

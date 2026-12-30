import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lieux, publie } from '../outils/publie.mjs'
import { LOIN, SERVICES, lireQuotidien, reperes, titre } from '../public/src/quotidien.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'

const q = lireQuotidien(publie('quotidien.bin.gz')), H = lieux(), I = [...H.locataires.keys()]
const proche = (la, lo) => I.filter(i => H.locataires[i] >= LOCATAIRES_MIN).reduce((p, r) => Math.hypot(H.la[r] - la, (H.lo[r] - lo) * .66) < Math.hypot(H.la[p] - la, (H.lo[p] - lo) * .66) ? r : p)

test('chaque lieu proposé a sa ligne, et lui seul ; jamais plus de 15 min', () => {
  for (const i of I) { const v = q(i); assert.equal(v !== null, H.locataires[i] >= LOCATAIRES_MIN); for (const m of Object.values(v?.proches ?? {})) assert.ok(m >= 1 && m <= LOIN) }
  const part = c => I.filter(i => q(i)?.proches[c]).length / I.filter(i => q(i)).length
  for (const [c, min] of [['pain', .9], ['courses', .85], ['ecole', .95], ['pharmacie', .9]]) assert.ok(part(c) > min, `${c} ${part(c)}`)
})
test('des lieux connus : tout est à deux pas dans le Marais, des restaurants par centaines', () => {
  const v = q(proche(48.8590, 2.3590)); assert.ok(v.tables > 100, `${v.tables}`); for (const c of ['pain', 'courses', 'ecole', 'pharmacie']) assert.ok(v.proches[c] <= 5, c)
})
test('les repères : du plus proche au plus loin, le grand parc nommé remplace le square s’il est aussi près', () => {
  const v = { proches: { pain: 4, vert: 6, marche: 9 } }
  assert.deepEqual(reperes(v, [{ nom: 'le bois de Vincennes', m: 7 }, { nom: 'un marché', m: 9 }]), [{ nom: 'Boulangerie', m: 4 }, { nom: 'Bois de Vincennes', m: 7 }, { nom: 'Marché', m: 9 }])
  assert.deepEqual(reperes(v, [{ nom: 'les bords de Marne', m: 2 }]).map(o => o.nom), ['Bords de Marne', 'Boulangerie', 'Parc ou jardin', 'Marché'])
  assert.deepEqual(reperes({ proches: {} }, []), []); assert.equal(SERVICES.length, 6)
})
test('le nombre de cafés est un minimum, tu quand il est trop petit pour vouloir dire quelque chose', () => {
  assert.equal(titre(4), 'Autour, à pied'); assert.equal(titre(12), 'Au moins 12 cafés et restaurants à 10\u00a0min à pied'); assert.match(titre(69), /^Au moins 60 /)
})

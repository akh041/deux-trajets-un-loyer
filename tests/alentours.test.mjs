import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lieux, publie } from '../outils/publie.mjs'
import { choisir, nomEau, nomMarche, nomParc } from '../outils/alentours-noms.mjs'
import { lireAlentours } from '../public/src/alentours.mjs'
import { BEAUCOUP, atouts, nature, nbMots } from '../public/src/atouts.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'

const autour = lireAlentours(publie('alentours.bin.gz')), H = lieux(), tous = [...H.locataires.keys()]
const dit = (i, m) => autour(i).some(o => m.test(o.nom))
const proche = (la, lo) => tous.filter(i => H.locataires[i] >= LOCATAIRES_MIN).reduce((p, q) => Math.hypot(H.la[q] - la, (H.lo[q] - lo) * .66) < Math.hypot(H.la[p] - la, (H.lo[p] - lo) * .66) ? q : p)

test('la table ne parle que de lieux proposés, à distance de marche, une ou deux choses chacun', () => {
  let n = 0
  for (const i of tous) {
    const K = autour(i); if (!K.length) continue
    n++; assert.ok(H.locataires[i] >= LOCATAIRES_MIN && K.length <= 2, `${i}`)
    for (const o of K) assert.ok(o.nom && o.m >= 1 && o.m <= 12, `${i} ${JSON.stringify(o)}`)
    for (const o of K) { assert.match(o.nom, /^(les |le |la |l’|un )\S/); assert.doesNotMatch(o.nom, /undefined|'|  | de le | de les |D’/) }
    for (const [signe, t] of atouts(K, null, 0)) { assert.match(t, /^\p{Lu}.* à ([1-9]|10)\u00a0min$/u); assert.ok(t.length <= 31 && ['eau', 'bois', 'parc'].includes(signe), t) }
  }
  assert.ok(n > 12000 && n < 15000, `${n}`)
})
test('des lieux connus : la Marne à Bry, le bois à Vincennes, le bassin et non le canal près de Stalingrad ; rien d’inventé loin de tout', () => {
  assert.ok(dit(proche(48.8405, 2.5190), /^les bords de Marne$/))
  assert.ok(dit(proche(48.8455, 2.4330), /^le bois de Vincennes$/))
  assert.ok(dit(proche(48.8868, 2.3700), /^les bords du bassin de la Villette$/))
  for (const [la, lo] of [[48.8125, 2.4215], [48.8190, 2.4190]]) assert.ok(!dit(proche(la, lo), /Seine$/) && dit(proche(la, lo), /^les bords de Marne$/), `${la}`) // le confluent : Maisons-Alfort et Charenton sont au bord de la Marne
  assert.deepEqual(autour(-1), [])
})
test('les noms d’OpenStreetMap deviennent ceux d’une phrase', () => {
  assert.equal(nomEau('L\'Yerres', 'river').nom, 'bords de l’Yerres'); assert.equal(nomEau('Ru du Bout', 'river'), null); assert.equal(nomEau('La Seine - Bras Marie', 'river').nom, 'bords de Seine'); for (const n of ['Étang des Noues de Seine', 'Écluse de Villiers-sur-Seine', 'Base de loisirs de la Seine-Saint-Denis']) assert.equal(nomEau(n, 'river'), null)
  assert.equal(nomParc('Parc de\u0301partemental Georges-Valbon', { t: {} }).nom, 'parc Georges-Valbon'); assert.equal(nomParc('Résidence du Parc', { t: {} }), null)
  assert.equal(nomMarche({ name: 'Marché de la Rue de Fontenay' }).nom, 'marché de la rue de Fontenay'); assert.equal(nomMarche({}).article, 'un ')
})
test('choix : la rivière avant le petit parc plus proche, puis un marché ; jamais au-delà de 12 min', () => {
  const L = [{ nom: 'bords de Marne', genre: 'eau', valeur: 3.5 }, { nom: 'parc', genre: 'parc', valeur: 1 }, { nom: 'marché', genre: 'marche' }]
  assert.deepEqual(choisir([[0, 360], [1, 60], [2, 240]], L).map(o => [o.nom, o.m]), [['bords de Marne', 6], ['marché', 4]])
  assert.deepEqual(choisir([[0, 760]], L), [])
})
test('les repères d’une carte : trois au plus, le plus parlant d’abord, dans les mots qui restent', () => {
  const marne = [{ nom: 'les bords de Marne', fort: true, m: 4 }], V = { tables: 38, proches: { vert: 3, marche: 6, pain: 2 } }, dits = (...a) => atouts(...a).map(([, t]) => t)
  assert.deepEqual(dits(marne, V, BEAUCOUP), ['Bords de Marne à 4\u00a0min', '30 cafés et restos', '30\u00a0logements par\u00a0mois'])
  assert.deepEqual(dits([], V, BEAUCOUP - 1), ['Parc à 3\u00a0min', '30 cafés et restos', 'Marché à 6\u00a0min'])
  assert.equal(atouts(marne, V, 99, 99, 2).length, 2)
  for (let place = 0; place < 16; place++) assert.ok(dits(marne, V, 99, place).reduce((s, t) => s + nbMots(t), 0) <= place)
  assert.deepEqual(atouts([{ nom: 'les bords de Marne', fort: true, m: 11 }], { tables: 9, proches: { vert: 9, marche: 11, pain: 6 } }, 24), []); assert.deepEqual(atouts([], null, 0), [])
})
test('un nom trop long pour une carte devient ce qu’il désigne', () => {
  assert.deepEqual(nature('le bois de Vincennes'), ['bois', 'Bois de Vincennes']); assert.deepEqual(nature('la forêt de Fausses-Reposes'), ['bois', 'Forêt'])
  assert.deepEqual(nature('les bords du canal Saint-Denis'), ['eau', 'Bord de l’eau']); assert.deepEqual(nature('le parc départemental Georges-Valbon'), ['parc', 'Grand parc'])
  assert.equal(nbMots('1\u00a0020\u00a0€ par mois'), 3)
})

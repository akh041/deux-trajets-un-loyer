import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lieux, publie } from '../outils/publie.mjs'
import { choisir, nomEau, nomMarche, nomParc } from '../outils/alentours-noms.mjs'
import { etiquette, lireAlentours, phrase } from '../public/src/alentours.mjs'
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
    assert.match(phrase(K), /^Depuis ce quartier, (les |le |la |l’|un )\S.* (est|sont) à \d+\u00a0min à pied( et (les |le |la |l’|un )\S.* à \d+\u00a0min)?\.$/)
    assert.doesNotMatch(phrase(K), /undefined|'|  | de le | de les |D’/)
    const e = etiquette(K); if (e) assert.match(e, /^\p{Lu}.* à ([1-9]|10)\u00a0min$/u)
  }
  assert.ok(n > 12000 && n < 15000, `${n}`)
})
test('des lieux connus : la Marne à Bry, le bois à Vincennes, le bassin et non le canal près de Stalingrad ; rien d’inventé loin de tout', () => {
  assert.ok(dit(proche(48.8405, 2.5190), /^les bords de Marne$/))
  assert.ok(dit(proche(48.8455, 2.4330), /^le bois de Vincennes$/))
  assert.ok(dit(proche(48.8868, 2.3700), /^les bords du bassin de la Villette$/))
  assert.deepEqual(autour(-1), [])
})
test('les noms d’OpenStreetMap deviennent ceux d’une phrase', () => {
  assert.equal(nomEau('L\'Yerres', 'river').nom, 'bords de l’Yerres'); assert.equal(nomEau('Ru du Bout', 'river'), null)
  assert.equal(nomParc('Parc de\u0301partemental Georges-Valbon', { t: {} }).nom, 'parc Georges-Valbon'); assert.equal(nomParc('Résidence du Parc', { t: {} }), null)
  assert.equal(nomMarche({ name: 'Marché de la Rue de Fontenay' }).nom, 'marché de la rue de Fontenay'); assert.equal(nomMarche({}).article, 'un ')
})
test('choix : la rivière avant le petit parc plus proche, puis un marché ; jamais au-delà de 12 min', () => {
  const L = [{ nom: 'bords de Marne', genre: 'eau', valeur: 3.5 }, { nom: 'parc', genre: 'parc', valeur: 1 }, { nom: 'marché', genre: 'marche' }]
  assert.deepEqual(choisir([[0, 360], [1, 60], [2, 240]], L).map(o => [o.nom, o.m]), [['bords de Marne', 6], ['marché', 4]])
  assert.deepEqual(choisir([[0, 760]], L), [])
})

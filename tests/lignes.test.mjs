// Aucune ligne de train, de métro ou de tram ne disparaît en silence : fin 2026, T12 et T13 manquaient sans que rien ne le dise.
import test from 'node:test'
import assert from 'node:assert/strict'
import { publie, recherche } from '../outils/publie.mjs'

const H = JSON.parse(new TextDecoder().decode(publie('horaire.json'))), R = recherche()
const ATTENDUES = '1 2 3 3B 4 5 6 7 7B 8 9 10 11 12 13 14 A B C D E H J K L N P R U V T1 T2 T3a T3b T4 T5 T6 T7 T8 T9 T10 T11 T12 T13 T14'.split(' ')
for (const [quand, r] of [['matin', R], ['soir', R.soir]]) test(`lignes ferrées du ${quand}`, () => {
  const ferrees = new Set(r.reseau.meta.routes.filter(([, type]) => type !== 3).map(([nom]) => nom))
  assert.deepEqual(ATTENDUES.filter(l => !ferrees.has(l) && !H.absentes.includes(l)), [], 'absentes sans être signalées dans horaire.json')
})
// De la commune de gauche à celle de droite, le meilleur trajet du matin passe par ce tram, sauf s'il est absent du fichier officiel.
const PAIRES = [
  ['T12', 'Petit Vaux', [48.6766, 2.3328], 'Massy', [48.7253, 2.2577]], ['T12', 'Ferme Neuve (Grigny)', [48.6522, 2.3835], 'Évry', [48.625, 2.4255]], ['T12', 'Champlan', [48.708, 2.2807], 'Massy', [48.7253, 2.2577]],
  ['T13', 'Noisy-le-Roi', [48.8412, 2.0616], 'Saint-Cyr', [48.799, 2.0747]], ['T13', 'Mareil-Marly', [48.8813, 2.0792], 'Saint-Germain-en-Laye', [48.9016, 2.0953]], ['T13', 'Bailly', [48.8368, 2.0748], 'Saint-Germain-en-Laye', [48.9016, 2.0953]]]
for (const [ligne, de, [la, lo], vers, [La, Lo]] of PAIRES) test(`${ligne} : de ${de} à ${vers}`, async () => {
  if (H.absentes.includes(ligne)) return
  const { etapes } = await R.itineraire({ la: La, lo: Lo }, 32400, await R.porte({ la, lo }))
  assert.ok(etapes.some(e => e.ligne === ligne), etapes.map(e => e.ligne).join(', '))
})

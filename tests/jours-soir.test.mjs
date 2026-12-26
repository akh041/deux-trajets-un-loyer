import { test } from 'node:test'
import { verifier } from './jours-naif.mjs'
test('jours rejoués, avec retour : montées, trajets suivis et lieux battus égaux aux méthodes naïves', t =>
  verifier(t, { a: { la: 48.7247, lo: 2.2590 }, b: { la: 48.9362, lo: 2.3574 }, heure: 30600, retour: 64800, limites: { maxA: 75, maxB: 70, budget: 1300 }, jours: [13, 52] }))

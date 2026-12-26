import { test } from 'node:test'
import { verifier } from './jours-naif.mjs'
test('jours rejoués, sans retour : montées, trajets suivis et lieux battus égaux aux méthodes naïves', t =>
  verifier(t, { a: { la: 48.8919, lo: 2.2385 }, b: { la: 48.8433, lo: 2.5837 }, heure: 32400, retour: null, limites: { maxA: 60, maxB: 60, budget: 1700 }, jours: [0, 21, 47] }))

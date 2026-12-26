import { test } from 'node:test'
import { verifier } from './jours-naif.mjs'
// À Bagneux, le bus V3 prévu passe une fois par heure le matin : le manquer ne doit pas coûter une heure.
test('jours rejoués, correspondance avec un bus rare : trajets repris égaux aux méthodes naïves', t =>
  verifier(t, { a: { la: 48.8672, lo: 2.36433 }, b: { la: 48.78758, lo: 2.32891 }, heure: 32400, retour: null, limites: { maxA: 60, maxB: 60, budget: 1700 }, jours: [4, 25, 38] }))

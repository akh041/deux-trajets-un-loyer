import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { publie, recherche } from '../outils/publie.mjs'
import { ouvrirEbauche } from '../public/src/ebauche.mjs'
import { journee } from '../public/src/recherche.mjs'
import { cartes } from '../public/src/classement.mjs'

const R = recherche(false), L = R.lieux
const CAS = [['La Défense', 48.8918, 2.2379, 'Gare de Lyon', 48.8443, 2.3743], ['Saint-Lazare', 48.8757, 2.3266, 'Saint-Denis', 48.9362, 2.3574], ['Montreuil', 48.8586, 2.4371, 'Issy', 48.8243, 2.2735], ['Tolbiac', 48.8323, 2.3561, 'Nanterre', 48.8924, 2.2066], ['Châtelet', 48.8583, 2.347, 'Massy', 48.7256, 2.259], ['Créteil', 48.7905, 2.4555, 'Gennevilliers', 48.933, 2.295]]
const { pas, carres } = JSON.parse(readFileSync(new URL('../public/donnees/ebauche/ou.json', import.meta.url))), bonne = (la, lo) => !!carres[Math.floor(la * pas[0])]?.includes(Math.floor(lo * pas[1]))
const repondre = async (R, points) => {
  const T = []; for (const p of points) T.push(await R.trajets(p, 32400))
  const l = R.loyers(45, 'tous'), [a, b] = T.map(t => journee(t, null).pire), r = R.comparer(...T, l.mois, { budget: 1500, maxA: 60, maxB: 60 }, { a, b }, l.rares, undefined, l.hauts, false)
  return { T, C: cartes(r.propositions.map(p => ({ ...p, loyer: p.l, code: L.communes[L.commune[p.i]].code })), 'equilibre', false).slice(0, 12) }
}

// Les carrés servis changent un peu à chaque horaire (ebauche.mjs tire des adresses au sort) : une paire non servie attend le réseau complet, mais n'annonce pas pour autant un trajet trop court.
test('la première réponse d’un réseau lent est proche de la complète, sans jamais annoncer un trajet trop court', async () => {
  let vus = 0, changent = 0, loin = 0, total = 0, communes = 0, premiers = 0, servis = 0
  for (const [n1, la1, lo1, n2, la2, lo2] of CAS) {
    const sert = bonne(la1, lo1) && bonne(la2, lo2); servis += sert
    const points = [{ nom: n1, la: la1, lo: lo1 }, { nom: n2, la: la2, lo: lo2 }], lus = []
    const charger = async f => { const c = publie(f); lus.push(f); return c }
    const E = await ouvrirEbauche({ charger, ouvrir: async n => publie(`rues/${n}.bin.gz`), lieux: L, points })
    assert.equal(E.reseau.meta.date, R.reseau.meta.date, 'refaire l’ébauche : node outils/ebauche.mjs')
    assert.ok(lus.every(f => f.startsWith('ebauche/')), 'rien du réseau complet')
    const v = await repondre(R, points), e = await repondre(E, points)
    v.T.forEach((t, j) => { for (const i of R.louables) if (t[i] <= 60) { const d = e.T[j][i] - t[i]; vus++; assert.ok(d >= 0, `${j ? n2 : n1}, lieu ${i} : ${-d} min trop court`); if (!sert) { vus--; continue } changent += d > 0; loin += d > 5 } })
    if (!sert) continue
    const codes = new Set(e.C.map(c => c.code)); total += v.C.length; communes += v.C.filter(c => codes.has(c.code)).length; premiers += v.C[0]?.code === e.C[0]?.code
  }
  const offerts = Object.values(carres).flat().length; assert.ok(servis >= 4 && offerts >= 400, `${servis} paires servies sur ${CAS.length}, ${offerts} carrés`)
  assert.ok(vus > 20000 && total > 20, `${vus} durées, ${total} cartes`)
  assert.ok(changent < .05 * vus && loin < .02 * vus, `${changent} durées changent sur ${vus}, dont ${loin} de plus de 5 min`)
  assert.ok(communes > .9 * total && premiers >= servis - 1, `${communes} communes sur ${total}, ${premiers} premiers`)
})
test('la première réponse ne sert pas là où il lui manque des bus', () => {
  for (const [nom, la, lo] of [['Saclay', 48.7118, 2.2107], ['Guyancourt', 48.7738, 2.0711], ['Versailles', 48.8049, 2.1204]]) assert.equal(bonne(la, lo), false, nom)
})

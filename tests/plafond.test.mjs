import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bornes, carre, disque, juger, perime, secteursDe } from '../public/src/plafond.mjs'
import { lireAnnonce, preparerNoms } from '../public/src/coller.mjs'
const P = JSON.parse(readFileSync(new URL('../public/donnees/plafonds.json', import.meta.url), 'utf8'))
const ou = (la, lo) => secteursDe(P, [[la, lo]]).secteurs[0]?.table

test('chaque adresse tombe dans le secteur du simulateur officiel de la DRIHL', () => {
  // position donnée par l'IGN, secteur lu dans les contours du simulateur le 28 décembre 2026
  for (const [nom, la, lo, table] of [['14 rue Oberkampf', 48.863174, 2.368845, 'paris 10'], ['30 rue du Commerce', 48.847506, 2.2962, 'paris 7'], ['5 rue des Pyrénées', 48.848642, 2.406324, 'paris 13'], ['40 rue Lepic', 48.886041, 2.334618, 'paris 9'], ['12 rue de Tolbiac', 48.829781, 2.375072, 'paris 13'],
    ['rue de Paris, Montreuil', 48.856152, 2.425466, 'est-ensemble 307'], ['100 boulevard Aristide Briand, Montreuil', 48.871736, 2.452761, 'est-ensemble 308'], ['avenue Jean Lolive, Pantin', 48.89295, 2.411791, 'est-ensemble 308'], ['10 rue Gabriel Péri, Saint-Denis', 48.931031, 2.356451, 'plaine-commune 311'], ['avenue de la République, Aubervilliers', 48.908477, 2.387292, 'plaine-commune 314'], ['10 avenue Gabriel Péri, Saint-Ouen', 48.91114, 2.333379, 'plaine-commune 310']]) assert.equal(ou(la, lo), table, nom)
  assert.equal(ou(48.7967, 2.4495), undefined, 'Créteil n’est pas concerné')
})
test('montants des arrêtés de 2026, en €/m² hors charges', () => {
  // lus dans les arrêtés n° IDF-2026-06-12-00003 (Paris) et IDF-2026-04-28-00032 et 00033 : deux pièces, vide
  assert.equal(P.tables['paris 1'][0][0][1][0], 37.9)
  assert.equal(P.tables['paris 1'][0][0][0][0], 42.6)
  assert.equal(P.tables['est-ensemble 307'][0][0][1][0], 24.4)
  assert.deepEqual(P.tables['plaine-commune 311'].map(t => t[0][1][0]), [23.6, 27.6])
})
test('aucune alerte tant qu’un seul cas possible est légal', () => {
  const S = secteursDe(P, disque(48.863174, 2.368845, 30)).secteurs, tout = bornes(P, S, {})
  // chaque case de la table, une par une, doit être dépassée quand l'alerte se déclenche
  const cases = S.flatMap(s => P.tables[s.table].flat(3))
  for (let prix = 500; prix < 3000; prix += 7) for (const m2 of [12, 30, 45, 80]) {
    const r = juger(tout, prix, m2)
    if (r.cas === 'dessus') assert.ok(r.haut === prix - r.ecart && cases.every(v => r.haut >= v * m2)); else assert.ok(cases.some(v => prix < v * (m2 + .5) + 1))
    if (r.cas === 'dessous') assert.ok(prix <= r.bas && cases.every(v => r.bas <= v * m2))
  }
  const precis = bornes(P, S, { pieces: [2], location: 'vide' })
  assert.ok(precis.min >= tout.min && precis.max < tout.max, 'connaître les pièces et la location resserre la fourchette')
  assert.equal(juger(tout, 9000, 45, false).cas, null, 'surface ou lieu incertains : pas d’alerte')
  assert.equal(juger(tout, null, 45).cas, null)
})
test('les secteurs proches et le dehors comptent', () => {
  const montreuil = P.secteurs.filter(s => s.nom === 'Montreuil'), a = montreuil.find(s => s.table.endsWith('307')).anneaux[0]
  const limite = a.find(([lo, la]) => new Set(secteursDe(P, disque(la, lo, 30)).secteurs.map(s => s.table)).size > 1)
  assert.ok(limite, 'un point de la limite voit deux tables')
  const bord = secteursDe(P, disque(48.8156, 2.3444, 400)); assert.ok(bord.dehors && bord.secteurs.length, 'porte d’Italie : Paris et sa banlieue')
  assert.equal(carre([2, 48, 3, 48, 3, 49, 2, 49]).length, 25); assert.deepEqual(carre([2, 48, 3, 48, 3, 49, 2, 49]).at(-1), [49, 3])
})
test('les plafonds de 2026 ne servent plus après leur année', () => {
  const S = secteursDe(P, [[48.863174, 2.368845]]).secteurs
  assert.deepEqual(['2026-12-28', '2027-06-30', '2027-07-01'].map(j => perime(P, S, j)), [false, false, true])
})
test('nombre de pièces : une seule valeur dite, sinon rien', () => {
  const noms = preparerNoms([{ code: '93048', nom: 'Montreuil' }], []), lire = t => lireAnnonce(t, noms).pieces.valeur
  for (const [t, n] of [['T2 40 m² Montreuil 950 €', 2], ['Studio meublé 20 m²', 1], ['Appartement 3 pièces de 60 m²', 3], ['F5 de 110 m²', 4], ['T1 bis 32 m²', null], ['Appartement 45 m², proche T3 et métro', null], ['T2 45 m² à 5 min du T3', 2], ['Studio ou T2', null], ['deux pièces lumineux 38 m²', 2], ['Appartement 45 m²', null], ['T2 avec 2 pièces d’eau', 2], ['À louer 2P 41 m²', 2], ['3-pièces, 2 chambres, 62 m²', 3]]) assert.equal(lire(t), n, t)
})
test('époque et appartement connus : une seule case de l’arrêté reste', () => {
  const S = [{ table: 'plaine-commune 311' }], T = P.tables['plaine-commune 311']
  for (const epoque of [1, 2, 3, 4]) for (const [k, location] of ['vide', 'meuble'].entries()) for (const n of [1, 2, 3, 4]) {
    const v = T[0][k][n - 1][epoque - 1]
    assert.deepEqual(bornes(P, S, { pieces: [n], location, epoque, appart: true }), { min: v, max: v })
    assert.deepEqual(bornes(P, S, { pieces: [n], location, epoque }), { min: Math.min(v, T[1][k][n - 1][epoque - 1]), max: Math.max(v, T[1][k][n - 1][epoque - 1]) })
  }
})
test('la fourchette affichée contient toujours le plafond de l’alerte', () => {
  // Saint-Denis, 27 m² : la fourchette s'arrêtait à 750 € quand l'alerte acceptait 759 €
  for (const s of new Set(P.secteurs)) for (const m2 of [12, 27, 45]) {
    const b = bornes(P, [s], { pieces: [1], location: 'vide' }), sans = juger(b, null, m2), avec = juger(b, 5000, m2)
    assert.ok(avec.cas === 'dessus' && avec.haut >= sans.haut && avec.haut < sans.haut + 1.01 && sans.bas <= b.min * m2)
  }
})

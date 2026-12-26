// Lire une annonce collée. Les textes sont écrits par nous : ils montrent que les règles tiennent, pas un taux de réussite sur de vraies annonces.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lireAnnonce } from '../public/src/coller.mjs'
import { noms, noter } from './coller-noter.mjs'

for (const part of ['regles', 'cote', 'second', 'pieges']) test(`annonce collée, lot « ${part} » : tous les champs justes, aucune valeur fausse sans alerte`, () => {
  const r = noter(part)
  assert.equal(r.faux, 0, r.erreurs.join('\n')); assert.deepEqual(r.erreurs, [])
})

// Deux lots de 50 textes écrits sans connaître les règles. À la première lecture : 218 et 209 champs justes sur 250, 6 et 8 valeurs fausses sans alerte. Ici, après corrections.
for (const [part, manques] of [['neuf', ['39 loyer', '41 loyer']], ['dernier', ['10 loyer']]]) test(`annonce collée, lot « ${part} » : aucune valeur fausse sans alerte, manques connus`, () => {
  const r = noter(part)
  assert.equal(r.faux, 0, r.erreurs.join('\n')); assert.deepEqual(r.erreurs.map(e => e.split(' :')[0]), manques, r.erreurs.join('\n'))
})

test('annonce collée : tournures relevées en revue', () => {
  const lire = t => { const r = lireAnnonce(t, noms); return [r.loyer.valeur, r.loyer.charges, r.m2.valeur, r.commune.valeur?.nom ?? null] }
  assert.deepEqual(lire('T2 40 m² Massy 950 hc + 60 ch'), [1010, 'cc', 40, 'Massy'])
  assert.deepEqual(lire('T2 36 m² Créteil 890 € HC / 985 € CC'), [985, 'cc', 36, 'Créteil'])
  assert.deepEqual(lire('Rent 1450 € charges included, deposit 2700 €. 45 m², Courbevoie'), [1450, 'cc', 45, 'Courbevoie'])
  assert.deepEqual(lire('T3 Massy 1190 € cc, séjour 24 m², chambres 11 m² et 10 m²'), [1190, 'cc', null, 'Massy'])
  assert.equal(lireAnnonce('T2 40 m² 12 rue de la République 69003 Lyon 900 € cc', noms).commune.hors, true)
})

test('annonce collée : texte vide, sans rapport ou très long, sans erreur ni valeur inventée', () => {
  for (const t of ['', ' \n ', '😀 İstanbul ß ﬁ', 'Recette : 200 g de farine, 3 œufs, 20 min au four.', '€€€ m² m²', '1'.repeat(20000), 'rue '.repeat(5000), '12 rue de la '.repeat(2000), 'métro '.repeat(4000), '950 € '.repeat(4000), '('.repeat(20000), 'à 5 min de la gare de '.repeat(1000), 'charges '.repeat(3000)]) {
    const debut = performance.now(), r = lireAnnonce(t, noms), ms = performance.now() - debut
    assert.ok(ms < 1500, `${Math.round(ms)} ms pour « ${t.slice(0, 20)} »`)
    if (!t.startsWith('950')) assert.equal(r.loyer.valeur, null, t.slice(0, 30))
    assert.deepEqual([r.m2.valeur, r.commune.valeur, r.gares.valeur], [null, null, []], t.slice(0, 30))
  }
})

test('annonce collée : ce qui est écarté est dit', () => {
  const r = lireAnnonce('T2 40 m² Massy, 900 € CC, dépôt de garantie 800 €. Agence du Lac, 3 rue Basse, 91300 Massy', noms)
  assert.deepEqual([r.loyer.valeur, r.m2.valeur, r.adresse.valeur, r.commune.valeur.nom], [900, 40, null, 'Massy'])
  assert.deepEqual(r.ignores, ['800 € (dépôt de garantie)', '3 rue Basse (adresse de l’agence)'])
})

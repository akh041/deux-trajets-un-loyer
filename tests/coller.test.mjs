// Lire une annonce collée. Les textes sont écrits par nous : ils montrent que les règles tiennent, pas un taux de réussite sur de vraies annonces.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lireAnnonce } from '../public/src/coller.mjs'
import { noms, noter } from './coller-noter.mjs'

for (const part of ['regles', 'cote', 'second', 'pieges']) test(`annonce collée, lot « ${part} » : tous les champs justes, aucune valeur fausse sans alerte`, () => {
  const r = noter(part)
  assert.equal(r.faux, 0, r.erreurs.join('\n')); assert.deepEqual(r.erreurs, [])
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

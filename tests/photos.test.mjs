import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { liste, page } from '../outils/credits.mjs'

const C = liste(), lu = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8').replaceAll('\r', '')
const TOUTES = Object.entries(C).flatMap(([k, c]) => [[k, c], ...(c.autres ?? []).map((f, j) => [`${k}-${j + 2}`, f])])
test('chaque photo servie a son crédit complet, et chaque crédit ses deux images', () => {
  const F = readdirSync(new URL('../public/photos/', import.meta.url)).filter(f => f !== 'credits.json')
  assert.deepEqual(F.filter(f => !TOUTES.some(([k]) => [`${k}.webp`, `${k}-m.webp`, C[k] && `${k}-g.webp`].includes(f))), [])
  for (const [k, c] of TOUTES) {
    assert.ok(F.includes(`${k}.webp`) && F.includes(`${k}-m.webp`), k)
    assert.ok(!k.startsWith('75') || k.length > 5 || c.ou, `${k} : où dans l’arrondissement ?`)
    assert.ok(c.titre && c.auteur && c.page.startsWith('https://commons.wikimedia.org/wiki/File:'), k)
    assert.ok(c.licence === 'Public domain' || /^CC(0| BY(-SA)? \d\.\d( fr)?)$/.test(c.licence) && c.lien.startsWith('https://creativecommons.org/'), `${k} ${c.licence}`)
  }
  assert.deepEqual(Object.keys(C).filter(k => C[k].grand > 1200 !== F.includes(`${k}-g.webp`)), [], 'grand fichier sans largeur, ou l’inverse')
  assert.equal(new Set(TOUTES.map(([, c]) => c.page)).size, TOUTES.length, 'deux fois la même photo')
  assert.ok(Object.values(C).every(c => (c.autres ?? []).length <= 3))
})
test('la page des crédits est à jour, et l’accueil crédite sa photo', () => {
  assert.equal(lu('credits.html'), page(C), 'relancer : node outils/credits.mjs')
  const a = lu('index.html'), code = a.match(/src="photos\/(\d{5})\.webp"/)[1]
  assert.ok(a.includes(C[code].page) && a.includes(C[code].auteur) && a.includes(C[code].licence))
})

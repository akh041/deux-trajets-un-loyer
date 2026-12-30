import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { liste, page } from '../outils/credits.mjs'

const C = liste(), lu = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8').replaceAll('\r', '')
test('chaque photo servie a son crédit complet, et chaque crédit ses deux images', () => {
  const F = readdirSync(new URL('../public/photos/', import.meta.url)).filter(f => f !== 'credits.json')
  assert.deepEqual(F.filter(f => !C[f.match(/^(\d{5})(-[mg])?\.webp$/)?.[1]]), [])
  for (const [k, c] of Object.entries(C)) {
    assert.ok(F.includes(`${k}.webp`) && F.includes(`${k}-m.webp`), k)
    assert.ok(c.titre && c.auteur && c.page.startsWith('https://commons.wikimedia.org/wiki/File:'), k)
    assert.ok(c.licence === 'Public domain' || /^CC(0| BY(-SA)? \d\.\d( fr)?)$/.test(c.licence) && c.lien.startsWith('https://creativecommons.org/'), `${k} ${c.licence}`)
  }
})
test('la page des crédits est à jour, et l’accueil crédite sa photo', () => {
  assert.equal(lu('credits.html'), page(C), 'relancer : node outils/credits.mjs')
  const a = lu('index.html'), code = a.match(/src="photos\/(\d{5})\.webp"/)[1]
  assert.ok(a.includes(C[code].page) && a.includes(C[code].auteur) && a.includes(C[code].licence))
})

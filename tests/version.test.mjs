// Le site gardé sur l'appareil : tout ce dont la page a besoin au départ est dans la liste, et la ligne à remplir existe.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { PUBLIC, ecrire, version } from '../outils/version.mjs'

const lire = f => readFileSync(PUBLIC + f, 'utf8'), G = { rues: 'r', photos: 'p' }
test('fichiers gardés : la page, ses modules et les données de l’ouvrier', async () => {
  const { noyau, besoin } = await version(undefined, G)
  for (const [, f] of lire('index.html').matchAll(/<link rel="(?:modulepreload|stylesheet|icon|preload)" href="([^"]+)"/g)) assert.ok(noyau[f], f)
  for (const f of readdirSync(PUBLIC + 'src')) assert.ok(noyau['src/' + f], f)
  for (const f of ['', 'donnees/reseau.serre', 'donnees/lieux.bin.gz', 'donnees/acces.serre', 'donnees/horaire.json', 'donnees/rues/index.json', 'photos/credits.json', 'methode.html', 'methode.css', 'credits.html']) assert.match(noyau[f], /^[0-9a-f]{16}$/, f)
  for (const f of ['donnees/soir/reseau.serre', 'externe/maplibre-gl/maplibre-gl.mjs']) assert.ok(besoin[f], f)
  assert.ok(!Object.keys({ ...noyau, ...besoin }).some(f => f.startsWith('donnees/rues/-') || f === 'service.js'))
})
test('un fichier changé change son empreinte, et elle seule', async () => {
  const a = await version(undefined, G), b = await version(async f => f === 'style.css' ? 'x' : readFileSync(PUBLIC + f), G)
  assert.deepEqual(Object.keys(a.noyau).filter(f => a.noyau[f] !== b.noyau[f]), ['style.css'])
})
test('service.js : vide dans git, rempli une seule fois à la publication', () => {
  const plein = ecrire(lire('service.js'), { noyau: { '': 'a' }, besoin: {}, groupes: G })
  assert.match(plein, /^const VERSION = \{"noyau"/m); assert.throws(() => ecrire(plein, {}))
})
test('manifeste : chaque icône existe à la taille dite', () => {
  for (const { src, sizes } of JSON.parse(lire('application.webmanifest')).icons) { assert.ok(existsSync(PUBLIC + src), src); assert.equal(readFileSync(PUBLIC + src).readUInt32BE(16), parseInt(sizes)) }
})

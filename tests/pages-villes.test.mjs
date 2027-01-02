// Les pages des villes, relues comme un visiteur sans script les voit : chaque durée redemandée au moteur, chaque loyer à la grille, et rien d'oublié dans le plan du site.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { ACCUEIL } from '../outils/exemple.mjs'
import { DOSSIER, HEURE, PLAN, POLES, PUBLIC, TAILLES, VILLES, calculer, page, plan, poser, situer } from '../outils/pages-villes.mjs'
import { SITE } from '../outils/apercus.mjs'
import { recherche } from '../outils/publie.mjs'
import { lire } from '../public/src/lien.mjs'
import { vers } from '../public/src/page-ville.mjs'

const R = recherche(false), V = await calculer(R), fichiers = readdirSync(DOSSIER).filter(f => f.endsWith('.html')), PAGES = new Map(fichiers.map(f => [f, readFileSync(new URL(f, DOSSIER), 'utf8')]))
const minutes = t => { const [, h, m] = t.match(/^(?:(\d+)\s*h)?\s*(\d+)?/); return 60 * (h ?? 0) + +(m ?? 0) }, nombre = t => +t.replace(/\D/g, '')

test('les pages, l’accueil et le plan du site sont ceux que l’outil écrit aujourd’hui', () => {
  assert.equal(fichiers.length, VILLES.length); const E = V.map(v => page(v, V)); for (const t of PAGES.values()) assert.ok(E.includes(t), 'relancer : node outils/pages-villes.mjs')
  const accueil = readFileSync(ACCUEIL, 'utf8'), P = readFileSync(PLAN, 'utf8'); assert.equal(accueil, poser(accueil, V)); assert.equal(P, plan(V))
  for (const f of fichiers) { assert.ok(accueil.includes(`href="habiter/${f}"`)); assert.ok(P.includes(`<loc>${SITE}habiter/${f}</loc>`)) }
  for (const [, u] of P.matchAll(/<loc>([^<]*)<\/loc>/g)) assert.ok(u === SITE || existsSync(new URL(u.slice(SITE.length), PUBLIC)), u)
})

test('loyers et durées de chaque page : ceux du moteur, dans l’ordre', async () => {
  for (const t of PAGES.values()) {
    const i = +t.match(/data-i="(\d+)"/)[1], nom = t.match(/<h1[^>]*>([^<]*)/)[1]; assert.equal(R.lieux.communes[R.lieux.commune[i]].nom, nom); assert.ok(R.lieux.locataires[i] >= 10)
    const L = [...t.matchAll(/<li>[^<]*<br>(\d+)\u00a0m² <b>([^<]*)<\/b> de ([^<]*?) <br>à\u00a0([^<]*)<\/li>/g)]; assert.deepEqual(L.map(l => +l[1]), TAILLES.map(([s]) => s))
    for (const [, s, loyer, bas, haut] of L) { assert.equal(nombre(loyer), R.loyers(+s).mois[i]); assert.ok(nombre(bas) < nombre(loyer) && nombre(loyer) < nombre(haut)) }
    const P = [...t.matchAll(/value="([\d.]+),([\d.]+)" data-nom="([^"]*)" data-minutes="(\d+)"><span>[^<]*<\/span> <b>([^<]*)<\/b>/g)]; assert.equal(P.length, POLES.length); assert.equal(new Set(P.map(p => p[3])).size, POLES.length)
    let avant = 0; for (const [, la, lo, , m, lu] of P) { assert.equal((await R.itineraire({ la: +la, lo: +lo }, HEURE, R.lieu(i))).minutes, +m); assert.equal(minutes(lu), +m); assert.ok(avant <= +m); avant = +m }
  }
})

test('une autre gare n’est citée que si son quartier, dans la même ville, gagne au moins dix minutes', () => {
  for (const v of V) for (const p of v.poles) if (p.mieux) { assert.ok(p.minutes - p.mieux.minutes >= 10, v.commune); assert.notEqual(p.mieux.gare, v.repere.nom) }
  assert.ok(V.some(v => v.poles.some(p => p.mieux)))
})

test('chaque page a son titre, son aperçu, ses photos et leurs auteurs', () => {
  for (const s of ['<title>', 'name="description"', 'property="og:description"', 'rel="canonical"']) assert.equal(new Set([...PAGES.values()].map(t => t.split('\n').find(l => l.includes(s)))).size, PAGES.size, s)
  for (const t of PAGES.values()) {
    for (const [, u] of t.matchAll(/(?:src|content)="(?:https:\/\/akh041\.github\.io\/deux-trajets-un-loyer\/)?((?:photos|apercus|src)\/[^"]*)"/g)) assert.ok(existsSync(new URL(u, PUBLIC)), u)
    for (const [, u] of t.matchAll(/href="((?!https?:|\.\/)[^"#]+)/g)) assert.ok(existsSync(new URL(u, PUBLIC)), u)
    assert.equal(t.match(/<img /g).length, t.match(/class="credit"/g).length); assert.ok(!/undefined|NaN|null/.test(t))
  }
})

test('la situation : distance et direction depuis Notre-Dame', () => {
  assert.equal(situer('78646', 48.8014, 2.1301), 'Dans les Yvelines, à 17\u00a0km du centre de Paris, à l’ouest.'); assert.equal(situer('91326', 48.69, 2.36), 'Dans l’Essonne, à 18\u00a0km du centre de Paris, au sud.'); assert.equal(situer('93048', 48.8638, 2.4485), 'En Seine-Saint-Denis, à 7\u00a0km du centre de Paris, à l’est.')
})

test('le bouton ouvre le lieu de la page, avec des limites qui le gardent', () => {
  for (const v of V) for (const L of [[v.poles[0]], [v.poles[9]], [v.poles[0], v.poles[9]], [v.poles[9], v.poles[3]]]) {
    const E = lire(vers(L, v.i, v.loyers.map(l => l.loyer))), seul = L.length < 2; assert.equal(E.i, v.i); assert.equal(E.a.nom, L[0].nom); assert.equal(E.b?.nom, L[1]?.nom)
    assert.ok(E.budget >= v.loyers[seul ? 0 : 1].loyer); assert.ok(E.maxA >= L[0].minutes && (seul || E.maxB >= L[1].minutes))
  }
})

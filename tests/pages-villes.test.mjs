// Les pages des villes, relues comme un visiteur sans script les voit : chaque durée redemandée au moteur, chaque loyer à la grille, et rien d'oublié dans le plan du site.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { ACCUEIL } from '../outils/exemple.mjs'
import { A_PIED, DEPARTS, DOSSIER, HEURE, PART, PLAN, POLES, PUBLIC, TAILLES, VILLES, calculer, page, plan, poser, situer } from '../outils/pages-villes.mjs'
import { SITE } from '../outils/apercus.mjs'
import { CADRES, FONDS } from '../outils/fonds.mjs'
import { recherche } from '../outils/publie.mjs'
import { lire } from '../public/src/lien.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'
import { REPERES, gagne, vers } from '../public/src/page-ville.mjs'

const R = recherche(false), V = await calculer(R), fichiers = readdirSync(DOSSIER).filter(f => f.endsWith('.html')), PAGES = new Map(fichiers.map(f => [f, readFileSync(new URL(f, DOSSIER), 'utf8')]))
const minutes = t => { const [, h, m] = t.match(/^(?:(\d+)\s*h)?\s*(\d+)?/); return 60 * (h ?? 0) + +(m ?? 0) }, nombre = t => +t.replace(/\D/g, '')

test('les pages, l’accueil et le plan du site sont ceux que l’outil écrit aujourd’hui', () => {
  assert.equal(fichiers.length, VILLES.length); const E = V.map(v => page(v, V)); for (const t of PAGES.values()) assert.ok(E.includes(t), 'relancer : node outils/pages-villes.mjs')
  const accueil = readFileSync(ACCUEIL, 'utf8'), P = readFileSync(PLAN, 'utf8'); assert.equal(accueil, poser(accueil, V)); assert.equal(P, plan(V))
  for (const f of fichiers) { assert.ok(accueil.includes(`href="habiter/${f}"`)); assert.ok(P.includes(`<loc>${SITE}habiter/${f}</loc>`)) }
  for (const [, u] of P.matchAll(/<loc>([^<]*)<\/loc>/g)) assert.ok(u === SITE || existsSync(new URL(u.slice(SITE.length), PUBLIC)), u)
})

test('loyers et durées de chaque quartier : ceux du moteur, dans l’ordre', async () => {
  for (const t of PAGES.values()) {
    const nom = t.match(/<h1[^>]*>([^<]*)/)[1], Q = t.split('<div class="depuis ').slice(1), gares = [...t.matchAll(/name="gare" value="(\d)"( checked)?><i aria-hidden="true">\d<\/i><b>([^<]*)</g)], nomme = (lu, nom) => lu === nom || lu === `Gare de ${nom}` && R.lieux.communes.some(c => c.nom === nom); assert.ok(Q.length >= 1 && Q.length <= DEPARTS)
    assert.deepEqual(gares.map(g => [+g[1], !!g[2]]), Q.length > 1 ? Q.map((_, k) => [k, !k]) : [])
    const L = [...t.matchAll(/<li>[^<]*<br>(\d+)\u00a0m² <b>([^<]*)<\/b> de ([^<]*?) <br>à\u00a0([^<]*)<\/li>/g)]; assert.ok(L.length === 3 || L.length === 3 * Q.length); assert.deepEqual(L.map(l => +l[1]), L.map((_, k) => TAILLES[k % 3][0]))
    for (const [, s, loyer, bas, haut] of L) assert.ok(nombre(bas) < nombre(loyer) && nombre(loyer) < nombre(haut), s)
    for (const [k, q] of Q.entries()) {
      const i = +q.match(/data-i="(\d+)"/)[1], r = R.repere(R.lieu(i)); assert.equal(R.lieux.communes[R.lieux.commune[i]].nom.replace(/ Arrondissement$/, ''), nom); assert.ok(R.lieux.locataires[i] >= LOCATAIRES_MIN); assert.ok(r.minutes <= A_PIED); if (gares.length) assert.ok(nomme(gares[k][3], r.nom), r.nom)
      assert.ok(nomme(q.match(/à pied de la (?:station |(?=gare ))([^<]*?)\.[ <]/)[1].replace(/^gare/, 'Gare'), r.nom), r.nom); for (const [, s, loyer] of L.length > 3 ? L.slice(3 * k, 3 * k + 3) : L) assert.equal(nombre(loyer), R.loyers(+s).mois[i])
      const P = [...q.matchAll(/value="([\d.]+),([\d.]+)" data-nom="([^"]*)" data-minutes="(\d+)"><span>[^<]*<\/span> <b>([^<]*)<\/b>/g)]; assert.equal(P.length, POLES.length); assert.equal(new Set(P.map(p => p[3])).size, POLES.length)
      let avant = 0; for (const [, la, lo, , m, lu] of P) { assert.equal((await R.itineraire({ la: +la, lo: +lo }, HEURE, R.lieu(i))).minutes, +m); assert.equal(minutes(lu), +m); assert.ok(avant <= +m); avant = +m }
    }
  }
})

test('les quartiers comparés sur trois lieux de travail : les durées de leurs trajets, la plus courte mise en avant', () => {
  for (const [f, t] of PAGES) {
    const Q = t.split('<div class="depuis ').slice(1), G = [...t.matchAll(/<span class="temps">(.*?)<\/span><\/label>/g)].map(([, s]) => [...s.matchAll(/<span( class="mieux")?><b>([^<]*)<\/b> ([^<]*)<\/span>/g)]); assert.equal(G.length, Q.length, f)
    for (const [j, nom] of REPERES.entries()) {
      const T = Q.map(q => +q.match(new RegExp(`data-nom="${nom}" data-minutes="(\\d+)"`))[1]), m = Math.min(...T)
      for (const [k, g] of G.entries()) { assert.equal(g.length, 3); assert.equal(g[j][3], nom); assert.equal(minutes(g[j][2]), T[k]); assert.equal(!!g[j][1], T[k] === m && T.some(x => x > m), f) }
    }
  }
  assert.deepEqual([0, 1, 2].map(k => gagne([30, 25, 25], k)), [false, true, true]); assert.ok(!gagne([30, 30], 0) && !gagne([30], 0))
})

test('un départ par gare autour de laquelle on loue, la mieux reliée d’abord', () => {
  for (const v of V) {
    const n = new Map(); let total = 0; for (const [i, c] of R.lieux.commune.entries()) if (R.lieux.communes[c].code === v.code && R.lieux.locataires[i] >= LOCATAIRES_MIN) { const g = R.repere(R.lieu(i))?.nom; total += R.lieux.locataires[i]; n.set(g, (n.get(g) ?? 0) + R.lieux.locataires[i]) }
    const parts = v.departs.map(d => n.get(R.repere(R.lieu(d.i)).nom) / total), T = v.departs.map(d => d.poles.reduce((s, p) => s + p.minutes, 0)); assert.equal(new Set(v.departs.map(d => d.repere.nom)).size, parts.length); assert.ok((parts.every(p => p >= PART) || parts.length === DEPARTS && parts.every(p => p < PART)) && T.every((t, k) => !k || t >= T[k - 1]), v.commune)
  }
  assert.ok(V.find(v => v.commune === 'Maisons-Alfort').departs.some(d => d.repere.nom === 'Maisons-Alfort - Alfortville')) // bâtie de l’autre côté de la limite
})

test('un autre quartier n’est cité que s’il est montré et gagne au moins dix minutes', () => {
  for (const v of V) for (const d of v.departs) for (const p of d.poles) {
    const m = Math.min(...v.departs.map(x => x.poles.find(q => q.nom === p.nom).minutes)); assert.equal(!!p.mieux, p.minutes - m >= 10, v.commune)
    if (p.mieux) { assert.equal(p.mieux.minutes, m); assert.equal(v.departs.find(x => x.repere.nom === p.mieux.gare).poles.find(q => q.nom === p.nom).minutes, m) }
  }
  assert.ok(V.some(v => v.departs.some(d => d.poles.some(p => p.mieux))))
  for (const v of V) { const Q = page(v, V).split('<div class="depuis ').slice(1); for (const [k, d] of v.departs.entries()) { // quatre fois la même gare : dite une seule fois, avec son compte
    const n = new Map(); for (const { mieux } of d.poles) if (mieux) n.set(mieux.gare, (n.get(mieux.gare) ?? 0) + 1); const max = Math.max(0, ...n.values()), dit = Q[k].match(/10\u00a0min de moins pour (?:(\d+)\u00a0destinations sur 10|toutes ces destinations)\./)
    assert.equal(!!dit, max > 3, v.commune); if (dit) assert.equal(+(dit[1] ?? 10), max); assert.equal((Q[k].match(/(?:min|h|\d) depuis /g) ?? []).length, [...n.values()].reduce((a, b) => a + b, 0) - (dit ? max : 0), v.commune)
  } }
})

test('chaque page a son titre, son aperçu, ses photos et leurs auteurs', () => {
  for (const s of ['<title>', 'name="description"', 'property="og:description"', 'rel="canonical"']) assert.equal(new Set([...PAGES.values()].map(t => t.split('\n').find(l => l.includes(s)))).size, PAGES.size, s)
  for (const t of PAGES.values()) {
    for (const [, u] of t.matchAll(/(?:src|content)="(?:https:\/\/akh041\.github\.io\/deux-trajets-un-loyer\/)?((?:photos|apercus|src)\/[^"]*)"/g)) assert.ok(existsSync(new URL(u, PUBLIC)), u)
    for (const [, u] of t.matchAll(/href="((?!https?:|\.\/)[^"#]+)/g)) assert.ok(existsSync(new URL(u, PUBLIC)), u)
    assert.equal(t.match(/<img (?!src="fonds)/g).length, t.match(/class="credit"/g).length); assert.ok(t.includes("Fond de carte\u00a0: IGN")); assert.ok(!/undefined|NaN|null/.test(t))
  }
})

test('la situation : distance et direction depuis Notre-Dame', () => {
  assert.equal(situer('78646', 48.8014, 2.1301), 'Dans les Yvelines, à 17\u00a0km du centre de Paris, à l’ouest.'); assert.equal(situer('91326', 48.69, 2.36), 'Dans l’Essonne, à 18\u00a0km du centre de Paris, au sud.'); assert.equal(situer('93048', 48.8638, 2.4485), 'En Seine-Saint-Denis, à 7\u00a0km du centre de Paris, à l’est.'); assert.equal(situer('75110', 48.8762, 2.36), 'À Paris, à 3\u00a0km de Notre-Dame, au nord.')
})

test('le bouton ouvre le lieu de la page, avec des limites qui le gardent', () => {
  for (const v of V) for (const { i, poles: p } of v.departs) for (const L of [[p[0]], [p[9]], [p[0], p[9]], [p[9], p[3]]]) {
    const E = lire(vers(L, i, v.loyers.map(l => l.loyer))), seul = L.length < 2; assert.equal(E.i, i); assert.equal(E.a.nom, L[0].nom); assert.equal(E.b?.nom, L[1]?.nom)
    assert.ok(E.budget >= v.loyers[seul ? 0 : 1].loyer); assert.ok(E.maxA >= L[0].minutes && (seul || E.maxB >= L[1].minutes))
  }
})

test('la petite carte : un carré par endroit où l’on loue, chaque gare à sa place, le nord en haut', () => {
  for (const v of V) {
    const n = [...R.lieux.commune.keys()].filter(i => R.lieux.communes[R.lieux.commune[i]].code === v.code && R.lieux.locataires[i] >= LOCATAIRES_MIN), { l, h, cote, carres, points } = v.dessin, C = carres.join('').match(/M[^h]*/g).map(m => m.slice(1).split(' ').map(Number)), px = (+cote + 1) / 200, loin = (g, k) => Math.hypot((g.lo - k.lo) * 73.2, (g.la - k.la) * 111.2) * 1000, serree = d => v.departs.some(x => x !== d && loin(x.point, d.point) * px < 46)
    assert.equal(C.length, n.length); assert.ok(l <= 520 && h <= 380 && [...C, ...points].every(([x, y]) => x >= 0 && y >= 0 && x <= l && y <= h), v.commune)
    for (const [a, p] of points.entries()) for (const [b, q] of points.entries()) if (a < b) { // mêmes écarts entre gares que sur le terrain, à 60 m près, sauf deux repères qui se cacheraient : écartés, d'un repère au plus
      const [g, k] = [v.departs[a].point, v.departs[b].point], vrai = loin(g, k), vu = Math.hypot(p[0] - q[0], p[1] - q[1]) / px; assert.ok(Math.abs(vrai - vu) < (serree(v.departs[a]) || serree(v.departs[b]) ? 44 / px : 60), `${v.commune} ${vrai} ${vu}`); assert.ok(vu * px > 42, v.commune); if (Math.abs(g.la - k.la) > .01) assert.equal(g.la > k.la, p[1] < q[1])
    }
  }
})

test('le fond de chaque carte est dessiné pour son cadre, et reste léger', () => {
  const C = JSON.parse(readFileSync(CADRES, 'utf8')), images = readdirSync(FONDS); assert.deepEqual(images.sort(), V.map(v => `${v.code}.webp`).sort())
  for (const v of V) { const { x, y, z } = v.dessin.cadre; assert.deepEqual(C[v.code], [x, y, z], `${v.commune} : relancer outils/fonds.mjs`); const b = readFileSync(new URL(`${v.code}.webp`, FONDS)); assert.ok(b.length > 15000 && b.length < 110000, `${v.commune} ${b.length}`) }
})

test('à Paris, chaque loyer de l’arrondissement, avec une station où il est bien celui de la plupart des locataires', () => {
  const mois = R.loyers(45).mois, { lieux } = R
  for (const v of V) {
    const I = [...lieux.commune.keys()].filter(i => lieux.communes[lieux.commune[i]].code === v.code && lieux.locataires[i] >= LOCATAIRES_MIN), vrais = [...new Set(I.map(i => mois[i]))].sort((a, b) => b - a); if (!v.code.startsWith('75')) { assert.equal(vrais.length, 1, v.commune); continue }
    assert.ok(vrais.length > 1); assert.deepEqual(v.zones.map(z => z.loyer), vrais)
    for (const { loyer, gare } of v.zones) { const n = new Map(); for (const i of I) { const g = R.repere(R.lieu(i)); if (g?.nom === gare && g.minutes <= A_PIED) n.set(mois[i], (n.get(mois[i]) ?? 0) + lieux.locataires[i]) } assert.equal(Math.max(...n.values()), n.get(loyer), gare) }
    const t = PAGES.get(`${v.commune.toLowerCase().replace(' ', '-')}.html`).match(/<p class="zones">.*/)[0]; for (const { loyer, gare } of v.zones) assert.ok(t.replace(/\D/g, '').includes(String(loyer)) && t.includes(gare))
  }
})

test('chaque durée dit d’où elle part, et ce que l’on gagne plus près de la même station', async () => {
  const { lieux } = R, defense = POLES.find(q => q.nom === 'La Défense'), T = await R.trajets(defense, HEURE); let n = 0
  for (const v of V) for (const d of v.departs) {
    assert.equal(d.repere.minutes, R.repere(R.lieu(d.i)).minutes); if (!d.pres) continue
    n++; assert.ok(d.pres.pied < d.repere.minutes && d.pres.gain >= 5); assert.equal(lieux.commune[d.pres.i], lieux.commune[d.i]); assert.equal(R.repere(R.lieu(d.pres.i)).nom, R.repere(R.lieu(d.i)).nom)
    if (d.pres.nom === defense.nom) { assert.equal(d.pres.minutes, T[d.pres.i]); assert.equal(d.pres.gain, T[d.i] - T[d.pres.i]) }
  }
  assert.ok(n > 10); const { pres } = V.find(v => v.commune === 'Meudon').departs.find(d => d.repere.nom === 'Meudon-sur-Seine'); assert.deepEqual([pres.nom, pres.minutes], ['La Défense', 25])
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { bornes, gain, graduations, moyenne, placer } from '../public/src/graphique.mjs'
import { ecrire, lire } from '../public/src/lien.mjs'

test('le trajet moyen compte chaque aller et retour de la semaine', () => {
  assert.equal(moyenne({ a: 20, b: 40 }, { a: 5, b: 5 }, false), 30)
  assert.equal(moyenne({ a: 20, b: 40 }, { a: 4, b: 1 }, false), 24)
  assert.equal(moyenne({ a: 20 }, { a: 5, b: 5 }, true), 20)
})

test('le gain va du moins cher au plus près, et se tait quand il n’y en a pas', () => {
  const P = [{ loyer: 1200, x: 30 }, { loyer: 980, x: 54.6 }, { loyer: 980, x: 58 }, { loyer: 1440, x: 24.5 }], g = gain(P)
  assert.deepEqual([g.moins, g.pres, g.euros, g.minutes], [P[1], P[3], 460, 30])
  assert.equal(gain([P[0]]), null)
  assert.equal(gain([{ loyer: 900, x: 20 }, { loyer: 1000, x: 30 }]), null, 'le moins cher est aussi le plus près')
  assert.equal(gain([{ loyer: 900, x: 20.3 }, { loyer: 1000, x: 20.1 }]), null, 'même durée une fois arrondie')
})

test('les bornes contiennent tous les points, et le logement actuel s’il ne les tasse pas', () => {
  const P = [{ x: 25, loyer: 1000 }, { x: 55, loyer: 1500 }], dans = (b, p) => p.x >= b.x0 && p.x <= b.x1 && p.loyer >= b.y0 && p.loyer <= b.y1
  const pres = { x: 60, loyer: 1100 }, loin = { x: 140, loyer: 1100 }
  for (const ici of [null, pres, loin]) assert.ok(P.every(p => dans(bornes(P, ici), p)))
  assert.ok(bornes(P, pres).ici && dans(bornes(P, pres), pres))
  assert.equal(bornes(P, loin).ici, false); assert.equal(bornes(P, null).ici, false)
  const un = bornes([P[0]]); assert.ok(un.x1 > un.x0 && un.y1 > un.y0, 'un seul point garde une étendue')
})

test('les graduations sont rondes et assez écartées', () => {
  assert.deepEqual(graduations(940, 1530, 300, 38, [50, 100, 200]), [1000, 1100, 1200, 1300, 1400, 1500])
  assert.deepEqual(graduations(22, 62, 300, 70, [5, 10, 15]), [30, 40, 50, 60])
})

test('aucune étiquette n’en couvre une autre, ne sort du cadre ni ne cache un point', () => {
  let g = 7; const alea = () => (g = g * 48271 % 2147483647) / 2147483647, cadre = [60, 0, 400, 300]
  for (let tour = 0; tour < 50; tour++) {
    const points = Array.from({ length: 40 }, () => ({ x: 60 + 340 * alea(), y: 300 * alea(), r: 7 })), L = points.map((p, i) => ({ x: p.x, y: p.y, tenu: i < 3, tailles: [[120, 40], [80, 20]] }))
    const R = placer(L, points, cadre), B = R.map(r => r?.boite)
    B.forEach((b, i) => {
      if (!b) return
      assert.ok(b[0] >= 60 && b[1] >= 0 && b[2] <= 400 && b[3] <= 300, 'dans le cadre')
      B.slice(i + 1).forEach(c => assert.ok(!c || b[2] <= c[0] || c[2] <= b[0] || b[3] <= c[1] || c[3] <= b[1], 'deux étiquettes se couvrent'))
      if (i >= 3) points.forEach((p, k) => assert.ok(k === i || p.x <= b[0] || p.x >= b[2] || p.y <= b[1] || p.y >= b[3], 'un point est caché'))
    })
  }
})

test('le lien garde l’écran du graphique', () => {
  const E = lire('a=48.8918,2.2379,La Défense&b=48.8243,2.2733,Mairie&e=graphique')
  assert.equal(E.ecran, 'graphique'); assert.equal(lire(String(ecrire(E)).replace(/^#/, '')).ecran, 'graphique')
})

// Le calage des loyers sur les annonces collées : prudent, insensible à une valeur folle, et le même loyer partout.
import test from 'node:test'
import assert from 'node:assert/strict'
import { AJUSTEMENT, ERREUR, caler, lireAjustement, residu } from '../public/src/calage.mjs'
import { quantile } from '../public/src/compromis.mjs'
import { recherche } from '../outils/publie.mjs'

const v = .1 ** 2, L = (n, d, ville = k => k) => Array.from({ length: n }, (_, k) => ({ d: Math.log(1 + d), v, ville: ville(k) }))
const R = recherche(false)

test('moins de trois annonces : rien ; ensuite une part de l’écart, qui grandit avec leur nombre', () => {
  assert.equal(caler(L(2, .1)), null)
  const P = [3, 5, 8, 12].map(n => caler(L(n, .1)))
  for (const { ecart, ajustement } of P) { assert.equal(ecart, 10); assert.ok(ajustement > 0 && ajustement < 10) }
  P.reduce((x, y) => { assert.ok(y.ajustement >= x.ajustement); return y })
  assert.ok(P[0].ajustement < P[3].ajustement)
  assert.ok(caler(L(12, -.1)).ajustement < 0)
  assert.equal(caler(L(5, .02)).ajustement, 0, 'un écart minime ne propose rien')
})
test('des annonces d’une seule commune pèsent moins que celles de plusieurs', () => {
  assert.ok(caler(L(8, .15, () => 'x')).ajustement < caler(L(8, .15)).ajustement)
})
test('une valeur folle est mise à part ; trois annonces folles ne calent rien ; l’ajustement reste borné', () => {
  const avec = caler([...L(5, .08), { d: Math.log(3), v, ville: 'z' }]), sans = caler(L(5, .08))
  assert.equal(avec.exclues, 1); assert.equal(avec.nombre, 5); assert.equal(avec.ajustement, sans.ajustement)
  assert.equal(caler(L(3, 2)), null)
  for (let d = -.6; d < 1; d += .02) for (const n of [3, 12]) assert.ok(Math.abs(caler(L(n, d))?.ajustement ?? 0) <= AJUSTEMENT.max)
})
test('simulé sur nos loyers : plus près du vrai niveau, et peu de tort quand il était déjà juste', () => {
  let g = 7; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const normal = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea()), { detail } = R.loyers(45), C = [...new Set(R.louables.map(i => R.lieux.commune[i]))]
  const essai = (niveau, n) => { let sans = 0, avec = 0; for (let t = 0; t < 600; t++) { const vrai = niveau * normal(), A = Array.from({ length: n }, (_, k) => { const D = detail[C[Math.floor(alea() * C.length)]]; return { ...residu(quantile(D.loi, Math.max(1e-6, alea())) * Math.exp(vrai + ERREUR.ville * normal()), [D]), ville: k } }); sans += Math.abs(vrai); avec += Math.abs(vrai - Math.log(1 + (caler(A)?.ajustement ?? 0) / 100)) } return [sans / 600, avec / 600] }
  for (const n of [3, 8]) { const [sans, avec] = essai(ERREUR.niveau, n), [, tort] = essai(0, n); assert.ok(avec < .85 * sans, `${n} : ${avec} contre ${sans}`); assert.ok(tort < .03, `${n} : ${tort}`) }
})
test('l’ajustement multiplie loyer et fourchette ; l’écart mesuré n’en dépend pas', () => {
  const nu = R.loyers(45, 'vide'), haut = R.loyers(45, 'vide', 1.06)
  for (const c of [0, 200, 900]) {
    const x = nu.detail[c], y = haut.detail[c]
    assert.ok(Math.abs(y.mois / x.mois - 1.06) < 1e-9 && Math.abs(quantile(y.loi, .9) / quantile(x.loi, .9) - 1.06) < 1e-6)
    const a = residu(1000, [x]), b = residu(1000, [y], 1.06); assert.ok(Math.abs(a.d - b.d) < 1e-9 && Math.abs(a.v - b.v) < 1e-9)
  }
  const cas = { A: new Uint16Array(R.lieux.commune.length).fill(30), B: new Uint16Array(R.lieux.commune.length).fill(30), limites: { budget: Infinity, maxA: Infinity, maxB: Infinity }, location: 'vide', ajustement: 1.06 }
  assert.equal(R.aSurface(cas, 60).detail[5].mois, R.loyers(60, 'vide', 1.06).detail[5].mois, 'une annonce d’une autre surface garde l’ajustement')
})
test('dans le lien : un pourcentage entier, borné ; le reste est refusé', () => {
  assert.deepEqual([null, '0', '6', '-12', '25'].map(lireAjustement), [0, 0, 6, -12, 25])
  for (const t of ['', '26', '-90', '1e1', '4.5', 'x', '--3']) assert.equal(lireAjustement(t), null)
})

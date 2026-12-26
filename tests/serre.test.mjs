// Les fichiers serrés rendent exactement ce qu'on leur confie.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lieux as charger, periode } from '../outils/publie.mjs'
import { tampon } from '../outils/periode.mjs'
import { Codeur, Decodeur, NATUREL } from '../public/src/codeur.mjs'
import { desserrer, modeleAcces, modeleReseau, serrer } from '../public/src/serre.mjs'

let graine = 20270112
const hasard = n => { graine = Math.imul(graine ^ graine >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (graine >>> 0) % n }

test('codeur : bits, arbres et entiers au hasard, y compris de longues suites prévisibles', () => {
  for (const rare of [2, 50, 5000]) {
    const V = Array.from({ length: 30000 }, () => hasard(rare) ? [0, 0, 0] : [1, hasard(128), hasard(2) ? hasard(1000) - 500 : hasard(1 << 29) - (1 << 28)])
    const passer = C => { const a = C.place(1), b = C.place(128), c = C.place(NATUREL); return V.map(v => [C.bit(a, v[0]), C.arbre(b, 7, v[1]), C.relatif(c, v[2])]) }, C = new Codeur()
    passer(C); const V0 = V.map(v => v.slice()), octets = C.finir(); V.forEach(v => v.fill(0))
    assert.deepEqual(passer(new Decodeur(octets)), V0)
    if (rare === 5000) assert.ok(octets.length < 500, `${octets.length} octets`)
  }
})

test('réseau et tables de marche : relus à l’identique, même quand des valeurs s’écartent des prévisions', () => {
  const lieux = charger(), { reseau: g } = periode(lieux), L = lieux.L
  // réseau d'essai : arrêts réels, lignes, horaires et correspondances tirés au hasard
  const S = 400, P = 60, la = g.la.slice(0, S), lo = g.lo.slice(0, S), pn = Uint8Array.from({ length: P }, () => 2 + hasard(20)), pt = Uint16Array.from({ length: P }, () => 1 + hasard(9)), somme = v => v.reduce((a, b) => a + b, 0)
  const tp = [], ql = [], ts = []; let profils = 0
  for (let p = 0; p < P; p++) { const d = profils; let t = hasard(30000); for (let c = 0; c < pt[p]; c++) { ts.push(t += hasard(4000)); if (c && hasard(2)) tp.push(d + hasard(profils - d)); else { tp.push(profils++); ql.push(pn[p] - 1) } } }
  const X = new Map(); for (let k = 0; k < 900; k++) { const a = hasard(S), b = hasard(S); if (a !== b) X.set(a * 65536 + b, hasard(3000)) }
  const paires = [...X].sort((x, y) => x[0] - y[0]), T = (type, n, f) => type.from({ length: n }, f)
  const s = {
    la, lo, pr: T(Uint16Array, P, (_, i) => i >> 1), pn, pt, ps: T(Uint16Array, somme(pn), () => hasard(S)), pf: T(Uint8Array, somme(pn), () => hasard(4)), ts: Int32Array.from(ts), tp: Uint16Array.from(tp), ql: Uint8Array.from(ql),
    qr: T(Uint16Array, somme(ql), () => hasard(3) ? 60 * hasard(9) : hasard(5000)), qd: T(Uint16Array, somme(ql), () => hasard(3) ? 0 : hasard(400)), xf: Uint16Array.from(paires, x => x[0] >> 16), xt: Uint16Array.from(paires, x => x[0] & 65535), xm: Uint16Array.from(paires, x => x[1])
  }
  const noms = g.meta.noms.slice(0, S), r = desserrer(tampon(serrer({ date: 'x', noms: noms.slice() }, s, modeleReseau)), modeleReseau)
  assert.deepEqual(r.s, s); assert.deepEqual(r.meta.noms, noms); assert.equal(r.meta.date, 'x')

  const nombre = T(Uint8Array, L, (_, i) => lieux.locataires[i] >= 10 && !hasard(40) ? hasard(30) : 0), arret = Uint16Array.from([...nombre].flatMap(n => [...new Set(Array.from({ length: n }, () => hasard(S)))].concat(Array.from({ length: n }, (_, k) => S + k)).slice(0, n).sort((a, b) => a - b)))
  const a = { nombre, arret, marche: T(Uint8Array, arret.length, () => hasard(181)) }, modele = modeleAcces(lieux, g)
  assert.deepEqual(desserrer(tampon(serrer({ min: 10 }, a, modele)), modele).s, a)
})

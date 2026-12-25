// Compare notre « arriver avant 9h » à la référence OTP. usage : node comparer.mjs paires.csv reference.csv [marge_s]
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { lire, retourner, acces, dureeMarche } from '../src/reseau.mjs'
import { Raptor, departAuPlusTard } from '../src/raptor.mjs'
const [fp, fr, marge] = process.argv.slice(2), LIMITE = 9 * 3600
const b = gunzipSync(readFileSync(new URL('../public/donnees/reseau.bin.gz', import.meta.url)))
const g = lire(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), inv = new Raptor(retourner(g), marge === undefined ? undefined : +marge)
const ref = new Map(readFileSync(fr, 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(',')).map(c => [c[0], c]))
const E = []; let sans = 0
for (const l of readFileSync(fp, 'utf8').trim().split(/\r?\n/).slice(1)) {
  const [id, ola, olo, dla, dlo, km] = l.split(',').map((x, i) => i ? +x : x), r = ref.get(id)
  if (!r) continue
  const d = departAuPlusTard(inv, acces(g, dla, dlo), LIMITE)
  let mieux = km * 1000 < 3000 ? LIMITE - dureeMarche(km * 1000) : -1e9
  for (const [s, w] of acces(g, ola, olo)) mieux = Math.max(mieux, d[s] - w)
  if (!r[3] || mieux < 0) { sans++; console.log('sans trajet', id, km, 'nous', mieux < 0 ? '-' : (LIMITE - mieux) / 60, 'otp', r[3]); continue }
  const nous = (LIMITE - mieux) / 60; E.push({ id, km, nous: +nous.toFixed(1), otp: +r[3], ecart: +(nous - r[3]).toFixed(1), chg: r[4], marche: r[5], lignes: r[6] })
}
const q = (v, p) => [...v].sort((a, b) => a - b)[Math.floor(p * (v.length - 1))], abs = E.map(e => Math.abs(e.ecart)), brut = E.map(e => e.ecart)
console.log({ n: E.length, sans, absMediane: q(abs, .5), absP90: q(abs, .9), biaisMedian: q(brut, .5), p10: q(brut, .1), p90: q(brut, .9), max: Math.max(...abs) })
console.table(E.sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart)).slice(0, 20))

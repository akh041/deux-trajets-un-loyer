// L'adaptation du loyer à la surface, comparée au troisième indicateur de l'ANIL et au profil d'OLAP à Paris (qui a servi à fixer la pente sous 37 m²).
// usage : node verifier-loyers.mjs pred-app-mef-dhup.csv   (indicateur ANIL « tous appartements », donné pour 52 m²)
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { lireLieux } from '../public/src/lieux.mjs'
import { loyer } from '../public/src/compromis.mjs'

const b = gunzipSync(readFileSync(new URL('../public/donnees/lieux.bin.gz', import.meta.url))), L = lireLieux(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
const tous = new Map(readFileSync(process.argv[2], 'latin1').split('\n').slice(1).map(l => l.replaceAll('"', '').split(';')).map(c => [c[1], +c[6]?.replace(',', '.')]))
const q = (v, p) => [...v].sort((x, y) => x - y)[Math.floor(p * (v.length - 1))], pct = v => (100 * v).toFixed(1) + ' %'
const uniques = [...new Map(L.communes.map(c => [c.code, c])).values()] // dans Paris, l'écart entre zones est retiré (facteur)
const ecarts = f => { const e = uniques.map(c => f(c) / c.facteur / tous.get(c.code) - 1), a = e.map(Math.abs); return `écart absolu médian ${pct(q(a, .5))}, p90 ${pct(q(a, .9))}, max ${pct(q(a, 1))}, biais médian ${pct(q(e, .5))}` }
console.log(`52 m², ${uniques.length} communes, adapté   :`, ecarts(c => loyer(c, 52).m2))
console.log('                      sans adapter (37 m²) :', ecarts(c => c.petit.m2))
// Paris : loyer moyen au m² par nombre de pièces, tous baux, hors charges (OLAP, résultats 2025, zone L7501) ; seul le profil se compare, pas le niveau.
const olap = [[25, 30.4], [43, 26.7], [64, 25.1], [101, 24.8]], poids = new Float64Array(L.communes.length)
L.commune.forEach((c, i) => { poids[c] += L.locataires[i] })
const paris = s => { let n = 0, d = 0; L.communes.forEach((c, i) => { if (c.code.startsWith('75')) { n += poids[i] * loyer(c, s).m2; d += poids[i] } }); return n / d }
for (const [s, v] of olap) console.log(`Paris, ${s} m² : ${(paris(s) / paris(43)).toFixed(3)} fois le loyer au m² d'un 43 m² ; OLAP ${(v / 26.7).toFixed(3)}`)

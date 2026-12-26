// Le matin (« arriver avant »), ou le soir (« partir à ») avec PERIODE=soir dans l'environnement : mêmes calculs, dossiers séparés.
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

export const SOIR = process.env.PERIODE === 'soir'
export const ici = f => fileURLToPath(new URL('../' + f, import.meta.url))
export const construit = (f = '') => ici('construit/' + (SOIR ? 'soir/' : '') + f)
export const donnees = f => ici('public/donnees/' + (SOIR ? 'soir/' : '') + f)
export const tampon = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)
export const ouvrir = f => tampon(f.endsWith('.gz') ? gunzipSync(readFileSync(f)) : readFileSync(f))

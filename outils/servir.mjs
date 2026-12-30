// Sert public/ sur 127.0.0.1, comme GitHub Pages (les .gz sont livrés tels quels) : node outils/servir.mjs [port]
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ecrire, version } from './version.mjs'

const racine = fileURLToPath(new URL('../public/', import.meta.url)), port = +(process.argv[2] ?? 8123)
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.gz': 'application/gzip', '.webp': 'image/webp', '.png': 'image/png', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }
let groupes // rues et photos, lues une seule fois
createServer(async (q, r) => {
  try {
    const chemin = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = join(racine, chemin.endsWith('\\') || chemin.endsWith('/') ? chemin + 'index.html' : chemin)
    if (!f.startsWith(racine)) throw 0
    let corps = await readFile(f); if (f.endsWith('service.js')) { const v = await version(undefined, groupes); groupes = v.groupes; corps = ecrire(String(corps), v) }
    const type = TYPES[extname(f)] ?? 'application/octet-stream', serrer = !['.gz', '.webp', '.jpg', '.woff2'].includes(extname(f))
    r.writeHead(200, { 'content-type': type, ...(serrer && { 'content-encoding': 'gzip' }) }).end(serrer ? gzipSync(corps) : corps)
  } catch { r.writeHead(404).end('absent') }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`))

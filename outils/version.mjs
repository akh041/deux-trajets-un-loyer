// Écrit dans service.js l'empreinte des fichiers publiés : node outils/version.mjs (à la publication seulement, le résultat ne va pas dans git).
import { createHash } from 'node:crypto'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

export const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url)), VIDE = 'const VERSION = null'
const hacher = (...corps) => { const h = createHash('sha256'); for (const c of corps) h.update(c); return h.digest('hex').slice(0, 16) }
const fichiers = async (dossier, garde = () => true) => (await readdir(PUBLIC + dossier, { withFileTypes: true, recursive: true })).filter(f => f.isFile()).map(f => `${f.parentPath}/${f.name}`.replaceAll('\\', '/').slice(PUBLIC.length)).filter(garde).sort()
/** L'empreinte d'un groupe de fichiers trop nombreux pour être cités un par un. */
const unique = async L => { const h = []; for (const f of L) h.push(f, hacher(await readFile(PUBLIC + f))); return hacher(...h) }

/** `noyau` : gardé dès la première visite ; `besoin` : gardé une fois demandé ; `groupes` : rues et photos, une empreinte pour toutes. */
export async function version(lire = f => readFile(PUBLIC + f), groupes = null) {
  const noyau = ['index.html', 'style.css', 'icone.svg', 'photos/credits.json', 'donnees/rues/index.json', 'methode.html', 'methode.css', 'credits.html', ...await fichiers('polices', f => f.endsWith('.woff2')), ...await fichiers('src'), ...await fichiers('donnees', f => /^donnees\/[^/]+\.(gz|serre|json)$/.test(f))]
  const besoin = [...await fichiers('donnees/soir'), ...await fichiers('externe', f => !f.endsWith('.txt'))]
  const empreintes = async L => Object.fromEntries(await Promise.all(L.map(async f => [f === 'index.html' ? '' : f, hacher(await lire(f))])))
  return { noyau: await empreintes(noyau), besoin: await empreintes(besoin), groupes: groupes ?? { rues: await unique(await fichiers('donnees/rues', f => f.endsWith('.gz'))), photos: await unique(await fichiers('photos', f => f.endsWith('.webp'))) } }
}
export function ecrire(source, v) {
  if (source.split(VIDE).length !== 2) throw new Error('service.js : ligne VERSION introuvable ou déjà remplie')
  return source.replace(VIDE, `const VERSION = ${JSON.stringify(v)}`)
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const v = await version(), f = PUBLIC + 'service.js'; await writeFile(f, ecrire(await readFile(f, 'utf8'), v))
  console.log(`${Object.keys(v.noyau).length} fichiers gardés d'avance, ${Object.keys(v.besoin).length} au besoin`)
}

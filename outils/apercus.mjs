// Écrit une page par commune en photo, lue par les messageries pour l'aperçu d'un lien : node outils/apercus.mjs. Son script mène aussitôt à la recherche, écrite après le #.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { liste } from './credits.mjs'
import { lieux } from './publie.mjs'
import { a_ } from '../public/src/mots.mjs'

export const SITE = 'https://akh041.github.io/deux-trajets-un-loyer/'
const DOSSIER = new URL('../public/lieux/', import.meta.url)
export const page = (code, nom) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Habiter ${a_(nom)}\u00a0?</title>
<meta name="robots" content="noindex">
<meta name="description" content="Le loyer à prévoir et le temps de trajet jusqu’au travail.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Deux trajets, un loyer">
<meta property="og:title" content="Habiter ${a_(nom)}\u00a0?">
<meta property="og:description" content="Le loyer à prévoir et le temps de trajet jusqu’au travail.">
<meta property="og:image" content="${SITE}apercus/${code}.jpg">
<meta property="og:image:width" content="800">
<meta property="og:image:height" content="420">
<meta property="og:image:alt" content="${nom}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../icone.svg" type="image/svg+xml">
<script>location.replace('../' + location.hash)</script>
</head>
<body><p><a href="../">Où habiter, près de votre travail</a></p></body>
</html>
`
/** Code -> page, pour chaque commune en photo. */
export function pages() {
  const noms = new Map(lieux().communes.map(c => [c.code, c.nom.replace(/ Arrondissement$/, '')]))
  return new Map(Object.keys(liste()).map(code => [code, page(code, noms.get(code))]))
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const P = pages(); mkdirSync(DOSSIER, { recursive: true })
  for (const f of readdirSync(DOSSIER)) if (/^\d{5}\.html$/.test(f) && !P.has(f.slice(0, 5))) rmSync(new URL(f, DOSSIER))
  for (const [code, t] of P) writeFileSync(new URL(`${code}.html`, DOSSIER), t)
  console.log(P.size, 'pages d’aperçu')
}

// Écrit la page des crédits d'après la liste des photos : node outils/credits.mjs [liste.json, à publier d'abord]
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { lieux } from './publie.mjs'

const PUBLIC = new URL('../public/', import.meta.url), LISTE = new URL('photos/credits.json', PUBLIC), PAGE = new URL('credits.html', PUBLIC)
const net = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const lien = (u, t) => `<a href="${net(u)}">${net(t)}</a>`

/** La page complète ; `credits` : code de commune -> { titre, auteur, licence, lien, page, autres }, `autres` : ses photos suivantes. */
export function page(credits) {
  const noms = new Map(lieux().communes.map(c => [c.code, c.nom.replace(/ Arrondissement$/, '')]))
  const L = Object.entries(credits).flatMap(([code, c]) => [c, ...c.autres ?? []].map((f, k) => ({ ...f, code: k ? `${code}-${k + 1}` : code, nom: noms.get(code) + (k ? `, ${k + 1}` : '') }))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true }))
  const fiche = ({ code, nom, titre, auteur, licence, lien: texte, page }) => `<li><img src="photos/${code}-m.webp" width="600" height="400" alt="" loading="lazy" decoding="async">
<div><h2>${net(nom)}</h2><p>${lien(page, titre)}</p><p>${net(auteur)}, ${licence === 'Public domain' ? 'domaine public' : texte ? lien(texte, licence) : net(licence)}</p></div></li>`
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Crédits photo · Deux trajets, un loyer</title>
<meta name="description" content="L’auteur, la licence et la page d’origine de chaque photo du site.">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="icone.svg" type="image/svg+xml">
<link rel="preload" href="polices/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="polices/schibsted.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="methode.css">
</head>
<body>
<main>
<a class="marque" href="./">Deux trajets, un loyer</a>
<h1>Crédits photo</h1>
<p class="chapo">Toutes les photos viennent de Wikimedia Commons, où leurs auteurs les partagent. Merci à eux.</p>
<p>Nous les avons recadrées et réduites. Les images d’aperçu des liens envoyés en sont tirées, avec le nom de la commune par-dessus. Chacune garde sa licence d’origine.</p>
<ul class="photos">
${L.map(fiche).join('\n')}
</ul>
</main>
</body>
</html>
`
}
const net5 = ({ titre, ou, auteur, licence, lien, page, grand }) => ({ titre, ou, auteur, licence, lien, page, grand }) // `ou` : le lieu précis, pour un arrondissement ; `grand` : largeur du fichier <code>-g.webp des grands écrans, s'il existe
export const liste = () => JSON.parse(readFileSync(LISTE, 'utf8'))
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2]) writeFileSync(LISTE, JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(readFileSync(process.argv[2], 'utf8'))).map(([k, c]) => [k, { ...net5(c), autres: c.autres?.map(net5) }])), null, 0).replace(/("\d{5}":\{)/g, '\n$1') + '\n')
  writeFileSync(PAGE, page(liste())); console.log(Object.keys(liste()).length, 'photos créditées')
}

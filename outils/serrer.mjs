// Compresse construit/reseau.bin (outils/reseau.py) en public/donnees/reseau.serre, sans perte. PERIODE=soir pour le retour. usage : node serrer.mjs
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { construit, donnees, ouvrir, tampon } from './periode.mjs'
import { sections } from '../public/src/reseau.mjs'
import { desserrer, modeleReseau, serrer } from '../public/src/serre.mjs'

/** Écrit un fichier serré, après l'avoir relu pour vérifier qu'il rend exactement les mêmes tableaux ; renvoie sa taille. */
export function ecrire(fichier, meta, s, modele) {
  const b = serrer(meta, s, modele), lu = desserrer(tampon(b), modele)
  if (JSON.stringify(meta.noms) !== JSON.stringify(lu.meta.noms)) throw new Error('noms altérés : ' + fichier)
  for (const k in s) if (Buffer.compare(Buffer.from(s[k].buffer, s[k].byteOffset, s[k].byteLength), Buffer.from(lu.s[k].buffer))) throw new Error(`${k} altéré : ${fichier}`)
  writeFileSync(fichier, b)
  return b.length
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { meta: { secs, ...meta }, s } = sections(ouvrir(construit('reseau.bin')))
  console.log(donnees('reseau.serre'), ecrire(donnees('reseau.serre'), meta, s, modeleReseau), 'octets')
}

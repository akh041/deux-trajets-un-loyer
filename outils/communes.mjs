// Commune de chaque gare, pour la dire à côté de son nom : node outils/communes.mjs (une minute, réseau requis). Le point de la gare est cherché dans le découpage officiel (geo.api.gouv.fr, Licence Ouverte) ; prendre la commune du carré habité le plus proche se trompait pour 80 gares sur 953.
// À relancer si des gares ouvrent : d'ici là, une gare absente de la table s'affiche sans commune.
import { writeFileSync } from 'node:fs'
import { ici } from './periode.mjs'
import { recherche } from './publie.mjs'

const gares = recherche(false).gares(), file = [...gares], lues = new Map()
await Promise.all([1, 2, 3, 4].map(async () => {
  for (let g; g = file.shift();) {
    const r = await fetch(`https://geo.api.gouv.fr/communes?lat=${g.la}&lon=${g.lo}&fields=nom&format=json`)
    if (!r.ok) throw new Error(`${g.nom} : ${r.status}`)
    lues.set(g, (await r.json())[0]?.nom)
  }
}))
const table = {}
for (const g of gares) if (lues.get(g)) (table[g.nom] ??= []).push([lues.get(g), +g.la.toFixed(2), +g.lo.toFixed(2)])
writeFileSync(ici('public/donnees/communes-gares.json'), JSON.stringify(table))
console.log(`${gares.length} gares, ${gares.filter(g => !lues.get(g)).length} sans commune`)

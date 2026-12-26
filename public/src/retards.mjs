// Jours rejoués : le retard de chaque train de l'horaire, minute par minute, pour de vrais jours de 2025 (outils/retards.py).
import { sections } from './reseau.mjs'

export const TOLERANCE = 5 // minutes : on est « à l'heure » jusque-là, le seuil des taux de ponctualité publiés pour les trains
export const INCONNU = 63 // minutes : aucun train comparable observé
export const OBSERVEE = 0, EMPRUNTEE = 1 // d'où viennent les retards d'une course ; 2 : aucune donnée

/**
 * `g` : le réseau lu par `lire`, dont ce fichier suit l'ordre. Renvoie { jours, sorte, nonVues, lignes, evenement, minutes } : `evenement[k]` place le passage k
 * dans g.arr et g.dep, `minutes[k * jours.length + j]` est son retard le jour j (minutes entières, arrondies en dessous), `sorte` va par course,
 * `nonVues` donne par ligne les noms des gares sans horaires observés, où les retards sont prolongés ou empruntés.
 */
export function lireRetards(ab, g) {
  const { meta, s } = sections(ab), J = meta.jours.length, minutes = Uint8Array.from(s.retard), evenement = new Int32Array(meta.passages)
  const lignes = new Set(meta.lignes); let k = 0, courses = 0
  for (let p = 0; p < g.P; p++) {
    const [nom, type] = g.meta.routes[g.ligne[p]]
    if (type !== 2 || !lignes.has(nom)) continue
    const N = g.n[p]
    for (let e = g.ev0[p]; e < g.ev0[p + 1]; e++, k++) {
      evenement[k] = e
      if ((e - g.ev0[p]) % N) for (let j = k * J; j < (k + 1) * J; j++) minutes[j] += minutes[j - J] // différence avec l'arrêt précédent
    }
    courses += g.nc[p]
  }
  if (meta.horaire !== g.meta.date || k !== meta.passages || courses !== meta.courses) throw new Error('retards calculés pour un autre horaire')
  return { jours: meta.jours, sorte: s.sorte, nonVues: meta.nonVues, lignes, evenement, minutes }
}

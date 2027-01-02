// Ce qui compte pour vous : quelques envies, facultatives, qui passent avant l'ordre choisi. Aucune note : un endroit a la chose à pied, ou ne l'a pas.
import { nature } from './atouts.mjs'
import { compte } from './quotidien.mjs'
import { parCommune } from './classement.mjs'
import { front, premieres } from './compromis.mjs'

const TABLES = 30, PRES = 10, ECOLE = 5 // cafés et restaurants à dix minutes ; minutes à pied ; une école est presque partout à dix minutes
const min = m => `${m}\u00a0min`, service = (nom, m, max) => m <= max && `${nom} à ${min(m)}`, lieu = o => o?.m <= PRES && `${nature(o.nom)[1]} à ${min(o.m)}`
/** `mot` : sur le bouton ; `dit` : dans une phrase ; `trouve(proches, voisins)` : ce qu'en dit la carte d'un endroit qui l'a, false sinon (voir alentours.mjs et quotidien.mjs). */
export const ENVIES = [
  { cle: 'cafes', signe: 'cafe', mot: 'Cafés et restos', dit: `au moins ${TABLES}\u00a0cafés et restos`, trouve: (p, v) => v.tables >= TABLES && `${compte(v.tables)} cafés et restos` },
  { cle: 'parc', signe: 'parc', mot: 'Grand parc', dit: 'grand parc', trouve: p => lieu(p.parc) },
  { cle: 'eau', signe: 'eau', mot: 'Bord de l’eau', dit: 'bord de l’eau', trouve: p => lieu(p.eau) },
  { cle: 'marche', signe: 'marche', mot: 'Marché', dit: 'marché', trouve: (p, v) => service('Marché', v.proches.marche, PRES) },
  { cle: 'ecole', signe: 'ecole', mot: 'École', dit: 'école', trouve: (p, v) => service('École', v.proches.ecole, ECOLE) }
]
/** « parc.eau » -> ['parc', 'eau'], toujours dans le même ordre ; ce qu'on ne connaît pas est ignoré. */
export const lireEnvies = t => { const L = (t ?? '').split('.'); return ENVIES.map(e => e.cle).filter(c => L.includes(c)) }
/** Celles des `envies` qu'un endroit satisfait : [{ cle, signe, texte }]. */
export const trouver = (envies, proches, voisins) => ENVIES.filter(e => envies.includes(e.cle)).flatMap(({ cle, signe, trouve }) => { const texte = trouve(proches ?? {}, voisins ?? { tables: 0, proches: {} }); return texte ? [{ cle, signe, texte }] : [] })

/**
 * Les lieux à proposer en plus : ceux que rien ne bat parmi les lieux qui ont autant d'envies qu'eux, ou davantage. Pour chaque commune, le meilleur dans chacun des ordres.
 * `L` : les lieux possibles { i, code, a, b, loyer, n }, `n` étant le nombre d'envies satisfaites. Rend leurs `i`.
 */
export function enPlus(L, seul, J) {
  const [a, b, l, n] = ['a', 'b', 'loyer', 'n'].map(c => L.map(p => p[c])), R = new Set(), code = p => L[p.i].code
  for (let k = n.reduce((m, x) => Math.max(m, x), 0); k > 0; k--) {
    const I = L.map((_, j) => j).filter(j => n[j] >= k)
    for (const F of seul ? premieres(a, b, l, n, I, j => L[j].code) : [front(a, b, l, n, I)]) for (const j of parCommune(F, code, seul, J)) R.add(L[F[j].i].i)
  }
  return [...R]
}

const liste = (L, mot) => L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} ${mot} ${L.at(-1)}`
/** Ce que dit la ligne au-dessus de la liste : [en gras, la suite]. `p` : le premier endroit, qui en a le plus. */
export function phrase(envies, p) {
  const a = p.envies.map(e => e.cle), dit = (E, mot) => liste(ENVIES.filter(e => E.includes(e.cle)).map(e => e.dit), mot)
  if (!a.length) return ['Aucun endroit', ` avec ${dit(envies, 'ou')} à pied.`]
  if (envies.length > 3) return [p.commune, ` d’abord, avec ${a.length < envies.length ? `${a.length} de vos` : 'vos'} ${envies.length}\u00a0envies à pied.`]
  return [p.commune, ` d’abord, avec ${dit(a, 'et')} à pied.${a.length < envies.length ? ` Aucun endroit n’a ${envies.length > 2 ? 'tout' : 'les deux'}.` : ''}`]
}

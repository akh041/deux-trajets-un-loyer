// Les services de tous les jours à pied d'un carré de 200 m, d'après OpenStreetMap. La table est faite par outils/quotidien.mjs.
import { sections } from './reseau.mjs'

export const LOIN = 15, TABLES = 10 // minutes de marche : jusqu'où l'on cherche un service, et jusqu'où l'on compte cafés et restaurants
export const SERVICES = [{ cle: 'pain', nom: 'Boulangerie' }, { cle: 'courses', nom: 'Supermarché ou supérette' }, { cle: 'ecole', nom: 'École' }, { cle: 'pharmacie', nom: 'Pharmacie' }, { cle: 'vert', nom: 'Parc ou jardin' }, { cle: 'marche', nom: 'Marché' }]

/** Table publiée -> fonction : carré -> { tables, proches: { pain: minutes, … } }, sans les services absents à 15 min ; null pour un carré inconnu. */
export function lireQuotidien(ab) {
  const { s } = sections(ab), rang = new Map(); let i = 0; s.ecart.forEach((d, k) => rang.set(i += d, k))
  return i => { const k = rang.get(i); return k === undefined ? null : { tables: s.tables[k], proches: Object.fromEntries(SERVICES.map(({ cle }) => [cle, s[cle][k]]).filter(([, m]) => m)) } }
}
/** Le nombre de cafés et de restaurants à dire : exact jusqu'à 19, puis la dizaine du dessous. */
export const compte = n => n < 20 ? n : Math.floor(n / 10) * 10
/** « Au moins 60 cafés et restaurants à 10 min à pied » : la carte en oublie, on n'annonce donc qu'un minimum, et rien sous 5. */
export const titre = n => n < 5 ? 'Autour, à pied' : `Au moins ${compte(n)} cafés et restaurants à ${TABLES}\u00a0min à pied`
/** Ce qu'on montre, du plus proche au plus loin : [{ nom, m }]. `autour` : ce que dit alentours.mjs (rivage, grand parc, marché nommé), qui remplace le parc ou le marché quelconque quand il est aussi près. */
export function reperes({ proches }, autour) {
  const P = { ...proches }, G = autour.map(o => ({ nom: o.nom.replace(/^(les |le |la |l’|un )/, '').replace(/^./u, c => c.toUpperCase()), m: o.m }))
  for (const o of G) if (/^Marché/.test(o.nom)) delete P.marche; else if (!/^Bords/.test(o.nom) && o.m <= P.vert + 2) delete P.vert
  return [...SERVICES.filter(s => P[s.cle]).map(s => ({ nom: s.nom, m: P[s.cle] })), ...G].sort((p, q) => p.m - q.m)
}

let table = null
/** La table, chargée une fois ; sans elle, on ne dit rien. */
export const quotidien = () => table ??= fetch(new URL('../donnees/quotidien.bin.gz', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() }).then(lireQuotidien).catch(e => { console.warn(e); table = null; return Object.assign(() => null, { absente: true }) })

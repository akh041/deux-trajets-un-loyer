// Les annonces suivies : lecture d'une saisie ou d'un lien, écriture dans le lien, noms affichés, doublons.
// Une annonce : { ici: { la, lo, nom }, prix, charges (comprises dans `prix` ; 0 : `prix` est hors charges), m2, pieces (4 : quatre ou plus), epoque (voir EPOQUES), type ('appartement' ou rien), location, nom, url, etat, avisA, avisB } ; tout sauf `ici` peut être null.
// Sans adresse, `ici` est { zone: { gares: [noms], commune: code ou null, pied }, nom } : à pied de toutes ces gares, et dans cette commune ; `pied`, s'il existe : la marche que dit l'annonce, { gare: { min } ou { m } }.

export const ANNONCES_MAX = 12, NOM_MAX = 60, URL_MAX = 1000
/** Location d'une annonce ; null : non précisée, donc celle de la recherche. */
export const LOCATION = { vide: 'vide', meuble: 'meublé' }
/** Époque de construction, au sens de l'encadrement des loyers ; null : inconnue. */
export const EPOQUES = { 1: 'avant 1946', 2: '1946 à 1970', 3: '1971 à 1990', 4: 'après 1990' }
/** États possibles ; null : à visiter. */
export const ETATS = { vue: 'Vue', ecartee: 'Écartée' }
/** Avis de A ou de B sur une annonce ; null : pas encore donné. */
export const AVIS = { oui: 'Oui', bof: 'Peut-être', non: 'Non' }
export const vierge = () => ({ ici: null, prix: null, charges: null, m2: null, pieces: null, epoque: null, type: null, location: null, nom: null, url: null, etat: null, avisA: null, avisB: null })
/** Ce que valent une minute et un m² pour chacun, en € par mois ; null : pas encore dit. */
export const sansValeurs = () => ({ a: { minute: null, m2: null }, b: { minute: null, m2: null } })

/** Loyer tapé à la main (« 1 050 », « 1050,50 € ») en euros par mois ; null si vide ou invraisemblable. */
export function lirePrix(t) { const v = /^[\d\s.,€]+$/.test(t) ? Math.round(parseFloat(t.replace(/[\s€]/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'))) : NaN; return v >= 100 && v <= 20000 ? v : null }
/** Surface tapée à la main (« 38 », « 38,5 m² ») en m² ; null si vide ou hors de 10 à 200. */
export function lireM2(t) { const v = /^\s*\d+([.,]\d+)?\s*(m²|m2)?\s*$/i.test(t) ? Math.round(parseFloat(t.replace(',', '.'))) : NaN; return v >= 10 && v <= 200 ? v : null }
/** Valeur tapée à la main (« 12 », « 2,50 € ») en € par mois, au dixième ; null si vide ou hors de 0 à 200. */
export function lireValeur(t) { const v = /^\s*\d+([.,]\d+)?\s*€?\s*$/.test(t) ? Math.round(10 * parseFloat(t.replace(',', '.'))) / 10 : NaN; return v <= 200 ? v : null }
export const lireNom = t => t.replace(/\s+/g, ' ').trim().slice(0, NOM_MAX).trim() || null
/** Adresse web de l'annonce, même entourée du texte qu'ajoute le partage d'une application ; null si ce n'en est pas une. Le lien vient parfois d'un inconnu : http et https seulement. */
export function lireUrl(t) {
  const brut = t.match(/https?:\/\/\S+/i)?.[0] ?? (/^\s*[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]\S*)?\s*$/i.test(t) ? `https://${t.trim()}` : null)
  if (!brut) return null
  try { const u = new URL(brut); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !u.username && !u.password && u.href.length <= URL_MAX ? u.href : null } catch { return null }
}
const parmi = choix => t => Object.hasOwn(choix, t) ? t : null
const CHAMPS = { prix: lirePrix, charges: t => /^\d{1,4}$/.test(t) ? +t : null, m2: lireM2, pieces: t => /^[1-4]$/.test(t) ? +t : null, epoque: t => /^[1-4]$/.test(t) ? +t : null, type: t => t === 'appartement' ? t : null, location: parmi(LOCATION), nom: lireNom, url: lireUrl, etat: parmi(ETATS), avisA: parmi(AVIS), avisB: parmi(AVIS) }

/**
 * Annonces d'un lien : chaque `ici` en ouvre une, les champs qui le suivent sont les siens. `lieu(texte)` lit une adresse.
 * { annonces, horsZone, coupees, perdus, tronque } : `tronque`, le texte des annonces est plus court que `n`, écrit avec elles : le lien a perdu sa fin ; `horsZone`, adresses illisibles ou hors d'Île-de-France ; `coupees`, annonces au-delà du maximum ; `perdus`, champs illisibles des annonces gardées.
 */
export function lireAnnonces(p, lieu) {
  const L = []
  for (const [c, t] of p) if (c === 'ici') L.push({ ...vierge(), ici: lieu(t), perdus: 0 }); else if (L.length && Object.hasOwn(CHAMPS, c) && t) { const v = CHAMPS[c](t); v === null ? L.at(-1).perdus++ : L.at(-1)[c] = v }
  const bonnes = L.filter(x => x.ici), gardees = bonnes.slice(0, ANNONCES_MAX)
  let reste = +p.get('n') || 0; for (const [c, t] of p) if (c === 'ici' || Object.hasOwn(CHAMPS, c)) reste -= t.length + 1
  return { tronque: reste > 0, annonces: gardees.map(({ perdus, ...x }) => x), horsZone: L.length - bonnes.length, coupees: bonnes.length - gardees.length, perdus: gardees.reduce((s, x) => s + x.perdus, 0) }
}
/** `n` : longueur de tout ce qui suit, pour reconnaître un lien coupé. */
export function ecrireAnnonces(p, L, lieu) {
  const T = L.flatMap(x => [['ici', lieu(x.ici)], ...Object.keys(CHAMPS).filter(c => x[c] || x[c] === 0).map(c => [c, String(x[c])])])
  if (T.length) p.set('n', T.reduce((s, [, t]) => s + t.length + 1, 0))
  for (const [c, t] of T) p.append(c, t)
}

/** Une annonce sans adresse, dans un lien : « zone,93048,Croix de Chavaux~5|Robespierre~300m,nom affiché », le temps ou la distance à pied n'étant là que si l'annonce les dit. */
export const ecrireZone = ({ zone: { gares, commune, pied = {} }, nom }) => ['zone', commune ?? '', gares.map(g => g + (pied[g] ? `~${pied[g].min ?? `${pied[g].m}m`}` : '')).join('|'), nom].join()
/** `ici` d'une annonce sans adresse, null si ce texte n'en est pas une. */
export function lireZone(t) {
  const [mot, commune, liste, ...nom] = t.split(','), pied = {}
  const gares = [...new Set((liste ?? '').split('|').map(g => { const [, n, v, m] = g.match(/^(.*?)(?:~(\d{1,4}(?:\.\d+)?)(m?))?$/), gare = n.trim(); if (gare && +v) pied[gare] = m ? { m: +v } : { min: +v }; return gare }).filter(Boolean))]
  if (mot !== 'zone' || commune && !/^\d{5}$/.test(commune) || !commune && !gares.length || gares.length > 8 || gares.some(g => g.length > 80)) return null
  return { zone: { gares, commune: commune || null, ...Object.keys(pied).length && { pied } }, nom: nom.join(',').slice(0, 120).trim() || nommerZone(gares, null) }
}
export const nommerZone = (gares, commune) => gares.length ? `Près de ${gares.join(' et ')}${commune ? `, ${commune}` : ''}` : commune ?? 'Adresse inconnue'

const PARAMETRES = [['va', 'a', 'minute'], ['sa', 'a', 'm2'], ['vb', 'b', 'minute'], ['sb', 'b', 'm2']]
/** Valeurs d'un lien : { valeurs, perdues }, `perdues` comptant les illisibles. */
export function lireValeurs(p) {
  const valeurs = sansValeurs(); let perdues = 0
  for (const [c, q, quoi] of PARAMETRES) if (p.get(c)) { valeurs[q][quoi] = lireValeur(p.get(c)); if (valeurs[q][quoi] === null) perdues++ }
  return { valeurs, perdues }
}
export function ecrireValeurs(p, V) { for (const [c, q, quoi] of PARAMETRES) if (V[q][quoi] !== null) p.set(c, V[q][quoi]) }

/** Nom affiché de chaque annonce (Map) : le sien, sinon le début de son adresse ; `detail(x)` puis un numéro séparent les homonymes. */
export function nommer(L, detail) {
  let noms = L.map(x => x.nom ?? x.ici.nom.split(',')[0])
  const double = (n, i) => noms.some((m, j) => j !== i && m === n)
  noms = noms.map((n, i) => double(n, i) ? `${n}, ${detail(L[i])}` : n)
  noms = noms.map((n, i) => double(n, i) ? `${n} (${noms.slice(0, i + 1).filter(m => m === n).length})` : n)
  return new Map(L.map((x, i) => [x, noms[i]]))
}
/** Première annonce de `avant` qui est peut-être la même que `x` : { de, par: 'lien' | 'adresse' | 'zone' } ; sans adresse, il faut aussi le même loyer ; `m2(x)` : surface retenue. */
export function doublon(x, avant, m2) {
  const lien = x.url && avant.find(y => y.url === x.url)
  if (lien) return { de: lien, par: 'lien' }
  const sans = !!x.ici.zone, de = avant.find(y => !!y.ici.zone === sans && (sans ? y.ici.nom === x.ici.nom && y.prix === x.prix : y.ici.la === x.ici.la && y.ici.lo === x.ici.lo) && m2(y) === m2(x))
  return de ? { de, par: sans ? 'zone' : 'adresse' } : null
}

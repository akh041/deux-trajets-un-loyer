// Le carnet : la dernière recherche modifiée ici, gardée dans ce navigateur sous la forme de son lien ; et la réunion de deux carnets.
import { ANNONCES_MAX, LOCATION } from './annonces.mjs'

const CLE = 'deux-trajets-un-loyer:carnet' // le stockage est partagé par tous les sites du même domaine
/** { lien, quand } ou null ; un navigateur qui refuse le stockage n'a simplement pas de carnet. */
export function lire(coffre) {
  try { const { lien, quand } = JSON.parse(coffre().getItem(CLE)); return typeof lien === 'string' && lien ? { lien, quand: +quand || null } : null } catch { return null }
}
/** Écrit { lien, quand }, ou efface si `carnet` est null ; false si le navigateur refuse. */
export function ecrire(coffre, carnet) {
  try { carnet ? coffre().setItem(CLE, JSON.stringify(carnet)) : coffre().removeItem(CLE); return true } catch { return false }
}
/** Deux liens disent-ils la même recherche ? L'ordre des annonces ne compte pas : en ouvrir une la met en tête. */
export function memeRecherche(x, y) {
  const forme = t => { const [reglages, ...L] = t.replace(/&n=\d+/, '').split(/(?:^|&)ici=/); return JSON.stringify([reglages, L.sort()]) } // un « & » écrit dans un nom est codé
  return forme(x) === forme(y)
}

const memeLieu = (x, y) => x.la === y.la && x.lo === y.lo
const COMPARES = ['prix', 'pieces', 'epoque', 'location', 'nom', 'url', 'etat', 'avisA', 'avisB']
/**
 * Ajoute à une recherche les annonces et les valeurs d'une autre ; chacune est { a, b, surface, location, annonces, valeurs }.
 * La même annonce : même lien web ; ou même adresse, même surface, sans lien web ni loyer qui diffère.
 * Une case vide se remplit ; une case qui diffère garde ce que dit `mienne`, et c'est dit. Si A et B sont échangés, leurs avis et leurs valeurs le sont aussi.
 * { annonces, valeurs, ajoutees, completees, enTrop, differences: [{ x, champ, garde, recu }] }, `x` null pour une valeur.
 */
export function reunir(mienne, recue) {
  const croise = memeLieu(mienne.a, recue.b) && memeLieu(mienne.b, recue.a) && !memeLieu(mienne.a, mienne.b)
  const annonces = mienne.annonces.map(x => ({ ...x })), prises = new Set(), ajoutees = [], completees = [], enTrop = [], differences = []
  const surface = x => x.m2 ?? mienne.surface, distinct = (x, y) => x !== null && y !== null && x !== y
  for (const r of recue.annonces) {
    const m2 = r.m2 ?? recue.surface, y = { ...r, m2: r.m2 ?? (m2 === mienne.surface ? null : m2), ...croise && { avisA: r.avisB, avisB: r.avisA } }
    const libres = annonces.slice(0, mienne.annonces.length).filter(x => !prises.has(x))
    const x = y.url && libres.find(x => x.url === y.url) || libres.find(x => memeLieu(x.ici, y.ici) && surface(x) === m2 && !distinct(x.url, y.url) && !distinct(x.prix, y.prix))
    if (!x) { if (annonces.length < ANNONCES_MAX) { y.location ??= recue.location in LOCATION && recue.location !== mienne.location ? recue.location : null; annonces.push(y); ajoutees.push(y) } else enTrop.push(y); continue }
    prises.add(x)
    if (!memeLieu(x.ici, y.ici)) differences.push({ x, champ: 'adresse', garde: x.ici.nom, recu: y.ici.nom })
    if (surface(x) !== m2) differences.push({ x, champ: 'm2', garde: surface(x), recu: m2 })
    let complete = false
    for (const c of COMPARES) if (x[c] === null && y[c] !== null) { x[c] = y[c]; complete = true } else if (distinct(x[c], y[c])) differences.push({ x, champ: c, garde: x[c], recu: y[c] })
    if (complete) completees.push(x)
  }
  const valeurs = { a: { ...mienne.valeurs.a }, b: { ...mienne.valeurs.b } }
  for (const q of ['a', 'b']) for (const quoi of ['minute', 'm2']) {
    const v = recue.valeurs[croise ? { a: 'b', b: 'a' }[q] : q][quoi]
    if (valeurs[q][quoi] === null) valeurs[q][quoi] = v; else if (distinct(valeurs[q][quoi], v)) differences.push({ x: null, champ: quoi + q.toUpperCase(), garde: valeurs[q][quoi], recu: v })
  }
  return { annonces, valeurs, ajoutees, completees, enTrop, differences }
}

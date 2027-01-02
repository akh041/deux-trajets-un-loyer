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
const memeLieu = (x, y) => x.zone || y.zone ? !!x.zone && !!y.zone && x.nom === y.nom : x.la === y.la && x.lo === y.lo // sans adresse, les coordonnées manquent
const COMPARES = ['prix', 'pieces', 'epoque', 'location', 'nom', 'url', 'etat', 'avisA', 'avisB']
/**
 * Ajoute à une recherche les annonces d'une autre ; chacune est { a, b (null pour une seule personne), surface, location, annonces }.
 * La même annonce : même lien web ; ou même adresse, même surface, sans lien web ni loyer qui diffère.
 * Une case vide se remplit ; une case qui diffère garde ce que dit `mienne`, et c'est dit. Si A et B sont échangés, leurs avis le sont aussi.
 * { annonces, ajoutees, completees, enTrop, differences: [{ x, champ, garde, recu }] }
 */
export function reunir(mienne, recue) {
  const croise = mienne.b && recue.b && memeLieu(mienne.a, recue.b) && memeLieu(mienne.b, recue.a) && !memeLieu(mienne.a, mienne.b)
  const annonces = mienne.annonces.map(x => ({ ...x })), prises = new Set(), ajoutees = [], completees = [], enTrop = [], differences = []
  const surface = x => x.m2 ?? mienne.surface, distinct = (x, y) => x !== null && y !== null && x !== y
  for (const r of recue.annonces) {
    const m2 = r.m2 ?? recue.surface, y = { ...r, m2: r.m2 ?? (m2 === mienne.surface ? null : m2), ...croise && { avisA: r.avisB, avisB: r.avisA } }
    const libres = annonces.slice(0, mienne.annonces.length).filter(x => !prises.has(x))
    const pareils = x => COMPARES.filter(c => x[c] === y[c]).length // de deux annonces du même lieu au même prix, une vide et une meublée, celle qui ressemble le plus
    const x = y.url && libres.find(x => x.url === y.url) || libres.filter(x => memeLieu(x.ici, y.ici) && surface(x) === m2 && !distinct(x.url, y.url) && !distinct(x.prix, y.prix)).sort((x, z) => pareils(z) - pareils(x))[0]
    if (!x) { if (annonces.length < ANNONCES_MAX) { y.location ??= recue.location in LOCATION && recue.location !== mienne.location ? recue.location : null; annonces.push(y); ajoutees.push(y) } else enTrop.push(y); continue }
    prises.add(x)
    if (!memeLieu(x.ici, y.ici)) differences.push({ x, champ: 'adresse', garde: x.ici.nom, recu: y.ici.nom })
    if (surface(x) !== m2) differences.push({ x, champ: 'm2', garde: surface(x), recu: m2 })
    let complete = false
    for (const c of COMPARES) if (x[c] === null && y[c] !== null) { x[c] = y[c]; complete = true } else if (distinct(x[c], y[c])) differences.push({ x, champ: c, garde: x[c], recu: y[c] })
    if (complete) completees.push(x)
  }
  return { annonces, ajoutees, completees, enTrop, differences }
}
const memeAnnonce = (x, y) => x.url || y.url ? x.url === y.url : memeLieu(x.ici, y.ici) && x.m2 === y.m2 && x.prix === y.prix
/** Les annonces à garder sur l'appareil avec la recherche `F` : les siennes, puis celles de la recherche `gardee` qu'elle n'a pas, sauf les `retirees` ; null si elles ne tiennent pas toutes. */
export function joindre(F, gardee, retirees = []) {
  if (!gardee) return F.annonces
  const { annonces, enTrop } = manquantes(F, { ...gardee, annonces: gardee.annonces.filter(x => !retirees.some(y => memeAnnonce(x, y))) })
  return enTrop.length ? null : annonces
}
/** La réunion (voir `reunir`) de la recherche `F` avec celle de l'appareil. Une annonce sans surface prend celle de sa recherche : changer ce réglage n'en fait pas une autre annonce. */
export const manquantes = (F, gardee) => reunir(F, { ...gardee, annonces: gardee.annonces.filter(x => x.m2 !== null || !F.annonces.some(y => memeAnnonce(x, y))) })

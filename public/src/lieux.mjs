// Lieux où habiter : carreaux de 200 m de l'Insee, loyers de leur commune, marche jusqu'aux arrêts utiles.
import { sections } from './reseau.mjs'
import { desserrer, modeleAcces } from './serre.mjs'

/** Projection inverse de la grille de l'Insee (EPSG:3035, Lambert azimutale équivalente sur GRS80) : [latitude, longitude] en degrés. */
export function versDegres(est, nord) {
  const a = 6378137, e2 = 0.00669438002290, e = Math.sqrt(e2), rad = Math.PI / 180, la0 = 52 * rad, lo0 = 10 * rad
  const q = la => { const s = Math.sin(la), es = e * s; return (1 - e2) * (s / (1 - es * es) + Math.atanh(es) / e) }
  const qp = q(Math.PI / 2), Rq = a * Math.sqrt(qp / 2), b0 = Math.asin(q(la0) / qp)
  const D = a * Math.cos(la0) / Math.sqrt(1 - e2 * Math.sin(la0) ** 2) / (Rq * Math.cos(b0))
  const x = (est - 4321000) / D, y = (nord - 3210000) * D, r = Math.hypot(x, y)
  if (!r) return [52, 10]
  const c = 2 * Math.asin(r / (2 * Rq)), b = Math.asin(Math.cos(c) * Math.sin(b0) + y * Math.sin(c) * Math.cos(b0) / r)
  const lo = lo0 + Math.atan2(x * Math.sin(c), r * Math.cos(b0) * Math.cos(c) - y * Math.sin(b0) * Math.sin(c))
  let la = b
  for (let i = 0; i < 5; i++) { const s = Math.sin(la), k = 1 - e2 * s * s; la += k * k / (2 * Math.cos(la)) * (qp * Math.sin(b) / (1 - e2) - s / k - Math.atanh(e * s) / e) }
  return [la / rad, lo / rad]
}

/** Lit lieux.bin ; `communes` : secteurs de loyer, un par commune, plusieurs de même nom par arrondissement de Paris (`facteur` : loyer du secteur rapporté à l'arrondissement ; `postal` : un code postal de la commune). { L, communes, est, nord (m, centre du carreau), la, lo, commune, locataires (ménages, hors logement social) }. */
export function lireLieux(ab) {
  const { meta, s } = sections(ab), L = s.dn.length
  const est = new Int32Array(L), nord = new Int32Array(L), la = new Float32Array(L), lo = new Float32Array(L)
  for (let i = 0, n = meta.n0, e = meta.e0; i < L; i++) {
    n += s.dn[i]; e = s.dn[i] ? meta.e0 + s.de[i] : e + s.de[i]
    est[i] = e * 200 + 100; nord[i] = n * 200 + 100;
    [la[i], lo[i]] = versDegres(est[i], nord[i])
  }
  const loyer = ([m2, bas, haut, voisines, annonces], f) => ({ m2: m2 * f, bas: bas * f, haut: haut * f, voisines: !!voisines, annonces })
  const communes = meta.communes.map(([code, nom, petit, grand, postal, facteur, locations]) => ({ code, nom, postal, facteur, locations: { vide: locations.slice(0, 7), meuble: locations.slice(7) }, petit: loyer(petit, facteur), grand: loyer(grand, facteur) }))
  return { L, communes, est, nord, la, lo, commune: s.commune, locataires: s.locataires }
}

/** Lit acces.serre, codé d'après les lieux et les arrêts du réseau : pour le lieu i, arrêts et secondes de marche aux indices debut[i] à debut[i + 1]. */
export function lireAcces(ab, lieux, reseau) {
  const { meta, s } = desserrer(ab, modeleAcces(lieux, reseau)), L = s.nombre.length, debut = new Int32Array(L + 1)
  for (let i = 0; i < L; i++) debut[i + 1] = debut[i] + s.nombre[i]
  return { debut, arret: s.arret, marche: Uint16Array.from(s.marche, m => m * meta.pas) }
}

/** Heure limite pour quitter chaque lieu en transports, d'après l'heure limite de montée à chaque arrêt ; -Infinity si aucun arrêt n'est à portée. */
export function departs({ debut, arret, marche }, montee) {
  const r = new Float64Array(debut.length - 1).fill(-Infinity)
  for (let i = 0; i < r.length; i++) for (let j = debut[i]; j < debut[i + 1]; j++) { const t = montee[arret[j]] - marche[j]; if (t > r[i]) r[i] = t }
  return r
}

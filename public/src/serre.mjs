// Modèles de compression sans perte du réseau et des tables de marche (codeur.mjs) : chaque valeur est prévue d'après celles déjà lues, seul l'écart est transmis.
// Une même fonction écrit et relit : `x = C.relatif(contexte, x)`. En lecture, les tableaux arrivent remplis de zéros.
import { Codeur, Decodeur, NATUREL } from './codeur.mjs'

export const TYPES = { int32: Int32Array, uint16: Uint16Array, uint8: Uint8Array }
/** Mètres par cent-millième de degré, vers le nord puis vers l'est (à la latitude `la`), en Île-de-France. */
const NORD = 1.11195, EST = la => 1.11195 * (.65803 - (la - 4886000) * 1.3143e-7)
const tranche = (v, pas, n) => Math.min(n - 1, Math.floor(v / pas))

/** Fichier serré : longueur de l'en-tête, en-tête JSON (`secs` : nom, type et taille des tableaux), puis les octets du codeur. */
export function serrer(meta, s, modele) {
  const C = new Codeur(), secs = Object.entries(s).map(([nom, v]) => [nom, Object.keys(TYPES).find(t => v instanceof TYPES[t]), v.length])
  const m = { ...meta, secs }; modele(C, m, s)
  const tete = new TextEncoder().encode(JSON.stringify(m)), corps = C.finir(), r = new Uint8Array(4 + tete.length + corps.length)
  new DataView(r.buffer).setUint32(0, tete.length, true); r.set(tete, 4); r.set(corps, 4 + tete.length)
  return r
}
export function desserrer(ab, modele) {
  const n = new DataView(ab).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n)))
  const s = Object.fromEntries(meta.secs.map(([nom, type, taille]) => [nom, new TYPES[type](taille)]))
  modele(new Decodeur(new Uint8Array(ab, 4 + n)), meta, s)
  return { meta, s }
}

/** Le réseau écrit par outils/reseau.py. */
export function modeleReseau(C, meta, s) {
  noms(C, meta, s); motifs(C, s); horaires(C, s); correspondances(C, s)
}

/** Noms et positions des arrêts : beaucoup d'arrêts portent le nom d'un voisin (l'autre trottoir), et sont alors tout près de lui. */
function noms(C, meta, { la, lo }) {
  const S = la.length, N = C.ecrit ? meta.noms : [], alphabet = meta.alphabet ??= [...new Set(N.join(''))].sort().join(''), rang = new Map([...alphabet].map((c, i) => [c, i + 1]))
  if (alphabet.length > 126) throw new Error('trop de lettres')
  const CASES = 1 << 12, lettres = C.place(CASES * 128), vu = C.place(3), recul = C.place(NATUREL), dla = C.place(3 * NATUREL), dlo = C.place(2 * NATUREL), dernier = new Map()
  let avant = 0
  for (let i = 0; i < S; i++) {
    let r = -1
    if (avant = C.bit(vu + avant, +dernier.has(N[i]))) { r = i - 1 - C.naturel(recul, i - 1 - (dernier.get(N[i]) ?? i - 1)); N[i] = N[r] } else {
      const t = N[i] ?? ''; let mot = '', a = 0, b = 0
      for (;;) { const c = C.arbre(lettres + (a * 127 + b * 31 * 7 & CASES - 1) * 128, 7, rang.get(t[mot.length]) ?? 0); if (!c) break; mot += alphabet[c - 1]; b = a; a = c }
      N[i] = mot
    }
    dernier.set(N[i], i)
    const bande = i && Math.floor(la[i - 1] / 2000) // arrêts rangés par bandes de 0,02°, puis d'ouest en est
    const p = r >= 0 && Math.floor(la[r] / 2000) === bande ? la[r] : i ? la[i - 1] : 0
    la[i] = C.relatif(dla + (r < 0 ? 0 : p === la[r] ? 1 : 2) * NATUREL, la[i] - p) + p
    lo[i] = C.relatif(dlo + (r >= 0) * NATUREL, lo[i] - (i && lo[i - 1])) + (i && lo[i - 1])
  }
  if (C.ecrit) delete meta.noms; else meta.noms = N
}

/** Motifs (suites d'arrêts d'une ligne) : après un arrêt vient presque toujours l'un des derniers qui l'ont suivi. */
function motifs(C, { la, pr, pn, pt, ps, pf }) {
  const S = la.length, K = 3, suite = new Int32Array(S * K).fill(-1), ligne = C.place(NATUREL), nombre = C.place(2 * NATUREL), courses = C.place(3 * NATUREL), rang = C.place(16 * 4), saut = C.place(NATUREL), tete = C.place(2 + NATUREL), droits = C.place(3 * 16 * 4)
  let o = 0
  for (let p = 0, debut = 0; p < pr.length; p++) {
    const meme = p && pr[p - 1]; pr[p] = C.naturel(ligne, pr[p] - meme) + meme
    const change = +(pr[p] !== meme); pn[p] = C.relatif(nombre + change * NATUREL, pn[p] - (p && pn[p - 1])) + (p && pn[p - 1])
    pt[p] = C.naturel(courses + Math.min(2, p && pt[p - 1] - 1) * NATUREL, pt[p] - 1) + 1
    let u = 0, succes = 0, f = 3
    for (let i = 0; i < pn[p]; i++, o++) {
      if (!i) { if (C.bit(tete + change, +(ps[o] === debut))) ps[o] = debut; else ps[o] = C.relatif(tete + 2, ps[o] - debut) + debut; debut = ps[o] } else {
        let k = 0
        while (k < K && suite[u * K + k] >= 0 && !C.bit(rang + succes * 4 + k, +(suite[u * K + k] === ps[o]))) k++
        const connu = k < K && suite[u * K + k] >= 0
        ps[o] = connu ? suite[u * K + k] : C.relatif(saut, ps[o] - u) + u
        for (let j = Math.min(k, K - 1); j; j--) suite[u * K + j] = suite[u * K + j - 1]
        suite[u * K] = ps[o]; succes = (succes * 2 + (k ? 1 : 0)) & 15
      }
      u = ps[o]; f = pf[o] = C.arbre(droits + ((i ? i === pn[p] - 1 ? 2 : 1 : 0) * 16 + f * 4 + (o >= pn[p] ? pf[o - pn[p]] : 3)) * 4, 2, pf[o])
    }
  }
}

/** Heures de départ, puis durées de chaque tronçon : à défaut du profil précédent, le dernier temps vu entre les deux mêmes arrêts. */
function horaires(C, { pn, pt, ps, ts, tp, ql, qr, qd }) {
  const depart = C.place(2 * TEMPS), attente = C.place(6 * TEMPS), neuf = C.place(4), pareil = C.place(2), recul = C.place(NATUREL), duree = C.place(12 * TEMPS), arret = C.place(4 * TEMPS), connus = new Map()
  let profils = 0, q = 0, premier = 0; const debut = []
  for (let p = 0, c = 0, a = 0; p < pn.length; a += pn[p++]) {
    let ref = -1, ecart = 0, neuve = 1
    for (let k = 0; k < pt[p]; k++, c++) {
      const base = k ? ts[c - 1] : premier
      if (!k) premier = ts[c] = temps(C, depart, ts[c], base); else {
        const v = temps(C, attente + Math.min(5, 31 - Math.clz32(Math.max(1, Math.floor(1 + ecart / 60)))) * TEMPS, ts[c] - base, ecart); ts[c] = base + v; ecart = v
      }
      neuve = C.bit(neuf + (k ? 1 + neuve : 0), +(tp[c] === profils))
      if (!neuve) { if (ref >= 0 && C.bit(pareil, +(tp[c] === ref))) tp[c] = ref; else tp[c] = profils - 1 - C.naturel(recul, profils - 1 - tp[c]); ref = tp[c]; continue }
      tp[c] = profils; debut[profils] = q; ql[profils] = pn[p] - 1; let e1 = 0, e2 = 0, d1 = 0
      for (let i = 0; i < pn[p] - 1; i++, q++) {
        const cle = ps[a + i] * 65536 + ps[a + i + 1], m = connus.get(cle), r = ref >= 0 ? qr[debut[ref] + i] : m === undefined ? 90 : qr[m], rd = ref >= 0 ? qd[debut[ref] + i] : m === undefined ? 0 : qd[m]
        qr[q] = temps(C, duree + ((ref >= 0 ? 2 : m === undefined ? 0 : 1) * 4 + e1 * 2 + e2) * TEMPS, qr[q], r); e2 = e1; e1 = +(qr[q] !== r)
        qd[q] = temps(C, arret + ((rd > 0) * 2 + d1) * TEMPS, qd[q], rd); d1 = +(qd[q] !== rd); connus.set(cle, q)
      }
      ref = profils++
    }
  }
}
/** Une durée en secondes, attendue à `p` : la même, un autre nombre de minutes rondes, ou à la seconde. */
const TEMPS = 2 + 2 * NATUREL
function temps(C, c, v, p) {
  if (C.bit(c, +(v === p))) return p
  const m = Math.round(p / 60)
  return C.bit(c + 1, +(v % 60 === 0)) ? 60 * (C.relatif(c + 2, v / 60 - m) + m) : C.relatif(c + 2 + NATUREL, v - p) + p
}

/** Correspondances officielles : presque toutes les paires d'arrêts à moins de 300 m, dans les deux sens, avec une durée qui suit la distance. */
function correspondances(C, { la, lo, xf, xt, xm }) {
  const S = la.length, LARGE = 330, durees = new Map(), cle = (a, b) => a * 65536 + b
  if (C.ecrit) xf.forEach((a, i) => durees.set(cle(a, xt[i]), xm[i]))
  const la0 = la.reduce((a, b) => Math.min(a, b), Infinity), lo0 = lo.reduce((a, b) => Math.min(a, b), Infinity), cases = new Map(), ou = i => Math.floor((la[i] - la0) / 300) * 4096 + Math.floor((lo[i] - lo0) / 460) + 1
  for (let i = 0; i < S; i++) { const c = ou(i); cases.has(c) ? cases.get(c).push(i) : cases.set(c, [i]) }
  const la_ = C.place(64 * 3), retour = C.place(4), secondes = C.place(16 * NATUREL), autre = C.place(NATUREL), loin = C.place(3 * NATUREL)
  const paire = (a, b, d) => {
    const x = cle(a, b), y = cle(b, a), p = Math.max(240, Math.round(122 + 1.2667 * d)), t = Math.min(15, d < 90 ? tranche(d, 15, 6) : 6 + tranche(d - 90, 30, 10)), v = durees.get(x), w = durees.get(y)
    const sens = C.bit(retour, +(v !== undefined && w !== undefined)) ? 3 : C.bit(retour + 1, +(v !== undefined)) ? 1 : 2
    if (sens & 1) durees.set(x, C.relatif(secondes + t * NATUREL, v - p) + p)
    if (sens === 3 && !C.bit(retour + 2, +(v === w))) durees.set(y, C.relatif(autre, w - p) + p); else if (sens === 3) durees.set(y, durees.get(x))
    if (sens === 2) durees.set(y, C.relatif(secondes + t * NATUREL, w - p) + p)
  }
  const distance = (a, b) => { const y = (la[a] - la[b]) * NORD, x = (lo[a] - lo[b]) * EST(la[a]); return Math.sqrt(x * x + y * y) }
  const existe = (a, b) => +(durees.has(cle(a, b)) || durees.has(cle(b, a)))
  const autres = C.ecrit ? Array.from({ length: S }, () => []) : null
  if (C.ecrit) for (const k of [...durees.keys()]) { const a = k >>> 16 || Math.floor(k / 65536), b = k % 65536, i = Math.min(a, b), j = Math.max(a, b), ca = ou(i), cb = ou(j), dy = Math.floor(cb / 4096) - Math.floor(ca / 4096), dx = cb % 4096 - ca % 4096; if ((Math.abs(dx) > 1 || Math.abs(dy) > 1 || distance(i, j) >= LARGE) && !autres[i].includes(j)) autres[i].push(j) }
  for (let a = 0; a < S; a++) {
    const c = ou(a); let part = 1
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) for (const b of cases.get(c + 4096 * y + x) ?? []) {
      if (b <= a) continue
      const d = distance(a, b); if (d >= LARGE) continue
      const t = d < 280 ? tranche(d, 28, 10) : 10 + tranche(d - 280, 1, 50)
      part = C.bit(la_ + t * 3 + part, existe(a, b)); if (part) paire(a, b, d)
      part = part ? 1 : 0
    }
    let avant = a; const L = autres?.[a].sort((x, y) => x - y)
    const n = C.naturel(loin, L?.length ?? 0)
    for (let k = 0; k < n; k++) { const b = avant + 1 + C.naturel(loin + NATUREL, (L?.[k] ?? 0) - avant - 1); paire(a, b, distance(a, b)); avant = b }
  }
  if (!C.ecrit) { const T = Float64Array.from(durees.keys()).sort(); T.forEach((k, i) => { xf[i] = Math.floor(k / 65536); xt[i] = k % 65536; xm[i] = durees.get(k) }) }
}

/** Position des arrêts dans la grille de l'Insee (mètres, à 6 m près en Île-de-France) : polynôme, pour que tous les navigateurs trouvent le même nombre. */
function enGrille(la, lo) {
  const n = la.length, X = new Float64Array(n), Y = new Float64Array(n)
  for (let i = 0; i < n; i++) { const u = la[i] / 1e5 - 48.7, v = lo[i] / 1e5 - 2.5; X[i] = GRILLE[0] + GRILLE[1] * u + GRILLE[2] * v + GRILLE[3] * u * v + GRILLE[4] * u * u + GRILLE[5] * v * v; Y[i] = GRILLE[6] + GRILLE[7] * u + GRILLE[8] * v + GRILLE[9] * u * v + GRILLE[10] * u * u + GRILLE[11] * v * v }
  return { X, Y }
}
const GRILLE = [3769822.4, 11055.5, 73195.6, -1470.3, 60.8, 58.3, 2871034.9, 110695.1, -7481.9, 124.1, 17.8, 498]

/** Marche de chaque carré aux arrêts utiles : `nombre` d'arrêts par carré, puis `arret` et `marche` (en pas de 10 s). Seuls les carrés d'au moins `meta.min` locataires ont une table. */
export const modeleAcces = ({ est, nord, locataires }, { la, lo }) => (C, { min }, { nombre, arret, marche }) => {
  const { X, Y } = enGrille(la, lo), L = nombre.length, S = X.length, METRES = 13 // parcourus en 10 s
  const e0 = est.reduce((a, b) => Math.min(a, b), Infinity), n0 = nord.reduce((a, b) => Math.min(a, b), Infinity), large = (est.reduce((a, b) => Math.max(a, b), 0) - e0) / 200 + 4, ou = new Int32Array(large * ((nord[L - 1] - n0) / 200 + 4)).fill(-1), debut = new Int32Array(L + 1)
  const combien = new Uint8Array(S), somme = new Float64Array(S), present = new Uint8Array(S), garde = C.place(5 * 5 * 12 * 2), neuf = C.place(NATUREL), ecart = C.place(3 * 8 * NATUREL)
  const vol = (i, a) => { const x = X[a] - est[i], y = Y[a] - nord[i]; return Math.sqrt(x * x + y * y) / METRES }
  for (let i = 0, o = 0; i < L; i++) {
    debut[i] = o
    if (locataires[i] < min) { debut[i + 1] = o; continue }
    const c = ((nord[i] - n0) / 200 + 2) * large + (est[i] - e0) / 200 + 2, fin = o + nombre[i], choix = []; let voisins = 0
    if (C.ecrit) for (let j = o; j < fin; j++) present[arret[j]] = 1
    for (const v of [c - 1, c - large, c - large - 1, c - large + 1, c - 2, c - 2 * large]) {
      const k = ou[v]; if (k < 0 || voisins === 4) continue
      voisins++
      for (let j = debut[k]; j < debut[k + 1]; j++) { const a = arret[j]; if (!combien[a]++) { choix.push(a); somme[a] = 0 } somme[a] += marche[j] - vol(k, a) }
    }
    ou[c] = i
    const pris = []; let avant = 0
    for (const a of choix.sort((a, b) => a - b)) if (avant = C.bit(garde + ((voisins * 5 + combien[a]) * 12 + tranche(vol(i, a), 16, 12)) * 2 + avant, present[a])) pris.push(a)
    const neufs = C.ecrit ? arret.subarray(o, fin).filter(a => !combien[a]) : []
    for (let k = 0, a = -1; ; k++) { const d = C.naturel(neuf, k < neufs.length ? neufs[k] - a : 0); if (!d) break; pris.push(a += d) }
    if (C.ecrit) for (let j = o; j < fin; j++) present[arret[j]] = 0
    pris.sort((a, b) => a - b); nombre[i] = pris.length
    // Écart à la prévision, corrigé de celui des arrêts déjà lus du carré, surtout ceux dans la même direction
    let bruit = 3; const base = []
    pris.forEach((a, k) => {
      const n = combien[a], b = vol(i, a) * (n ? 1 : 1.25) + (n && somme[a] / n); let poids = .6, z = 0
      for (let q = Math.max(0, k - 6); q < k; q++) { const x = (X[a] - X[pris[q]]) / 1000, y = (Y[a] - Y[pris[q]]) / 1000, g = 1 / (1 + 20 * (x * x + y * y)); poids += g; z += g * base[q] }
      const p = Math.max(0, Math.round(b + z / poids)), e = C.relatif(ecart + (Math.min(2, n) * 8 + Math.min(7, Math.floor(bruit))) * NATUREL, marche[o + k] - p)
      arret[o + k] = a; marche[o + k] = p + e; base.push(p + e - b); bruit = bruit * .75 + Math.abs(e) * .25
    })
    for (const a of choix) combien[a] = 0
    debut[i + 1] = o += pris.length
  }
}

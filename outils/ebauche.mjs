// Écrit public/donnees/ebauche/ : le petit réseau de la première réponse sur une connexion lente (public/src/ebauche.mjs), tiré des données publiées du matin.
// On tire au sort des adresses et des heures, on suit le meilleur trajet depuis chaque lieu, et l'on ne garde que les lignes, arrêts, correspondances et accès qui servent assez souvent.
// usage : node outils/ebauche.mjs [recherches] [seuil] ; à refaire à chaque horaire, environ cinq minutes. SORTIE= : un autre dossier.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { ici } from './periode.mjs'
import { publie, recherche } from './publie.mjs'
import { conteneur } from './rues.mjs'
import { ecrire } from './serrer.mjs'
import { MARGE, departAuPlusTard } from '../public/src/raptor.mjs'
import { departs, lireAcces } from '../public/src/lieux.mjs'
import { Recherche } from '../public/src/recherche.mjs'
import { lire, monter } from '../public/src/reseau.mjs'
import { desserrer, modeleAcces, modeleReseau } from '../public/src/serre.mjs'
import { COTE, PRES, bloc } from '../public/src/ebauche.mjs'

const N = +(process.argv[2] ?? 7000), SEUIL = +(process.argv[3] ?? 250), CARRES = [100, 66], SORTIE = process.env.SORTIE ?? ici('public/donnees/ebauche'), T0 = Date.now()
const R = recherche(false), { lieux, acces, louables, reseau: g } = R, { debut, arret, marche } = acces
let graine = 7; const alea = n => { graine = Math.imul(graine ^ graine >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (graine >>> 0) % n }
const centre = Array.from({ length: g.S }, (_, s) => s).filter(s => Math.hypot(g.la[s] / 1e5 - 48.862, (g.lo[s] / 1e5 - 2.34) * .66) < .11)
const HEURES = [8, 8.5, 9, 9, 9, 9.5, 10].map(h => h * 3600), minutes = (h, d) => Math.ceil((h - d) / 60)
/** Une adresse au sort, près d'un arrêt, trois fois sur dix dans Paris ou tout autour : ses arrêts à moins de 1 400 m et leur marche, à vol d'oiseau. */
function adresse() {
  const s = alea(10) < 3 ? centre[alea(centre.length)] : alea(g.S), dx = alea(400) - 200, dy = alea(400) - 200, A = new Map()
  for (let q = 0; q < g.S; q++) { const d = Math.hypot((g.lo[q] - g.lo[s]) * .7318 + dx, (g.la[q] - g.la[s]) * 1.112 + dy); if (d < 1400) A.set(q, Math.round(d + 40)) }
  return A
}

// --- Ce qui sert : pour chaque motif, passage, correspondance et accès, le nombre de trajets qui l'empruntent
const motif = new Float64Array(g.P), passage = new Float64Array(g.arret.length), lien = new Float64Array(g.lienVers.length), porte = new Float64Array(arret.length)
/** L'étape qui part de l'arrêt `s` à l'heure limite `d[s]`, de préférence par ce qui sert déjà : { p, i, x (passages de montée et de descente), l (correspondance à pied, ou -1), v (arrêt suivant, -1 au but) }. */
function etape(s, d, fin, h, suivies) {
  let bon = null, note = -1
  for (let j = g.pas0[s]; j < g.pas0[s + 1]; j++) {
    const p = g.pasMotif[j], i = g.pasPos[j], a = g.ps0[p], n = g.n[p]; if (!(g.droits[a + i] & 1)) continue
    let c = 0, e = g.nc[p]; while (c < e) { const m = c + e >> 1; g.dep[g.ev0[p] + m * n + i] >= d[s] ? e = m : c = m + 1 }
    if (c === g.nc[p] || g.dep[g.ev0[p] + c * n + i] !== d[s]) continue
    for (let x = i + 1; x < n; x++) {
      if (!(g.droits[a + x] & 2)) continue
      const q = g.arret[a + x], t = g.arr[g.ev0[p] + c * n + x], base = Math.log1p(motif[p]) * 4 + Math.log1p(passage[a + i]) + Math.log1p(passage[a + x])
      const noter = (v, l, plus) => { if (base + plus > note) { note = base + plus; bon = { p, i: a + i, x: a + x, l, v } } }
      if (t + fin.get(q) <= h) noter(-1, -1, 9)
      if (d[q] >= t + MARGE) noter(q, -1, suivies.has(q) ? 6 : 3)
      for (let l = g.lien0[q]; l < g.lien0[q + 1]; l++) { const v = g.lienVers[l]; if (d[v] >= t + MARGE + g.lienDuree[l]) noter(v, l, Math.log1p(lien[l]) + (suivies.has(v) ? 3 : 0)) }
    }
  }
  if (!bon) throw new Error('trajet sans suite depuis ' + g.meta.noms[s])
  return bon
}
for (let k = 0; k < N; k++) {
  const fin = adresse(), h = HEURES[alea(HEURES.length)], d = departAuPlusTard(R.inverse, [...fin], h), poids = new Map(), suivies = new Map(), pris = []
  for (const i of louables) {
    let b = -Infinity, ou = -1, c = -Infinity, connu = -1
    for (let j = debut[i]; j < debut[i + 1]; j++) { const t = d[arret[j]] - marche[j]; if (t > b) { b = t; ou = j } if (porte[j] && t > c) { c = t; connu = j } }
    if (ou < 0 || h - b > 5400) continue
    if (connu >= 0 && minutes(h, c) === minutes(h, b)) ou = connu
    pris.push(ou)
  }
  const part = Math.min(20, Math.sqrt(5000 / (pris.length || 1))); // une adresse que peu de lieux atteignent compte presque autant qu'une autre
  for (const j of pris) { porte[j] += part; poids.set(arret[j], (poids.get(arret[j]) ?? 0) + part) }
  for (const pile = [...poids.keys()]; pile.length;) { const s = pile.pop(); if (!suivies.has(s)) { const e = etape(s, d, fin, h, suivies); suivies.set(s, e); if (e.v >= 0) pile.push(e.v) } }
  for (const s of [...suivies.keys()].sort((a, b) => d[a] - d[b])) { // du départ vers le but : chaque arrêt a reçu tous ses voyageurs quand vient son tour
    const { p, i, x, l, v } = suivies.get(s), w = poids.get(s); motif[p] += w; passage[i] += w; passage[x] += w
    if (l >= 0) lien[l] += w; if (v >= 0) poids.set(v, (poids.get(v) ?? 0) + w)
  }
}
console.log(`${N} recherches suivies en ${Math.round((Date.now() - T0) / 1000)} s`)

// --- Le réseau réduit. Un arrêt où l'on ne monte ni ne descend assez souvent est sauté, l'horaire des autres ne change pas.
const { meta: { secs, alphabet, ...meta }, s } = desserrer(publie('reseau.serre'), modeleReseau), num = new Int32Array(g.S).fill(-1), anciens = []
const gardes = p => { const J = []; for (let i = 0; i < g.n[p]; i++) if (passage[g.ps0[p] + i] > SEUIL / 4) J.push(i); return J }
const motifs = [...motif.keys()].filter(p => motif[p] > SEUIL && gardes(p).length > 1)
for (const p of motifs) for (const i of gardes(p)) num[g.arret[g.ps0[p] + i]] = 0
/** L'accès qui donne son nom au lieu `i` sur les cartes (voir `Recherche.repere`), s'il est ferré. */
const nommant = i => { let r = -1; for (let j = debut[i]; j < debut[i + 1]; j++) if (R.rails.has(arret[j]) && (r < 0 || marche[j] < marche[r])) r = j; return r }
const reperes = new Set(louables.map(nommant).filter(j => j >= 0)); for (const j of reperes) num[arret[j]] = 0
num.forEach((v, x) => { if (!v) { num[x] = anciens.length; anciens.push(x) } })
const o = Object.fromEntries(Object.keys(s).map(k => [k, []])), lignes = [...new Set(motifs.map(p => s.pr[p]))].sort((a, b) => a - b), rang = new Map(lignes.map((l, i) => [l, i]))
for (const x of anciens) { o.la.push(s.la[x]); o.lo.push(s.lo[x]) }
for (const p of motifs) {
  const J = gardes(p), profils = new Map(); o.pr.push(rang.get(s.pr[p])); o.pn.push(J.length); o.pt.push(g.nc[p])
  for (const i of J) { o.ps.push(num[g.arret[g.ps0[p] + i]]); o.pf.push(g.droits[g.ps0[p] + i]) }
  for (let c = 0; c < g.nc[p]; c++) {
    const e = g.ev0[p] + c * g.n[p], roule = J.slice(1).map((i, k) => g.arr[e + i] - g.dep[e + J[k]]), attend = J.slice(1).map((i, k) => k === J.length - 2 ? 0 : g.dep[e + i] - g.arr[e + i]), cle = [...roule, ...attend].join()
    if (!profils.has(cle)) { profils.set(cle, o.ql.length); o.ql.push(roule.length); o.qr.push(...roule); o.qd.push(...attend) }
    o.tp.push(profils.get(cle)); o.ts.push(g.dep[e + J[0]])
  }
}
for (const a of anciens) {
  const L = []; for (let l = g.lien0[a]; l < g.lien0[a + 1]; l++) if (lien[l] > SEUIL / 4 && num[g.lienVers[l]] >= 0) L.push([num[g.lienVers[l]], g.lienDuree[l]])
  for (const [v, t] of L.sort((x, y) => x[0] - y[0])) { o.xf.push(num[a]); o.xt.push(v); o.xm.push(t) }
}
const petit = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, s[k].constructor.from(v)]))
const tete = { ...meta, routes: lignes.map(l => meta.routes[l]), noms: anciens.map(x => R.rails.has(x) ? meta.noms[x] : '') } // aucun nom d'arrêt de bus n'est montré avec la première réponse
const nombre = new Uint8Array(lieux.L), A = [], M = []
for (const i of louables) for (let j = debut[i]; j < debut[i + 1]; j++) if (num[arret[j]] >= 0 && (porte[j] > SEUIL / 40 || reperes.has(j))) { nombre[i]++; A.push(num[arret[j]]); M.push(marche[j] / 10) }

// --- Les portes de ces arrêts, en blocs : une adresse n'en lit qu'un à quatre
const { cote, tuiles } = JSON.parse(readFileSync(ici('public/donnees/rues/index.json'))), blocs = new Map(), zig = v => v < 0 ? -2 * v - 1 : 2 * v
if (cote !== COTE) throw new Error('COTE à changer dans public/src/ebauche.mjs : ' + cote)
for (const t of tuiles) { const b = bloc(t), l = blocs.get(b) ?? []; blocs.set(b, l); l.push(t) }
mkdirSync(SORTIE, { recursive: true }); for (const f of readdirSync(SORTIE)) if (/^-?\d+_-?\d+\.bin\.gz$/.test(f)) rmSync(`${SORTIE}/${f}`)
let total = 0, plus = 0
for (const [b, noms] of blocs) {
  const L = noms.flatMap((t, k) => (R.rues.portes.get(t) ?? []).filter(p => num[p.arret] >= 0).map(p => [k, num[p.arret], p.a, zig(p.b - p.a), p.ta, p.tb, p.p, ...p.station]))
  const f = conteneur({ tuiles: noms }, ['tuile', 'arret', 'a', 'b', 'ta', 'tb', 'p', 'entrer', 'sortir'].flatMap((nom, i) => [0, 8].map(d => [nom + d, 'uint8', Uint8Array.from(L, l => l[i] >> d & 255)])))
  writeFileSync(`${SORTIE}/${b}.bin.gz`, f); total += f.length; plus = Math.max(plus, f.length)
}
const tr = ecrire(SORTIE + '/reseau.serre', tete, petit, modeleReseau), ta = ecrire(SORTIE + '/acces.serre', { pas: 10, min: 10 }, { nombre, arret: Uint16Array.from(A), marche: Uint8Array.from(M) }, modeleAcces(lieux, monter({ meta: tete, s: petit }, null)))

// --- Où s'en servir : les carrés d'environ un kilomètre où, depuis neuf adresses à trois heures, elle allonge de plus de cinq minutes moins de 5 % des trajets d'une heure au plus, et jamais plus de 20 % depuis l'une d'elles
const reduit = lire(new Uint8Array(readFileSync(SORTIE + '/reseau.serre')).buffer), E = new Recherche({ reseau: reduit, lieux, acces: lireAcces(new Uint8Array(readFileSync(SORTIE + '/acces.serre')).buffer, lieux, reduit), rues: null })
const [PLA, PLO] = CARRES, carres = new Set(Array.from({ length: g.S }, (_, s) => `${Math.floor(g.la[s] / 1e5 * PLA)}_${Math.floor(g.lo[s] / 1e5 * PLO)}`)), bons = {}
const autour = (g, la, lo, max) => { const A = []; for (let q = 0; q < g.S; q++) { const d = Math.hypot((g.lo[q] / 1e5 - lo) * 73180, (g.la[q] / 1e5 - la) * 111200) + 40; if (d < max) A.push([q, Math.round(d)]) } return A }
/** La part de ces trajets, depuis une adresse. */
function manque(la, lo, h) {
  const A = autour(g, la, lo, 1800); if (!A.length) return 0
  const v = departs(acces, departAuPlusTard(R.inverse, A, h)), e = departs(E.acces, departAuPlusTard(E.inverse, autour(reduit, la, lo, PRES), h)); let n = 0, loin = 0
  for (const i of louables) if (h - v[i] <= 3600) { n++; loin += v[i] - e[i] > 300 }
  return n ? loin / n : 1
}
let sert = 0
for (const c of [...carres].sort()) {
  const [x, y] = c.split('_').map(Number); let somme = 0
  for (let k = 0; somme <= .45 && k < 9; k++) { const m = manque((x + (k * 4 % 9 % 3 + .5) / 3) / PLA, (y + (Math.floor(k * 4 % 9 / 3) + .5) / 3) / PLO, [32400, 30600, 34200][k % 3]); somme += m > .2 ? 1 : m }
  if (somme <= .45) { (bons[x] ??= []).push(y); sert++ }
}
writeFileSync(SORTIE + '/ou.json', JSON.stringify({ pas: CARRES, carres: bons }))
console.log(`${anciens.length} arrêts sur ${g.S}, ${motifs.length} motifs sur ${g.P}, ${A.length} accès sur ${arret.length} ; réseau ${tr} octets, accès ${ta}, ${blocs.size} blocs de portes ${total} (le plus gros ${plus}) ; bonne dans ${sert} carrés sur ${carres.size} ; ${Math.round((Date.now() - T0) / 1000)} s`)

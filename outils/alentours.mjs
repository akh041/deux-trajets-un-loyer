// Ce qu'il y a de beau ou d'utile à pied de chaque carré proposé : bords de l'eau, grands parcs et bois, marchés. Écrit public/donnees/alentours.bin.gz.
// usage : node --max-old-space-size=3800 alentours.mjs, après alentours-osm.mjs (10 s chacun)
import { readFileSync, writeFileSync } from 'node:fs'
import { rues, enGraphe } from './pietons.mjs'
import { ici } from './periode.mjs'
import { lieux } from './publie.mjs'
import { conteneur } from './rues.mjs'
import { choisir, nomEau, nomMarche, nomParc } from './alentours-noms.mjs'
import { Marcheur, plan } from '../public/src/marche.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'
const entree = f => ici('construit/alentours/' + f), debut = Date.now(), dire = m => console.log(((Date.now() - debut) / 1000).toFixed(0), 's', m)
const G = JSON.parse(readFileSync(entree('objets.json'))), PAS = 10, MAX = 780 // 13 min
/** Points espacés de 10 m au plus le long d'une ligne. */
function* densifier(P) { for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / PAS)); for (let k = 0; k < n; k++) yield [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n] } }
/** Points rangés par cases de `c` m. */
class Grille {
  constructor(c) { this.c = c; this.m = new Map }
  mettre(x, y, v) { const k = Math.floor(x / this.c) * 100000 + Math.floor(y / this.c), l = this.m.get(k); l ? l.push(x, y, v) : this.m.set(k, [x, y, v]) }
  *boite(x0, y0, x1, y1) { const { c, m } = this; for (let u = Math.floor(x0 / c); u <= x1 / c; u++) for (let v = Math.floor(y0 / c); v <= y1 / c; v++) { const l = m.get(u * 100000 + v); if (l) for (let i = 0; i < l.length; i += 3) yield [l[i], l[i + 1], l[i + 2]] } }
  proche(x, y, r) { let d = r, w = null; for (const [a, b, v] of this.boite(x - r, y - r, x + r, y + r)) { const e = Math.hypot(a - x, b - y); if (e <= d) { d = e; w = v } } return w }
}
const aire = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(s) / 2e4 }
const ha = o => o.dehors.reduce((s, a) => s + (a.ferme ? aire(a.p) : 0), 0) - (o.dedans ?? []).reduce((s, a) => s + (a.ferme ? aire(a.p) : 0), 0)
const dans = (x, y, A) => { let r = false; for (const { p, ferme } of A) if (ferme) for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r }

// --- Chemins de promenade, un point tous les 10 m
const C = new Float32Array(readFileSync(entree('chemins.bin')).buffer.slice(0)), chemins = new Grille(100); let nc = 0
for (let i = 0; i < C.length;) { const n = C[i++], P = []; for (let k = 0; k < n; k++, i += 2) P.push([C[i], C[i + 1]]); for (const [x, y] of densifier(P)) { chemins.mettre(x, y, 0); nc++ } }
dire(`${nc} points de promenade`)

const L = [] // { nom, genre, valeur, points }
// --- Bords de rivière et de canal, du nom du cours d'eau le plus proche (la surface « la Seine » remonte la Marne au confluent) : chemin à moins de 30 m de la rive, au moins 400 m dans un rayon de 250 m
const fils = new Grille(100), rives = new Grille(100), eaux = new Map
for (const o of G) if (o.g === 'fil') { const e = nomEau(o.t.name, o.t.waterway); if (!e) continue; eaux.set(e.nom, e); for (const [x, y] of densifier(o.ligne)) { fils.mettre(x, y, e.nom); rives.mettre(x, y, e.nom + '~') } }
for (const o of G) if (o.g === 'eau' && (['river', 'canal', 'basin'].includes(o.t.water) || o.t.waterway === 'riverbank' || o.t.name && nomEau(o.t.name, 'river'))) for (const a of [...o.dehors, ...o.dedans ?? []]) { const propre = o.t.name && nomEau(o.t.name, 'river')?.nom; if (propre && !eaux.has(propre)) eaux.set(propre, nomEau(o.t.name, 'river')); for (const [x, y] of densifier(a.p)) { const n = /bassin/.test(propre) ? propre : fils.proche(x, y, 220) ?? propre; if (n) rives.mettre(x, y, n) } }
const bords = new Map
for (const l of chemins.m.values()) for (let i = 0; i < l.length; i += 3) {
  const [x, y] = [l[i], l[i + 1]], n = rives.proche(x, y, 30) ?? null; if (!n) continue
  const nom = n.replace('~', ''); if (n.endsWith('~') && rives.proche(x, y, 15) == null) continue
  bords.has(nom) ? bords.get(nom).push([x, y]) : bords.set(nom, [[x, y]])
}
const serie = P => { const g = new Grille(250); for (const [x, y] of P) g.mettre(x, y, 0); return P.filter(([x, y]) => { let n = 0; for (const [a, b] of g.boite(x - 250, y - 250, x + 250, y + 250)) if (Math.hypot(a - x, b - y) < 250 && ++n >= 40) return true; return false }) }
for (const [nom, P] of bords) { const points = serie(P); if (points.length) L.push({ ...eaux.get(nom), genre: 'eau', points }) }
dire(L.map(o => `${o.nom} ${o.points.length}`).join(', '))
// --- Lacs et étangs : chemin à moins de 30 m du bord, 400 m au moins
for (const o of G) if (o.g === 'eau' && o.t.name && /^(grands? |petits? )?(lacs?|[ée]tangs?)\b/i.test(o.t.name) && ha(o) >= 3) {
  const e = nomParc(o.t.name); if (!e) continue
  const g = new Grille(50), P = []; for (const a of o.dehors) for (const [x, y] of densifier(a.p)) g.mettre(x, y, 1)
  const X = o.dehors.flatMap(a => a.p); if (!X.length) continue
  const [x0, y0, x1, y1] = [Math.min(...X.map(p => p[0])), Math.min(...X.map(p => p[1])), Math.max(...X.map(p => p[0])), Math.max(...X.map(p => p[1]))]
  for (const [x, y] of chemins.boite(x0 - 30, y0 - 30, x1 + 30, y1 + 30)) if (g.proche(x, y, 30)) P.push([x, y])
  if (P.length >= 40) L.push({ ...e, genre: 'lac', valeur: Math.min(3.5, 1 + Math.log2(ha(o) / 3)), ha: ha(o), id: o.id, points: P })
}
// --- Parcs et bois : 3 ha au moins, un chemin praticable à l'intérieur ; les morceaux voisins de même nom sont réunis
const groupes = new Map
for (const o of G) if (o.g === 'parc' || o.g === 'bois') {
  const e = nomParc(o.t.name, o); if (!e || o.t.fee === 'yes') continue
  const P = o.dehors.filter(a => a.ferme).flatMap(a => a.p); if (!P.length) continue
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
  const points = []; for (const [x, y] of chemins.boite(x0, y0, x1, y1)) if (dans(x, y, [...o.dehors, ...o.dedans ?? []])) points.push([x, y])
  const m = { e, o, ha: ha(o), b: [x0, y0, x1, y1], points }, k = groupes.get(e.nom); k ? k.push(m) : groupes.set(e.nom, [m])
}
const pres = (p, q) => p[0] - 400 < q[2] && q[0] - 400 < p[2] && p[1] - 400 < q[3] && q[1] - 400 < p[3]
let refuses = 0
for (const M of groupes.values()) while (M.length) {
  const T = [M.pop()]; for (let i = 0; i < T.length; i++) for (let k = M.length; k--;) if (pres(T[i].b, M[k].b)) T.push(...M.splice(k, 1))
  const S = Math.max(...T.map(m => m.ha), T.some(m => m.o.g === 'bois') ? T.reduce((s, m) => s + m.ha, 0) : 0), points = T.flatMap(m => m.points), { e, o } = T.sort((p, q) => q.ha - p.ha)[0]
  if (S < 3) continue
  const public_ = T.some(m => /ONF|Office National|Agence des espaces verts|AEV|Île-de-France Nature|[Dd]épartement|[Cc]ommune|[Vv]ille/.test(m.o.t.operator ?? m.o.t.owner ?? '') || ['public', 'national', 'state', 'municipal'].includes(m.o.t.ownership ?? m.o.t['operator:type']))
  // Un bois sans gestionnaire public connu n'est gardé que s'il est maillé de chemins, comme un bois ouvert à tous.
  if (points.length < 30 || o.g === 'bois' && !public_ && !/^forêt/.test(e.nom) && points.length * PAS / S < 60) { refuses++; continue }
  L.push({ ...e, genre: o.g === 'bois' || /^(forêt|bois)/.test(e.nom) ? 'bois' : 'parc', valeur: Math.min(4, Math.log2(S / 2)), ha: S, id: o.id, points })
}
dire(`${L.length} lieux ; bois écartés : ${refuses}`)
// --- Marchés
for (const o of G) if (o.g === 'marche') { const e = nomMarche(o.t, o.point ?? o.dehors[0]?.p[0]); if (!e) continue; const p = o.point ?? (P => [0, 1].map(k => P.reduce((s, q) => s + q[k], 0) / P.length))(o.dehors[0].p); L.push({ ...e, genre: 'marche', id: o.id, points: [p] }) }
dire(`${L.filter(o => o.genre === 'marche').length} marchés`)

// --- Marche depuis chaque carré proposable
const M = new Marcheur(enGraphe(rues(''))), H = lieux(), I = [...H.locataires.keys()].filter(i => H.locataires[i] >= LOCATAIRES_MIN), portes = I.map(i => M.accrocher(...plan(H.la[i], H.lo[i])))
const parNoeud = new Map; portes.forEach((P, k) => { for (const d of P) { const l = parNoeud.get(d.n); l ? l.push(k) : parNoeud.set(d.n, [k]) } })
dire(`${I.length} carrés`)
const T = I.map(() => [])
L.forEach((o, j) => {
  const D = new Map; for (const [x, y] of o.points) {
    const A = M.accrocher(x, y); if (A.length < 2) continue // à plus de 15 m (60 pour le milieu d'un marché) d'une rue reliée au reste, le point n'est pas atteint : une île sans pont, par exemple
    const seg = Math.hypot(M.x[A[0].n] - M.x[A[1].n], M.y[A[0].n] - M.y[A[1].n]); if ((A[0].t + A[1].t) * 1.25 - seg > (o.genre === 'marche' ? 120 : 30)) continue
    for (const d of A) { const v = D.get(d.n); if (!v || d.t < v.t) D.set(d.n, { ...d, x, y }) }
  }
  M.explorer([...D.values()], MAX); const vus = new Set; for (const e of M.vus) for (const k of parNoeud.get(e % M.N) ?? []) vus.add(k)
  for (const k of vus) { const t = Math.min(...portes[k].map(d => M.temps(d))); if (t <= MAX) T[k].push([j, t]) }
})
// --- Table : les carrés qui ont quelque chose à dire, une ou deux choses chacun
const K = T.map(l => choisir(l, L)), dits = I.map((i, k) => [i, K[k]]).filter(([, c]) => c.length), cles = new Map, noms = []
const numero = o => { const nom = o.article + o.nom, fort = o.genre !== 'marche' && o.valeur >= 3, k = `${nom}|${fort}`; if (!cles.has(k)) { cles.set(k, noms.length); noms.push([nom, +o.pluriel, +fort]) } return cles.get(k) }
// L'eau et le parc ou bois les plus proches, même quand ce n'est pas ce qu'on en dit d'abord : pour qui y tient (voir envies.mjs)
const voisin = (k, G) => T[k].map(([j, t]) => ({ ...L[j], m: Math.max(1, Math.round(t / 60)), t })).filter(o => G.includes(o.genre) && o.m <= 12).reduce((m, o) => m && m.t <= o.t ? m : o, null), rangs = new Map(I.map((i, k) => [i, k]))
const EAU = dits.map(([i]) => voisin(rangs.get(i), ['eau', 'lac'])), PARC = dits.map(([i]) => voisin(rangs.get(i), ['parc', 'bois'])), quoi = (A, type, f) => type.from(A, o => o ? f(o) : 0)
const colonnes = [['eau', 'uint16', quoi(EAU, Uint16Array, o => numero(o) + 1)], ['minEau', 'uint8', quoi(EAU, Uint8Array, o => o.m)], ['parc', 'uint16', quoi(PARC, Uint16Array, o => numero(o) + 1)], ['minParc', 'uint8', quoi(PARC, Uint8Array, o => o.m)]]
const table = conteneur({ lieux: noms }, [
  ['ecart', 'uint16', Uint16Array.from(dits, ([i], k) => i - (k ? dits[k - 1][0] : 0))],
  ['un', 'uint16', Uint16Array.from(dits, ([, c]) => numero(c[0]))], ['deux', 'uint16', Uint16Array.from(dits, ([, c]) => c[1] ? numero(c[1]) + 1 : 0)],
  ['minUn', 'uint8', Uint8Array.from(dits, ([, c]) => c[0].m)], ['minDeux', 'uint8', Uint8Array.from(dits, ([, c]) => c[1]?.m ?? 0)],
  ...colonnes
])
writeFileSync(ici('public/donnees/alentours.bin.gz'), table)
dire(`${dits.length} carrés sur ${I.length} ont une phrase, ${table.length} octets`)

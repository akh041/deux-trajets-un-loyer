// Compare notre « arriver avant 9 h » à la référence OTP ; avec PERIODE=soir, « partir à 18 h », du travail (d) vers le domicile (o).
// Le soir se calcule comme dans src/trajets.mjs : sur le réseau retourné, « y être avant -18 h ».
// usage : node comparer.mjs voies.osm.pbf paires.csv reference.csv [--accès=s] [--liens=s] [--marge=s] [--moitie=0|1] [--csv=sortie] [--expliquer=id/id] [--trajets=sortie.json] [--carreaux=1]
// --carreaux=1 : départ du centre du carreau habité le plus proche, avec la table publiée (ce que voit l'utilisateur), si ce centre est à moins de 142 m.
// Le csv donne aussi la fourchette de nos réponses si l'échéance bouge de ± 2 min ou la marge de changement de ± 1 min.
import { readFileSync, writeFileSync } from 'node:fs'
import { retourner } from '../public/src/reseau.mjs'
import { Raptor, departAuPlusTard, moinsPenible } from '../public/src/raptor.mjs'
import { Pietons, chargerReseau, lireLiens } from './marche.mjs'
import { plan } from '../public/src/marche.mjs'
import { lireLieux, lireAcces } from '../public/src/lieux.mjs'
import { SOIR, construit, ici, ouvrir } from './periode.mjs'

const o = Object.fromEntries(process.argv.filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')))
const [pbf, fp, fr] = process.argv.slice(2).filter(a => !a.startsWith('--')), LIMITE = (SOIR ? -18 : 9) * 3600, TROP_LONG = 9 * 3600
const ACCES = +(o.acces ?? 2700) // 45 min de marche au plus, comme OTP
const lignes = f => readFileSync(f, 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(','))
const g = chargerReseau(null), W = new Pietons(g, pbf)
const lieux = o.carreaux && lireLieux(ouvrir(ici('public/donnees/lieux.bin.gz'))), acces = o.carreaux && lireAcces(ouvrir(construit('acces.serre')), lieux, g)
function carreau(la, lo) {
  const [x, y] = plan(la, lo); let d = 142, l = -1
  for (let i = 0; i < lieux.L; i++) { const [u, v] = plan(lieux.la[i], lieux.lo[i]), e = Math.hypot(u - x, v - y); if (e < d) { d = e; l = i } }
  return l < 0 ? null : Array.from({ length: acces.debut[l + 1] - acces.debut[l] }, (_, k) => [acces.arret[acces.debut[l] + k], acces.marche[acces.debut[l] + k]])
}
const ref = new Map(lignes(fr).map(c => [c[0], c]))
const paires = lignes(fp).filter(p => ref.has(p[0]) && (o.moitie === undefined || p[0] % 2 === +o.moitie)).map(([id, ...r]) => {
  const [ola, olo, dla, dlo, km] = r.map(Number)
  const sortie = W.autour(dla, dlo, ACCES, SOIR ? 0 : 1), aPied = Math.min(...W.M.accrocher(...plan(ola, olo)).map(d => W.M.temps(d)))
  return { id, km, sortie, aPied, entree: o.carreaux ? carreau(ola, olo) : W.autour(ola, olo, ACCES, SOIR ? 1 : 0) }
}).filter(p => p.entree)
const q = (v, p) => [...v].sort((a, b) => a - b)[Math.floor(p * (v.length - 1))], arr = x => Math.round(x * 10) / 10, fin = x => Math.round(x * 100) / 100

function mesurer(liens, marge) {
  const lu = chargerReseau(lireLiens(liens)), [direct, net] = SOIR ? [retourner(lu), lu] : [lu, retourner(lu)], inv = new Raptor(net, marge), autres = [marge - 60, marge, marge + 60].map(m => new Raptor(net, m)), E = []
  const temps = (r, p, limite) => { const d = departAuPlusTard(r, p.sortie, limite); let m = limite - p.aPied; for (const [s, w] of p.entree) m = Math.max(m, d[s] - w); return fin((LIMITE - m) / 60) }, sans = []; let ms = 0
  for (const p of paires) {
    const r = ref.get(p.id), t = performance.now(), d = departAuPlusTard(inv, p.sortie, LIMITE); ms += performance.now() - t
    let mieux = LIMITE - p.aPied, par = false
    for (const [s, w] of p.entree) if (d[s] - w > mieux) { mieux = d[s] - w; par = true }
    const trajet = () => par && moinsPenible(direct, d, p.entree, p.sortie, Math.floor(mieux / 60) * 60, LIMITE, marge) // celui que montre le site : même minute de départ, moins de peine
    if (o.expliquer?.split('/').includes(p.id)) raconter(endroit(trajet()), mieux, r)
    const nous = LIMITE - mieux < TROP_LONG ? (LIMITE - mieux) / 60 : null
    if (!r[3] || nous === null) { sans.push(`${p.id}: nous ${nous && arr(nous)} otp ${r[3] || null}`); continue }
    if (o.trajets) TRAJETS[p.id] = endroit(trajet())?.etapes.map(e => [g.meta.routes[g.ligne[e.motif]][0], e.de, e.dep, e.a, e.arr]) ?? []
    const f = o.csv ? autres.flatMap(a => [-120, 0, 120].map(x => temps(a, p, LIMITE + x))) : []
    E.push({ id: p.id, km: p.km, nous: fin(nous), otp: +r[3], ecart: fin(nous - r[3]), bas: Math.min(...f), haut: Math.max(...f), changements: r[4], marche: r[5], lignes: r[6] })
  }
  const e = E.map(x => x.ecart), a = e.map(Math.abs)
  return { E, sans, bilan: { liens, marge: inv.marge, n: E.length, absMediane: q(a, .5), absP90: [...a].sort((x, y) => x - y)[Math.ceil(.9 * a.length) - 1], parts: [1, 2, 5, 10].map(s => arr(100 * a.filter(x => x <= s).length / a.length)).join('/'), biaisMedian: q(e, .5), p10: q(e, .1), p90: q(e, .9), max: Math.max(...a), ms: arr(ms / paires.length) } }
}

/** Le trajet du soir, remis dans le sens du temps. */
const endroit = t => t && SOIR ? { marches: t.marches.toReversed(), etapes: t.etapes.toReversed().map(e => ({ motif: e.motif, de: e.a, a: e.de, dep: -e.arr, arr: -e.dep })) } : t
const h = s => !isFinite(s) ? 'aucun' : new Date(Math.round(s) * 1000).toISOString().slice(11, 19)
function raconter(t, mieux, r) {
  console.log(`\n#${r[0]} nous ${h(Math.abs(mieux))}${t ? `, ${t.marches[0]} s à pied` : ' à pied'}`)
  if (t) for (const e of t.etapes) {
    const [nom, type] = g.meta.routes[g.ligne[e.motif]]
    console.log(`   ${h(e.dep)} ${g.meta.noms[e.de]} [${e.de}] --${nom} (${type})--> ${h(e.arr)} ${g.meta.noms[e.a]} [${e.a}]`)
  }
  if (t) console.log('   puis à pied', t.marches[1], 's')
  console.log('   OTP :', JSON.parse(r.slice(10).join(',').replace(/^"|"$/g, '').replaceAll('""', '"') || '[]').map(l => `${l[1]} ${l[0] === 'WALK' ? 'à pied ' + l[3] + ' m' : l[8].slice(7)} ${l[2]} ${l[6]}`).join('\n         '))
}

const R = [], TRAJETS = {}
for (const l of (o.liens ?? '300').split('/')) for (const m of (o.marge ?? '120').split('/')) R.push(mesurer(+l, +m))
console.table(R.map(r => r.bilan))
const { E, sans } = R.at(-1)
console.log('sans trajet d’un côté :', sans.join(' ; '))
console.table(E.sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart)).slice(0, 20))
if (o.trajets) writeFileSync(o.trajets, JSON.stringify(TRAJETS))
if (o.csv) writeFileSync(o.csv, 'id,km,nous_min,otp_min,ecart_min,bas_min,haut_min\n' + E.sort((a, b) => a.id - b.id).map(x => [x.id, x.km, x.nous, x.otp, x.ecart, x.bas, x.haut].join(',')).join('\n') + '\n')

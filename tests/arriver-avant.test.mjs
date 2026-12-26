// « Arriver avant » comparé à une méthode naïve qui ne retourne rien : relaxation répétée de toutes les connexions.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { lire, retourner } from '../public/src/reseau.mjs'
import { Raptor, departAuPlusTard, moinsPenible, CHANGEMENT, INF, MARGE } from '../public/src/raptor.mjs'

const donnees = f => { const b = gunzipSync(readFileSync(new URL('../public/donnees/' + f, import.meta.url))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }
const marche = new Uint16Array(donnees('marche.bin.gz')), g = lire(donnees('reseau.bin.gz'), marche)
const inverse = new Raptor(retourner(g)), LIMITE = 9 * 3600

function naif(sortie, limite) {
  const monte = new Int32Array(g.S).fill(-INF) // dernière montée utile dans un véhicule
  const part = new Int32Array(g.S).fill(-INF) // heure limite pour descendre d'un véhicule ici
  for (const [s, w] of sortie) part[s] = Math.max(part[s], limite - w)
  for (let change = true; change;) {
    change = false
    for (let p = 0; p < g.P; p++) for (let c = 0; c < g.nc[p]; c++) {
      let utile = false // une descente plus loin dans cette course mène au but à temps
      for (let i = g.n[p] - 1; i >= 0; i--) {
        const s = g.arret[g.ps0[p] + i], droit = g.droits[g.ps0[p] + i], e = g.ev0[p] + c * g.n[p] + i
        if (utile && droit & 1 && g.dep[e] > monte[s]) { monte[s] = g.dep[e]; change = true }
        if (droit & 2 && g.arr[e] <= part[s]) utile = true
      }
    }
    for (let s = 0; s < g.S; s++) {
      part[s] = Math.max(part[s], monte[s] - MARGE)
      for (let j = g.lien0[s]; j < g.lien0[s + 1]; j++) part[s] = Math.max(part[s], monte[g.lienVers[j]] - g.lienDuree[j] - MARGE)
    }
  }
  return monte
}

/** Arrêts à moins de 1 km d'un point, à vol d'oiseau : suffisant ici, les deux méthodes partent des mêmes. */
function acces(g, la, lo) {
  const r = []
  for (let s = 0; s < g.S; s++) {
    const d = Math.hypot(g.la[s] / 1e5 - la, (g.lo[s] / 1e5 - lo) * Math.cos(la * Math.PI / 180)) * 111195
    if (d <= 1000) r.push([s, Math.round(d)])
  }
  return r
}

// buts tirés avec une graine fixe parmi les arrêts
let graine = 20270112
const hasard = n => { graine = Math.imul(graine ^ graine >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return (graine >>> 0) % n }
const buts = Array.from({ length: 8 }, () => hasard(g.S)).map(s => acces(g, g.la[s] / 1e5 + 0.001, g.lo[s] / 1e5 + 0.001))
const atteint = d => d > -INF / 2

test('les liens à pied s’ajoutent aux correspondances officielles, sans doublon', () => {
  const officiels = lire(donnees('reseau.bin.gz'))
  assert.ok(marche.length > 0); assert.equal(g.lienVers.length, officiels.lienVers.length + marche.length / 3)
})

test('départ au plus tard : 0 écart avec la méthode naïve sur plus de 100 000 paires', t => {
  let paires = 0, ecarts = 0
  for (const but of buts) {
    const vite = departAuPlusTard(inverse, but, LIMITE), lent = naif(but, LIMITE)
    for (let s = 0; s < g.S; s++) if (atteint(vite[s]) || atteint(lent[s])) { paires++; if (vite[s] !== lent[s]) ecarts++ }
  }
  t.diagnostic(`${paires} paires joignables, ${ecarts} écarts`)
  assert.ok(paires > 100000); assert.equal(ecarts, 0)
})

test('partir à l’heure trouvée arrive à temps, une seconde plus tard non', () => {
  const direct = new Raptor(g)
  let vus = 0
  for (const but of buts) {
    const d = departAuPlusTard(inverse, but, LIMITE)
    for (let k = 0; k < 20; k++) {
      const s = hasard(g.S)
      if (!atteint(d[s])) continue
      const arrivee = t0 => {
        const quai = direct.lancer([[s, 0]], t0)
        return Math.min(...but.map(([v, w]) => quai[v] + w))
      }
      assert.ok(arrivee(d[s]) <= LIMITE); assert.ok(arrivee(d[s] + 1) > LIMITE); vus++
    }
  }
  assert.ok(vus > 50)
})

const aBord = new Int32Array(g.arr.length) // peine de qui est assis dans la course, rangée à son premier horaire
/** Peine la plus faible par balayage de tous les tronçons dans l'ordre des départs, sans élagage. Un état [prêt à monter, peine] attend dans `prets`, puis compte dans `ici` dès que son heure est passée. */
function naifPenible({ troncons, motif }, entree, sortie, t0, limite) {
  const prets = Array.from({ length: g.S }, () => []), ici = new Int32Array(g.S).fill(INF), fin = new Int32Array(g.S).fill(INF)
  aBord.fill(INF)
  for (const [s, w] of sortie) fin[s] = Math.min(w, fin[s])
  for (const [s, w] of entree) prets[s].push([t0 + w, w])
  let mieux = INF
  for (let x = troncons.findIndex(e => g.dep[e] >= t0); x < troncons.length; x++) {
    const e = troncons[x], dep = g.dep[e], p = motif[e], i = (e - g.ev0[p]) % g.n[p], a = g.ps0[p] + i, id = e - i
    if (dep > limite) break
    let peine = aBord[id]
    if (g.droits[a] & 1) {
      const q = g.arret[a]
      if (prets[q].length) prets[q] = prets[q].filter(([t, x]) => { if (t <= dep) ici[q] = Math.min(ici[q], x); return t > dep })
      peine = Math.min(peine, ici[q])
    }
    if (peine === INF) continue
    aBord[id] = peine
    const s = g.arret[a + 1], arr = g.arr[e + 1]
    if (!(g.droits[a + 1] & 2) || arr > limite) continue
    if (arr + fin[s] <= limite) mieux = Math.min(mieux, peine + fin[s])
    prets[s].push([arr + MARGE, peine + CHANGEMENT])
    for (let j = g.lien0[s]; j < g.lien0[s + 1]; j++) prets[g.lienVers[j]].push([arr + MARGE + g.lienDuree[j], peine + CHANGEMENT + g.lienDuree[j]])
  }
  return mieux
}

test('le moins pénible : même peine que la méthode naïve, étapes possibles, dans la minute de départ', t => {
  const motif = new Int32Array(g.arr.length), M = 2 ** 24, cles = [] // clé : heure de départ puis rang, pour trier vite des nombres
  for (let p = 0; p < g.P; p++) for (let e = g.ev0[p]; e < g.ev0[p + 1]; e++) { motif[e] = p; if ((e - g.ev0[p]) % g.n[p] < g.n[p] - 1 && g.dep[e] >= LIMITE - 5400 && g.dep[e] <= LIMITE) cles.push(g.dep[e] * M + e) }
  const troncons = Int32Array.from(Float64Array.from(cles).sort(), x => x % M)
  let vus = 0, changements = 0
  for (const but of buts) {
    const montee = departAuPlusTard(inverse, but, LIMITE)
    for (let k = 0; k < 40; k++) {
      const o = hasard(g.S), entree = acces(g, g.la[o] / 1e5 + .001, g.lo[o] / 1e5 + .001), max = Math.max(...entree.map(([s, w]) => montee[s] - w)), t0 = Math.floor(max / 60) * 60
      if (t0 < LIMITE - 5400) continue
      const r = moinsPenible(g, montee, entree, but, t0, LIMITE)
      assert.equal(r.peine, naifPenible({ troncons, motif }, entree, but, t0, LIMITE))
      assert.ok(r.depart >= t0 && r.depart <= max)
      let h = r.depart + r.marches[0], peine = r.marches[0] + r.marches[1], ici = null
      for (const e of r.etapes) {
        if (ici !== null) {
          const w = Math.min(ici === e.de ? 0 : INF, ...Array.from({ length: g.lien0[ici + 1] - g.lien0[ici] }, (_, j) => g.lien0[ici] + j).filter(j => g.lienVers[j] === e.de).map(j => g.lienDuree[j]))
          h += w + MARGE; peine += w + CHANGEMENT; changements++
        }
        assert.ok(e.dep >= h && e.arr >= e.dep); h = e.arr; ici = e.a
      }
      assert.ok(h + r.marches[1] <= LIMITE); assert.equal(r.peine, peine); vus++
    }
  }
  t.diagnostic(`${vus} trajets, ${changements} changements`)
  assert.ok(vus > 60)
})

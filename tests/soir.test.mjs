// Le retour du soir, calculé sur le réseau retourné, comparé à une méthode naïve qui ne retourne rien et avance dans le temps.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { lire } from '../public/src/reseau.mjs'
import { INF, MARGE } from '../public/src/raptor.mjs'
import { lireAcces, lireLieux } from '../public/src/lieux.mjs'
import { lirePortes, ruesAutour } from '../public/src/rues.mjs'
import { MARCHE_MAX, Trajets } from '../public/src/trajets.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'

const brut = f => readFileSync(new URL('../public/donnees/' + f, import.meta.url))
const ouvrir = f => { const b = gunzipSync(brut(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }
const g = lire(ouvrir('soir/reseau.bin.gz'), new Uint16Array(ouvrir('soir/marche.bin.gz'))), lieux = lireLieux(ouvrir('lieux.bin.gz'))
const S = new Trajets({
  reseau: g, lieux, acces: lireAcces(ouvrir('soir/acces.bin.gz')), soir: true,
  rues: { index: JSON.parse(brut('rues/index.json')), portes: lirePortes(ouvrir('soir/portes.bin.gz')), ouvrir: async n => ouvrir(`rues/${n}.bin.gz`) }
})
const buts = [
  [{ la: 48.8919, lo: 2.2385 }, 18 * 3600], [{ la: 48.8433, lo: 2.5837 }, 17.5 * 3600], [{ la: 48.7256, lo: 2.2586 }, 19 * 3600],
  [{ la: 48.8674, lo: 2.3636 }, 19.5 * 3600], [{ la: 48.9358, lo: 2.3580 }, 18.25 * 3600],
  [{ la: 48.8443, lo: 2.3744 }, 18 * 3600], [{ la: 49.0040, lo: 2.5711 }, 18.5 * 3600], [{ la: 48.8014, lo: 2.1301 }, 17.75 * 3600], [{ la: 48.5396, lo: 2.6553 }, 17.5 * 3600], [{ la: 48.8404, lo: 2.3198 }, 19 * 3600]
], proposables = [...lieux.locataires.keys()].filter(i => lieux.locataires[i] >= LOCATAIRES_MIN) // les seuls lieux dont la marche est publiée

/** Descente de véhicule au plus tôt à chaque arrêt : relaxation répétée de toutes les courses. */
function naif(entree, t0) {
  const pret = new Int32Array(g.S).fill(INF), quai = new Int32Array(g.S).fill(INF)
  for (const [s, w] of entree) pret[s] = Math.min(pret[s], t0 + w)
  for (let change = true; change;) {
    change = false
    for (let p = 0; p < g.P; p++) for (let c = 0; c < g.nc[p]; c++) {
      let assis = false
      for (let i = 0; i < g.n[p]; i++) {
        const s = g.arret[g.ps0[p] + i], droit = g.droits[g.ps0[p] + i], e = g.ev0[p] + c * g.n[p] + i
        if (assis && droit & 2 && g.arr[e] < quai[s]) { quai[s] = g.arr[e]; change = true }
        if (droit & 1 && g.dep[e] >= pret[s]) assis = true
      }
    }
    for (let s = 0; s < g.S; s++) if (quai[s] < INF) {
      pret[s] = Math.min(pret[s], quai[s] + MARGE)
      for (let j = g.lien0[s]; j < g.lien0[s + 1]; j++) pret[g.lienVers[j]] = Math.min(pret[g.lienVers[j]], quai[s] + MARGE + g.lienDuree[j])
    }
  }
  return quai
}

test('retour : 0 écart avec la méthode naïve, de l’adresse à chaque lieu proposable, sur plus de 100 000 trajets', async t => {
  let vus = 0, ecarts = 0
  for (const [q, heure] of buts) {
    const T = await S.trajets(q, heure), R = await ruesAutour(q.la, q.lo, MARCHE_MAX, S.rues), quai = naif(R.arrets(0), heure)
    for (const i of proposables) {
      let fin = heure + R.vers(lieux.la[i], lieux.lo[i])
      for (const [s, w] of S.lieu(i).arrets) fin = Math.min(fin, quai[s] + w)
      const d = fin - heure < 6 * 3600 ? Math.ceil((fin - heure) / 60) : Infinity
      if (d < Infinity) vus++
      if (d !== T[i]) ecarts++
    }
  }
  t.diagnostic(`${vus} trajets, ${ecarts} écarts`)
  assert.ok(vus > 100000); assert.equal(ecarts, 0)
})

test('retour détaillé : part après l’heure dite, étapes possibles dans le vrai sens, dure ce que la carte annonce', async t => {
  let vus = 0, changements = 0
  for (const [q, heure] of buts) {
    const T = await S.trajets(q, heure), numero = new Map()
    g.meta.noms.forEach((n, s) => numero.has(n) ? numero.get(n).push(s) : numero.set(n, [s]))
    for (const i of proposables.filter((_, k) => k % 1009 === 137)) {
      const r = await S.itineraire(q, heure, S.lieu(i))
      assert.equal(r ? r.minutes : Infinity, T[i])
      if (!r?.etapes.length) continue
      assert.ok(r.depart >= heure); assert.ok(r.arrivee <= heure + r.minutes * 60 && r.arrivee > heure + r.minutes * 60 - 60)
      let h = r.depart + r.marches[0]
      for (const [k, e] of r.etapes.entries()) {
        assert.ok(e.dep >= h + (k ? MARGE : 0) && e.arr >= e.dep, JSON.stringify(r)); h = e.arr
        // la course existe dans le réseau à l'endroit, dans la direction annoncée
        assert.ok(numero.get(e.de).some(s => { for (let j = g.pas0[s]; j < g.pas0[s + 1]; j++) {
          const p = g.pasMotif[j], a = g.ps0[p], N = g.n[p]
          if (g.meta.routes[g.ligne[p]][0] !== e.ligne || g.meta.noms[g.arret[a + N - 1]] !== e.vers) continue
          for (let c = 0; c < g.nc[p]; c++) if (g.dep[g.ev0[p] + c * N + g.pasPos[j]] === e.dep) for (let x = g.pasPos[j] + 1; x < N; x++) if (g.arr[g.ev0[p] + c * N + x] === e.arr && g.meta.noms[g.arret[a + x]] === e.a) return true
        } return false }), JSON.stringify(e))
      }
      assert.equal(h + r.marches[1], r.arrivee); vus++; changements += r.etapes.length - 1
    }
  }
  t.diagnostic(`${vus} trajets, ${changements} changements`)
  assert.ok(vus > 80 && changements > 80)
})

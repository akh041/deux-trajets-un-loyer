// À vélo jusqu'à la gare : 100 adresses, comparées à un examen naïf qui suit les trains dans le sens du temps, gare par gare.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { publie, recherche } from '../outils/publie.mjs'
import { Raptor } from '../public/src/raptor.mjs'
import { plan } from '../public/src/marche.mjs'
import { VELO, aVelo, lireVelo } from '../public/src/velo.mjs'

const R = recherche(), V = lireVelo(publie('velo.serre'), R.lieux, R.reseau), VS = lireVelo(publie('soir/velo.serre'), R.lieux, R.soir.reseau)
const travail = [{ la: 48.8919, lo: 2.2385 }, { la: 48.8433, lo: 2.5837 }, { la: 48.7247, lo: 2.2590 }, { la: 48.8674, lo: 2.3636 }], H = 32400, SOIR = 64800
const adresses = Array.from({ length: 100 }, (_, n) => { const i = R.louables[Math.floor((n + .5) * R.louables.length / 100)]; return { la: R.lieux.la[i] + (n * 37 % 11 - 5) * 1.6e-4, lo: R.lieux.lo[i] + (n * 53 % 11 - 5) * 2.4e-4 } })

/** Secondes à vélo, recalculées depuis tous les carrés sans réutiliser le code de la page. */
function temps(ici, { gares, temps }, reseau) {
  const [x, y] = plan(ici.la, ici.lo), d = i => { const [u, v] = plan(R.lieux.la[i], R.lieux.lo[i]); return Math.hypot(u - x, v - y) }
  const V3 = R.louables.map(i => ({ i, d: d(i) })).filter(v => v.d < 600).sort((a, b) => a.d - b.d).slice(0, 3)
  return gares.map((arrets, k) => {
    const L = V3.map(v => ({ ...v, t: temps.get(v.i)?.find(q => q[0] === k)?.[1] })).filter(v => v.t !== undefined); if (!L.length) return Infinity
    const [gx, gy] = plan(reseau.la[arrets[0]] / 1e5, reseau.lo[arrets[0]] / 1e5), loin = (a, b) => Math.hypot(a - gx, b - gy)
    const t = Math.max(0, Math.round(L.reduce((s, v) => s + (v.t + (loin(x, y) - loin(...plan(R.lieux.la[v.i], R.lieux.lo[v.i]))) / 3) / (v.d + 30), 0) / L.reduce((s, v) => s + 1 / (v.d + 30), 0)))
    return t <= VELO.max ? t : Infinity
  })
}
const matin = new Raptor(R.reseau), soir = new Raptor(R.soir.reseau)

test('vélo : durée, gare commune et trajets égaux à un examen de toutes les gares, avec et sans retour', async t => {
  const buts = await Promise.all(travail.map(async q => ({ q, sortie: (await R.autour(q)).arrets(1), entree: (await R.soir.autour(q)).arrets(0) })))
  let possibles = 0, autreGare = 0
  for (const [n, ici] of adresses.entries()) {
    const { q, sortie, entree } = buts[n % 4], T = temps(ici, V, R.reseau), TS = temps(ici, VS, R.soir.reseau)
    /** Peut-on partir à vélo `m` minutes avant l'heure, prendre le train à la gare k et arriver à temps ? */
    const tient = (k, m) => { const r = matin.lancer(V.gares[k].map(s => [s, T[k] + 180]), H - m * 60); return sortie.some(([s, w]) => r[s] + w <= H) }
    const retour = Float64Array.from(soir.lancer(entree, SOIR)), minutesSoir = k => Math.ceil((Math.min(...VS.gares[k].map(s => retour[s])) + TS[k] + 180 - SOIR) / 60)
    const ouvertes = T.flatMap((s, k) => s < Infinity ? [k] : []), auPlusTard = new Map()
    let seul
    for (const avecRetour of [false, true]) {
      const r = await aVelo(R, V, VS, { heure: H, retour: avecRetour ? SOIR : null, critere: null }, q, ici)
      // aucune gare ne fait mieux, et la durée annoncée est atteinte
      let naif = Infinity
      for (const k of ouvertes) {
        if (avecRetour && !(TS[k] < Infinity)) continue
        let bas = auPlusTard.get(k), haut = 361 // le même le matin, avec ou sans retour : cherché une fois
        if (bas === undefined) { bas = 0; while (bas < haut) { const m = bas + haut >> 1; tient(k, m) ? haut = m : bas = m + 1 } auPlusTard.set(k, bas) }
        if (bas < 360) naif = Math.min(naif, avecRetour ? Math.ceil((bas + minutesSoir(k)) / 2) : bas)
      }
      if (r.duree < 360 || naif < 360) assert.equal(r.duree, naif, `adresse ${n}, retour ${avecRetour}`)
      if (r.duree === Infinity) continue
      possibles++
      assert.deepEqual(r.trajets.map(x => x.minutes), r.jours)
      const [a, s] = r.trajets, G = V.gares.findIndex(g => g.some(x => x === a.etapes[0].arrets[0]))
      assert.equal(a.marches[0], T[G] + 180); assert.equal(r.velo[0], T[G]); assert.ok(a.arrivee <= H)
      if (s) { assert.ok(VS.gares[G].includes(s.etapes.at(-1).arrets[1]), 'le retour passe par la gare où le vélo est resté'); assert.equal(s.marches[1], TS[G] + 180); if (r.gare !== seul) autreGare++ }
      else seul = r.gare
    }
  }
  assert.ok(possibles > 120)
  t.diagnostic(`${possibles} trajets à vélo sur 200 demandes ; compter le retour change la gare ${autreGare} fois`)
})

test('vélo : « souvent » et « parfois » encadrent les treize heures, et une adresse isolée est dite inconnue', async () => {
  const but = travail[0], p = { heure: H, retour: null }
  for (const ici of adresses.slice(0, 40)) {
    const s = await aVelo(R, V, VS, { ...p, critere: 'souvent' }, but, ici), f = await aVelo(R, V, VS, { ...p, critere: 'parfois' }, but, ici)
    assert.ok(s.duree <= f.duree)
  }
  assert.deepEqual(await aVelo(R, V, VS, { ...p, critere: null }, but, { la: 48.4, lo: 2.65, nom: 'forêt' }), { duree: Infinity, connu: false })
})

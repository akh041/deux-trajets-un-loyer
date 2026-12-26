// Ce que changent les hypothèses des jours rejoués : mêmes recherches, mêmes trajets, une hypothèse modifiée à la fois. Tirages reproductibles.
// node outils/sensibilite.mjs [--csv=public/mesures/sensibilite.csv]
import { readFileSync, writeFileSync } from 'node:fs'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { ici, ouvrir } from './periode.mjs'
import { lire } from '../public/src/reseau.mjs'
import { lireAcces, lireLieux } from '../public/src/lieux.mjs'
import { lirePortes } from '../public/src/rues.mjs'
import { Recherche, journee } from '../public/src/recherche.mjs'
import { lireRetards, INCONNU } from '../public/src/retards.mjs'
import { Jours, rejouer } from '../public/src/jours.mjs'
import { INF } from '../public/src/raptor.mjs'

const FILS = 3 // les hypothèses se partagent entre ces fils, 0,5 Go environ chacun

// Trains supprimés en 2025, en tout ou partie, déprogrammations de la veille non comprises (ART, feuille 10.2). Une suppression partielle compte ici comme totale.
const SUPPRIMES = { A: .02161 + .00673, B: .04722 + .04123, C: .02304 + .03937, D: .03945 + .04698, E: .03734 + .0468, H: .01943 + .0076, J: .02622 + .01141, K: .00975 + .00613, L: .0227 + .01471, N: .00831 + .00633, P: .0091 + .00867, R: .00989 + .00219, U: .02106 + .01586, V: .02484 + .00047 }
// Hypothèse, sans source : un métro sur dix a 3 min de retard ou plus, un tram ou un bus sur dix 5 min ou plus. Chaque véhicule garde son retard tout du long.
const METRO = 180 / Math.log(10), BUS = 300 / Math.log(10), TRAIN = 2
// Parties exploitées par la RATP, sans horaires observés : le RER A hors branches de Cergy et de Poissy, le RER B au sud de la gare du Nord (degrés × 100 000).
const RATP = { A: 4891500, B: 4887500 }

const VARIANTES = [
  ['Telle que publiée', {}],
  ['Trains supprimés au taux de 2025', { supprimer: 1 }],
  ['Métro, tram et bus parfois en retard', { urbains: 1 }],
  ['Aucun retard sur les parties RATP des RER A et B', { ratp: 0 }],
  ['Retards doublés sur les parties RATP des RER A et B', { ratp: 2 }],
  ['Suppressions, métro et bus en retard, parties RATP doublées', { supprimer: 1, urbains: 1, ratp: 2 }],
]
const P = (la, lo) => ({ la, lo }), CAS = [ // deux lieux de travail, plafonds ; 9 h et 18 h
  ['La Défense et Noisy-Champs', P(48.8919, 2.2385), P(48.8433, 2.5837), 60, 60, 1700], ['Massy et Saint-Denis', P(48.7247, 2.2590), P(48.9362, 2.3574), 75, 70, 1300],
  ['Roissy et gare de Lyon', P(49.0040, 2.5711), P(48.8443, 2.3744), 60, 60, 1500], ['Saint-Lazare et Montparnasse', P(48.8757, 2.3256), P(48.8404, 2.3198), 60, 60, 2500],
  ['Versailles et Bobigny', P(48.8014, 2.1301), P(48.9075, 2.4397), 75, 75, 1500], ['Cergy et Châtelet', P(49.0364, 2.0760), P(48.8583, 2.3470), 70, 60, 1500],
  ['Évry et Bercy', P(48.6239, 2.4290), P(48.8400, 2.3790), 60, 60, 1400], ['Créteil et Issy', P(48.7900, 2.4550), P(48.8240, 2.2730), 60, 60, 1600],
]

function hasard(graine) { return () => { graine = graine + 0x6D2B79F5 | 0; let t = Math.imul(graine ^ graine >>> 15, 1 | graine); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

/** Les jours d'un réseau, avec une variante des hypothèses. */
class JoursVaries extends Jours {
  constructor(trajets, retards, { supprimer, urbains, ratp }) {
    const g = trajets.reseau, nom = p => g.meta.routes[g.ligne[p]][0], J = retards.jours.length
    if (ratp !== undefined) {
      const minutes = retards.minutes.slice()
      for (let k = 0, p = 0; k < retards.evenement.length; k++) {
        const e = retards.evenement[k]; while (g.ev0[p + 1] <= e) p++
        if (g.la[g.arret[g.ps0[p] + (e - g.ev0[p]) % g.n[p]]] < (RATP[nom(p)] ?? 0)) for (let j = k * J; j < (k + 1) * J; j++) if (minutes[j] !== INCONNU) minutes[j] = Math.min(INCONNU - 1, minutes[j] * ratp)
      }
      retards = { ...retards, minutes }
    }
    super(trajets, retards)
    this.supprimer = supprimer; this.g = g; this.tauxDe = p => SUPPRIMES[nom(p)]
    this.urbains = urbains ? Array.from({ length: g.P }, (_, p) => p).filter(p => g.meta.routes[g.ligne[p]][1] !== TRAIN) : []
  }
  poser(j) {
    super.poser(j)
    const { g, reel, calcul } = this, tirer = hasard(j * 2 + (this.signe > 0 ? 1 : 0))
    const course = (p, c, change) => {
      const N = g.n[p], T = N * g.nc[p], e0 = g.ev0[p]
      for (let x = c * N; x < (c + 1) * N; x++) { change(e0 + x); if (calcul !== reel) { calcul.arr[e0 + T - 1 - x] = -reel.dep[e0 + x]; calcul.dep[e0 + T - 1 - x] = -reel.arr[e0 + x] } }
      reel.melange[p] = 1
    }
    if (this.supprimer) for (const [p] of this.motifs) for (let c = 0; c < g.nc[p]; c++) if (tirer() < this.tauxDe(p)) course(p, c, e => { reel.arr[e] = INF; reel.dep[e] = -INF })
    for (const p of this.urbains) for (let c = 0; c < g.nc[p]; c++) {
      const r = Math.round(-Math.log(1 - tirer()) * (g.meta.routes[g.ligne[p]][1] === 1 ? METRO : BUS))
      course(p, c, e => { reel.arr[e] = g.arr[e] + r; reel.dep[e] = g.dep[e] + r })
    }
  }
}

/** Une hypothèse sur FILS : une ligne par proposition, { x, nom, d, r, lieu, sansRival }. */
async function calculer(fil) {
  const lu = f => ouvrir(ici('public/donnees/' + f)), periode = d => ({ reseau: lire(lu(d + 'reseau.bin.gz'), new Uint16Array(lu(d + 'marche.bin.gz'))), acces: lireAcces(lu(d + 'acces.bin.gz')), portes: lirePortes(lu(d + 'portes.bin.gz')) })
  const { reseau, acces, portes } = periode('')
  const R = new Recherche({ reseau, acces, lieux: lireLieux(lu('lieux.bin.gz')), rues: { index: JSON.parse(readFileSync(ici('public/donnees/rues/index.json'))), portes, ouvrir: async n => lu(`rues/${n}.bin.gz`) } })
  R.ajouterSoir(periode('soir/'))
  const retards = [lireRetards(lu('retards.bin.gz'), R.reseau), lireRetards(lu('soir/retards.bin.gz'), R.soir.reseau)]

  const recherches = []
  for (const [nom, a, b, maxA, maxB, budget] of CAS) {
    const f = async q => journee(await R.trajets(q, 32400), await R.soir.trajets(q, 64800)), A = await f(a), B = await f(b), { mois } = R.loyers(45)
    const r = R.comparer(A.moyenne, B.moyenne, mois, { maxA, maxB, budget }, { a: A.pire, b: B.pire }), c = { a, b, heure: 32400, retour: 64800, mois, lieux: r.lieux }, D = []
    for (const p of r.propositions) { const chez = R.lieu(p.i), chezSoir = R.soir.lieu(p.i); D.push({ i: p.i, chez, chezSoir, l: p.l, ...await R.itineraires(c, chez, chezSoir) }) }
    recherches.push([nom, c, D])
  }
  for (let x = fil; x < VARIANTES.length; x += FILS) {
    const J = new JoursVaries(R, retards[0], VARIANTES[x][1]), JS = new JoursVaries(R.soir, retards[1], VARIANTES[x][1])
    for (const [nom, c, D] of recherches) (await rejouer(R, J, JS, c, D)).forEach((r, d) => parentPort.postMessage({ x, nom, d, r, lieu: R.lieux.communes[R.lieux.commune[D[d].i]].nom, sansRival: r.battus.reduce((s, v) => s - v, J.nombre) }))
  }
}
if (!isMainThread) await calculer(workerData)
else {
  const lignes = [], ordre = l => l.x * 1e6 + CAS.findIndex(c => c[0] === l.nom) * 1e3 + l.d
  await Promise.all(Array.from({ length: FILS }, (_, k) => new Promise((fini, rate) => new Worker(new URL(import.meta.url), { workerData: k }).on('message', l => lignes.push(l)).on('error', rate).on('exit', fini))))
  resumer(lignes.sort((a, b) => ordre(a) - ordre(b)))
}

function resumer(lignes) {
  const quantile = (v, q) => { const s = [...v].sort((x, y) => x - y); return s[Math.ceil(q * s.length) - 1] }, part = (v, f) => 100 * v.filter(f).length / v.length
  const base = lignes.filter(l => !l.x), N = base.length, fini = v => Math.min(v, 61) // 61 : plus d'une heure
  const trajets = l => ['a', 'b'].map(q => l.r[q]), aller = L => L.flatMap(l => trajets(l).map(([s]) => s)), soir = L => L.flatMap(l => trajets(l).map(([, s]) => s))
  const reference = { avance: aller(base).map(s => fini(s.avance)), parfois: soir(base).map(s => fini(s.parfois)), sansRival: base.map(l => l.sansRival) }
  console.log(`${CAS.length} recherches, ${N} propositions, ${2 * N} trajets dans chaque sens`)
  VARIANTES.forEach(([nom], x) => {
    const L = lignes.filter(l => l.x === x), m = { avance: aller(L).map(s => fini(s.avance)), parfois: soir(L).map(s => fini(s.parfois)), sansRival: L.map(l => l.sansRival) }
    console.log(`\n${nom}\n  à l'heure le matin, en moyenne : ${(aller(L).reduce((s, v) => s + v.aTemps, 0) / aller(L).length).toFixed(1)} jours sur 60`)
    for (const [k, titre, seuil] of [['avance', 'marge du matin (min)', 5], ['parfois', 'retard possible le soir (min)', 5], ['sansRival', 'jours sans rival', 5]]) {
      const e = m[k].map((v, i) => v - reference[k][i])
      console.log(`  ${titre} : médiane ${quantile(m[k], .5)}, 9e décile ${quantile(m[k], .9)}, 1er décile ${quantile(m[k], .1)} ; changement médian ${quantile(e, .5)}, en valeur absolue 9e décile ${quantile(e.map(Math.abs), .9)}, de plus de ${seuil} : ${part(e, v => Math.abs(v) > seuil).toFixed(0)} %`)
    }
    console.log(`  sans rival au moins 45 jours sur 60 : ${m.sansRival.filter(v => v >= 45).length} sur ${N}`)
  })
  const csv = process.argv.find(a => a.startsWith('--csv='))?.slice(6)
  if (csv) writeFileSync(csv, 'hypothese;recherche;lieu;jours_sans_rival;' + ['a', 'b'].map(q => `${q}_aller_a_l_heure;${q}_marge_min;${q}_retour_a_l_heure;${q}_retard_soir_min`).join(';') + '\n' +
    lignes.map(l => [VARIANTES[l.x][0], l.nom, l.lieu, l.sansRival, ...trajets(l).flatMap(([s, t]) => [s.aTemps, s.avance === Infinity ? 'plus de 60' : s.avance, t.aTemps, t.parfois === Infinity ? 'inconnu' : t.parfois])].join(';')).join('\n') + '\n')
}

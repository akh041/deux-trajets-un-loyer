// Les durées de trajet ont-elles trop changé d'un horaire à l'autre ? usage : node derive.mjs dossier_des_anciennes_donnees
// Un écart est normal (travaux, nouvelle ligne) ; un grand écart partout, ou des lieux devenus inaccessibles, trahit un fichier incomplet : sortie en erreur.
import { recherche } from './publie.mjs'

const LIMITES = { mediane: 1, p90: 6, perdus: 1 } // minutes, minutes, % des lieux, toutes destinations réunies
const LIEUX = { 'La Défense': [48.8919, 2.2385], 'Champs-sur-Marne': [48.8433, 2.5837], Massy: [48.7247, 2.259], 'Saint-Denis': [48.9362, 2.3574], Châtelet: [48.8586, 2.347], Roissy: [49.0097, 2.5479], Vélizy: [48.7817, 2.2187], 'Gare de Lyon': [48.8443, 2.3744], Évry: [48.6239, 2.4286], Cergy: [49.0364, 2.0765] }
const A = recherche(true, process.argv[2] + '/'), B = recherche(), tout = [], rang = (v, p) => v[Math.floor(v.length * p)]; let perdus = 0, gagnes = 0, atteints = 0
for (const [nom, [la, lo]] of Object.entries(LIEUX)) for (const [a, b, heure] of [[A, B, 32400], [A.soir, B.soir, 64800]]) {
  const x = await a.trajets({ la, lo }, heure), y = await b.trajets({ la, lo }, heure), e = []
  for (const i of A.louables) { if (x[i] < 180) { atteints++; if (y[i] >= 180) perdus++; else e.push(y[i] - x[i]) } else if (y[i] < 180) gagnes++ }
  const s = Float64Array.from(e).sort(); tout.push(...e.map(Math.abs))
  console.log(nom.padEnd(17), heure === 32400 ? 'matin' : 'soir ', e.length, 'lieux ; différence p10', rang(s, .1), 'médiane', rang(s, .5), 'p90', rang(s, .9), 'min')
}
const s = Float64Array.from(tout).sort(), r = { mediane: rang(s, .5), p90: rang(s, .9), perdus: 100 * perdus / atteints }
console.log('en tout,', (100 * tout.filter(e => e >= 1).length / tout.length).toFixed(1), '% de durées changées ; différence absolue médiane', r.mediane, 'min, p90', r.p90, 'min ; lieux perdus', r.perdus.toFixed(2), '%, gagnés', (100 * gagnes / atteints).toFixed(2), '%')
for (const k in LIMITES) if (!(r[k] <= LIMITES[k])) { console.error(`${k} : ${r[k]} au lieu de ${LIMITES[k]} au plus`); process.exitCode = 1 }

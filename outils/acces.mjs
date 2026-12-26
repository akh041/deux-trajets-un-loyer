// Marche de chaque lieu habité aux arrêts utiles.
// 1. node acces.mjs voies.osm.pbf i/n : morceau i sur n, dans construit/
// 2. node acces.mjs assembler : public/donnees/acces.bin.gz (lieux proposables seulement) et construit/acces.bin.gz (tous, pour comparer.mjs), puis comparaison avec la marche à tous les arrêts
// PERIODE=soir : marche des arrêts aux lieux, pour le retour
// Un arrêt est utile si, pour au moins une course, c'est là qu'il faut la prendre : ailleurs, on partirait de chez soi plus tôt.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { SOIR, construit, donnees, ici, ouvrir, tampon } from './periode.mjs'
import { Pietons, chargerReseau } from './marche.mjs'
import { lireLieux, lireAcces, departs } from '../public/src/lieux.mjs'
import { retourner } from '../public/src/reseau.mjs'
import { Raptor, departAuPlusTard, MARGE } from '../public/src/raptor.mjs'
import { LOCATAIRES_MIN } from '../public/src/recherche.mjs'

const MAX = 1800, PAS = 10 // 30 min de marche au plus, durées arrondies à 10 s
// Le soir, tout se calcule sur le réseau à l'envers : quitter le travail à 18 h y devient « arriver avant -18 h », et sortir d'une station, y entrer.
const LIMITE = SOIR ? -18 * 3600 : 9 * 3600
const lieux = lireLieux(ouvrir(ici('public/donnees/lieux.bin.gz')))
const reseau = () => { const g = chargerReseau(new Uint16Array(ouvrir(donnees('marche.bin.gz')))); return SOIR ? retourner(g) : g }

/** Arrêts où il vaut la peine de monter, parmi `proches` (Map arrêt -> secondes de marche). */
function utiles(g, proches) {
  const parMotif = new Map(), garde = new Set()
  for (const s of proches.keys()) for (let j = g.pas0[s]; j < g.pas0[s + 1]; j++) {
    const p = g.pasMotif[j], l = parMotif.get(p); l ? l.push(g.pasPos[j]) : parMotif.set(p, [g.pasPos[j]])
  }
  // marge[s] : retard au plus dont on peut descendre en s et faire encore mieux qu'en marchant, vers s ou l'une de ses correspondances
  const marges = new Map(), marge = s => {
    if (!marges.has(s)) {
      let m = proches.get(s)
      for (let j = g.lien0[s]; j < g.lien0[s + 1]; j++) m = Math.max(m, (proches.get(g.lienVers[j]) ?? Infinity) - g.lienDuree[j])
      marges.set(s, m - MARGE)
    }
    return marges.get(s)
  }
  for (const [p, pos] of parMotif) {
    pos.sort((a, b) => a - b)
    const N = g.n[p], a = g.ps0[p], w = pos.map(i => proches.get(g.arret[a + i])), m = pos.map(i => marge(g.arret[a + i]))
    for (let c = 0; c < g.nc[p]; c++) {
      const e = g.ev0[p] + c * N; let mieux = -Infinity, ou = -1
      for (let k = 0; k < pos.length; k++) {
        const i = pos[k], droit = g.droits[a + i]
        // descendre ici fait-il gagner du temps sur la marche seule ?
        if (ou >= 0 && droit & 2 && mieux > g.arr[e + i] - m[k]) garde.add(ou)
        if (droit & 1 && i < N - 1 && g.dep[e + i] - w[k] > mieux) { mieux = g.dep[e + i] - w[k]; ou = g.arret[a + i] }
        // l'arrêt suivant est trop loin à pied, ou la ligne continue : cette montée sert
        if (ou >= 0 && i < N - 1 && pos[k + 1] !== i + 1) garde.add(ou)
      }
    }
  }
  return garde
}

if (process.argv[2] === 'assembler') assembler()
else {
  const [pbf, part] = process.argv.slice(2), [i, n] = part.split('/').map(Number), T = Date.now()
  const g = reseau(), W = new Pietons(g, pbf), sortie = []
  // un lieu sur n : charge égale entre les morceaux. Par lieu : nombre, puis (arrêt, secondes, utile)
  for (let l = i; l < lieux.L; l += n) {
    const proches = new Map(W.autour(lieux.la[l], lieux.lo[l], MAX, +SOIR)), u = utiles(g, proches)
    sortie.push(proches.size)
    for (const [s, w] of [...proches].sort((a, b) => a[0] - b[0])) sortie.push(s, w, +u.has(s))
  }
  writeFileSync(construit(`acces-${i}-${n}.bin`), Buffer.from(Uint16Array.from(sortie).buffer))
  console.log(part, (Date.now() - T) / 1000 | 0, 's')
}

function assembler() {
  const noms = readdirSync(construit()).filter(f => /^acces-\d+-\d+\.bin$/.test(f)), n = +noms[0]?.match(/-(\d+)\.bin/)[1]
  if (noms.length !== n) throw new Error('morceaux incomplets ou mélangés : ' + noms)
  const M = Array.from({ length: n }, (_, i) => new Uint16Array(tampon(readFileSync(construit(`acces-${i}-${n}.bin`))))), pos = new Array(n).fill(0)
  const nombre = [], arret = [], marche = [], tout = { debut: [0], arret: [], marche: [] }
  for (let l = 0; l < lieux.L; l++) {
    const m = M[l % n]; let o = pos[l % n], avant = 0, k = 0
    for (let q = m[o++]; q > 0; q--, o += 3) {
      tout.arret.push(m[o]); tout.marche.push(m[o + 1])
      if (m[o + 2]) { arret.push(m[o] - avant); avant = m[o]; marche.push(Math.round(m[o + 1] / PAS)); k++ }
    }
    pos[l % n] = o; nombre.push(k); tout.debut.push(tout.arret.length)
  }
  ecrire(construit('acces.bin.gz'), nombre, arret, marche)
  const garde = [...nombre.keys()].filter(l => lieux.locataires[l] >= LOCATAIRES_MIN), debut = [0]; nombre.forEach((k, l) => debut.push(debut[l] + k))
  const extrait = T => garde.flatMap(l => T.slice(debut[l], debut[l + 1]))
  const taille = ecrire(donnees('acces.bin.gz'), nombre.map((k, l) => lieux.locataires[l] >= LOCATAIRES_MIN ? k : 0), extrait(arret), extrait(marche))
  console.log(tout.arret.length, 'accès, dont', arret.length, 'utiles ;', taille, 'octets gz pour', garde.length, 'lieux proposables ;', garde.filter(l => !nombre[l]).length, 'd’entre eux sans arrêt')
  comparer(tout, garde)
}

/** Écrit une table d'accès ; renvoie sa taille compressée. */
function ecrire(fichier, nombre, arret, marche) {
  if (Math.max(...nombre) > 255) throw new Error('trop d’arrêts utiles pour un octet : ' + Math.max(...nombre))
  const secs = [['nombre', 'uint8', Uint8Array.from(nombre)], ['arret', 'uint16', Uint16Array.from(arret)], ['marche', 'uint8', Uint8Array.from(marche)]]
  let tete = Buffer.from(JSON.stringify({ pas: PAS, max: MAX, secs: secs.map(([a, t, v]) => [a, t, v.length]) }))
  tete = Buffer.concat([tete, Buffer.alloc(-(tete.length + 4) & 3, 32)])
  const taille = Buffer.alloc(4); taille.writeUInt32LE(tete.length)
  const brut = Buffer.concat([taille, tete, ...secs.flatMap(([, , v]) => { const b = Buffer.from(v.buffer); return [b, Buffer.alloc(-b.length & 3)] })])
  const z = gzipSync(brut, { level: 9 })
  writeFileSync(fichier, z)
  return z.length
}

/** La table publiée donne-t-elle, pour les lieux proposables, les mêmes heures de départ que la marche à tous les arrêts ? */
function comparer(tout, garde) {
  const acces = lireAcces(ouvrir(donnees('acces.bin.gz')))
  const g = reseau(), inv = new Raptor(retourner(g)), ecarts = []
  let differents = 0, compares = 0
  for (let b = 0; b < 40; b++) {
    const but = Math.floor(lieux.L * (b + .5) / 40), sortie = []
    for (let j = tout.debut[but]; j < tout.debut[but + 1]; j++) sortie.push([tout.arret[j], tout.marche[j]])
    const montee = departAuPlusTard(inv, sortie, LIMITE), A = departs(tout, montee), B = departs(acces, montee), versBut = new Map(sortie)
    for (const l of garde) {
      // marche seule, en passant par un arrêt : l'interface la comptera à part
      let pied = -Infinity
      for (let j = tout.debut[l]; j < tout.debut[l + 1]; j++) pied = Math.max(pied, LIMITE - tout.marche[j] - (versBut.get(tout.arret[j]) ?? Infinity))
      const a = Math.max(A[l], pied), e = a - Math.max(B[l], pied)
      if (a < LIMITE - 3 * 3600) continue
      compares++
      if (e > 60) differents++
      ecarts.push(Math.abs(e))
    }
  }
  ecarts.sort((a, b) => a - b)
  console.log(compares, 'trajets comparés ; écart absolu médian', ecarts[compares >> 1], 's, p99', ecarts[compares * .99 | 0], 's, max', ecarts.at(-1), 's ;', differents, 'perdent plus de 60 s')
}

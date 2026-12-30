// Rues autour d'une adresse, dans le navigateur : tuiles du graphe piéton (outils/rues.mjs) chargées à la demande.
import { sections } from './reseau.mjs'
import { Marcheur, PAS, plan, relier } from './marche.mjs'

/** Pas d'une chaîne : nœud nouveau ou déjà vu, avec ou sans rue depuis le précédent ; puis les attributs. */
export const OP = { nouveau: 1, rue: 2, escalier: 4, prive: 8, feu: 16, bord: 32, sous: 64 }

/** Tuiles qui contiennent toutes les rues à moins de `rayon` mètres de (x, y). */
export function tuilesAutour(x, y, rayon, cote) {
  const r = [], i = v => Math.floor(v / cote)
  for (let u = i(x - rayon); u <= i(x + rayon); u++) for (let v = i(y - rayon); v <= i(y + rayon); v++) {
    const dx = Math.max(u * cote - x, 0, x - (u + 1) * cote), dy = Math.max(v * cote - y, 0, y - (v + 1) * cote)
    if (dx * dx + dy * dy <= rayon * rayon) r.push(u + '_' + v)
  }
  return r
}

/** Assemble des tuiles [[nom, ArrayBuffer]] : graphe pour `Marcheur`, et `noeud` : nom -> numéros dans ce graphe. */
export function assembler(tuiles) {
  const X = [], Y = [], feu = [], A = [], bords = new Map(), noeud = new Map()
  let quantum = 1
  for (const [nom, ab] of tuiles) {
    const { meta, s } = sections(ab), ici = []
    quantum = meta.quantum
    let x = meta.x, y = meta.y, avant = -1, d = 0, r = 0
    const signe = v => v & 1 ? -(v + 1) / 2 : v / 2
    for (const op of s.op) {
      let n
      if (op & OP.nouveau) {
        x += signe(s.dxb[d] | s.dxh[d] << 8); y += signe(s.dyb[d] | s.dyh[d] << 8); d++
        const cle = x * 2 ** 24 + y
        n = op & OP.bord ? bords.get(cle) : undefined
        if (n === undefined) { n = X.push(x * quantum) - 1; Y.push(y * quantum); feu.push(op & OP.feu ? 1 : 0); if (op & OP.bord) bords.set(cle, n) }
        ici.push(n)
      } else { n = ici[ici.length - 1 - (s.refb[r] | s.refh[r] << 8)]; r++ }
      if (op & OP.rue) A.push(avant, n, Math.hypot(X[avant] - X[n], Y[avant] - Y[n]) / PAS.vitesse * (op & OP.escalier ? PAS.escalier : 1), (op & OP.prive ? 1 : 0) + (op & OP.sous ? 2 : 0))
      avant = n
    }
    noeud.set(nom, ici)
  }
  return { x: Float32Array.from(X), y: Float32Array.from(Y), feu: Uint8Array.from(feu), ...relier(X.length, A), noeud }
}

/** Lit portes.bin : accès aux arrêts, rangés par tuile. */
export const lirePortes = ab => lireBloc(ab).parTuile
/** Le même fichier, avec la liste de ses `tuiles`, même sans arrêt. */
export function lireBloc(ab) {
  const { meta, s } = sections(ab), parTuile = new Map()
  for (let i = 0; i < s.tuile0.length; i++) {
    const v = c => s[c + 0][i] | s[c + 8][i] << 8, nom = meta.tuiles[v('tuile')], l = parTuile.get(nom) ?? [], a = v('a'), z = v('b')
    l.push({ arret: v('arret'), a, b: a + (z & 1 ? -(z + 1) / 2 : z / 2), ta: v('ta'), tb: v('tb'), p: v('p'), station: [v('entrer'), v('sortir')] })
    parTuile.set(nom, l)
  }
  return { tuiles: meta.tuiles, parTuile }
}
const FERME = 65535

/** Tuiles existantes à lire pour marcher `max` secondes autour d'une adresse. */
export function tuilesDe(la, lo, max, index) {
  const existe = new Set(index.tuiles)
  return tuilesAutour(...plan(la, lo), max * PAS.vitesse, index.cote).filter(n => existe.has(n))
}

/** Assemble les tuiles nommées et y prépare la marche : { g, M }. */
async function ouvrirRues(noms, ouvrir) {
  const g = assembler(await Promise.all(noms.map(async n => [n, await ouvrir(n)])))
  return { g, M: new Marcheur(g) }
}
/** Secondes de marche déjà calculées par `M.explorer` jusqu'à un point, Infinity au-delà de `max`. */
const jusqua = (M, max, la, lo) => { const t = Math.min(Infinity, ...M.accrocher(...plan(la, lo)).map(d => M.temps(d))); return t <= max ? Math.round(t) : Infinity }

const ACCES_GARE = 600 // m : en Île-de-France, l'accès le plus loin du centre de sa gare est à 443 m (Orly)
/** Marche depuis les accès d'une gare en (la, lo), dont `quais` (Set) sont les arrêts, sans le temps passé à l'intérieur : fonction (la, lo) -> secondes, Infinity au-delà de `max`. */
export async function marcheDepuisGare(la, lo, quais, max, { index, portes, ouvrir }) {
  const noms = tuilesDe(la, lo, max + ACCES_GARE / PAS.vitesse, index), { g, M } = await ouvrirRues(noms, ouvrir), departs = []
  for (const n of noms) for (const p of portes.get(n) ?? []) if (quais.has(p.arret)) { const ici = g.noeud.get(n); departs.push({ n: ici[p.a], t: p.ta, p: p.p }, { n: ici[p.b], t: p.tb, p: p.p }) }
  M.explorer(departs, max)
  return (la, lo) => jusqua(M, max, la, lo)
}

/** Marche autour d'une adresse, à `max` secondes au plus. `ouvrir(nom)` rend le contenu décompressé d'une tuile ; `index` : { cote, tuiles }. */
export async function ruesAutour(la, lo, max, { index, portes, ouvrir }) {
  const [x, y] = plan(la, lo), noms = tuilesDe(la, lo, max, index)
  const { g, M } = await ouvrirRues(noms, ouvrir)
  M.explorer(M.accrocher(x, y), max)
  return {
    noms,
    /** [[arrêt, secondes]] ; sens 0 : on va y prendre un véhicule, 1 : on en vient. */
    arrets(sens) {
      const r = new Map()
      for (const n of noms) for (const p of portes.get(n) ?? []) if (p.station[sens] !== FERME) {
        const ici = g.noeud.get(n), t = p.station[sens] + Math.min(M.temps({ n: ici[p.a], t: p.ta, p: p.p }), M.temps({ n: ici[p.b], t: p.tb, p: p.p }))
        if (t <= max && t < (r.get(p.arret) ?? Infinity)) r.set(p.arret, t)
      }
      return [...r].map(([s, t]) => [s, Math.round(t)])
    },
    /** Marche directe jusqu'à un point, Infinity au-delà de `max`. */
    vers: (la, lo) => jusqua(M, max, la, lo),
    /** Secondes jusqu'à l'accès le plus proche d'une gare, dont `quais` (Set) sont les arrêts, sans le temps passé à l'intérieur ; Infinity au-delà de `max`. */
    acces(quais) {
      let r = Infinity
      for (const n of noms) for (const p of portes.get(n) ?? []) if (quais.has(p.arret)) { const ici = g.noeud.get(n); r = Math.min(r, M.temps({ n: ici[p.a], t: p.ta, p: p.p }), M.temps({ n: ici[p.b], t: p.tb, p: p.p })) }
      return r <= max ? Math.round(r) : Infinity
    }
  }
}

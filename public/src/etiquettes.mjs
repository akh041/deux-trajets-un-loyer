// Le placement des noms et des loyers sur la carte, sans qu'ils se couvrent.
/** Où poser l'étiquette de taille `l` × `t` d'un point : autour de lui, ou sur lui pour les simples loyers. */
const BOITES = { sur: (l, t) => [-l / 2, -t / 2], haut: (l, t) => [-l / 2, -t - 13], bas: (l, t) => [-l / 2, 13], droite: (l, t) => [15, -t / 2], gauche: (l, t) => [-l - 15, -t / 2] }
/** De combien une étiquette posée au-dessus ou au-dessous glisse de côté, pour ne pas sortir du cadre. */
export const glisse = (p, c, cadre) => cadre && (c === 'haut' || c === 'bas') ? Math.max(-p.l / 2 + 11, Math.min(p.l / 2 - 11, Math.max(p.l / 2 + 4 - p.x, Math.min(0, cadre.l - 4 - p.x - p.l / 2)))) : 0
/**
 * Range des étiquettes sans qu'aucune en couvre une autre. `P`, par ordre d'importance : { x, y, l, t, cotes, reste }, `cotes` à essayer dans l'ordre. Rend le côté de chacune ;
 * null quand rien n'est libre, sauf pour celles qui doivent rester lisibles (`reste`), posées là où elles gênent le moins. Une étiquette qui sort du `cadre` { l, t } gêne autant que si elle en couvrait une autre. Les points d'une étiquette posée à côté sont protégés aussi.
 */
export function ranger(P, cadre) {
  const pris = P.filter(p => p.reste).map(p => [p.x - 11, p.y - 11, p.x + 11, p.y + 11, p])
  const boite = (p, c) => { const [x0, y] = BOITES[c](p.l, p.t), x = x0 + glisse(p, c, cadre); return [p.x + x, p.y + y, p.x + x + p.l, p.y + y + p.t] }
  const gene = (b, p) => pris.reduce((s, q) => q[4] === p ? s : s + Math.max(0, Math.min(b[2], q[2]) - Math.max(b[0], q[0]) + 4) * Math.max(0, Math.min(b[3], q[3]) - Math.max(b[1], q[1]) + 4), 0)
  const sort = b => !cadre ? 0 : Math.max(0, -b[0], b[2] - cadre.l) * (b[3] - b[1]) + Math.max(0, -b[1], b[3] - cadre.t) * (b[2] - b[0])
  return P.map(p => {
    const [cout, cote] = p.cotes.map(c => [gene(boite(p, c), p) + (p.reste ? sort(boite(p, c)) : 0), c]).reduce((x, y) => y[0] < x[0] ? y : x)
    if (cout && !p.reste) return null
    pris.push([...boite(p, cote), p]); return cote
  })
}

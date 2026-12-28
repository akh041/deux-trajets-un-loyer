// Compromis entre le trajet de A, le trajet de B et le loyer : loyer pour une surface, front de Pareto, choix de propositions, prix de la minute.

/** Surfaces acceptées, et surfaces auxquelles l'ANIL estime ses loyers (T1-T2 et T3 ou plus). */
export const SURFACE = { min: 20, max: 100, petit: 37, grand: 72 }
const borner = (v, a, b) => Math.min(b, Math.max(a, v))

/**
 * De l'estimation de l'ANIL (logement vide, 3e trimestre 2025) au loyer d'une annonce d'aujourd'hui. Aucun de ces nombres n'est réglé sur des loyers de contrôle.
 * `date` : mois du dernier indice connu, donc des loyers affichés. `hausse` : indice des loyers de l'Insee, secteur libre, agglomération parisienne (série 010600352), 108,5 en juillet 2025 et 109,8 en octobre 2026.
 * `meuble`, `part` : ANIL, « L'essor de la location meublée de longue durée », octobre 2026, agglomération de Paris. À logement comparable, un meublé
 * « dépasse 15 % » de plus qu'un vide ; plus de 55 % des annonces de 2025 sont meublées. Les deux sont des planchers : l'ANIL ne publie pas la valeur exacte.
 */
export const ANNONCE = { date: 'octobre 2026', hausse: 109.8 / 108.5, meuble: 1.15, part: .55 }
const { hausse, meuble, part } = ANNONCE
/** `m2` : facteur du loyer central. `melange` : [part des annonces, facteur], pour la dispersion ; `tous` réunit vides et meublés dans leurs proportions. */
export const LOCATIONS = {
  vide: { m2: hausse, melange: [[1, hausse]] },
  meuble: { m2: hausse * meuble, melange: [[1, hausse * meuble]] },
  tous: { m2: hausse * (1 + (meuble - 1) * part), melange: [[1 - part, hausse], [part, hausse * meuble]] },
}
const BRUT = { m2: 1, melange: [[1, 1]] }
/**
 * À Paris, nos sources de contrôle se contredisent : LocService est proche de nos loyers, 123 Loger de 12 à 16 % au-dessus (écarts médians pour une ou deux pièces, voir la méthode).
 * Les loyers ne sont pas corrigés pour autant, faute de savoir qui a raison ; mais un lieu dont le loyer augmenté de `a` dépasse le budget est signalé « peut-être hors budget ».
 */
export const PARIS = { de: 1.12, a: 1.16 }

/**
 * L'intervalle de l'ANIL doit contenir 95 % des annonces, autour d'un loyer de loi log-normale : il s'étend sur 2 x 1,96 écarts-types.
 * Mais l'ANIL a retiré les annonces à plus de deux écarts-types de son modèle, ce qui réduit l'écart-type d'une loi normale à 0,88 fois sa valeur : on le rétablit.
 */
const INTERVALLE = 2 * 1.96 * .8796
/** Fonction de répartition de la loi normale centrée réduite, à 1e-7 près (Numerical Recipes, erfc). */
function normale(x) {
  const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + z / 2)
  const r = t / 2 * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (.37409196 + t * (.09678418 + t * (-.18628806 + t * (.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-.82215223 + t * .17087277)))))))))
  return x < 0 ? r : 1 - r
}
/** Part des annonces à `prix` €/mois ou moins, de 0 à 1. `loi` : { ecart (écart-type du logarithme), melange: [[part, loyer médian]] }, rendue par `loyer`. */
export const portee = ({ ecart, melange }, prix) => melange.reduce((s, [p, m]) => s + p * normale(Math.log(prix / m) / ecart), 0)
/** Loyer sous lequel se trouve la part `q` des annonces. */
export function quantile(loi, q) {
  let a = loi.melange[0][1] * Math.exp(-6 * loi.ecart), b = loi.melange.at(-1)[1] * Math.exp(6 * loi.ecart)
  for (let k = 0; k < 50; k++) { const m = (a + b) / 2; if (portee(loi, m) < q) a = m; else b = m }
  return (a + b) / 2
}
/** Fourchette affichée : huit annonces sur dix. */
export const fourchette = loi => ({ bas: quantile(loi, .1), haut: quantile(loi, .9) })

/**
 * Loyer mensuel charges comprises { m2, mois, loi (dispersion des annonces, voir `portee`), extrapole } d'une commune de lieux.bin pour `surface` m².
 * `location` : 'vide', 'meuble' ou 'tous' (LOCATIONS) ; sans elle, l'estimation de l'ANIL telle quelle.
 * Entre 37 et 72 m², le loyer au m² suit une puissance de la surface qui passe par les deux estimations de l'ANIL.
 * Au-delà, la pente est bornée ; sous 37 m² elle vaut au moins -0,25, comme à Paris entre une et deux pièces (OLAP 2025).
 */
export function loyer({ petit, grand }, surface, location) {
  const L = Math.log, x = borner(L(surface / SURFACE.petit) / L(SURFACE.grand / SURFACE.petit), 0, 1)
  const pente = L(grand.m2 / petit.m2) / L(SURFACE.grand / SURFACE.petit)
  const hors = surface < SURFACE.petit ? (surface / SURFACE.petit) ** borner(pente, -.5, -.25)
    : surface > SURFACE.grand ? (surface / SURFACE.grand) ** borner(pente, -.5, 0) : 1
  const f = location ? LOCATIONS[location] : BRUT, v = cle => Math.exp((1 - x) * L(petit[cle]) + x * L(grand[cle])), brut = v('m2') * hors, m2 = brut * f.m2
  return { m2, mois: m2 * surface, loi: { ecart: L(v('haut') / v('bas')) / INTERVALLE, melange: f.melange.map(([p, k]) => [p, brut * k * surface]) }, extrapole: hors !== 1 }
}

/** Un loyer (voir `loyer`) multiplié par `k`, dispersion comprise : l'ajustement que l'utilisateur tire de ses annonces (voir calage.mjs). */
export const ajuster = (d, k) => k === 1 ? d : { ...d, m2: d.m2 * k, mois: d.mois * k, loi: { ...d.loi, melange: d.loi.melange.map(([p, m]) => [p, m * k]) } }

/**
 * Annonces d'appartements vides que l'ANIL a comptées dans la commune, sans les doublons, du 1er janvier 2019 au 30 septembre 2025, soit `MOIS` mois : { annonces, parMois, rare }.
 * Seule compte la taille la plus proche de `surface` : une ou deux pièces, ou trois et plus. `rare` : moins d'une annonce par mois, ce qui laisse peu de chances d'en voir une pendant une recherche.
 */
export const MOIS = 81
export const petite = surface => surface < Math.sqrt(SURFACE.petit * SURFACE.grand)
export function offres({ petit, grand }, surface) { const { annonces } = petite(surface) ? petit : grand; return { annonces, parMois: annonces / MOIS, rare: annonces < MOIS } }

/** Classes de surface du recensement (m²) ; les deux bouts, ouverts, sont fermés à 10 et 160 m². */
const CLASSES = [10, 30, 40, 60, 80, 100, 120, 160]
/**
 * Appartements d'au moins `surface` m² reloués par mois dans la commune `c` à `prix` €/mois charges comprises ou moins, d'après `c.locations` (Insee : par an et par classe de surface, voir outils/locations.py).
 * Dans une classe, les surfaces sont supposées réparties également ; le prix de chaque morceau est celui de son milieu, tous les 5 m² au plus, avec la dispersion des annonces. `ajustement` : facteur de tous les loyers.
 */
export function locations(c, surface, location = 'tous', prix = Infinity, ajustement = 1) {
  let n = 0
  for (const etat of location === 'tous' ? ['vide', 'meuble'] : [location]) c.locations[etat].forEach((an, k) => {
    const bas = Math.max(CLASSES[k], surface), haut = CLASSES[k + 1], pas = Math.ceil((haut - bas) / 5)
    if (an) for (let j = 0; j < pas; j++) n += an / 12 * (haut - bas) / pas / (haut - CLASSES[k]) * (prix < Infinity ? portee(ajuster(loyer(c, bas + (j + .5) * (haut - bas) / pas, etat), ajustement).loi, prix) : 1)
  })
  return n
}

/** Finesse de la comparaison : une minute, dix euros par mois. En dessous, deux lieux se valent, vu la précision des données. */
export const PAS_LOYER = 10

/**
 * Lieux qu'aucun autre ne bat à la fois sur a, b (minutes entières) et l (€/mois) : [{ a, b, l, i, egaux }], du moins cher au plus cher.
 * `poids[i]` départage les lieux de mêmes valeurs ; `egaux` : tous les lieux à ces valeurs, le mieux doté d'abord.
 * `indices` : lieux comparés, chacun avec a et b finis.
 */
export function front(a, b, l, poids, indices) {
  const ordre = Array.from(indices).sort((i, j) => l[i] - l[j] || a[i] - a[j] || b[i] - b[j] || poids[j] - poids[i] || i - j), r = []
  const mieux = [] // mieux[t] : plus petit b vu parmi les lieux déjà lus dont a <= t (donc pas plus chers)
  let dernier = null
  for (const i of ordre) {
    if (dernier && l[i] === dernier.l && a[i] === dernier.a && b[i] === dernier.b) { dernier.egaux.push(i); continue }
    while (mieux.length <= a[i]) mieux.push(mieux.length ? mieux[mieux.length - 1] : Infinity)
    if (mieux[a[i]] <= b[i]) continue
    for (let t = a[i]; t < mieux.length && mieux[t] > b[i]; t++) mieux[t] = b[i]
    r.push(dernier = { a: a[i], b: b[i], l: l[i], i, egaux: [i] })
  }
  return r
}

/**
 * Façons de juger un lieu, en €/mois : loyer + gêne du trajet de A + gêne du trajet de B.
 * va, vb : valeur d'une minute, de 2 à 32 €/mois (3 à 48 €/h pour 40 trajets par mois). Trois formes de gêne :
 * 'egale' (chaque minute pèse autant), 'lasse' (la minute pèse de plus en plus, va ou vb à 45 min), 'equite' (en plus, 8 €/min pour le plus long des deux trajets).
 */
const VALEURS = Array.from({ length: 9 }, (_, k) => 2 * 2 ** (k / 2))
export const GOUTS = VALEURS.flatMap(va => VALEURS.flatMap(vb => ['egale', 'lasse', 'equite'].map(forme => ({ va, vb, forme }))))
export const cout = ({ a, b, l }, { va, vb, forme }) => forme === 'lasse' ? l + (va * a * a + vb * b * b) / 90 : l + va * a + vb * b + (forme === 'equite' ? 8 * Math.max(a, b) : 0)

const total = p => p.a + p.b, EXTREMES = { cher: p => p.l, total, long: p => Math.max(p.a, p.b) }
/** Rang dans `F` du lieu le moins cher, de celui au plus petit total des trajets (`total`) et de celui où le plus long des deux est le plus court (`long`). À égalité : le plus petit total, puis le moins cher. */
export const extremes = F => Object.fromEntries(Object.entries(EXTREMES).map(([nom, f]) => [nom, F.reduce((m, p, j) => (f(p) - f(F[m]) || total(p) - total(F[m])) < 0 ? j : m, 0)]))

/** Un lieu voisin du meilleur choix, à moins de tant d'€/mois pour au moins un goût, mérite encore d'être proposé. */
const PROCHE = 50

/**
 * Au plus `max` lieux du front : { choix: [{ ...lieu, essentiel }], regret }.
 * D'abord les trois extrêmes que la page étiquette (EXTREMES), puis les essentiels, le moins de lieux possible pour qu'aucun goût n'y perde plus d'un pas de loyer (méthode gloutonne, puis retrait des inutiles).
 * Puis, pour élargir la recherche, une proposition par secteur encore absent, si elle est presque aussi bonne pour un goût au moins.
 * `regret` : perte la plus forte, en €/mois, entre le meilleur lieu du front et la meilleure proposition. `secteur(p)` : commune du lieu. `tenus` : rangs dans `F` de lieux à garder aussi (voir `visiter`).
 */
export function choisir(F, secteur, max = 15, gouts = GOUTS, tenus = []) {
  if (!F.length) return { choix: [], regret: 0 }
  const C = gouts.map(g => F.map(p => cout(p, g))), ideal = C.map(c => c.reduce((m, v) => Math.min(m, v)))
  const ecart = F.map((_, j) => C.reduce((m, c, k) => Math.min(m, c[j] - ideal[k]), Infinity)) // au goût qui convient le mieux à ce lieu
  const candidats = [...F.keys()].filter(j => !ecart[j])
  const pertes = S => C.map((c, k) => S.reduce((m, j) => Math.min(m, c[j]), Infinity) - ideal[k]), pire = S => Math.max(...pertes(S))
  const somme = S => pertes(S).reduce((s, v) => s + v * v, 0) // les grosses pertes pèsent plus que les petites
  const fixes = [...new Set([...Object.values(extremes(F)), ...tenus])]
  let S = [...fixes]
  while (S.length < max && candidats.some(j => !S.includes(j)) && pire(S) > PAS_LOYER) {
    let mieux = -1, m = Infinity
    for (const j of candidats) if (!S.includes(j)) { const v = somme([...S, j]); if (v < m) { m = v; mieux = j } }
    S.push(mieux)
  }
  for (const j of S.filter(j => !fixes.includes(j))) { const sans = S.filter(i => i !== j); if (sans.length && pire(sans) <= PAS_LOYER) S = sans }
  const essentiels = new Set(S), vus = new Set(S.map(j => secteur(F[j])))
  for (const j of [...F.keys()].sort((i, j) => ecart[i] - ecart[j])) {
    if (S.length >= max || ecart[j] > PROCHE) break
    if (!vus.has(secteur(F[j]))) { S.push(j); vus.add(secteur(F[j])) }
  }
  return { choix: S.sort((i, j) => i - j).map(j => ({ ...F[j], essentiel: essentiels.has(j) })), regret: pire(S) }
}

/** Les lieux de `F` qui battent `p` : au moins aussi bien sur a, b et l, mieux sur l'un des trois. Celui qui le bat du plus d'abord, chaque minute comptée 10 €. */
export function battants(F, p) {
  const gain = q => 10 * (Math.min(p.a, 360) - q.a + Math.min(p.b, 360) - q.b) + p.l - q.l // un trajet impossible compte 6 h
  return F.filter(q => q.a <= p.a && q.b <= p.b && q.l <= p.l && (q.a < p.a || q.b < p.b || q.l < p.l)).sort((q, r) => gain(r) - gain(q))
}

/** Trois lieux au plus pour montrer ce qui bat une annonce, parmi ses `battants` : celui qui la bat du plus, le moins cher, le plus court ; du moins cher au plus cher. */
export function meilleurs(M) {
  const min = f => M.reduce((m, q) => f(q) < f(m) ? q : m)
  return M.length ? [...new Set([M[0], min(q => q.l), min(q => q.a + q.b)])].sort((q, r) => q.l - r.l) : []
}
export const PRES = { minutes: 5, euros: 50 } // en dessous des deux, l'écart est plus petit que la précision des durées et des loyers
/** Les `meilleurs` qui battent `p` le font-ils tous de trop peu pour que ce soit sûr ? */
export const auNiveau = (p, mieux) => mieux.length > 0 && mieux.every(q => Math.min(p.a, 360) + Math.min(p.b, 360) - q.a - q.b < PRES.minutes && p.l - q.l < PRES.euros)

/**
 * Prix d'une minute de moins depuis `p` : { prix (€/mois par minute), minutes, euros, vers } ; null si aucun lieu du front ne le permet.
 * `qui` : 'a' ou 'b' (sans que l'autre y perde), ou 'total' (somme des deux trajets, l'un peut y perdre, et le loyer ne baisse pas).
 * Le lieu retenu est celui où la minute coûte le moins, parmi ceux qui font gagner au moins `PRES.minutes` s'il y en a : un gain plus petit est de l'ordre de l'erreur sur les durées.
 */
export function prixMinute(F, p, qui) {
  let r = null; const net = m => m >= PRES.minutes
  for (const q of F) {
    if (qui === 'total' ? q.l < p.l : q[qui === 'a' ? 'b' : 'a'] > p[qui === 'a' ? 'b' : 'a']) continue
    const minutes = qui === 'total' ? p.a + p.b - q.a - q.b : p[qui] - q[qui]
    if (minutes <= 0) continue
    const euros = q.l - p.l, prix = euros / minutes
    if (!r || net(minutes) > net(r.minutes) || net(minutes) === net(r.minutes) && (prix < r.prix || prix === r.prix && minutes > r.minutes)) r = { prix, minutes, euros, vers: q }
  }
  return r
}
/** Un échange qui saute aux yeux : au plus tant d'€/mois en plus (l'écart qui ne suffit pas à départager deux loyers estimés), au moins tant de minutes en moins sur la somme des deux trajets. Mesuré sur 55 recherches : une fiche sur dix, une liste sur deux. */
export const AUBAINE = { euros: PRES.euros, minutes: 20 }
/** Le meilleur de ces échanges depuis `p`, sans allonger aucun des deux trajets : { minutes, euros, vers }, ou null. Le meilleur : chaque minute comptée 10 €. */
export function aubaine(F, p) {
  const gain = q => 10 * (p.a + p.b - q.a - q.b) - q.l
  const q = F.filter(q => q.l >= p.l && q.l - p.l <= AUBAINE.euros && q.a <= p.a && q.b <= p.b && p.a + p.b - q.a - q.b >= AUBAINE.minutes).sort((x, y) => gain(y) - gain(x))[0]
  return q ? { minutes: p.a + p.b - q.a - q.b, euros: q.l - p.l, vers: q } : null
}
/** Le lieu moins cher que `p` dont le total des deux trajets est le plus court, s'il bat celui de `p` : { minutes, euros (économisés), vers } ; il allonge forcément l'un des deux trajets. */
export function moinsCher(F, p) {
  const total = q => q.a + q.b, q = F.filter(q => q.l < p.l && total(q) < total(p)).sort((x, y) => total(x) - total(y) || x.l - y.l)[0]
  return q ? { minutes: total(p) - total(q), euros: p.l - q.l, vers: q } : null
}

/**
 * Départage quelques logements { a, b (minutes finies), l (€/mois), m2 } : pour chacun, { battu, de, a }.
 * `battu` : rang d'un autre, au moins aussi bien sur les deux trajets, le loyer et la surface, et mieux sur l'un des quatre ; null si aucun.
 * `de`, `a` : quand une minute de trajet, pour A ou pour B, vaut entre `de` et `a` €/mois, c'est lui qui a le plus petit loyer + trajets (la surface ne compte pas) ; null s'il n'est jamais en tête.
 */
export function arbitrer(L) {
  const bat = (q, p) => q.a <= p.a && q.b <= p.b && q.l <= p.l && q.m2 >= p.m2 && (q.a < p.a || q.b < p.b || q.l < p.l || q.m2 > p.m2)
  const battu = L.map(p => L.reduce((m, q, j) => bat(q, p) && (m === null || bat(q, L[m])) ? j : m, null)) // un logement lui-même non battu
  return L.map((p, i) => {
    let de = 0, a = battu[i] === null ? Infinity : 0
    for (const q of L) {
      const minutes = total(q) - total(p), euros = p.l - q.l
      if (minutes > 0) de = Math.max(de, euros / minutes)
      else if (minutes < 0) a = Math.min(a, euros / minutes)
      else if (euros > 0) a = 0
    }
    return { battu: battu[i], ...de < a ? { de, a } : { de: null, a: null } }
  })
}

/**
 * Ce que choisiraient A, B, puis les deux ensemble, parmi les logements `L` { a, b, l, m2 }.
 * `V.a`, `V.b` : { minute, m2 }, ce que chacun paierait de sa poche, par mois, pour une minute de moins sur son propre trajet et pour un m² de plus ; `m2` null compte pour 0, `minute` null : pas d'avis.
 * Coût pour l'un = moitié du loyer + ses minutes - la surface, à ses prix ; coût commun = somme des deux.
 * Pour chaque vue { a, b, commun }, null s'il manque un avis : `choix` (rang du coût le plus bas), `ecarts` (€/mois de plus que ce choix, pour chacun), `suivant` (rang du deuxième, null s'il est seul).
 */
export function departager(L, V) {
  const cout = q => V[q].minute === null ? null : L.map(p => p.l / 2 + V[q].minute * p[q] - (V[q].m2 ?? 0) * p.m2)
  const a = cout('a'), b = cout('b'), commun = a && b && a.map((v, i) => v + b[i]), EGAL = 1e-6
  // à égalité : le meilleur pour les deux, puis un logement que nul ne bat
  const vue = C => {
    if (!C || !L.length) return null
    const avant = (i, j) => { const e = C[i] - C[j], f = commun ? commun[i] - commun[j] : 0; return Math.abs(e) > EGAL ? e : Math.abs(f) > EGAL ? f : L[i].l - L[j].l || total(L[i]) - total(L[j]) || L[j].m2 - L[i].m2 || i - j }
    const [choix, suivant = null] = L.map((_, i) => i).sort(avant)
    return { choix, suivant, ecarts: C.map(v => Math.max(0, v - C[choix])) }
  }
  return { a: vue(a), b: vue(b), commun: vue(commun) }
}

/**
 * Ce que vaut une minute de trajet, en €/mois, pour qui ne l'a pas dit : notre réglage de départ, pas un avis.
 * Pour ses projets de transport, l'État compte 15,5 € de 2022 par heure de trajet domicile-travail en Île-de-France (référentiel DGITM, cité par l'IGEDD, rapport 014363-01, tableau 1) : 10,3 €/mois par minute, à 40 trajets par mois.
 */
export const MINUTE = 10
/** Loyer et trajets réunis, en €/mois, quand la minute vaut `v.a` pour A et `v.b` pour B. */
export const reunis = ({ a, b, l }, v) => l + v.a * a + v.b * b

/**
 * Le lieu de `F` à visiter d'abord : celui au plus petit loyer + trajets (`reunis`) ; à égalité, le moins cher, puis le total le plus court.
 * { premier, second, ecart, seuils }, null si `F` est vide. `premier`, `second` : rangs dans `F`, le second étant le meilleur des lieux dont `cle(p)` (commune et gare) diffère, null s'il n'y en a pas ; `ecart` : ce qu'il coûte de plus, en €/mois.
 * `seuils` : { a, b } si seule la valeur de l'un bouge, { deux } si les deux valeurs sont égales et bougent ensemble. Chacun : { de, avant, a, apres }.
 * Entre `de` et `a`, le premier garde sa commune et sa gare ; en dessous de `de`, le lieu de rang `avant` passe devant, au-dessus de `a` celui de rang `apres`. `avant` ou `apres` null : rien ne change jusqu'à zéro, ou sans fin.
 */
export function visiter(F, v, cle) {
  if (!F.length) return null
  const C = F.map(p => reunis(p, v)), EGAL = 1e-6, avant = (i, j) => { const e = C[i] - C[j]; return Math.abs(e) > EGAL ? e : F[i].l - F[j].l || total(F[i]) - total(F[j]) || i - j }
  const [premier, ...suite] = F.map((_, i) => i).sort(avant), nom = cle(F[premier]), second = suite.find(i => cle(F[i]) !== nom) ?? null
  /** De proche en proche depuis la valeur `x`, le lieu en tête quand elle monte (`sens` 1) ou descend (-1), jusqu'à changer de commune ou de gare. `minutes(p)` : ce que cette valeur multiplie. */
  const seuil = (minutes, x, sens) => {
    let i = premier, d = 0 // d : écart à `x`
    for (;;) {
      let mieux = null, quand = Infinity
      for (let j = 0; j < F.length; j++) {
        const pente = sens * (minutes(F[i]) - minutes(F[j])); if (pente <= 0) continue
        const t = Math.max(d, (C[j] - C[i]) / pente), e = mieux === null ? -1 : sens * (minutes(F[j]) - minutes(F[mieux]))
        if (t < quand - EGAL || t < quand + EGAL && (e < 0 || !e && cle(F[j]) === nom)) { quand = Math.min(quand, t); mieux = j } // à égalité de seuil, celui qui prend la tête ensuite ; puis le même endroit
      }
      if (mieux === null || sens < 0 && quand >= x) return [sens < 0 ? 0 : Infinity, null]
      if (cle(F[mieux]) !== nom) return [x + sens * quand, mieux]
      i = mieux; d = quand
    }
  }
  const autour = (minutes, x) => { const [de, avant] = seuil(minutes, x, -1), [a, apres] = seuil(minutes, x, 1); return { de, avant, a, apres } }
  return { premier, second, ecart: second === null ? null : C[second] - C[premier], seuils: v.a === v.b ? { deux: autour(total, v.a) } : { a: autour(p => p.a, v.a), b: autour(p => p.b, v.b) } }
}

// De deux adresses aux propositions : enchaîne marche, transports, loyers et compromis. Sans accès au réseau ni au DOM.
import { MARCHE_MAX, Trajets } from './trajets.mjs'
import { tuilesDe } from './rues.mjs'
import { plan } from './marche.mjs'
import { simple } from './adresse.mjs'
import { de_ } from './mots.mjs'
import { parCommune } from './classement.mjs'
import { MINUTE, PARIS, PAS_LOYER, ajuster, aubaine, battants, choisir, extremes, front, locations, loyer, meilleurs, offres, moinsCher, premieres, prixMinute, reunis, visiter } from './compromis.mjs'

export const LOCATAIRES_MIN = 10 // ménages locataires du privé dans un carreau pour qu'il soit proposé

/** Les trajets du matin, et tout ce qui en découle ; `soir` : ceux du retour, une fois chargés. */
export class Recherche extends Trajets {
  constructor({ reseau, lieux, acces, rues }) {
    super({ reseau, lieux, acces, rues })
    this.rails = rails(reseau); this.soir = null; this.habituelles = new Map()
    this.louables = [...lieux.locataires.keys()].filter(i => lieux.locataires[i] >= LOCATAIRES_MIN)
  }
  /** Ajoute le retour : réseau du soir, avec ses propres numéros d'arrêts, donc ses propres accès et portes. */
  ajouterSoir({ reseau, acces, portes }) { this.soir = new Trajets({ reseau, lieux: this.lieux, acces, rues: { ...this.rues, portes }, soir: true }) }
  /** L'adresse a-t-elle des rues connues à portée de marche ? Sinon, elle est hors d'Île-de-France. */
  couvre({ la, lo }) { return tuilesDe(la, lo, MARCHE_MAX, this.rues.index).length > 0 }
  /** Loyer mensuel d'une annonce par secteur (€, arrondi) : { detail (`reloues(prix)` : voir `locations`), mois (par lieu), hauts (par lieu : le même, ou à Paris celui de la source la plus chère, voir `PARIS`), rares (par lieu : 1 si presque rien ne se loue dans la commune à cette taille, voir `offres`) }. Des loyers ajustés sur de vraies annonces n'ont plus cette marge. `location` : 'vide', 'meuble' ou 'tous' (voir `loyer`) ; `ajustement` : facteur appliqué à tous les loyers. */
  loyers(surface, location = 'tous', ajustement = 1) {
    const detail = this.lieux.communes.map(c => ({ ...ajuster(loyer(c, surface, location), ajustement), offres: offres(c, surface), reloues: prix => locations(c, surface, location, prix, ajustement) })), arrondir = v => Math.round(v / PAS_LOYER) * PAS_LOYER, arrondi = detail.map(d => arrondir(d.mois))
    if (ajustement === 1) this.lieux.communes.forEach((c, k) => { if (c.code.startsWith('75')) detail[k].cher = arrondir(detail[k].mois * PARIS.a) })
    return { detail, mois: Float64Array.from(this.lieux.commune, c => arrondi[c]), hauts: Float64Array.from(this.lieux.commune, c => detail[c].cher ?? arrondi[c]), rares: Uint8Array.from(this.lieux.commune, c => detail[c].offres.rare) }
  }
  /**
   * Compromis entre deux tableaux de trajets et le loyer, sous des plafonds facultatifs (minutes, €/mois). `pire` : durées soumises aux plafonds, si ce ne sont pas celles que l'on compare (voir `journee`).
   * Les lieux `rares` ne sont comparés que s'il n'y en a pas d'autres : sinon, un lieu où presque rien ne se loue en battrait d'autres où l'on peut vraiment s'installer. `ecartes` : leur nombre ; `aussi` : ceux que rien ne bat, à montrer à part.
   * Chaque commune du front est proposée, avec son meilleur lieu pour chacun des ordres de la liste : aucune commune que rien ne bat ne manque.
   * `sauf` : codes des communes que l'on a écartées ; elles ne battent plus rien, et celles qu'elles battaient reviennent.
   * `minute` : ce que vaut une minute pour A et pour B, en €/mois. `visite` : le lieu à visiter d'abord et le suivant (voir `visiter`), lieux du front au lieu de rangs ; tous deux sont proposés, le suivant parfois dans les `jumeaux` d'une autre fiche.
   * `seul` : une seule personne, `b` ne contient que des zéros ; les communes que peu d'autres battent sont alors proposées aussi (voir `premieres`).
   * `jours` : jours de bureau de chacun (voir classement.mjs) ; ils changent l'ordre, jamais ce qui bat quoi.
   * `hauts` : voir `loyers`. Si le premier dépasse ainsi le budget, `visite.risque` vaut { loyer, sur } : ce loyer plus haut, et le meilleur des lieux possibles qui resterait dans le budget (null s'il n'y en a pas). Il peut manquer au front, battu par un lieu qui n'est peut-être pas dans le budget.
   */
  comparer(a, b, mois, { maxA = Infinity, maxB = Infinity, budget = Infinity, sauf } = {}, pire = { a, b }, rares = null, minute = { a: MINUTE, b: MINUTE }, hauts = mois, seul = false, jours = undefined) {
    const tous = this.louables.filter(i => pire.a[i] <= maxA && pire.b[i] <= maxB && mois[i] <= budget && a[i] < Infinity && b[i] < Infinity && !this.ecarte(i, sauf)), courants = rares ? tous.filter(i => !rares[i]) : tous, ok = courants.length ? courants : tous
    const F = front(a, b, mois, this.lieux.locataires, ok), aussi = ok.length < tous.length ? front(a, b, mois, this.lieux.locataires, tous.filter(i => rares[i])).filter(p => !battants(F, p).length) : [], code = p => this.lieux.communes[this.lieux.commune[p.i]].code, endroit = p => `${code(p)}|${this.repere(this.lieu(p.i))?.nom}`
    const V = visiter(F, minute, endroit), tetes = parCommune(F, code, seul, jours), choisis = choisir(F, code, 15 + tetes.length, undefined, V ? [...tetes, V.premier, V.second].filter(j => j !== null) : []), { regret } = choisis
    const etiquettes = F.length ? Object.fromEntries(Object.entries(extremes(F)).map(([nom, j]) => [nom, F[j].i])) : {}
    const choix = regrouper(choisis.choix, p => `${endroit(p)}|${p.l}`, V ? [...Object.values(etiquettes), F[V.premier].i, ...tetes.map(j => F[j].i)] : [])
    if (seul) {
      const deja = new Set(choix.flatMap(p => [p.i, ...(p.jumeaux ?? []).map(q => q.i)]))
      for (const P of premieres(a, b, mois, this.lieux.locataires, ok, i => code({ i }))) for (const j of parCommune(P, code, true, jours)) if (!deja.has(P[j].i)) choix.push(P[j])
    }
    const lieu = j => j === null ? null : F[j], visite = V && { ...V, premier: lieu(V.premier), second: lieu(V.second), seuils: Object.fromEntries(Object.entries(V.seuils).map(([q, s]) => [q, { ...s, avant: lieu(s.avant), apres: lieu(s.apres) }])) }
    if (V && hauts[visite.premier.i] > budget) {
      const S = front(a, b, mois, this.lieux.locataires, ok.filter(i => hauts[i] <= budget)), v = p => reunis(p, minute)
      visite.risque = { loyer: hauts[visite.premier.i], sur: S.reduce((m, p) => m && v(m) <= v(p) ? m : p, null) }
    }
    return { possibles: ok.length, lieux: ok, ecartes: tous.length - ok.length, aussi, front: F, regret, etiquettes, visite, propositions: choix.sort((p, q) => p.l - q.l || (q.i === etiquettes.cher) - (p.i === etiquettes.cher)).map(p => chiffrer(F, p)) } // à loyer égal, le lieu titré « le moins cher » d'abord
  }
  /** La commune du lieu `i` est-elle parmi celles que l'on a écartées ? */
  ecarte(i, sauf) { return !!sauf?.length && sauf.includes(this.lieux.communes[this.lieux.commune[i]].code) }
  /** Le loyer qui s'écarte le plus de celui du lieu `i` à moins de 500 m, s'il s'en écarte d'au moins 15 % : { l, commune }, sinon null. Les loyers changent d'un coup à la limite d'une zone ; dans la rue, non. */
  aCote(i, mois) {
    const { est, nord, commune, communes } = this.lieux; let r = null, d = Math.log(1.15)
    for (const j of this.louables) {
      if (Math.hypot(est[j] - est[i], nord[j] - nord[i]) > 500) continue
      const e = Math.abs(Math.log(mois[j] / mois[i])); if (e >= d && (!r || e > d)) { d = e; r = { l: mois[j], commune: communes[commune[j]].nom } }
    }
    return r
  }
  /** Numéro de la commune d'une adresse : celle que son nom indique (« …, 93100 Montreuil ») si elle a un carreau habité à moins de 1,5 km, sinon celle du carreau le plus proche ; null si personne n'habite à moins de 1,5 km. */
  commune({ la, lo, nom = '' }) {
    const { communes, commune } = this.lieux, [x, y] = plan(la, lo), fin = nom.split(',').pop(), paris = fin.match(/\b75[01](\d\d)\b/)
    const dite = c => paris ? c.code === '751' + paris[1] : simple(c.nom) === simple(fin.replace(/\d{5}/, ''))
    let r = null, d = Infinity
    this.plan.forEach(([u, v], i) => {
      const e = Math.hypot(u - x, v - y); if (e > 1500) return
      const k = dite(communes[commune[i]]) ? e : e + 1500
      if (k < d) { d = k; r = commune[i] }
    })
    return r
  }
  /** La même recherche pour une autre surface, ou une autre location : tous les loyers changent, donc aussi les lieux possibles et le front. `limites` et `pire` : voir `comparer`. */
  aSurface(recherche, surface, location = recherche.location) {
    const { A, B, limites, pire } = recherche, { detail, mois, rares } = this.loyers(surface, location, recherche.ajustement), { lieux, front } = this.comparer(A, B, mois, limites, pire, rares)
    return { ...recherche, surface, location, detail, mois, lieux, front }
  }
  /**
   * Juge une annonce à l'adresse `ici` : { p: { a, b, l }, jours, commune, estime, chez, chezSoir, trajets, retours, horaires, nombre, mieux }, ou null hors de la zone couverte. Sans second lieu de travail (`b` null), p.b vaut 0.
   * `prix` : loyer demandé (€/mois) ; sans lui, l'estimation de la commune. `nombre` : lieux possibles qui la battent ;
   * `mieux` : trois au plus, parmi les non battus (celui qui la bat du plus, le moins cher, le plus court), du moins cher au plus cher.
   * `recherche` : { a, b (adresses), heure, retour, critere, detail, lieux, front, A, B, mois } ; avec un retour, p.a, p.b, A et B sont des moyennes, et `jours` donne { a: [aller, retour], b }.
   * `critere` : 'souvent' ou 'parfois' si A et B viennent de `resumes` ; sinon, durées à l'heure choisie.
   */
  async evaluer(recherche, ici, prix) {
    const { critere, detail, lieux, front: F, A, B, mois } = recherche
    const commune = this.couvre(ici) ? this.commune(ici) : null
    if (commune === null) return null
    const chez = await this.porte(ici), chezSoir = recherche.retour && await this.soir.porte(ici), { trajets, retours } = await this.itineraires(recherche, chez, chezSoir), horaires = await this.horaires(recherche, chez, chezSoir)
    const durees = (q, k) => critere ? horaires[q].map(s => s[critere]) : [trajets, ...retours ? [retours] : []].map(t => t[k]?.minutes ?? Infinity), a = durees('a', 0), b = recherche.b ? durees('b', 1) : a.map(() => 0), jours = retours && { a, b }
    const estime = Math.round(detail[commune].mois / PAS_LOYER) * PAS_LOYER, p = { a: jours ? moyenne(...a) : a[0], b: jours ? moyenne(...b) : b[0], l: prix ?? estime }
    return { p, jours, commune, estime, chez, chezSoir, trajets, retours, horaires, mieux: meilleurs(battants(F, p)), nombre: battants(lieux.map(i => ({ a: A[i], b: B[i], l: mois[i] })), p).length }
  }
  /** Trajets détaillés de A et, s'il existe, de B : { trajets, retours }, `retours` valant null sans heure de `retour`. `chezSoir` : le même domicile, vu par `this.soir`. */
  async itineraires({ a, b, heure, retour }, chez, chezSoir) {
    const vers = async (T, h, c) => { const L = []; for (const q of [a, b]) if (q) L.push(await T.itineraire(q, h, c)); return L }
    return { trajets: await vers(this, heure, chez), retours: retour ? await vers(this.soir, retour, chezSoir) : null }
  }
  /** Durées selon l'heure, sur la plage d'une heure de `Trajets.plage` : { a: [aller, retour], b }, sans second élément si le retour n'est pas compté. */
  async horaires({ a, b, heure, retour }, chez, chezSoir) {
    const vers = async q => [this.selonHeure(await this.plage(q, heure), chez), ...retour ? [this.soir.selonHeure(await this.soir.plage(q, retour), chezSoir)] : []]
    return { a: await vers(a), b: b ? await vers(b) : [] }
  }
  /** Repère pour nommer un départ (`lieu` ou `porte`) : { nom, lignes, minutes } de la gare ou station la plus proche à pied, sinon de l'arrêt le plus proche. */
  repere({ arrets }) {
    let r = null
    for (const [s, t] of arrets) {
      const rail = this.rails.has(s)
      if (!r || rail > r.rail || rail === r.rail && t < r.t) r = { s, t, rail }
    }
    return r && { nom: this.reseau.meta.noms[r.s], lignes: r.rail ? this.lignes(r.s) : [], minutes: Math.round(r.t / 60) }
  }
  /** La station près de laquelle on loue le plus dans la commune du lieu `i`. */
  habituelle(i) {
    const c = this.lieux.commune[i], N = new Map(); if (this.habituelles.has(c)) return this.habituelles.get(c)
    for (const j of this.louables) if (this.lieux.commune[j] === c) { const nom = this.repere(this.lieu(j))?.nom; N.set(nom, (N.get(nom) ?? 0) + this.lieux.locataires[j]) }
    const r = [...N].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null; this.habituelles.set(c, r); return r
  }
  /** Ce qu'on écrit à côté de la commune du lieu `i`, ou null : à Paris, toujours la station, un arrondissement a plusieurs loyers ; ailleurs, la station si ce n'est pas l'habituelle, et la marche si elle dépasse dix minutes. */
  quartier(i, r = this.repere(this.lieu(i))) {
    const { code, nom } = this.lieux.communes[this.lieux.commune[i]]; if (!r?.nom) return null
    if (code.startsWith('751')) return r.nom
    if (!r.lignes.length) return null
    const meme = simple(r.nom) === simple(nom); if (r.minutes > 10) return `à ${r.minutes}\u00a0min ${meme ? 'de la station' : de_(r.nom)}`
    return meme || r.nom === this.habituelle(i) ? null : r.nom
  }
  /** Arrêts ferrés de même nom que l'arrêt `s`, à moins de 500 m : les quais d'une même gare. */
  quais(s) {
    const { la, lo, meta } = this.reseau
    return [...this.rails.keys()].filter(q => meta.noms[q] === meta.noms[s] && Math.hypot(la[q] - la[s], (lo[q] - lo[s]) * .66) < 450)
  }
  /** Lignes ferrées [nom, type] qui passent aux quais de la gare de l'arrêt `s`. */
  lignes(s) {
    const r = new Map(), { meta } = this.reseau
    for (const q of this.quais(s)) for (const x of this.rails.get(q)) r.set(meta.routes[x].join(), meta.routes[x])
    return [...r.values()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr', { numeric: true }))
  }
  /** Gares et stations : [{ s (un de ses arrêts), nom, la, lo, lignes }], une par nom et par secteur, pour saisir une adresse sans géocodeur. Les gares hors d'Île-de-France n'ont pas d'accès à pied connu : elles n'y sont pas. */
  gares() {
    const { la, lo, meta } = this.reseau, r = []
    const parNom = new Map(), ouverts = new Set([...this.rues.portes.values()].flatMap(l => l.map(p => p.arret)))
    for (const s of this.rails.keys()) {
      if (!ouverts.has(s)) continue
      const l = parNom.get(meta.noms[s]) ?? []; parNom.set(meta.noms[s], l)
      if (l.some(q => Math.hypot(la[q] - la[s], (lo[q] - lo[s]) * .66) < 450)) continue
      l.push(s); r.push({ s, nom: meta.noms[s], la: la[s] / 1e5, lo: lo[s] / 1e5, lignes: this.lignes(s) })
    }
    return r
  }
  /** Quand rien n'est possible, ou seulement dans `deja` communes, ce qu'il suffirait d'accepter (voir issues.mjs). Arguments de `comparer` ; `pire` : { a, b }, les durées soumises aux plafonds. */
  async issues(pire, surface, location, ajustement, limites, deja = 0) {
    const { communes, commune } = this.lieux, connus = new Map(), loyers = s => connus.get(s) ?? (connus.set(s, this.loyers(s, location, ajustement)), connus.get(s))
    return (await import('./issues.mjs')).issues({ lieux: this.louables.filter(i => !this.ecarte(i, limites.sauf)), code: i => communes[commune[i]].code, ...pire, loyers, surface, limites, deja })
  }
}

/**
 * Une seule proposition par `cle` (même commune, même gare, même loyer) : à la lecture, deux telles fiches passent pour la même. Reste un lieu étiqueté (`titres` : leurs numéros), sinon celui au plus petit total ; les autres vont dans ses `jumeaux`.
 * Deux lieux étiquetés restent tous deux : leurs titres les distinguent.
 */
export function regrouper(choix, cle, titres = []) {
  const G = new Map(); for (const p of choix) G.set(cle(p), [...G.get(cle(p)) ?? [], p])
  return [...G.values()].flatMap(L => {
    if (L.length < 2) return L
    const gardes = L.filter(p => titres.includes(p.i)), tetes = gardes.length ? gardes : [L.reduce((m, p) => p.a + p.b < m.a + m.b ? p : m)]
    return tetes.map((p, k) => k ? p : { ...p, jumeaux: L.filter(q => !tetes.includes(q)) })
  })
}

export const moyenne = (aller, retour) => Math.ceil((aller + retour) / 2)
/** Trajets vers une adresse, avec ou sans retour, par lieu : on compare la `moyenne` des deux (minute supérieure), et les plafonds portent sur le `pire` des deux. */
export const journee = (aller, retour) => ({ aller, retour, moyenne: retour ? aller.map((v, i) => moyenne(v, retour[i])) : aller, pire: retour ? aller.map((v, i) => Math.max(v, retour[i])) : aller })

/** Un lieu du front, le prix d'une minute de moins depuis ce lieu et ce qui ferait mieux à peu de frais. */
export const chiffrer = (F, p) => ({ ...p, minuteA: prixMinute(F, p, 'a'), minuteB: prixMinute(F, p, 'b'), minuteTotal: prixMinute(F, p, 'total'), aubaine: aubaine(F, p), moinsCher: moinsCher(F, p) })

/** Arrêt -> numéros des lignes de tram, métro et train qui s'y arrêtent. */
function rails({ P, n, arret, ps0, ligne, meta }) {
  const r = new Map()
  for (let p = 0; p < P; p++) if (meta.routes[ligne[p]][1] < 3) for (let i = ps0[p]; i < ps0[p] + n[p]; i++) {
    if (!r.has(arret[i])) r.set(arret[i], new Set())
    r.get(arret[i]).add(ligne[p])
  }
  return r
}

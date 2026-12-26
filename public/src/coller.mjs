// Lire une annonce collée : loyer, surface, adresse, gares à pied et commune, tirés du texte sans rien envoyer.
// Règle : un champ douteux reste vide, ou porte une alerte. Ce qui est écarté (dépôt, honoraires, adresse de l'agence) est dit dans `ignores`.
import { simple } from './adresse.mjs'

/** Une lettre pour une lettre : les positions restent celles du texte. */
const plat = t => Array.from(t, c => c.length > 1 ? ' ' : (c.normalize('NFD')[0] || ' ').toLowerCase()).join('')
const preparer = t => Array.from(t.replace(/\bm°\s*/gi, 'métro ').replace(/[\u2018\u2019]/g, '\'').replace(/[\u2010-\u2015]/g, '-').replace(/\r\n?/g, '\n'), c => /[^\S\n]/.test(c) ? ' ' : c.length > 1 ? ' ' : c).join('')
const nombre = t => parseFloat(t.replace(/[ .](?=\d{3})/g, '').replace(',', '.'))
const distincts = L => [...new Set(L)]
const euros = v => `${v.toLocaleString('fr-FR')} €`
const cherche = (t, re) => [...t.matchAll(re)]

/** Un parking, un local, ou quelqu'un qui cherche : les chiffres ne sont pas ceux d'un logement à louer. */
const pasUneOffre = T => /^\s*(?:loue |location |a louer )?(?:un |une )?(?:parking|box|garage|cave|place de stationnement|bureaux?)\b|\blocal (?:de|commercial|professionnel|d'activite)\b|\bbail (?:commercial|professionnel)|\bht\b ?(?:\/|par|et|hc)/.test(T) ? 'Le texte ne semble pas décrire un logement.'
  : /\b(?:cherche|cherchons|recherche|recherchons) (?:a louer|activement|(?:un |une |des )?(?:\d|deux|trois|appart|studio|logement|maison|location|[tf]\d))|\bbudget\b/.test(T) ? 'Le texte semble être une recherche de logement, pas une offre.' : null

// --- Loyer
const MONTANT = /(?<![\w,.])(\d{1,3}(?:[ .]\d{3})+|\d+)(?:,(\d{1,2}))? ?(?:€|euros?\b|eur\b|(?<=\d{3} ?)e(?= *(?:cc|hc|c\.c|h\.c|ttc|charges|par mois|\/ ?mois)))(?! ?(?:\/|par|le|du) ?(?:m2|m²|metre))/g
const INCLUS = /\bc\.? ?c\b|charges? (?:locatives )?(?:et \w+ )?(?:sont )?(?:comprises?|incluses?|inclus)|(?:tout|toutes charges) (?:compris|comprises|inclus)|charges[^.;\n]{0,45}\b(?:inclus|incluses|comprises|compris)\b(?! :? ?non)/
const EXCLUS = /\bh\.? ?c\b|hors[ -]charges?|charges? (?:non comprises|non incluses|en sus|en plus)|sans (?:les )?charges|loyer (?:nu|de base)/
const AUTRE = [
  [/depot|garantie|caution|\bdg\b/, 'dépôt de garantie'], [/honoraires?|frais|etat des lieux|\bttc\b/, 'honoraires'], [/reference|majore|complement de loyer/, 'encadrement des loyers'],
  [/taxe|ordures|fonciere/, 'taxe'], [/energie|depenses|\bdpe\b/, 'énergie'], [/\bapl\b|\baides?\b/, 'aide au logement'], [/parking|box|garage|\bcave\b|stationnement/, 'stationnement'],
  [/menage\b/, 'ménage'], [/(?:electricite|\beau|\bgaz|internet|chauffage)(?! (?:\w+ )?(?:compris|inclus))[^,:]*$/, 'consommation'], [/ancien loyer|au lieu de/, 'ancien loyer'], [/revenus?|salaires?|\bgagner/, 'revenus demandés'], [/copropriete/, 'copropriété']]
const APRES_AUTRE = [[/^ ?(?:par|\/) ?(?:personne|pers\b|colocataire|chambre)/, 'part de chacun'], [/^ ?(?:de |d')(?:depot|garantie|caution|honoraires|frais|taxe|parking|menage)/, 'autre somme'], [/^ ?(?:\/|par|l') ?an\b/, 'somme annuelle'], [/^ ?(?:de )?revenus/, 'revenus demandés']]

/** `ou` reçoit la place de chaque montant retenu : { v, d, f }. De même pour les autres lectures. */
function lireLoyer(T, ignores, ou) {
  const M = cherche(T, MONTANT).map(m => ({ v: nombre(m[1] + (m[2] ? ',' + m[2] : '')), d: m.index, f: m.index + m[0].length })).filter(m => m.v > 0), douteux = dit => ({ valeur: null, charges: null, dit })
  if (!M.length) return douteux('Aucun loyer trouvé dans le texte.')
  if (/\b(?:a vendre|vends?|vente|prix de vente|frais de notaire)\b/.test(T) || M.some(m => m.v >= 50000)) return douteux('Le texte ressemble à une vente, pas à une location.')
  if (/\b(?:la|par) (?:semaine|nuit|nuitee)\b|\/ ?(?:semaine|nuit)\b|location saisonniere/.test(T)) return douteux('Le prix semble donné à la semaine ou à la nuit.')
  const horsSujet = pasUneOffre(T); if (horsSujet) return douteux(horsSujet)
  if (/\bchambre[^.\n]{0,40} dans un|\bcolocation ?:|\bchambre (?:a louer )?en coloc|\bcolocataires? (?:pour|recherche)/.test(T)) return douteux('Colocation : le prix semble celui d’une chambre.')
  if (/\bentre \d[\d ]* ?(?:€|euros)? et \d[\d ]* ?(?:€|euros)[^.\n]{0,60}/.test(T.replace(/[^\n.;]*(?:energie|depenses)[^\n;]*/g, '')) || /a partir de \d|des \d[\d ]* ?(?:€|euros)/.test(T)) return douteux('Le texte donne une fourchette de prix, pas un loyer.')
  const vus = { cc: [], hc: [], ch: [], seul: [] }; let dont = false, plus = false, precedente = null
  for (const [k, m] of M.entries()) {
    const avantT = T.slice(M[k - 1]?.f ?? 0, m.d), avant = avantT.split(/[;\n]|\. |[()](?=[^()]*$)/).at(-1), entier = T.slice(m.f, M[k + 1]?.d ?? T.length)
    // la ligne suivante ne compte que si elle précise les charges de ce montant
    const suite = entier.match(/^[^\n]*\n(?:charges? (?:comprises|incluses)|cc\b)[^\n]*/)?.[0].replace('\n', ' ') ?? entier.split('\n')[0], apres = suite.split(/;|\. |\+/)[0]
    // une somme annexe se nomme juste avant, ou juste après (« 60 € de ménage »)
    const pres = /\([^()]*$/.test(avantT) || /:/.test(avant) ? avant : avant.split(/, (?!dont)/).at(-1), ouverte = avantT.match(/([^,;.\n()]*)\((?:environ |env )?$/)?.[1], annexe = precedente && /^ ?(?:ttc )?,? ?(?:et|a|dont|ou|-) ?$/.test(avantT) ? precedente : AUTRE.find(a => ouverte && a[0].test(ouverte)) ?? AUTRE.find(a => a[0].test(pres) && !/loyer (?:cc|hc|charges|hors|mensuel|:)|^ ?soit/.test(pres)) ?? APRES_AUTRE.find(a => a[0].test(apres))
    precedente = annexe
    if (annexe) { ignores.push(`${euros(m.v)} (${annexe[1]})`); continue }
    ou.push(m)
    const somme = /=\s*$/.test(avantT)
    if (!somme && (/^ ?(?:\/ ?mois |par mois |mensuels? )?(?:de |d')?(?:provisions?|charges?)\b(?! ?(?:locatives )?(?:comprises|incluses|inclus|non|en sus|:))/.test(apres) || /(?:charges?|provisions?)[^,]{0,30}$/.test(pres) && !/loyer[^,]*charges?|total|soit/.test(pres))) {
      vus.ch.push(m.v); if (/\b(?:dont|comprises|incluses|inclus)\b/.test(pres) || /^ ?(?:de |d')?[^.,]*\bcomprises/.test(apres)) dont = true; if (/\+|plus/.test(avantT)) plus = true; continue
    }
    const inclus = INCLUS.test(pres) || INCLUS.test(apres.split(/ dont /)[0]), exclus = EXCLUS.test(pres) || /^[^,.;\n(]*\+ ?(?:les )?charges\b/.test(entier) || !INCLUS.test(pres) && EXCLUS.test(apres.split(/[,(]/)[0])
    const total = somme || /\b(?:total|soit)\b[^,]*$/.test(pres)
    vus[exclus ? 'hc' : inclus || total ? 'cc' : 'seul'].push(m.v)
  }
  for (const k in vus) vus[k] = distincts(vus[k])
  const { cc, hc, ch, seul } = vus, somme = ch.length === 1 && hc.length === 1 ? hc[0] + ch[0] : null, plusieurs = () => douteux(`Plusieurs loyers possibles : ${distincts([...cc, ...hc, ...seul]).map(euros).join(', ')}.`)
  const borner = r => r.valeur < 200 || r.valeur > 12000 ? douteux(`${euros(r.valeur)} : montant inhabituel pour un loyer mensuel.`) : r
  if (cc.length > 1 || hc.length > 1 || ch.length > 1) return plusieurs()
  if (cc.length) {
    const connus = [cc[0], hc[0], ch.length ? cc[0] - ch[0] : null]
    if (somme && Math.abs(somme - cc[0]) > 2 || seul.some(v => !connus.includes(v)) || hc[0] > cc[0]) return plusieurs()
    return borner({ valeur: cc[0], charges: 'cc' })
  }
  if (hc.length) return seul.some(v => v !== hc[0]) ? plusieurs() : borner(somme ? { valeur: somme, charges: 'cc', detail: `${euros(hc[0])} + ${euros(ch[0])} de charges` } : { valeur: hc[0], charges: 'hc' })
  if (seul.length === 1 && ch.length === 1) {
    if (dont) return borner({ valeur: seul[0], charges: 'cc' })
    return borner({ valeur: seul[0] + ch[0], charges: 'cc', detail: `${euros(seul[0])} + ${euros(ch[0])} de charges`, dit: plus ? undefined : 'Charges ajoutées au loyer : à vérifier.' })
  }
  if (seul.length === 1) return borner({ valeur: seul[0], charges: '?', dit: 'Le texte ne dit pas si les charges sont comprises.' })
  return seul.length ? plusieurs() : douteux('Aucun loyer trouvé dans le texte.')
}

// --- Surface
const PIECES = 'terrasses?|balcons?|loggia|jardins?|jardinet|cour|caves?|parking|box|garage|rangement|cellier|dressing|sejour|salon|salle|chambres?|cuisine|terrain|mezzanine|veranda|bureau|entree'
const SURFACE = /(?<![\w,.])(\d{1,4}(?:[.,]\d{1,2})?) ?(?:m2\b|m²|m\. ?carres?|m carres?|metres? carres?)/g
function lireSurface(T, ignores, ou) {
  const vus = [], annexes = [], avantRe = new RegExp(`(?:${PIECES})\\b[^,.;:\\n\\d]{0,14}$`), apresRe = new RegExp(`^ (?:de |d'|en )(?:${PIECES})\\b`), parRe = new RegExp(`(?:${PIECES})\\b[^,.;\\n()]{0,20}\\([^()]*$`)
  for (const m of cherche(T, SURFACE)) {
    const avant = T.slice(0, m.index), apres = T.slice(m.index + m[0].length), v = nombre(m[1].replace('.', ',')), multiple = avant.match(/(?<![\w,])(\d+(?:,\d+)?)(?: (?:a|et|ou) |-)$/)
    if (avantRe.test(avant) || apresRe.test(apres) || parRe.test(avant)) { annexes.push(v); continue }
    if (multiple) vus.push(nombre(multiple[1]))
    vus.push(v); ou.push({ v, d: m.index, f: m.index + m[0].length })
  }
  if (annexes.length) ignores.push(`${distincts(annexes).map(v => `${v.toLocaleString('fr-FR')} m²`).join(', ')} (une partie du logement ou une annexe)`)
  // 38 m² et 38,45 m² : la même surface, une fois arrondie
  const L = distincts(vus).filter((v, _, D) => !D.some(w => w !== v && Math.abs(w - v) < 1 && Number.isInteger(v))), rien = dit => ({ valeur: null, dit })
  if (/\bcolocation ?:|\bchambre[^.\n]{0,40} dans un/.test(T)) return rien('Colocation : la surface de la chambre n’est pas celle du logement.')
  const horsSujet = pasUneOffre(T); if (horsSujet) return rien(horsSujet)
  if (!L.length) return rien('Aucune surface de logement trouvée.')
  if (L.length > 1) return rien(`Plusieurs surfaces possibles : ${L.map(v => `${v.toLocaleString('fr-FR')} m²`).join(', ')}.`)
  return L[0] < 8 || L[0] > 400 ? rien(`${L[0]} m² : surface inhabituelle.`) : { valeur: L[0] }
}

// --- Mots, avec leur place dans le texte
const mots = T => cherche(T, /[a-z0-9]+/g).map(m => ({ m: m[0] === 'st' ? 'saint' : m[0] === 'ste' ? 'sainte' : m[0], d: m.index, f: m.index + m[0].length }))
/** Table de noms : premier mot -> [{ mots, x }], les plus longs d'abord. */
function index(paires) {
  const I = new Map()
  for (const [nom, x] of paires) { const m = simple(nom).split(' '); if (!m[0]) continue; if (!I.has(m[0])) I.set(m[0], []); I.get(m[0]).push({ m, x }) }
  for (const L of I.values()) L.sort((a, b) => b.m.length - a.m.length)
  return I
}
/** Tous les noms de la table présents dans le texte, sans recouvrement. */
function reperer(W, I, permis = () => true) {
  const R = []
  for (let k = 0; k < W.length; k++) {
    const e = I.get(W[k].m)?.find(e => e.m.every((m, j) => W[k + j]?.m === m) && permis(k, e.m.length, e.x))
    if (e) { R.push({ x: e.x, k, n: e.m.length, d: W[k].d, f: W[k + e.m.length - 1].f }); k += e.m.length - 1 }
  }
  return R
}
const LIEN = /^(?:sur|sous|en|les|lez|la|le|des|de|du|d|aux)$/
/** « Vitry » pour Vitry-sur-Seine : le début du nom, avant « -sur- », « -en- »… */
const debutNom = nom => { const m = simple(nom).split(' '), k = m.findIndex((x, i) => i > 0 && LIEN.test(x) && !/^(?:la|le|les)$/.test(m[i - 1])); return k > 0 ? m.slice(0, k).join(' ') : null }
/** Noms d'usage sans équivoque pour une annonce, alors que d'autres communes, petites, commencent pareil. */
const USAGE = { 'saint ouen': '93070', 'asnieres': '92004', 'evry': '91228', 'boulogne': '92012', 'saint maur': '94068', 'montreuil sous bois': '93048', 'kremlin bicetre': '94043' }

/** Prépare les noms à reconnaître. `communes` : [{ code, nom }] ; `gares` : [{ nom, lignes, commune }], commune facultative. */
export function preparerNoms(communes, gares) {
  const C = [...new Map(communes.map(c => [c.code, { code: c.code, nom: c.nom }])).values()], parCode = new Map(C.map(c => [c.code, c])), noms = new Map(), debuts = new Map()
  const range = (M, cle, c) => { if (!M.has(cle)) M.set(cle, []); M.get(cle).push(c) }
  for (const c of C) if (!c.code.startsWith('751')) { range(noms, simple(c.nom), c); const d = debutNom(c.nom); if (d) range(debuts, d, c); const a = simple(c.nom).match(/^(le|les) (.+)/); if (a) for (const x of a[1] === 'le' ? ['au', 'du'] : ['aux', 'des']) range(noms, `${x} ${a[2]}`, c) } // « aux Lilas »
  for (const [d, L] of debuts) if (!noms.has(d)) noms.set(d, L)
  for (const [n, code] of Object.entries(USAGE)) if (parCode.has(code)) noms.set(n, [parCode.get(code)])
  const G = [], uniques = new Map()
  for (const g of gares) { if (!uniques.has(g.nom)) uniques.set(g.nom, g); G.push([g.nom, g.nom], [g.nom.replace(/\s*\(.*\)/, ''), g.nom]) }
  // « Saint-Quentin-en-Yvelines » pour la gare « Saint-Quentin en Yvelines - Montigny-le-Bretonneux »
  const tetes = new Map(), deja = new Set([...uniques.keys()].map(simple))
  for (const nom of uniques.keys()) { const t = simple(nom.split(' - ')[0]); if (nom.includes(' - ') && t.includes(' ') && !deja.has(t) && !noms.has(t)) range(tetes, t, nom) }
  // « métro Lucie Aubrac » pour « Bagneux - Lucie Aubrac »
  for (const nom of uniques.keys()) { const t = simple(nom.split(' - ').slice(1).join(' ')); if (t.includes(' ') && !deja.has(t) && !noms.has(t)) range(tetes, t, nom) }
  for (const [t, L] of tetes) if (L.length === 1) G.push([t, L[0]])
  // « gare d'Asnières » pour Asnières-sur-Seine, si une seule gare commence ainsi
  const courts = new Map(), connus = new Set([...uniques.keys()].map(simple))
  for (const nom of uniques.keys()) { const d = noms.has(simple(nom)) && debutNom(nom); if (d && !connus.has(d)) range(courts, d, nom) }
  for (const [d, L] of courts) if (L.length === 1) G.push([d, L[0]])
  return { parCode, communes: index([...noms].map(([n, L]) => [n, L])), gares: index(G), listeGares: [...uniques.values()] }
}

// --- Adresse
const VOIE = /(?<![\w'])(?:(\d{1,4}) ?(bis|ter|quater)?,? (?:et \d+,? )?)?(rue|avenue|av\b\.?|ave\b\.?|boulevard|bd\b\.?|bld\b\.?|blvd\b\.?|quai|allees?|all\b\.?|impasse|chemin|faubourg|place|pl\b\.?|cours|passage|square|villa|route|sentier|sente|esplanade|cite|promenade|mail|voie|hameau|clos) (?=\S)/g
const FAIBLE = /^(?:place|pl\.?|cours|passage|square|villa|route|cite|promenade|mail|voie|hameau|clos|chemin|esplanade)$/, ENTIER = { av: 'avenue', ave: 'avenue', bd: 'boulevard', bld: 'boulevard', blvd: 'boulevard', all: 'allée', pl: 'place' }
const ARTICLE = /^(?:de|du|des|la|le|les|l|d|au|aux|a|et|sur|en)$/, ARRET = /^(?:metro|rer|tram|gare|proche|pres|quartier|au|a|appartement|studio|loyer|libre|ref|etage|secteur|residence)$/, MOIS = /^(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)$/
const AGENCE = /\bagences?\b|\bcabinet\b|\bimmobilier|\bimmo\b|diffuse par|\bsiege\b|\betude\b|\bcontact/
function lireAdresses(texte, T, noms, ignores, vues) {
  const R = [], capitales = /[a-z]/.test(texte) ? null : true
  for (const m of cherche(T, VOIE)) {
    if (vues.some(v => m.index >= v.d && m.index < v.f)) continue // station « Malakoff - Rue Étienne Dolet »
    const type = m[3].replace('.', ''), debut = m.index + m[0].length, W = mots(T.slice(debut, debut + 80).split(/[,;\n(:]|\.(?= |$)| - | [\u2022|/] /)[0]), pris = []
    for (const [k, w] of W.entries()) {
      const lettre = texte[debut + w.d], maj = lettre !== lettre.toLowerCase(), minuscules = !capitales && m[1] && !/[A-Z]/.test(texte.slice(debut, debut + 40))
      if (/^\d/.test(w.m) ? !(W[k + 1] && MOIS.test(W[k + 1].m)) : k && ARRET.test(w.m) && !maj || !(maj || ARTICLE.test(w.m) || /^\d/.test(w.m) || MOIS.test(w.m) || minuscules)) break
      if (pris.length > 6 || capitales && k && ARRET.test(w.m)) break
      pris.push(w)
    }
    // « 41 bd Voltaire Paris » : la commune collée au nom n'en fait pas partie, sauf après un article (« avenue de Paris »)
    for (let k = 1; k < pris.length; k++) if (!ARTICLE.test(pris[k - 1].m) && (pris[k].m === 'paris' || noms.communes.get(pris[k].m)?.some(e => e.m.length === pris.length - k && e.m.every((x, j) => pris[k + j].m === x)))) { pris.length = k; break }
    while (pris.length && ARTICLE.test(pris.at(-1).m)) pris.pop()
    if (!pris.some(w => !ARTICLE.test(w.m))) continue
    const f = debut + pris.at(-1).f, phrase = T.slice(0, m.index).split(/\. |\n/).at(-1), original = texte.slice(m.index + m[0].length, f)
    const x = { d: m.index, f, numero: !!m[1], texte: [m[1], m[2], ENTIER[type] ?? texte.slice(m.index, debut).trim().split(' ').at(-1).toLowerCase(), original].filter(Boolean).join(' ') }
    if (FAIBLE.test(type) && !m[1]) x.vague = true // « place des Lilas » : trop vague pour une adresse, mais ce n'est pas la commune
    else if (AGENCE.test(phrase)) { x.agence = true; ignores.push(`${x.texte} (adresse de l’agence)`) }
    R.push(x)
  }
  return R
}

// --- Gares à pied
// « T4 » n'annonce pas une gare : c'est plus souvent un quatre-pièces qu'un tram
const REPERE = /^(?:metros?|rer|gares?|stations?|tram|tramway|tramways|transilien|trains?|lignes?|t3[ab]|t1\d|sncf)$/, PASSE = /^(?:[a-z]|t\d+[ab]?|\d{1,3}|bis|de|du|des|la|le|les|et|ou|a|en|min|mn|minutes?|pied|m|metres|rer|metro|tram|ligne|lignes|gare|station)$/
/** Temps ou distance dit dans un morceau de texte : { min }, { m } ou { loin } (en voiture, en bus, « X en 25 min »). */
function eloignement(t) {
  const d = t.match(/(\d+) ?(?:a (\d+) ?)?(?:mn|min|minutes?)\b/), k = t.match(/(\d+(?:[.,]\d+)?) ?(km|m|metres)\b(?!²)/)
  if (d) { const suite = t.slice(d.index + d[0].length, d.index + d[0].length + 22), pied = /a pieds?/.test(t); return { loin: /voiture|\bbus|velo/.test(suite) || !pied && /\ben $/.test(t.slice(0, d.index)), min: +(d[2] ?? d[1]) } }
  if (k) return { m: k[2] === 'km' ? nombre(k[1].replace('.', ',')) * 1000 : +k[1] }
  return null
}
const aPortee = e => !e || !e.loin && !(e.min > 10) && !(e.m > 800)
function lireGares(texte, T, W, noms, ignores) {
  const minuscules = !/[A-Z]/.test(texte.replace(/\b[A-Z\d]{1,3}\b/g, '')), pris = new Set()
  /** Un nom de gare compte s'il suit « métro », « RER », « gare »…, sans autre mot entre les deux que des lignes, des durées ou d'autres gares. */
  const annonce = (k, n) => {
    if (W[k].m === 'gare') return n > 1
    for (let j = k - 1, sauts = 0; j >= 0 && sauts < 14; j--, sauts++) {
      const entre = T.slice(W[j].f, W[j + 1].d); if (/[;\n]|\. /.test(entre)) return false
      if (pris.has(j)) continue
      if (REPERE.test(W[j].m)) return j
      if (!PASSE.test(W[j].m)) return false
    }
    return false
  }
  const vues = reperer(W, noms.gares, (k, n) => {
    const a = annonce(k, n); if (a === false) return false
    const l = texte[W[W[k].m === 'gare' ? k + n - 1 : k].d]; if // « la gare de Lyon »
      (l === l.toLowerCase() && !minuscules && a !== k - 1) return false
    for (let j = 0; j < n; j++) pris.add(k + j)
    return true
  })
  const gardees = []
  for (const [i, g] of vues.entries()) {
    const fin = Math.min(vues[i + 1]?.d ?? T.length, T.length), apres = T.slice(g.f, fin).split(/[;\n]|\. |\.$/)[0].slice(0, 70), avant = T.slice(vues[i - 1]?.f ?? 0, g.d).split(/[;\n,]|\. /).at(-1)
    const direct = /\b(?:direct|directe?ment|vers|jusqu|rejoindre)\b/.test(avant) || /^ ?(?:en )?direct/.test(apres), e = eloignement(avant.match(/\d+ ?(?:mn|min|minutes?|m|metres|km)\b(?!.*(?:\)| ou | et )).*$/)?.[0] ?? '') ?? eloignement(apres)
    if (direct || !aPortee(e)) ignores.push(`${g.x} (pas à 10 min à pied au plus)`); else gardees.push(g)
  }
  return { vues, gardees: gardees.filter((g, i) => gardees.findIndex(x => x.x === g.x) === i) }
}
/** « à 5 min de la gare », sans la nommer : celle qui porte le nom de la commune, ou la seule gare de train de la commune. */
function gareSansNom(T, commune, noms, vues) {
  const m = cherche(T, /\b(?:gare|rer)\b(?! ?(?:routiere|des? |du |d'))(?: (?:sncf|rer|[a-z]\/[a-z]|[a-e]\b))*/g).find(m => !vues.some(v => m.index < v.f && m.index + m[0].length >= v.d - 1)); if (!m) return null
  const phrase = T.slice(0, m.index).split(/[;\n]|\. |, /).at(-1), e = eloignement(phrase) ?? eloignement(T.slice(m.index + m[0].length).split(/[;\n,]|\. /)[0]); if (!e || !aPortee(e)) return null
  const trains = noms.listeGares.filter(g => g.lignes.some(l => l[1] === 2)), nom = simple(commune.nom), porte = trains.filter(g => [nom, debutNom(commune.nom)].includes(simple(g.nom))), dans = trains.filter(g => g.commune === commune.nom)
  const nomme = (porte.length === 1 ? porte : dans.length === 1 ? dans : [])[0]
  return nomme ? { x: nomme.nom, d: m.index, f: m.index + m[0].length } : null
}

// --- Commune
const ROMAINS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx']
const LOIN = /(?:\b(?:proche|pres|proximite|minutes?|min|mn|km|direct|vers|rejoindre|acces|limite|limitrophe|direction|deux pas|cote|contre)\b(?: (?:de|du|des|d|a|la|le|les|immediate))*[ ']*)$/
function lireCommune(texte, T, W, noms, exclus, ou) {
  const libre = (d, f) => !exclus.some(x => d < x.f && f > x.d), arr = new Set(), ville = new Map(), alentour = new Map(), rien = dit => ({ valeur: null, dit })
  const ajouter = (n, { index: d, 0: { length } }) => { const c = noms.parCode.get(`751${String(n).padStart(2, '0')}`); if (c) { arr.add(c); ou.push({ v: c.code, d, f: d + length }) } }
  for (const m of cherche(T, /\b75(?:0(\d\d)|116)\b/g)) if (libre(m.index, m.index + 5)) ajouter(m[1] ? +m[1] : 16, m)
  for (const m of cherche(T, /\bparis ?\(?(?:(\d{1,2}|[ivx]+) ?(?:ers?|emes?|e|ieme|\u00e8)\b|(\d{1,2})(?= ?(?:$|[.,;:)\n]| - )))|\b(\d{1,2}|[ivx]+) ?(?:er|eme|e|ieme) arr/g)) if (libre(m.index, m.index + m[0].length)) { const x = m[1] ?? m[2] ?? m[3]; ajouter(/^\d/.test(x) ? +x : ROMAINS.indexOf(x) + 1, m) }
  const cps = distincts(cherche(T, /\b(7[78]|9[1-5])\d{3}\b(?! ?(?:€|euros))/g).filter(m => libre(m.index, m.index + 5)).map(m => m[1])), minuscules = !/[A-Z]/.test(texte.replace(/\b[A-Z\d]{1,3}\b/g, ''))
  let limite = null
  for (const r of reperer(W, noms.communes, (k, n) => libre(W[k].d, W[k + n - 1].f))) {
    const l = texte[r.d], ligne = texte.slice(texte.lastIndexOf('\n', r.d) + 1).split('\n')[0], crie = !/[a-z]/.test(ligne), long = r.f - r.d
    if (l === l.toLowerCase() && !(long >= 7 && (minuscules || cps.length)) && !(long >= 9) || crie && long < 5 && !cps.length) continue
    const c = r.x.length > 1 && cps.length ? r.x.filter(c => cps.includes(c.code.slice(0, 2))) : r.x, avant = T.slice(Math.max(0, r.d - 40), r.d)
    if (/\bporte (?:de |d'|des |du )$/.test(avant)) continue // une porte de Paris
    if (/\blimite /.test(avant.slice(-14))) limite = c[0]
    const loin = LOIN.test(avant.split(/[,;\n]|\. /).at(-1)) || /^[^,.;\n]{0,4}\ben \d+ ?(?:mn|min)/.test(T.slice(r.f, r.f + 20));
    if (!loin) ou.push({ v: c[0]?.code, d: r.d, f: r.f });
    (loin ? alentour : ville).set(c.map(x => x.code).join(), c)
  }
  const V = [...ville.values()]
  if (arr.size > 1 || arr.size && V.length) return rien(`Plusieurs communes possibles : ${[...arr, ...V.flat()].map(c => c.nom).join(', ')}.`)
  if (arr.size) return { valeur: [...arr][0] }
  if (V.length > 1 || V[0]?.length > 1) return rien(`Plusieurs communes possibles : ${V.flat().slice(0, 5).map(c => c.nom).join(', ')}.`)
  if (V.length) return { valeur: V[0][0], dit: limite && limite !== V[0][0] ? `Le texte dit aussi « limite ${limite.nom} ».` : undefined }
  if (/\bparis\b/.test(T.replace(/(?:min|minutes|mn|de|d'|du|a|proche|pres) paris\b/g, ''))) return rien('Paris, sans arrondissement.')
  return rien(alentour.size ? `Seulement « près de » ${[...alentour.values()][0][0].nom} : commune non dite.` : 'Commune non trouvée.')
}

/** Le passage du texte autour d'une valeur : [avant, valeur, après], sur une ligne. */
function extrait(texte, { d, f }) {
  const net = t => t.replace(/\s+/g, ' '), avant = net(texte.slice(Math.max(0, d - 28), d)), apres = net(texte.slice(f, f + 28))
  return [d > 28 ? '…' + avant.replace(/^\S*(?= )/, '') : avant.trimStart(), net(texte.slice(d, f)), f + 28 < texte.length ? apres.replace(/(?<= )\S*$/, '').trimEnd() + ' …' : apres.trimEnd()]
}
/** Lit le texte d'une annonce. `noms` vient de `preparerNoms`. Rend { loyer: { valeur, charges: 'cc' | 'hc' | '?', detail }, m2, adresse: { texte, numero }, gares: { valeur, deduite }, commune: { valeur: { code, nom } } ; `dit` : alerte du champ, `extraits` : passages d'où vient la valeur (voir `extrait`), pour chaque gare dans `gares` }, et `ignores`. */
export function lireAnnonce(brut, noms) {
  const texte = preparer(brut.slice(0, 20000)), T = plat(texte), W = mots(T), ignores = [], ouL = [], ouS = [], ouC = [], montrer = (r, ou) => { r.extraits = r.valeur === null ? [] : ou.map(x => extrait(texte, x)); return r }
  const loyer = lireLoyer(T, ignores, ouL), m2 = lireSurface(T, ignores, ouS), G = lireGares(texte, T, W, noms, ignores), A = lireAdresses(texte, T, noms, ignores, G.vues)
  // la ville écrite après l'adresse d'une agence n'est pas celle du logement
  const exclus = [...G.vues, ...A.map(a => a.agence ? { d: a.d, f: a.f + T.slice(a.f).split(/\n| - |\. /)[0].length } : a)], commune = lireCommune(texte, T, W, noms, exclus, ouC)
  const miennes = A.filter(a => !a.agence && !a.vague), mien = distincts(miennes.map(a => a.texte)), une = miennes[0]
  const adresse = mien.length > 1 ? { valeur: null, dit: `Plusieurs adresses possibles : ${mien.join(' ; ')}.` } : { valeur: une?.texte ?? null, numero: !!une?.numero }
  let trouvees = G.gardees, deduite = false
  if (!trouvees.length && commune.valeur) { const g = gareSansNom(T, commune.valeur, noms, G.vues); if (g) { trouvees = [g]; deduite = true } }
  const gares = { valeur: trouvees.map(g => g.x), deduite, extraits: trouvees.map(g => extrait(texte, g)) }
  // un montant répété n'est montré qu'une fois ; « 850 € + 60 € » l'est en deux passages
  montrer(loyer, ouL.filter((x, i) => (loyer.detail || x.v === loyer.valeur) && ouL.findIndex(y => y.v === x.v) === i)); montrer(m2, ouS.filter(x => Math.abs(x.v - m2.valeur) < 1).slice(0, 1)); montrer(adresse, une ? [une] : []); montrer(commune, ouC.filter(x => x.v === commune.valeur?.code).slice(0, 1))
  return { loyer, m2, adresse, gares, commune, ignores }
}

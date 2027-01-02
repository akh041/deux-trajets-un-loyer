// Lire une annonce collée : loyer, surface, adresse, gares à pied et commune, tirés du texte sans rien envoyer.
// Règle : un champ douteux reste vide, ou porte une alerte. Ce qui est écarté (dépôt, honoraires, adresse de l'agence) est dit dans `ignores`.
import { simple } from './adresse.mjs'

/** Une lettre pour une lettre : les positions restent celles du texte. */
const plat = t => Array.from(t, c => c.length > 1 ? ' ' : (c.normalize('NFD')[0] || ' ').toLowerCase()).join('')
const ABREGE = /\b(?:(D\.\s?G\.)|(Hon\.(?:\s?loc\.)?)|(prov\.\s?(?:s\/|sur )?ch\.)|(Loy\.)|(Surf\.))\s?/gi
/** « 1390 E », « chges », « 3 pces », « tt compris », « Mo Gallieni » : écrits en entier avant la lecture. Un « E » après une note d'énergie n'est pas un euro. */
const abreger = t => t.replace(/(?<![\p{L}\d])ch(?:ges|gs|arg)\b\.?/giu, 'charges').replace(/(?<![\p{L}\d]|\d )ch\.?(?= ?:? ?\d{2,3} ?(?:€|E\b|eur))/gu, 'charges')
  .replace(/(?<=\d ?|\b(?:deux|trois|quatre|cinq|six) )pces?\b\.?/gi, 'pièces').replace(/\btt(?:es)?\.? (?=compris|inclus)/gi, 'tout ').replace(/(?<!\d ?)\bM[oO] (?=\p{Lu})/gu, 'métro ')
  .replace(/(?<![\d,.])((?:\d{1,2}[ .])?\d{3}) ?E(?![\p{L}\d'’])(?! ?(?:arr|[ée]tage))/gu, (tout, v, d, texte) => /(?:dpe|ges|[ée]nergie|[ée]nerg[ée]tique|classe|kwh|consommation)[^\n]{0,25}$/i.test(texte.slice(0, d)) ? tout : `${v} €`)
  .replace(/(?<![\p{L}\d])(loyer(?: (?:mensuel|hc|hors charges))* ?:? ?(?:\d[ .]?)?\d{3})((?: (?:hc|hors charges))?,? (?:\+ |et )?charges ?:? ?\d{2,3})(?![ .]?\d|,\d| ?(?:€|e\b|eur|m2|m²|%))/giu, '$1 €$2 €')
  .replace(/((?:charges?|provisions?)[^\d\n]{0,12}\d{2,3}|(?<=€[^\d\n]{0,8})\+ ?\d{2,3}) ?E(?![\p{L}\d'’])/giu, '$1 €')
const preparer = t => Array.from(abreger(t).replace(/\bm°\s*/gi, 'métro ').replace(ABREGE, (_, a, b, c, d, e) => a ? 'DG ' : b ? 'honoraires ' : c ? 'provisions sur charges ' : d ? 'loyer ' : 'surface ').replace(/[\u2018\u2019]/g, '\'').replace(/[\u2010-\u2015]/g, '-').replace(/\r\n?/g, '\n').replace(/(\d) ?'(?= ?(?:à |a |de )?(?:pied|marche))/g, '$1 min').replace(/(?<!\d ?)(?:€|\bEUR\b) ?(\d{1,3}(?:[ ,.]\d{3})+|\d+)(?![\d,.]*\d| ?(?:€|m2|m²))/g, (_, v) => `${v.replace(',', ' ')} €`).replace(/(?<=^|\n)((?:loyer|charges?|provisions?|surface|prix|d[ée]p[ôo]t|garantie|honoraires)[^\n\d€]{0,30})\n(?=\d)|(?<=^|\n)((?:m[ée]tro|rer|gare|tram)s? ?:?)\n(?=\S)/gi, (_, a, b) => `${a ?? b} `), c => /[^\S\n]/.test(c) ? ' ' : c.length > 1 ? ' ' : c).join('')
const nombre = t => parseFloat(t.replace(/[ .](?=\d{3})/g, '').replace(',', '.'))
const distincts = L => [...new Set(L)]
const euros = v => `${v.toLocaleString('fr-FR')} €`
const cherche = (t, re) => [...t.matchAll(re)]

/** Un parking, un local, ou quelqu'un qui cherche : les chiffres ne sont pas ceux d'un logement à louer. */
const pasUneOffre = T => /^\s*(?:loue |location |a louer )?(?:un |une )?(?:parking|box|garage|cave|place de stationnement|bureaux?)\b|\blocal (?:de|commercial|professionnel|d'activite)\b|\bbail (?:commercial|professionnel)|\bht\b ?(?:\/|par|et|hc)/.test(T) ? 'Le texte ne semble pas décrire un logement.'
  : /\b(?:cherche|cherchons|recherche|recherchons) (?:a louer|activement|(?:un |une |des )?(?:\d|deux|trois|appart|studio|logement|maison|location|[tf]\d))|\b(?:mon|notre) budget\b|\bbudget(?: (?:de|d'|max\w*|mensuel|total|loyer|jusqu'a|entre|environ|autour))* ?[:=]? ?\d/.test(T) ? 'Le texte semble être une recherche de logement, pas une offre.' : null

/** Une chambre chez quelqu'un ou en colocation : ni le prix ni la surface ne sont ceux d'un logement entier. */
const uneChambre = T => /\bchambre\b[^.\n]{0,40} dans (?:un|[tf]\d)|\bcolocation ?:|\bcoloc(?:ation)?[ ,-]+(?:une |belle |grande |jolie )*chambre\b|\bchambre\b[^.,\n]{0,40} (?:dans|en|pour)(?: (?:une|la|notre|belle|grande|petite))* coloc|\bchez l'habitant|\bchambre\b[^.\n]{0,60} dans (?:notre|mon) |^[^a-z\d]*(?:(?:a louer|loue|location|belle|grande|jolie|petite|dispo(?:nible)?)[ :,-]*)*chambre\b(?! (?:de (?:bonne|service)|parentale))[^]*\bcoloc/.test(T)

// --- Loyer
const MONTANT = /(?<![\w,.])(\d{1,3}(?:[ .]\d{3})+|\d+)(?:,(\d{1,2}))? ?(?:€|euros?\b|eur\b|(?<=\d{3} ?)e(?= *(?:cc|tcc|hc|c\.c|h\.c|ttc|charges|par mois|\/ ?mois|\+ ?\d))|(?<=\d{3} ?)(?=(?:t?cc|hc)\b|\+ ?\d{2,3} ?(?:€|eur|(?:de )?ch))|(?<=\+ ?\d{2,3} ?)(?=(?:de )?ch(?:arges?)?\b))(?! ?(?:\/|par|le|du) ?(?:m2|m²|metre))/g
const INCLUS = /\bt?c\.? ?c\b|loyer \+ (?:les )?charges|charges? comp\b|charges? (?:locatives )?(?:et \w+ )?(?:sont )?(?:comprises?|incluses?|inclus)|(?:tout|toutes charges) (?:compris|comprises|inclus)|charges[^.;\n]{0,45}\b(?:inclus|incluses|comprises|compris)\b(?! :? ?non)|\bch\.? (?:comprises?|incluses?)|(?<!not )\b(?:charges|bills|utilities|everything|all) (?:are )?(?:all )?included|\bincl(?:uding|usive|udes|\.)? (?:of )?(?:all )?(?:charges|bills|utilities|service charges)|\ball[ -]in(?:clusive|cluded)?\b/
const EXCLUS = /\bh\.? ?c\b|hors[ -]charges?|charges? (?:non comprises|non incluses|en sus|en plus)|sans (?:les )?charges|loyer (?:nu|de base)|\b(?:excluding|excl\.?|plus|not including|without) (?:charges|bills|utilities)|(?:charges|bills|utilities) (?:are )?(?:not included|excluded|extra)/
const AUTRE = [
  [/en option|optionnel|\bpossible en\b/, 'option'],
  [/depot|garantie|caution|\bdg\b|\bdeposit/, 'dépôt de garantie'], [/\bhono|frais|\bfees?\b|etat des lieux|\bttc\b/, 'honoraires'], [/reference|majore|complement de loyer|encadrement|\bplafond\b/, 'encadrement des loyers'],
  [/taxe|ordures|fonciere/, 'taxe'], [/energie|depenses|\bdpe\b/, 'énergie'], [/\bapl\b|\baides?\b/, 'aide au logement'], [/parking|box|garage|\bcave\b|stationnement/, 'stationnement'],
  [/menage\b/, 'ménage'], [/(?:electricite|\beau|\bgaz|internet|chauffage)(?! (?:\w+ )?(?:compris|inclus))[^,:]*$/, 'consommation'], [/ancien loyer|au lieu de|loyer precedent|(?:precedent|dernier) loyer|(?:precedent|ancien) locataire/, 'ancien loyer'], [/revenus?|ressources|\bincome\b|salaires?|\bgagner/, 'revenus demandés'], [/copropriete/, 'copropriété'], [/reste a charge/, 'reste à charge']]
const APRES_AUTRE = [[/^ ?(?:par|\/) ?(?:personne|pers\b|colocataire|chambre)/, 'part de chacun'], [/^ ?(?:de |d'|pour (?:le |la |un )?|of )?(?:depot|garantie|caution|honoraires|frais|taxe|parking|box|garage|cave|menage|deposit|(?:agency )?fees?)\b(?! ?:)/, 'autre somme'], [/^ ?(?:\/|par|l') ?an\b/, 'somme annuelle'], [/^ ?(?:de )?revenus/, 'revenus demandés']]

/** « T2 41 m² avec cave, 900 € » : aucune place de stationnement ne se loue à ce prix, c'est le loyer du logement. */
const PARKING_MAX = 350
const AJOUT = 'Une somme est ajoutée au loyer sans être nommée : lue comme des charges.'
/** `ou` reçoit la place de chaque montant retenu : { v, d, f }. De même pour les autres lectures. */
function lireLoyer(T, ignores, ou) {
  const M = cherche(T, MONTANT).map(m => ({ v: nombre(m[1] + (m[2] ? ',' + m[2] : '')), d: m.index, f: m.index + m[0].length })).filter(m => m.v > 0 && !(m.v >= 15000 && /ressources|revenus?|income/.test(T.slice(0, m.d).split(/\. |\n/).at(-1) + T.slice(m.f, m.f + 25).split(/\. |\n/)[0]))), douteux = dit => ({ valeur: null, charges: null, dit }), refus = dit => ({ ...douteux(dit), refus: true })
  if (!M.length) return douteux('Aucun loyer trouvé dans le texte.')
  if (/\b(?:a vendre|vends?|vente|prix de vente|frais de notaire)\b/.test(T) || M.some(m => m.v >= 50000)) return refus('Le texte ressemble à une vente, pas à une location.')
  if (/(?:€|\b(?:euros?|eur|tarif|loyer|prix)\b)[^.\n]{0,30}\b(?:la|par|per|a) (?:semaine|nuit|nuitee|week|night)\b|\bweekly\b|\/ ?(?:semaine|nuit)\b|location saisonniere/.test(T)) return refus('Le prix semble donné à la semaine ou à la nuit.')
  const horsSujet = pasUneOffre(T); if (horsSujet) return refus(horsSujet)
  if (uneChambre(T) || /\bcolocataires? (?:pour|recherche)/.test(T)) return refus('Colocation : le prix semble celui d’une chambre.')
  if (/\bentre \d[\d ]* ?(?:€|euros)? et \d[\d ]* ?(?:€|euros)[^.\n]{0,60}/.test(T.replace(/[^\n.;]*(?:energie|depenses)[^\n;]*/g, '')) || /a partir de \d|des \d[\d ]* ?(?:€|euros)/.test(T)) return douteux('Le texte donne une fourchette de prix, pas un loyer.')
  const vus = { cc: [], hc: [], ch: [], seul: [] }; let dont = false, plus = false, muette = false, annuel = false, ramenees, precedente = null
  for (const [k, m] of M.entries()) {
    // « 890 € HC / 985 € CC » : ce qui suit aussitôt un montant est à lui, pas au suivant
    const avantT = T.slice(M[k - 1]?.f ?? 0, m.d).replace(k ? /^ ?(?:\/ ?mois |par mois |mensuels? )?\(?(?:[hc]\.? ?c\b\.?|hors charges?\b)\)?/ : /^$/, x => ' '.repeat(x.length)).replace(/\([^()]*\)(?= ?:)/g, x => ' '.repeat(x.length)), avant = avantT.split(/[;\n]|\. |[()](?=[^()]*$)/).at(-1), entier = T.slice(m.f, M[k + 1]?.d ?? T.length)
    // la ligne suivante ne compte que si elle précise les charges de ce montant
    const suite = entier.match(/^[^\n]*\n(?:charges? (?:comprises|incluses)|cc\b)[^\n]*/)?.[0].replace('\n', ' ') ?? entier.split('\n')[0], apres = suite.split(/;|\. |\+/)[0]
    // une somme annexe se nomme juste avant, ou juste après (« 60 € de ménage »)
    if (/loyer annuel[^,;\d]*$/.test(avantT)) { m.v = Math.round(m.v / 12); annuel = true }
    const pres = /\([^()]*$/.test(avantT) || /:/.test(avant) ? avant : avant.split(/, (?!dont)/).at(-1), ouverte = avantT.replace(/\d[.,]\d/g, '000').match(/([^,;.\n()]*)\((?:compter |soit |environ |env |\+ ?)*$/)?.[1], annexe = precedente && /^ ?(?:ttc )?,? ?(?:et|a|dont|ou|-) ?$/.test(avantT) ? precedente : precedente?.[1] === 'option' && !/\n|\. /.test(avantT) ? precedente : AUTRE.find(a => ouverte && a[0].test(ouverte)) || (/\bapl\b[^+;]*$/.test(avant) && AUTRE.find(a => a[1] === 'aide au logement')) || AUTRE.find(a => a[0].test(pres) && !(a[1] === 'stationnement' && m.v >= PARKING_MAX) && !/loyer (?:cc|hc|charges|hors|mensuel|:)(?!.*(?:precedent|ancien) locataire)|^ ?soit/.test(pres)) || APRES_AUTRE.find(a => a[0].test(apres) && !(a[1] === 'somme annuelle' && /charges? ?(?:locatives )?:? ?$/.test(pres)))
    precedente = annexe
    // « + 25 € d'eau » : une consommation ajoutée, pas des charges
    if (k && /\+ ?$/.test(avantT) && /^ ?(?:\/ ?mois |par mois )?(?:de |d'|pour (?:l'|le |la )?)?(?:eau|gaz|electricite|chauffage|internet)\b(?![^.;\n]*\b(?:compris|inclus))/.test(apres)) { ignores.push(`${euros(m.v)} (consommation)`); continue }
    if (annexe) { ignores.push(`${euros(m.v)} (${annexe[1]})`); continue }
    ou.push(m)
    const somme = /=\s*$/.test(avantT)
    // « 1 000 € charges incluses (50 €) » : la part des charges, déjà comptée
    if (k && m.v < M[k - 1].v * .4 && /\bcharges? (?:comprises?|incluses?) ?\((?:dont )?$/.test(T.slice(M[k - 1].f, m.d))) { vus.ch.push(m.v); dont = true; continue }
    // « 890 € + 60 € » : une petite somme ajoutée sans être nommée
    if (/^ *\+ ?$/.test(avantT) && k && m.v < M[k - 1].v * .4 && !/^ ?(?:de |d'|pour )?[a-z]/.test(apres.replace(/^ ?(?:\/ ?mois|par mois|(?:de )?ch(?:arges?)?\b|cc\b)/, ''))) { vus.ch.push(m.v); plus = true; muette = !/^ ?(?:de )?ch/.test(apres); continue }
    // « Charges comprises 690 € » en tête : c'est le loyer entier, pas la part des charges
    const tout = !k && m.v >= 250 && /\bch(?:\.|arges?) ?(?:comprises?|incluses?|inclus) ?:? ?$/.test(pres)
    if (!somme && (/^ ?de (?:provisions?|charges?) ?:/.test(apres) || /^ ?(?:\/ ?mois |par mois |mensuels? )?(?:de |d'|for )?(?:provisions?|charges?|ch|bills|utilities)\b(?!\.? ?(?:are )?(?:locatives )?(?:comp\b|comprises?|incluses?|inclus|included|excluded|extra|not|non|en sus|:))/.test(apres) || /(?:charges?|provisions?)[^,]{0,50}$/.test(pres) && !/loyer[^;\d]*charges?|total|soit/.test(pres) && !tout)) {
      const parMois = /^ ?(?:(?:de |d'|pour )?(?:les )?(?:charges?|provisions?) ?)?\(?(?:\/ ?|par |chaque )?(?:mois|mensuel)/.test(apres), dites = apres.replace(/regularis[a-z]*(?: (?:des charges|est|sera))? ?(?:une fois )?(?:annuel\w*|(?:par|\/|l') ?an\b|trimestriel\w*)/g, ''), mois = parMois ? 1 : /^[^,;+]{0,30}\b(?:trimestre|trimestriel|trimestrielles?)\b/.test(dites) || /\btrimestriel/.test(pres) ? 3 : /^[^,;+]{0,30}(?:\bannuel|\bannuelles?|\bpar an|\/ ?an)\b/.test(dites) || /charges? annuel/.test(pres) ? 12 : 1
      vus.ch.push(Math.round(m.v / mois)); if (mois > 1) ramenees = `Charges ${mois === 3 ? 'au trimestre' : 'à l’année'} ramenées au mois : ${euros(m.v)} ÷ ${mois}.`; if (/\b(?:dont|comprises|incluses|inclus)\b/.test(pres) || /^ ?(?:de |d')?[^.,]*\bcomprises/.test(apres)) dont = true; if (/\+|plus/.test(avantT) || /^ ?(?:\/ ?mois |par mois )?en (?:plus|sus)\b/.test(apres)) plus = true; continue
    }
    const inclus = INCLUS.test(pres) || INCLUS.test(apres.split(/ dont /)[0]), exclus = EXCLUS.test(pres) || /^[^,.;\n(]*\+ ?(?:les )?charges\b/.test(entier) || !INCLUS.test(pres) && EXCLUS.test(apres.replace(/^ ?(?:\/ ?mois|par mois|mensuels?)?,/, '').split(/[,(]/)[0])
    const total = somme || /\b(?:total|soit)\b[^,]*$/.test(pres)
    vus[exclus ? 'hc' : inclus || total || tout ? 'cc' : 'seul'].push(m.v)
  }
  for (const k in vus) vus[k] = distincts(vus[k])
  const { cc, hc, ch, seul } = vus, somme = ch.length === 1 && hc.length === 1 ? hc[0] + ch[0] : null, plusieurs = () => { const L = distincts([...cc, ...hc, ...seul]); return douteux(L.length > 1 ? `Plusieurs loyers possibles : ${L.map(euros).join(', ')}.` : `Le texte ne dit pas clairement lequel est le loyer : ${distincts([...L, ...ch]).map(euros).join(', ')}.`) }
  // des charges au trimestre ou à l'année sont ramenées au mois ; plus de la moitié du loyer : l'une des deux sommes n'est pas ce qu'on croit
  if (ch.length === 1 && Math.max(...hc, ...seul, ...cc) <= ch[0] * 2) return douteux(`Le texte ne dit pas clairement lequel est le loyer : ${distincts([...cc, ...hc, ...seul, ...ch]).map(euros).join(', ')}.`)
  const borner = r => r.valeur < 200 || r.valeur > 12000 ? douteux(`${euros(r.valeur)} : montant inhabituel pour un loyer mensuel.`) : annuel ? { ...r, dit: 'Loyer annuel divisé par 12.' } : r
  if (cc.length > 1 || hc.length > 1 || ch.length > 1) return plusieurs()
  // « Loyer de base 1 180 €, complément 150 €, charges 95 €. Total 1 425 € » : le total est la somme exacte de tout le reste
  if (cc.length && hc.length && ch.length && seul.length && cc[0] === hc[0] + ch[0] + seul.reduce((s, v) => s + v, 0)) return borner({ valeur: cc[0], charges: 'cc', part: ch[0] })
  if (cc.length) {
    const connus = [cc[0], hc[0], ch.length ? cc[0] - ch[0] : null]
    if (somme && Math.abs(somme - cc[0]) > 2 || seul.some(v => !connus.includes(v)) || hc[0] > cc[0]) return plusieurs()
    return borner({ valeur: cc[0], charges: 'cc', part: ch.length ? ch[0] : hc.length ? cc[0] - hc[0] : null })
  }
  // « 1 200 € (dont 1 080 € HC et 120 € de charges) » : le total est dit, puis détaillé
  if (somme && seul.length && seul.every(v => v === hc[0] || Math.abs(v - somme) <= 2) && seul.some(v => v !== hc[0])) return borner({ valeur: seul.find(v => v !== hc[0]), charges: 'cc', part: ch[0] })
  if (hc.length) return seul.some(v => v !== hc[0]) ? plusieurs() : borner(somme ? { dit: muette ? AJOUT : ramenees, valeur: somme, charges: 'cc', part: ch[0], detail: `${euros(hc[0])} + ${euros(ch[0])} de charges` } : { valeur: hc[0], charges: 'hc', part: 0 })
  if (seul.length === 1 && ch.length === 1) {
    if (dont) return borner({ valeur: seul[0], charges: 'cc', part: ch[0] })
    return borner({ valeur: seul[0] + ch[0], charges: 'cc', part: ch[0], detail: `${euros(seul[0])} + ${euros(ch[0])} de charges`, dit: muette ? AJOUT : ramenees ? ramenees : plus ? undefined : 'Charges ajoutées au loyer : à vérifier.' })
  }
  if (seul.length === 1) return borner({ valeur: seul[0], charges: '?', dit: 'Le texte ne dit pas si les charges sont comprises.' })
  return seul.length ? plusieurs() : douteux('Aucun loyer trouvé dans le texte.')
}

// --- Surface
const PIECES = 'terrasses?|balcons?|loggia|jardins?|jardinet|cour|caves?|parking|box|garage|rangement|cellier|dressing|sejour|salon|salle|chambres?|cuisine|terrain|mezzanine|veranda|sdb|sde|wc|sous-sol|grenier|combles|buanderie|(?<!ancien )atelier|abri|bureau|entree|suite|pieces? (?:de vie|principale)|living(?: room)?|bedrooms?|kitchen|garden|terrace|balcony'
const SURFACE = /(?<![\w,.])(\d{1,4}(?:[.,]\d{1,2})?) ?(?:m2\b|m²|m\. ?carres?|m carres?|metres? carres?|sq\.? ?m(?:eters?|etres?)?\b|sqm\b|square met(?:er|re)s?)/g
function lireSurface(T, ignores, ou) {
  const vus = [], annexes = [], avantRe = new RegExp(`(?:${PIECES})\\b(?: ?\\d)?(?: ?:)?[^,.;:\\n\\d\u2022\u00b7|]{0,18}(?:\\d+(?:,\\d+)?(?:,| et| ou| \/) )*$`), apresRe = new RegExp(`^ (?:de |d'|en |pour (?:le |la |les )?)?(?:${PIECES})\\b`), parRe = new RegExp(`(?:${PIECES})\\b[^,.;\\n()]{0,20}\\([^()]*$`)
  // « T3 65 m² terrasse 10 m² », « T2 41 m² balcon » : la surface suit le type du logement, ou la pièce nommée ensuite a déjà la sienne
  const typeRe = /(?:\b[tf] ?[1-7](?: ?bis)?|\b(?:\d|une|deux|trois|quatre|cinq|six)[ -]?(?:pieces?|p)|\b(?:studio|studette|appartement|appart|apparts?|logement|duplex|maison(?: de ville)?|surface(?: habitable)?|habitables?))(?: de| :|,)? ?$/
  const chaineRe = new RegExp(`^(?: (?:et |\\+ |avec )?(?:${PIECES})\\b[^,.;:\\n\\d]{0,20}\\d+(?:[.,]\\d+)? ?(?:m2\\b|m²))+(?! (?:de |d')?(?:${PIECES})\\b)`), nueRe = new RegExp(`^ (?:${PIECES})\\b`)
  let auSol = null
  let piece = -1 // la fin de la dernière surface d'une pièce : « deux chambres de 11 m² et 12 m² »
  for (const m of cherche(T, SURFACE)) {
    const avant = T.slice(0, m.index), apres = T.slice(m.index + m[0].length), v = nombre(m[1].replace('.', ',')), multiple = avant.match(/(?<![\w,])(\d+(?:,\d+)?)(?: (?:a|et|ou) |-)$/)
    const logement = nueRe.test(apres) && (typeRe.test(avant) || chaineRe.test(apres))
    if (/^,? ?\(?au sol\b/.test(apres)) auSol = { v, d: m.index, f: m.index + m[0].length }
    if (avantRe.test(avant) || !logement && apresRe.test(apres) || parRe.test(avant) || /^,? ?\(?au sol\b/.test(apres) || /\b(?:ponderee|au sol) ?:? ?(?:de )?$/.test(avant) || piece >= 0 && /^ ?(?:,|et|ou|puis|\/|\+|and|&) ?(?:de )?$/.test(T.slice(piece, m.index))) { annexes.push(v); piece = m.index + m[0].length; continue }
    if (multiple) vus.push(nombre(multiple[1]))
    vus.push(v); ou.push({ v, d: m.index, f: m.index + m[0].length })
  }
  // « Studio 28 m² au sol », sans autre surface : la seule connue, avec une alerte
  if (vus.length || annexes.includes(auSol?.v) && avantRe.test(T.slice(0, auSol.d))) auSol = null
  if (auSol) { vus.push(auSol.v); ou.push(auSol); annexes.splice(annexes.indexOf(auSol.v), 1) }
  if (annexes.length) ignores.push(`${distincts(annexes).map(v => `${v.toLocaleString('fr-FR')} m²`).join(', ')} (une partie du logement ou une annexe)`)
  // 38 m² et 38,45 m² : la même surface, une fois arrondie
  const L = distincts(vus).filter((v, _, D) => !D.some(w => w !== v && Math.abs(w - v) < 1 && Number.isInteger(v))), rien = dit => ({ valeur: null, dit })
  if (uneChambre(T)) return rien('Colocation : la surface de la chambre n’est pas celle du logement.')
  const horsSujet = pasUneOffre(T); if (horsSujet) return rien(horsSujet)
  if (!L.length) return rien('Aucune surface de logement trouvée.')
  if (L.length > 1) return rien(`Plusieurs surfaces possibles : ${L.map(v => `${v.toLocaleString('fr-FR')} m²`).join(', ')}.`)
  const P = Math.min(...cherche(T, /(?<!tram |tramway |ligne )\b(?:[tf] ?([1-7])(?:bis)?\b|([2-7]) ?(?:pieces?\b|p\b))/g).map(m => +(m[1] ?? m[2])))
  if (P > 1 && P < 8 && L[0] < 9 * P) return rien(`${L[0].toLocaleString('fr-FR')} m² : trop petit pour ${P} pièces.`)
  return L[0] < 8 || L[0] > 400 ? rien(`${L[0]} m² : surface inhabituelle.`) : auSol ? { valeur: L[0], dit: 'Surface au sol : la surface habitable, qui fixe le loyer, peut être plus petite.' } : { valeur: L[0] }
}

// --- Nombre de pièces, pour le plafond légal : une seule valeur dite, sinon rien
const NOMBRES = { une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 }
/** { valeur: 1 à 4 (quatre ou plus) ou null }. « Proche T3 » est un tram ; « T1 bis » n'est ni une ni deux pièces ; un studio en a une. */
function lirePieces(T, ou) {
  const vues = new Set(), voir = (m, n) => { vues.add(n); ou.push({ v: n, d: m.index, f: m.index + m[0].length }) }
  if (uneChambre(T) || pasUneOffre(T)) return { valeur: null }
  for (const m of cherche(T, /\b(?:([tf]) ?([1-9])( ?bis)?|(\d|une|deux|trois|quatre|cinq|six)[ -]?(?:pieces?\b(?! (?:d'eau|humides?|de vie|en enfilade|a vivre))|p\b)|(studio|studette))(?![\w'])/g)) {
    if (m[1] && /\b(?:tram\w*|metro|rer|ligne|bus|proche|proximite|pres|arrets?|stations?|acces|dessert|desservi\w*|min|minutes)\b[^.;\n]*$/.test(T.slice(Math.max(0, m.index - 40), m.index))) continue
    const deux = /\d ?(?:\/|-|ou|a) ?$/.test(T.slice(Math.max(0, m.index - 6), m.index)) // « 2/3 pièces »
    voir(m, m[3] || deux ? '?' : m[5] ? 1 : Math.min(4, +(m[2] ?? NOMBRES[m[4]] ?? m[4])))
  }
  return vues.size === 1 && !vues.has('?') && !vues.has(0) ? { valeur: [...vues][0] } : { valeur: null }
}

// --- Époque de l'immeuble et appartement, pour le plafond légal
const EPOQUE = v => v < 1946 ? 1 : v <= 1970 ? 2 : v <= 1990 ? 3 : 4
/** { valeur: 1 à 4 (voir EPOQUES) ou null }. Une date de travaux n'est pas une date de construction ; « années 70 » est à cheval sur deux époques. */
function lireEpoque(T, ou) {
  const vues = new Set(), TRAVAUX = /renov|refait|raval|rehabilit|restaur|extension|sureleva|veranda|travaux|ascenseur/
  for (const m of cherche(T, /\b(?:(?:immeuble|residence|batiment|copropriete|construction|logement|appartement)(?: [a-z]+){0,3},? (?:construite? en|datant de|date de|livree? en|achevee? en|de|annee)|(?:immeuble|batiment)(?: ancien)?|construite? en|(?:annee|date) de (?:construction|l'immeuble) ?:?|construction ?:) ?(1[6-9]\d\d|20[0-4]\d)\b(?! ?(?:€|eur|m2|m²|euros))|\b(?:immeuble|residence|batiment|copropriete|construction|construite?)(?: [a-z]+){0,3} (?:des )?annees ((?:19|20)?\d0)\b|\bimmeuble(?: ancien| bourgeois)? haussmannien\b/g)) {
    if (TRAVAUX.test(m[0]) || /(?:extension|annexe|veranda|surelevation|quartier|garage|parking)[^.;\n]{0,15}$/.test(T.slice(0, m.index))) continue
    const d = m[2] && (m[2].length === 2 ? +m[2] >= 20 ? 1900 + +m[2] : NaN : +m[2])
    vues.add(m[1] ? EPOQUE(+m[1]) : !m[2] ? 1 : EPOQUE(d) === EPOQUE(d + 9) ? EPOQUE(d) : '?'); ou.push({ d: m.index, f: m.index + m[0].length })
  }
  return { valeur: vues.size === 1 && !vues.has('?') ? [...vues][0] : null }
}
/** Sûrement un appartement ; au moindre mot de maison, on ne sait pas. */
const estAppart = T => /\b(?:appartements?|apparts?|studios?|studette)\b/.test(T) && !/\b(?:maison|pavillon|villa)\b/.test(T)

// --- Vide ou meublé
const MEUBLE = /\b(?:(non|pas|ni|semi|partiellement)[ -]|un(?=furnished))?(?:meublee?s?|furnished)\b(?: ?: ?(oui|non)\b)?|\bbail mobilite\b/g
const VIDE = /\b(?:locations?|louee?s?|bail|(?<!en )baux|appartements?|apparts?|logements?|studios?|maisons?|t[1-7]|f[1-7]|pieces?) (?:non meublee?s?|vides?|nue?s?)\b(?! (?:sanitaire|ordure))|\bvides? de (?:tout )?meubles?\b|(?:^|, |\n|- |\. )vides?(?=,|\n|\.(?: |$)| - |$)|(?<=\d ?(?:m2|m²),? )vides?\b(?! (?:sanitaire|ordure|ou\b))|(?<=(?:\bcc|€|\bcharges comprises|\bpar mois),? )vides?(?=,|\n|\.(?: |$)| - |$)/g
/** Location dite par le texte : 'vide' ou 'meuble', et rien si les deux sont dits ou si ce n'est qu'une option. « Loyer nu » veut dire hors charges, pas sans meubles. */
function lireLocation(T, ou) {
  const vues = new Set()
  for (const m of cherche(T, MEUBLE)) {
    const avant = T.slice(Math.max(0, m.index - 32), m.index)
    if (/\b(?:cuisine|kitchenette|salle de bains?|sdb|photos?|virtuellement)(?: \w+){0,2} (?:et )?$/.test(avant) || /^ virtuellement/.test(T.slice(m.index + m[0].length))) continue // une cuisine meublée, des photos meublées
    if (/^(?:semi|partiellement)/.test(m[0]) || /\b(?:possib\w*|option|ou|eventuellement|peut etre)(?: \w+){0,3} $/.test(avant) || /^ (?:ou (?:non|vide|nu)|sur demande|en option|possible)\b/.test(T.slice(m.index + m[0].length))) { vues.add('?'); continue }
    const v = /^(?:non|pas|ni|unf)/.test(m[0]) !== (m[2] === 'non') ? 'vide' : 'meuble'
    vues.add(v); ou.push({ v, d: m.index, f: m.index + m[0].length })
  }
  for (const m of cherche(T, VIDE)) { vues.add('vide'); ou.push({ v: 'vide', d: m.index + m[0].search(/[a-z]/), f: m.index + m[0].length }) }
  return vues.size === 1 && !vues.has('?') ? { valeur: [...vues][0] } : { valeur: null, dit: vues.size ? 'Le texte ne tranche pas entre vide et meublé.' : undefined }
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
  debuts.delete('ville') // « Ville : Colombes » n'est pas Ville-d'Avray
  for (const [d, L] of debuts) if (!noms.has(d)) noms.set(d, L)
  for (const [n, code] of Object.entries(USAGE)) if (parCode.has(code)) noms.set(n, [parCode.get(code)])
  const G = [], uniques = new Map()
  for (const g of gares) { if (!uniques.has(g.nom)) uniques.set(g.nom, g); G.push([g.nom, g.nom], [g.nom.replace(/\s*\(.*\)/, ''), g.nom]) }
  // « Saint-Quentin-en-Yvelines » pour la gare « Saint-Quentin en Yvelines - Montigny-le-Bretonneux »
  const tetes = new Map(), deja = new Set([...uniques.keys()].map(simple))
  for (const nom of uniques.keys()) { const t = simple(nom.split(' - ')[0]); if (nom.includes(' - ') && t.includes(' ') && !deja.has(t) && !noms.has(t)) range(tetes, t, nom) }
  // « métro Lucie Aubrac » pour « Bagneux - Lucie Aubrac »
  for (const nom of uniques.keys()) { const t = simple(nom.split(' - ').slice(1).join(' ')); if (t.includes(' ') && !deja.has(t) && !noms.has(t)) range(tetes, t, nom) }
  // « métro École Vétérinaire » pour « École Vétérinaire de Maisons-Alfort »
  for (const nom of uniques.keys()) { const m = simple(nom).match(/^(.+? .+?) (?:de|d) (.+)$/); if (m && noms.has(m[2]) && !/ (?:de|du|la|le)$|^(?:gare|mairie|porte|pont|eglise|hopital|centre|place) /.test(m[1]) && !deja.has(m[1]) && !noms.has(m[1])) range(tetes, m[1], nom) }
  // « Stade de France » pour « Stade de France Saint-Denis » (RER D) ou « La Plaine Stade de France » (RER B) : la commune, ou le début, est omis
  const partages = new Map()
  for (const nom of uniques.keys()) { const m = simple(nom).split(' '), k = m.findIndex((x, i) => i > 1 && noms.has(m.slice(i).join(' '))), t = m.slice(0, k).join(' '); if (k > 1 && !nom.includes(' - ') && !LIEN.test(m[k - 1]) && !deja.has(t) && !noms.has(t) && !noms.has(simple(nom)) && !tetes.has(t)) { range(tetes, t, nom); for (const autre of uniques.keys()) if (autre !== nom && simple(autre).endsWith(' ' + t)) range(tetes, t, autre) } }
  for (const [t, L] of tetes) if (L.length === 1) G.push([t, L[0]]); else { partages.set(t, L); for (const nom of L) G.push([t, nom]) }
  // « gare d'Asnières » pour Asnières-sur-Seine, si une seule gare commence ainsi
  const courts = new Map(), connus = new Set([...uniques.keys()].map(simple))
  for (const nom of uniques.keys()) { const d = noms.has(simple(nom)) && debutNom(nom); if (d && !connus.has(d)) range(courts, d, nom) }
  for (const [d, L] of courts) if (L.length === 1) G.push([d, L[0]])
  return { parCode, communes: index([...noms].map(([n, L]) => [n, L])), gares: index(G), partages, listeGares: [...uniques.values()] }
}

// --- Adresse
const VOIE = /(?<![\w'])(?:(\d{1,4}) ?(bis|ter|quater)?,? (?:et \d+,? )?)?(rue|avenue|av\b\.?|ave\b\.?|boulevard|bd\b\.?|bld\b\.?|blvd\b\.?|quai|allees?|all\b\.?|impasse|chemin|faubourg|place|pl\b\.?|cours|passage|square|villa|route|sentier|sente|esplanade|cite|promenade|mail|voie|hameau|clos) (?=\S)/g
const QUALITE = /^(?:calme|pietonne|commercante|tranquille|principale|passante|animee|sympa|tres)$/
const FAIBLE = /^(?:place|pl\.?|cours|passage|square|villa|route|cite|promenade|mail|voie|hameau|clos|chemin|esplanade)$/, ENTIER = { av: 'avenue', ave: 'avenue', bd: 'boulevard', bld: 'boulevard', blvd: 'boulevard', all: 'allée', pl: 'place' }
const ARTICLE = /^(?:de|du|des|la|le|les|l|d|au|aux|a|et|sur|en)$/, ARRET = /^(?:metro|rer|tram|gare|proche|pres|quartier|au|a|appartement|studio|loyer|libre|ref|etage|secteur|residence)$/, MOIS = /^(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)$/
// « L'agence X vous propose, 7 rue Dalayrac… » : après ce verbe, c'est du logement qu'on parle
const PROPOSE = /\b(?:propose(?:nt)?|presente(?:nt)?|loue(?:nt)?|offre(?:nt)?|met(?:tent)? en location|a louer|en exclusivite)\b/
// « proche des commerces de la rue X », « à deux pas de la rue X » : une rue voisine, pas l'adresse
const VOISINE = /\b(?:commerces?|commercants?|boutiques|restaurants?|marches?|proches?|pres|proximite|pas|cote|loin|min|mn|minutes?|pied|metres|m|perpendiculaire|parallele|derriere|entre|vers)(?: (?:de|du|des|la|le|les|l|a|d|et)| de l| pied| immediate| commercante)*[ ']+(?:tres |celebre |fameuse |commercante )*$/
const AGENCE = /\bagences?\b|\bcabinet\b|\bimmobilier|\bimmo\b|diffuse par|\bsiege\b|\betude\b|\bcontact/
function lireAdresses(texte, T, noms, ignores, vues) {
  const R = [], capitales = /[a-z]/.test(texte) ? null : true
  for (const m of cherche(T, VOIE)) {
    if (vues.some(v => m.index >= v.d && m.index < v.f)) continue // station « Malakoff - Rue Étienne Dolet »
    const type = m[3].replace('.', ''), debut = m.index + m[0].length, W = mots(T.slice(debut, debut + 80).split(/[,;\n(:]|\.(?= |$)| - | [\u2022|/] /)[0]), pris = []
    for (const [k, w] of W.entries()) {
      const lettre = texte[debut + w.d], maj = lettre !== lettre.toLowerCase(), minuscules = !capitales && m[1] && !/[A-Z]/.test(texte.slice(debut, debut + 40))
      if (/^\d/.test(w.m) ? !(W[k + 1] && MOIS.test(W[k + 1].m) || k && MOIS.test(W[k - 1].m) && /^(?:18|19|20)\d\d$/.test(w.m)) : k && ARRET.test(w.m) && !maj || !(maj || ARTICLE.test(w.m) || /^\d/.test(w.m) || MOIS.test(w.m) || minuscules)) break
      if (pris.length > 6 || capitales && k && ARRET.test(w.m)) break
      pris.push(w)
    }
    // « rue charles frerot, » dans un texte sans majuscule : le nom va jusqu'à la virgule ou au chiffre
    if (!pris.length && !m[1] && !/[A-Z]/.test(texte.replace(/\b[A-Z\d]{1,3}\b/g, '')) && !/\b(?:une|la|cette|petite|grande|sur|dans) $/.test(T.slice(0, m.index)) || pris.length && pris.every(w => ARTICLE.test(w.m)) && !m[1] && !/[A-Z]/.test(texte.replace(/\b[A-Z\d]{1,3}\b/g, ''))) {
      const k = W.findIndex(w => /^\d/.test(w.m)), L = k < 0 ? W : W.slice(0, k)
      if (L.length < 6 && !L.some(w => QUALITE.test(w.m) || ARRET.test(w.m) && w.m !== 'a')) pris.splice(0, pris.length, ...L)
    }
    // « 12 rue de verdun Champigny sur marne » : un nom sans majuscule, s'il va jusqu'à la commune, au code postal ou à la virgule
    const tete = W.findIndex(w => !ARTICLE.test(w.m)), petit = w => /^[a-z]/.test(w.m) && texte[debut + w.d] === texte[debut + w.d].toLowerCase()
    if (m[1] && !capitales && tete >= 0 && petit(W[tete]) && !pris.some(w => !ARTICLE.test(w.m))) {
      const fin = W.findIndex((w, k) => k > tete && (/^\d/.test(w.m) || w.m === 'paris' || !petit(w) && noms.communes.get(w.m)?.some(e => e.m.every((x, j) => W[k + j]?.m === x)))), L = fin < 0 ? W : W.slice(0, fin)
      if (L.length < 6 && L.every(petit) && !L.some(w => QUALITE.test(w.m) || ARRET.test(w.m) && w.m !== 'a')) pris.splice(0, pris.length, ...L)
    }
    // « 41 bd Voltaire Paris » : la commune collée au nom n'en fait pas partie, sauf après un article (« avenue de Paris »)
    for (let k = 1; k < pris.length; k++) if (!ARTICLE.test(pris[k - 1].m) && (pris[k].m === 'paris' || noms.communes.get(pris[k].m)?.some(e => e.m.length === pris.length - k && e.m.every((x, j) => pris[k + j].m === x)))) { pris.length = k; break }
    while (pris.length && ARTICLE.test(pris.at(-1).m)) pris.pop()
    if (!pris.some(w => !ARTICLE.test(w.m))) continue
    const f = debut + pris.at(-1).f, phrase = T.slice(0, m.index).split(/\. |\n/).at(-1).split(PROPOSE).at(-1), original = texte.slice(m.index + m[0].length, f)
    // « Paris 14, rue Didot » : l'arrondissement ; « avenue de Versailles, numéro 142 » : le numéro
    const arrondi = m[1] && /\bparis $/.test(T.slice(0, m.index)), apres = !m[1] && T.slice(f).match(/^,? (?:au )?(?:numero|n°) ?(\d{1,4})\b/)?.[1], n = arrondi ? undefined : m[1] ?? (apres || undefined)
    const x = { d: arrondi ? m.index + m[1].length : m.index, f, numero: !!n, texte: [n, m[2], ENTIER[type] ?? texte.slice(m.index, debut).trim().split(' ').at(-1).toLowerCase(), original].filter(Boolean).join(' ') }
    if (FAIBLE.test(type) && !n && !/^,? ?\(?(?:7[578]|9[1-5])\d{3}\b/.test(T.slice(f))) x.vague = true // « place des Lilas » : trop vague pour une adresse, mais ce n'est pas la commune
    else if (!n && VOISINE.test(T.slice(0, m.index).split(/[,;\n(]|\. /).at(-1))) { x.vague = true; ignores.push(`${x.texte} (rue voisine, semble-t-il)`) }
    else if (AGENCE.test(phrase)) { x.agence = true; ignores.push(`${x.texte} (adresse de l’agence)`) }
    R.push(x)
  }
  for (const m of cherche(T, /(?<![\w'])(\d{1,4}) ?(bis|ter)?,? grande[ -]rue\b(?! [a-z])/g)) R.push({ d: m.index, f: m.index + m[0].length, numero: true, texte: [m[1], m[2], 'Grande Rue'].filter(Boolean).join(' ') })
  return R
}

// --- Gares à pied
// « T4 » n'annonce pas une gare : c'est plus souvent un quatre-pièces qu'un tram
const REPERE = /^(?:metros?|rer|gares?|stations?|tram|tramway|tramways|transilien|trains?|lignes?|t3[ab]|t1\d|sncf)$/, PASSE = /^(?:[a-z]|t\d+[ab]?|\d{1,3}|bis|de|du|des|la|le|les|et|ou|a|en|min|mn|minutes?|pied|m|metres|rer|metro|tram|ligne|lignes|gare|station)$/
/** Temps ou distance dit dans un morceau de texte : { min }, { m } ou { loin } (en voiture, en bus, « X en 25 min »). */
function eloignement(t) {
  const d = t.match(/(\d+) ?(?:a (\d+) ?)?(?:mn|min|minutes?)\b/), k = t.match(/(\d+(?:[.,]\d+)?) ?(km|m|metres)\b(?!²)/)
  if (d) { const suite = t.slice(d.index + d[0].length, d.index + d[0].length + 22), pied = /a pieds?/.test(t); return { loin: /voiture|\bbus|velo|\ben (?:train|rer|metro|transilien)\b/.test(suite) || !pied && /\ben $/.test(t.slice(0, d.index)), min: +(d[2] ?? d[1]) } }
  if (k) return { m: k[2] === 'km' ? nombre(k[1].replace('.', ',')) * 1000 : +k[1] }
  return null
}
// --- Marche annoncée : « à 5 min à pied du RER A », « Voltaire (350 m) »
const LIGNE = String.raw`(?:(?:gare |station )?(?:du |de la |sncf )?rer (?<rer>[a-e](?: ?(?:\/|et|,) ?[a-e])*)|(?:(?:station |du |de )*(?:metro|m) )?ligne (?<ligne>\d{1,2}(?: ?bis)?|[hjklnpru](?![\w'’]))|metro (?<metro>\d{1,2}(?: ?bis)?)(?! ?(?:min|mn|m\b|metres|km))|tram(?:way)? (?:ligne )?(?<tram>t?\d{1,2}[ab]?)(?! ?(?:min|mn|m\b|metres|km))|(?<t>t3[ab])|(?:station de |arret de )?(?<genre>metro|rer|tram(?:way)?|gare(?: sncf)?))(?![\w'])`
const DUREE = String.raw`(?:(?:a|environ|seulement|moins de|en) )*(?:\d+ ?(?:a|-|\/|ou) ?)?(?<n>\d+(?:[.,]\d+)?) ?(?<u>mn|min|minutes?|metres|km|m)\b(?!²)(?<pied> ?(?:a |de )?(?:pieds?|marche)\b)?`
/** Mots permis entre une gare et la durée qui la concerne. */
const ENTRE = /^(?:[ ,:()/+-]|(?:a|est|se|trouve|situee?|accessible|de|du|des|la|le|les|station|stations|gare|metro|metros|rer|tram|tramway|sncf|transilien|lignes?|et|pied|pieds|marche|ratp|[a-z]|t?\d{1,2}(?: ?bis|[ab])?)(?![\w])|[dl]')*$/
const AILLEURS = /^[ ,]*(?:(?:en |a |de )?(?:voiture|bus|velo|train|rer|metro|tram|transilien)|(?:de|du|des|d'|vers|pour|jusqu)\b)/
const APRES_DUREE = /^(?:$| ?[.,;:)(\n!|/•+-]| (?:et|ou|chacune?|environ)\b)/
/** { min } ou { m } d'après les groupes de DUREE ; null si ce n'est pas une marche plausible. */
const enMarche = ({ n, u, pied }) => { const v = nombre(n.replace('.', ',')); return /^m[in]/.test(u) ? v >= 1 && v <= (pied ? 45 : 15) ? { min: v } : null : (u === 'km' ? v * 1000 : v) >= 50 && (u !== 'km' || v <= 3) ? { m: u === 'km' ? v * 1000 : v } : null }
/** Marches dites par le texte, vers une gare de `vues` ou vers une ligne sans gare nommée : [{ gare } ou { type, lignes, nom }, avec { min } ou { m }, d, f]. Seulement si durée et gare se touchent ; un temps en bus, en voiture ou vers ailleurs n'en est pas un. */
function lireMarches(T, vues, citees) {
  const D = cherche(T, new RegExp(String.raw`(?<![\w,.])${DUREE}`, 'g')).map(m => ({ d: m.index, f: m.index + m[0].length, e: enMarche(m.groups), pied: !!m.groups.pied, en: /\ben /.test(m[0]) })), pris = new Set(), R = []
  // sans « à pied », il faut « métro », « RER » ou « gare » devant le nom, et rien qui dise un trajet : « Saint-Lazare en 7 min », « à 10 min de La Défense »
  const marche = (x, g, i) => x.pied || !x.en && !AILLEURS.test(T.slice(Math.max(x.f, g.f)).slice(0, 25)) && (/^gare\b/.test(T.slice(g.d)) || /(?:\b(?:metros?|rer|gare|(?<!\d )stations?|tram|tramway|m)|\bligne \w+)\b[^,;.\n]{0,20}$/.test(T.slice(Math.max(vues[i - 1]?.f ?? 0, g.d - 30), g.d)))
  for (const [i, g] of vues.entries()) {
    const apres = D.find(x => x.d >= g.f && x.d < (vues[i + 1]?.d ?? Infinity) && ENTRE.test(T.slice(g.f, x.d))), avant = D.findLast(x => x.f <= g.d && x.f > (vues[i - 1]?.f ?? 0) && !pris.has(x) && ENTRE.test(T.slice(x.f, g.d)) && !/^ ?[,:)]/.test(T.slice(x.f, g.d)))
    // « Charonne 3 min » plutôt que « 3 min Charonne » si les deux se peuvent, sauf « à 3 min de Charonne »
    const x = avant && (!apres || / (?:de|du) |d'|^ (?:metro|rer|gare|tram)/.test(T.slice(avant.f, g.d) + ' ')) ? avant : apres
    if (!x) continue
    pris.add(x); if (x.e && marche(x, g, i)) R.push({ gare: g.x, ...x.e, d: Math.min(x.d, g.d), f: Math.max(x.f, g.f) })
  }
  const nommee = (d, f) => [...vues, ...citees].some(g => g.d < f + 2 && g.f > d - 4)
  const garder = (m, { index: d, 0: { length } }) => {
    const f = d + length, e = enMarche(m); if (!e || nommee(d, f) || D.some(x => pris.has(x) && x.d < f && x.f > d) || R.some(x => d < x.f && f > x.d)) return
    const brut = m.metro ?? m.ligne, lettres = m.rer?.match(/[a-e]\b/g) ?? (/^[a-z]/.test(m.ligne ?? '') ? [m.ligne] : null), tram = m.t ?? m.tram
    const c = lettres ? { type: 2, lignes: lettres.map(l => l.toUpperCase()), nom: `${m.rer ? 'RER' : 'ligne'} ${lettres.map(l => l.toUpperCase()).join('/')}` } : brut ? { type: 1, lignes: [brut.replace(/ ?bis/, 'B')], nom: `métro ${brut.replace(/ ?bis/, ' bis')}` }
      : tram ? { type: 0, lignes: [`T${tram.replace('t', '')}`], nom: `tram T${tram.replace('t', '')}` } : /^gare/.test(m.genre) ? { type: 2, lignes: [], nom: 'gare' } : m.genre === 'rer' ? { type: 2, lignes: [], nom: 'RER' } : m.genre === 'metro' ? { type: 1, lignes: [], nom: 'métro' } : { type: 0, lignes: [], nom: 'tram' }
    R.push({ ...c, ...e, d, f })
  }
  for (const m of cherche(T, new RegExp(String.raw`(?<![\w,.])${DUREE}(?: (?:de |du |de la |des |d'une |d'un |de l')| )(?:la |station |stations )*${LIGNE}`, 'g'))) if (APRES_DUREE.test(T.slice(m.index + m[0].length)) && !/\ben $/.test(T.slice(0, m.index)) && !/^en /.test(m[0])) garder(m.groups, m)
  for (const m of cherche(T, new RegExp(String.raw`(?<![\w'])${LIGNE}(?: ?[,:(]| est| se trouve)* ?${DUREE}`, 'g'))) if ((m.groups.pied || APRES_DUREE.test(T.slice(m.index + m[0].length))) && !/\ben \d[^]*$/.test(m[0]) && !(!m.groups.pied && AILLEURS.test(T.slice(m.index + m[0].length)))) garder(m.groups, m)
  return R.sort((x, y) => x.d - y.d)
}
const DANS_RUE = /\b(?:rue|avenue|av\.?|boulevard|bd|quai|allees?|place|square|impasse|chemin|cours|residence)(?: (?:de|du|des|la|le|les|d'|l'))*[ ']*$/
const aPortee = e => !e || !e.loin && !(e.min > 10) && !(e.m > 800)
function lireGares(texte, T, W, noms, ignores) {
  const minuscules = !/[A-Z]/.test(texte.replace(/\b[A-Z\d]{1,3}\b/g, '')), pris = new Set()
  /** Un nom de gare compte s'il suit « métro », « RER », « gare »…, sans autre mot entre les deux que des lignes, des durées ou d'autres gares. */
  const annonce = (k, n) => {
    if (W[k].m === 'gare') return n > 1
    if (/^ (?:metro|rer|tram|train)(?: (?:station|stop)| \d+[ -]min| is\b| ?[:,(])/.test(T.slice(W[k + n - 1].f))) return k - 1 // « Boucicaut metro station »
    // « Tolbiac 3 min à pied » : un nom de gare qui n'est pas aussi celui d'une commune, suivi d'un temps à pied
    if (/^ ?[:(,]? ?(?:a |est a )?\d+ ?(?:mn|min|minutes?)(?: (?:a )?(?:pieds?|de marche)\b(?! (?:de|du|des)\b| d')|, [^.\n]{0,40}\d ?(?:mn|min|minutes?) a pied)/.test(T.slice(W[k + n - 1].f)) && !(W[k].m === 'la' && W[k + 1]?.m === 'defense') && !/\b(?:rue|avenue|av|boulevard|bd|quai|allees?|place|square|impasse|chemin|cours)(?: (?:de|du|des|la|le|les|d'))* ?$/.test(T.slice(0, W[k].d)) && !noms.communes.get(W[k].m)?.some(e => e.m.length === n && e.m.every((m, i) => W[k + i].m === m))) return k - .5
    // « proche Croix de Chavaux » : un nom de station en plusieurs mots, qui n'est ni une commune ni un lieu du même nom (« proche Porte de Versailles »)
    if (n > 1 && /\b(?:proche|(?:tout )?pres|a deux pas|a proximite(?: immediate)?)(?: (?:de la|de l'|de|du|des|d'))? ?$/.test(T.slice(0, W[k].d)) && !/^(?:porte|place|pont|parc|bois|buttes|chateau|hopital|mairie|eglise|stade|cite|universite|jardin|canal|champ|musee)$/.test(W[k].m) && !(W[k].m === 'la' && W[k + 1]?.m === 'defense') && !noms.communes.get(W[k].m)?.some(e => e.m.every((m, i) => W[k + i]?.m === m))) return k - .5
    for (let j = k - 1, sauts = 0; j >= 0 && sauts < 14; j--, sauts++) {
      const entre = T.slice(W[j].f, W[j + 1].d); if (/[;\n]|\. /.test(entre)) return false
      if (pris.has(j)) continue
      if (REPERE.test(W[j].m) || W[j].m === 'pied' && /^ (?:de |du |des |d')(?:la |l')?$/.test(T.slice(W[j].f, W[k].d)) && !noms.communes.get(W[k].m)?.some(e => e.m.length === n && e.m.every((m, i) => W[k + i].m === m))) return j // « à pied de Nation », pas « à pied de Vincennes »
      if (!PASSE.test(W[j].m)) return false
    }
    return false
  }
  const partage = (k, n) => noms.partages.get(W.slice(k, k + n).map(w => w.m).join(' '))
  const vues = reperer(W, noms.gares, (k, n, x) => {
    const a = annonce(k, n); if (a === false) return false
    // deux gares du même nom d'usage : seule la ligne écrite juste avant les départage
    if (partage(k, n)) { const l = T.slice(0, W[k].d).match(/\b(?:rer|metro|ligne) (\w{1,2})[ :,-]*$/)?.[1].toUpperCase(), L = noms.listeGares.filter(g => partage(k, n).includes(g.nom) && g.lignes.some(y => y[0] === l)); if (L.length !== 1 || L[0].nom !== x) return false }
    const l = texte[W[W[k].m === 'gare' ? k + n - 1 : k].d]; if // « la gare de Lyon »
      (l === l.toLowerCase() && !minuscules && a !== k - 1 && !(a === k - 2 && /^(?:\d{1,2}|[a-e])$/.test(W[k - 1].m) && /^(?:metro|rer|ligne)$/.test(W[a].m))) return false
    for (let j = 0; j < n; j++) pris.add(k + j)
    return true
  })
  const gardees = []
  for (const [i, g] of vues.entries()) {
    const fin = Math.min(vues[i + 1]?.d ?? T.length, T.length), apres = T.slice(g.f, fin).split(/[;\n]|\. |\.$/)[0].slice(0, 70), avant = T.slice(vues[i - 1]?.f ?? 0, g.d).split(/[;\n,(\u2022|]|\. /).at(-1)
    const direct = /\b(?:direct|directe?ment|vers|jusqu|rejoindre)\b/.test(avant) || /^ ?(?:(?:en )?direct|en (?:train|rer|metro|transilien)\b)/.test(apres), e = eloignement(avant.match(/\d+ ?(?:mn|min|minutes?|m|metres|km)\b(?!.*(?:\)| ou | et )).*$/)?.[0] ?? '') ?? eloignement(apres)
    if (direct || !aPortee(e)) ignores.push(`${g.x} (trop loin à pied, ou atteinte en train ou en bus)`); else gardees.push(g)
  }
  // une station lue sans être retenue se dit : son temps à pied manque, ou elle n'est pas dans nos horaires
  const villes = reperer(W, noms.communes), dansVille = (d, f) => villes.some(v => d < v.f && f > v.d && (v.d < d || v.f > f)) // « Bussy-Saint-Georges » n'est pas la station Saint-Georges
  const libre = (d, f) => !vues.some(v => d < v.f && f > v.d), citees = reperer(W, noms.gares, (k, n) => n > 1 && !partage(k, n) && libre(W[k].d, W[k + n - 1].f) && !dansVille(W[k].d, W[k + n - 1].f) && (minuscules || /[A-ZÀ-Ý]/.test(texte[W[k].d])) && !noms.communes.get(W[k].m)?.some(e => e.m.length === n && e.m.every((m, i) => W[k + i].m === m)) && !DANS_RUE.test(T.slice(0, W[k].d)))
  for (const x of distincts(citees.map(g => g.x))) if (!gardees.some(g => g.x === x)) ignores.push(`${x} (station citée, non retenue)`)
  if (!minuscules && /[a-z]/.test(texte)) for (const m of cherche(texte, /(?<![\p{L}\d])(?:[Mm]étro|[Mm]etro|[Ss]tation|RER(?: [A-E])?|(?:[Mm]étro|[Mm]etro|[Ll]igne) \d{1,2})(?: (?:de |d'|: ?)?)((?!RER|Proche|Loyer|Libre|Appart|Direct|Station|Commerce|Charges|SNCF|RATP|Ligne|Lignes|Métro|Gare|Bus|Tram)\p{Lu}[\p{Ll}'-][\p{L}'-]*(?: (?:de |du |des |la |le |d'|et )*\p{Lu}[\p{L}'-]+)*)/gu)) { const f = m.index + m[0].length, d = f - m[1].length; if (libre(d, f) && !citees.some(g => d < g.f && f > g.d)) ignores.push(`${m[1]} (station non reconnue)`) }
  return { vues, marches: lireMarches(T, vues, citees), gardees: gardees.filter((g, i) => gardees.findIndex(x => x.x === g.x) === i) }
}
/** « à 5 min de la gare », sans la nommer : celle qui porte le nom de la commune, ou la seule gare de train de la commune. */
function gareSansNom(texte, T, commune, noms, vues) {
  const m = cherche(T, /\b(?:gare|rer)\b(?! ?(?:routiere|des? |du |d'))(?: (?:sncf|rer|[a-z]\/[a-z]|[a-e]\b))*/g).find(m => !vues.some(v => m.index < v.f && m.index + m[0].length >= v.d - 1)); if (!m) return null
  if (/^ (?:: ?)?\p{Lu}[\p{Ll}'-]{2}/u.test(texte.slice(m.index + m[0].length)) && /^rer/.test(m[0])) return null // « RER D Xyz » : une gare est nommée, que nous n'avons pas reconnue
  const phrase = T.slice(0, m.index).split(/[;\n]|\. |, /).at(-1), e = eloignement(phrase) ?? eloignement(T.slice(m.index + m[0].length).split(/[;\n,]|\. /)[0]); if (!e || !aPortee(e)) return null
  const trains = noms.listeGares.filter(g => g.lignes.some(l => l[1] === 2)), nom = simple(commune.nom), porte = trains.filter(g => [nom, debutNom(commune.nom)].includes(simple(g.nom))), dans = trains.filter(g => g.commune === commune.nom)
  const nomme = (porte.length === 1 ? porte : dans.length === 1 ? dans : [])[0]
  return nomme ? { x: nomme.nom, d: m.index, f: m.index + m[0].length } : null
}

// --- Commune
const ROMAINS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx']
const LOIN = /(?:\b(?:proche|pres|proximite|minutes?|min|mn|km|direct|vers|rejoindre|acces|limite|limitrophe|direction|deux pas|cote|contre)\b(?: (?:de|du|des|d|a|la|le|les|immediate))*[ ']*)$/
const A_COTE = /\b(?:portes? (?:de |d')|(?:universite|fac|campus|hopital|parc|foret|bois|chateau) (?:de |d'|du )|aeroport (?:de |d')|plateau (?:de |d'))$/
const NOM_AGENCE = /\b(?:agence|cabinet|orpi|century 21|laforet|foncia|guy hoquet|nestenn|era|stephane plaza|immobiliere?|immo)(?: (?!vous|propose|presente|loue|a |au |aux |situe|dans)[a-z\d&'.]+){0,3} (?:de |d'|du )?$/
/** Un code postal ou une grande ville d'ailleurs : tout chercher ici tromperait. */
const HORS = /(?<=\b(?:rue|avenue|av|bd|boulevard|place|impasse|allee|quai|cours|chemin)\b[^\n\d€]{2,40})(?!7[578]|9[1-5]|00)\d{5}\b(?! ?(?:€|eur|km|m2|m²))|\b(?!7[578]|9[1-5]\d|00)(\d{5}) ?(?=[a-z])(?!e\b|eur|km|m2|m²)|\b(?:a|sur) (lyon|marseille|lille|toulouse|bordeaux|nantes|strasbourg|montpellier|rennes|grenoble|rouen|reims|orleans|tours|dijon|angers)\b|\b(?:lyon|marseille|lille|toulouse|bordeaux|nantes|strasbourg|montpellier|rennes|grenoble|rouen|reims|dijon) ?\(?(?!7[578]|9[1-5]|00)\d{5}\b|\b(?:lyon|marseille) ?\(?\d{1,2} ?(?:ers?|emes?|e|ieme)\b/
const HORS_NOM = /(?:^|\n|[,(] ?|\b(?:louer|location|m2|pieces?) |m² )(?:lyon|marseille|lille|toulouse|bordeaux|nantes|strasbourg|montpellier|rennes|grenoble|rouen|reims|dijon)(?= ?(?:$|[,.(\n]| centre\b))/
function lireCommune(texte, T, W, noms, exclus, ou) {
  const libre = (d, f) => !exclus.some(x => d < x.f && f > x.d), arr = new Set(), ville = new Map(), alentour = new Map(), rien = dit => ({ valeur: null, dit })
  const ajouter = (n, { index: d, 0: { length } }) => { const c = noms.parCode.get(`751${String(n).padStart(2, '0')}`); if (c) { arr.add(c); ou.push({ v: c.code, d, f: d + length }) } }
  for (const m of cherche(T, /\b75(?:0(\d\d)|116)\b/g)) if (libre(m.index, m.index + 5)) ajouter(m[1] ? +m[1] : 16, m)
  for (const m of cherche(T, /\bparis ?\(?(?:(\d{1,2}|[ivx]+) ?(?:ers?|emes?|e|ieme|\u00e8)\b|(\d{1,2})(?= ?(?:$|[.,;:|)\n]| - )))|\b(\d{1,2}|[ivx]+) ?(?:er|eme|e|ieme) arr/g)) if (libre(m.index, m.index + m[0].length) && !A_COTE.test(T.slice(0, m.index)) && !/\blimite (?:de )?$/.test(T.slice(0, m.index))) { const x = m[1] ?? m[2] ?? m[3], autre = T.slice(m.index + m[0].length).match(/^ ?(?:\/|ou|et|-) ?(?:paris )?(\d{1,2}) ?(?:e|eme)\b/); if (autre) ajouter(+autre[1], m); ajouter(/^\d/.test(x) ? +x : ROMAINS.indexOf(x) + 1, m) }
  const cps = distincts(cherche(T, /\b(7[78]|9[1-5])\d{3}\b(?! ?(?:€|euros))/g).filter(m => libre(m.index, m.index + 5)).map(m => m[1])), minuscules = !/[A-Z]/.test(texte.replace(/\b[A-Z\d]{1,3}\b/g, ''))
  let limite = null
  const longues = reperer(W, noms.gares).map(g => ({ ...g, commune: noms.listeGares.find(x => x.nom === g.x)?.commune }))
  for (const r of reperer(W, noms.communes, (k, n) => libre(W[k].d, W[k + n - 1].f))) {
    const l = texte[r.d], ligne = texte.slice(texte.lastIndexOf('\n', r.d) + 1).split('\n')[0], crie = !/[a-z]/.test(ligne), long = r.f - r.d, tete = minuscules && r.d === 0 && long > 4
    if (l === l.toLowerCase() && !(long >= 7 && (minuscules || cps.length)) && !(long >= 9) && !tete && !(minuscules && exclus.some(x => x.x && x.x === r.x[0].nom)) || crie && long < 5 && !cps.length) continue
    const c = r.x.length > 1 && cps.length ? r.x.filter(c => cps.includes(c.code.slice(0, 2))) : r.x, avant = T.slice(Math.max(0, r.d - 40), r.d)
    if (/\bporte (?:de |d'|des |du )$/.test(avant) || A_COTE.test(avant)) continue // une porte de Paris, l'aéroport d'Orly
    if (longues.some(g => g.d <= r.d && g.f >= r.f && g.n > r.n && !c.some(x => x.nom === g.commune))) continue // « Bécon-les-Bruyères » n'est pas Bruyères
    if (longues.some(g => g.d <= r.d && g.f >= r.f && g.n > r.n && / - /.test(g.x) && /^ ?[:(,]? ?(?:a )?\d+(?:,\d+)? ?(?:mn|min|km|m|metres)\b(?!²)/.test(T.slice(g.f)))) { alentour.set(c.map(x => x.code).join(), c); continue } // « Châtillon - Montrouge à 1,3 km »
    if (/\blimite /.test(avant.slice(-14))) limite = c[0]
    if (NOM_AGENCE.test(avant.split(/[,;\n:]|\. /).at(-1))) continue // « Agence Orpi Vincennes »
    const loin = LOIN.test(avant.split(/[,;\n]|\. /).at(-1)) || /^[^,.;\n]{0,4}\ben \d+ ?(?:mn|min)/.test(T.slice(r.f, r.f + 20));
    if (!loin) ou.push({ v: c[0]?.code, d: r.d, f: r.f });
    (loin ? alentour : ville).set(c.map(x => x.code).join(), c)
  }
  // « Neuilly » seul, quand « Neuilly-sur-Seine » est dit ailleurs
  const V = [...ville.values()].filter((c, _, D) => c.length === 1 || !D.some(d => d.length === 1 && c.includes(d[0])))
  if (arr.size > 1 || arr.size && V.length) return rien(`Plusieurs communes possibles : ${[...arr, ...V.flat()].map(c => c.nom).join(', ')}.`)
  if (arr.size) return { valeur: [...arr][0] }
  const hors = !V.length && (T.match(HORS) ?? (/\bparis\b/.test(T) ? null : T.match(HORS_NOM)))
  if (hors && !arr.size) return { valeur: null, hors: true, dit: `Hors d’Île-de-France, semble-t-il (${texte.substr(hors.index, hors[0].length).replace(/^[^\p{L}\d]+|^(?:à )?(?:louer|location|m2|m²|pièces?) /giu, '').trim()}) : ce site ne connaît pas les trajets là-bas.` }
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
/** Un paiement demandé avant la visite, ou par un moyen qu'on ne retrouve pas : le signe habituel d'une fausse annonce. « Ne versez rien avant la visite » est un conseil, pas une demande. */
function demandeArgent(T) {
  const L = T.split(/[.;!\n]/).filter(p => !/\b(?:ne|n'|jamais|aucun|aucune|pas de|sans|refus\w*|attention|mefiez)\b[^,]*\b(?:verse[rz]?|versement|virement|envoye[rz]|paye[rz]|paiement|mandat|argent|depot|acompte|somme|demande\w*)/.test(p))
  const paye = /\b(?:verse[rz]|versement|virement|vire[rz]|paye[rz]|paiement|regle[rz]|reglement|mandat|acompte|arrhes)\b|\bdepot\b(?! (?:de |du |d')?(?:dossier|candidature))|\b(?:envoye[rz]|envoi)\b[^,]*\b(?:argent|caution|garantie|euros|€)/
  return L.some(p => /\bmandats? (?:cash|compte|postal|postaux)|western ?union|money ?gram|\b(?:pcs|transcash|neosurf|paysafecard)\b|(?:coupons?|tickets?|cartes?) (?:de )?recharge/.test(p) || paye.test(p) && /\bavant (?:la |toute |une |de )?(?:visite|visiter)/.test(p))
    || L.some(p => /\bvisites? (?:est |sont )?(?:impossibles?|non possibles?)|\bpas (?:de visite|possible de visiter)|\bcles? (?:envoyees?|par (?:la poste|courrier|colis))/.test(p)) && L.some(p => paye.test(p) && /\b(?:verse[rz]|vire[rz]|envoye[rz]|virement|paye[rz]|regle[rz])\b/.test(p))
}
/** Lit le texte d'une annonce. `noms` vient de `preparerNoms`. Rend { loyer: { valeur, charges: 'cc' | 'hc' | '?', part (charges comprises dans `valeur`, si elles sont dites), detail, refus (vrai : ce n'est pas la location d'un logement entier, au mois) }, m2, pieces: 1 à 4, epoque: 1 à 4, type: 'appartement' ou null, location: 'vide' | 'meuble', adresse: { texte, numero }, gares: { valeur, deduite }, commune: { valeur: { code, nom } } ; `dit` : alerte du champ, `extraits` : passages d'où vient la valeur (voir `extrait`), pour chaque gare dans `gares` }, `marches` (temps ou distances à pied dits par le texte, voir `lireMarches`), `arnaque` (vrai : on demande de payer avant de visiter), et `ignores`. */
export function lireAnnonce(brut, noms) {
  const texte = preparer(brut.slice(0, 20000)), T = plat(texte), W = mots(T), ignores = [], ouL = [], ouS = [], ouC = [], ouV = [], ouP = [], ouE = [], montrer = (r, ou) => { r.extraits = r.valeur === null ? [] : ou.map(x => extrait(texte, x)); return r }
  const loyer = lireLoyer(T, ignores, ouL), m2 = lireSurface(T, ignores, ouS), location = lireLocation(T, ouV), pieces = lirePieces(T, ouP), epoque = lireEpoque(T, ouE), G = lireGares(texte, T, W, noms, ignores), A = lireAdresses(texte, T, noms, ignores, G.vues)
  // la ville écrite après l'adresse d'une agence n'est pas celle du logement
  const exclus = [...G.vues, ...A.map(a => a.agence ? { d: a.d, f: a.f + T.slice(a.f).split(/\n| - |\. /)[0].length } : a)], commune = lireCommune(texte, T, W, noms, exclus, ouC)
  if (loyer.valeur && /(?<!pas de |aucune |sans )\bsous[ -]location\b(?! (?:interdite|non|pas|exclue|impossible))|\bsublet\b/.test(T)) loyer.dit = `Sous-location : durée et règles d’un bail habituel ne s’appliquent pas.${loyer.dit ? ' ' + loyer.dit : ''}`
  // dernier garde-fou : un loyer au m² jamais vu trahit une somme ou une surface mal lue
  if (loyer.valeur && m2.valeur) { const x = loyer.valeur / m2.valeur; if (x > 65 || x < 7) loyer.dit = `${Math.round(x)} €/m² : inhabituel. Vérifiez le loyer et la surface.${loyer.dit ? ' ' + loyer.dit : ''}` }
  const miennes = A.filter(a => !a.agence && !a.vague), mien = distincts(miennes.map(a => a.texte)), une = miennes[0]
  const adresse = mien.length > 1 ? { valeur: null, dit: `Plusieurs adresses possibles : ${mien.join(' ; ')}.` } : { valeur: une?.texte ?? null, numero: !!une?.numero }
  let trouvees = G.gardees, deduite = false
  if (!trouvees.length && commune.valeur) { const g = gareSansNom(texte, T, commune.valeur, noms, G.vues); if (g) { trouvees = [g]; deduite = true } }
  const gares = { valeur: trouvees.map(g => g.x), deduite, extraits: trouvees.map(g => extrait(texte, g)) }
  // un montant répété n'est montré qu'une fois ; « 850 € + 60 € » l'est en deux passages
  montrer(loyer, ouL.filter((x, i) => (loyer.detail || x.v === loyer.valeur) && ouL.findIndex(y => y.v === x.v) === i)); montrer(m2, ouS.filter(x => Math.abs(x.v - m2.valeur) < 1).slice(0, 1)); montrer(location, ouV.slice(0, 1)); montrer(pieces, ouP.slice(0, 1)); montrer(epoque, ouE.slice(0, 1)); montrer(adresse, une ? [une] : []); montrer(commune, ouC.filter(x => x.v === commune.valeur?.code).slice(0, 1))
  return { loyer, m2, pieces, epoque, type: estAppart(T) ? 'appartement' : null, location, adresse, gares, commune, marches: G.marches.map(({ d, f, ...x }) => ({ ...x, extrait: extrait(texte, { d, f }) })), arnaque: demandeArgent(T), ignores }
}

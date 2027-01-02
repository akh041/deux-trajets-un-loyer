// Alentours : du nom d'OpenStreetMap à celui d'une phrase, { nom (minuscule, sans article), article, pluriel }, et choix de ce qu'on dit d'un carré.
const EAUX = { Seine: 'f', Marne: 'f', Oise: 'f', Yonne: 'f', Essonne: 'f', Orge: 'f', Yvette: 'f', Yerres: 'm', Juine: 'f', Loing: 'm', 'Grand Morin': 'm', 'Petit Morin': 'm', Ourcq: 'm', Mauldre: 'f', Viosne: 'f', Epte: 'f', École: 'f', Rémarde: 'f', Orvanne: 'f', Aubetin: 'm', Voulzie: 'f', Bièvre: 'f', Sausseron: 'm', Thérouanne: 'f', Vaucouleurs: 'f', Aubette: 'f', Beuvronne: 'f', Réveillon: 'm', Mérantaise: 'f', Gondoire: 'f', Chalouette: 'f', Louette: 'f', Lunain: 'm', Almont: 'm', Renarde: 'f', Salmouille: 'f', Vesgre: 'f', Marsange: 'f' }
const GRANDES = new Set(['Seine', 'Marne', 'Oise'])
export function nomEau(brut, waterway) {
  const n = brut.normalize('NFC').replaceAll('’', "'")
  if (/^((La |(petit )?bras de (la )?)Seine\b(?!-))/i.test(n)) return bords('Seine') // pas l’étang des Noues de Seine, à 1,3 km du fleuve
  const canal = n.match(/^Canal (de l'Ourcq|du Loing|de Saint-Denis|Saint-Denis|Saint-Martin|de Chalifert|de Chelles)$/)
  if (canal) return { nom: `bords du canal ${canal[1].replace('de Saint', 'Saint').replace("'", '’')}`, article: 'les ', pluriel: true, valeur: 3 }
  if (/^Bassin de (la Villette|l'Arsenal)$/.test(n)) return { nom: `bords du ${n.replace('B', 'b').replace("'", '’')}`, article: 'les ', pluriel: true, valeur: 3 }
  const c = n.replace(/^(Le |La |L'|Rivière (de |d'|du )?)/, ''); return EAUX[c] ? bords(c) : null
}
const bords = c => ({ nom: `bords ${c === 'Seine' || c === 'Marne' ? `de ${c}` : c === 'École' ? 'de la rivière École' : /^[EOYA]/.test(c) ? `de l’${c}` : EAUX[c] === 'm' ? `du ${c}` : `de la ${c}`}`, article: 'les ', pluriel: true, valeur: GRANDES.has(c) ? 3.5 : 2 })

const NON = /sport|stade|r[ée]sidence|activit|cimeti|camping|golf|friche|pilote|école|cité |h[ôo]pital|interdit|tranquil|ZNIEFF|r[ée]serve|biologique|zone|naturiste|animalier|floral|attraction|parking|lotissement|clinique|institut|parcelle|centre v|copropri|priv[ée]|m[ée]morial|maternel|ouvriers|serres|mus[ée]e|albert kahn|m[ée]nagerie|autoroute|nautique|[ée]cole|et arboretum|\(|\d{2}|^bois$|^parc$|^jardin$|^square$/i
const VAGUES = /^(jardins? (anglais|français|public|à la française)|bois brûlé|grande? .*|parc (nord|sud|est|ouest|boisé|public|urbain|paysager|central))$/i
const GENRES = [[/^(parc|bois|jardin|square|lac|petit étang|grand étang|petit lac|grand lac|coteau) /, 'le '], [/^(étang|arboretum) /, 'l’'], [/^(base de loisirs|forêt|butte|coulée verte|promenade|plaine|prairie)\b/, 'la '], [/^(île)/, 'l’'], [/^(jardins|buttes|coteaux|étangs|lacs|prairies|bois de saint-joint)\b/, 'les ']]
export function nomParc(brut, o) {
  let n = brut.normalize('NFC').replaceAll("'", '’').replace(/\s+-\s+.*$/, '').replace(/^(Le |La |Les |L’)(?=(Parc|Bois|Jardin|Forêt|Étang|Lac|Square|Butte|Coulée|Île))/i, '').replace(/^Etang/, 'Étang').replace(/^Foret/, 'Forêt').replace(/\bst\b\.?[ -]/ig, 'Saint-').trim()
  if (NON.test(n) || n.length > 46 || /^domaine/i.test(n) && !/national|départemental/i.test(n)) return null
  n = n.replace(/^(Forêt|Bois) (domaniale?|r[ée]gionale?|d[ée]partementale?|communale?)( de protection)?\b/i, '$1').replace(/^Domaine (national|départemental) (de|du|d’)/i, 'Parc $2').replace(/^Parc (inter)?(départemental|communal|municipal|intercommunal|national|forestier|urbain|régional)\b(?= \S)/i, 'Parc')
  n = n.replace(/^(Parc|Bois|Jardins?|Square|Forêt|Arboretum|Lacs?|Étangs?|Coteaux?|Buttes?|Coulée|Promenade|Plaine|Prairies?|Île|Base|Petits?|Grands?)/i, m => m.toLowerCase()).replace(/^(petit|grand) (Étang|Lac)/i, m => m.toLowerCase()).replace(/^coulée Verte/, 'coulée verte').replace(/^(île|base) de Loisirs/, '$1 de loisirs').replace(/ (Du|De|Des|Et)(?= )/g, m => m.toLowerCase())
  n = n.replace(/ D’(\p{L})/gu, (_, c) => ' d’' + c.toUpperCase())
  if (VAGUES.test(n) && !/lac|étang/.test(n)) return null
  const g = GENRES.find(([r]) => r.test(n)); if (!g || /^coulée(?! verte)/.test(n)) return null
  if (/^(jardins?|parc|bois|forêt|lac|étang) (départemental|communal|municipal)$/.test(n)) n = n.replace(/ .*/, ' ' + n.split(' ')[1])
  return { nom: n, article: g[1], pluriel: g[1] === 'les ' }
}
const PUCES = [-520, 5830] // Saint-Ouen, marchés d'antiquités
export function nomMarche(t, p) {
  const n = (t.name ?? '').normalize('NFC').replaceAll("'", '’').trim()
  if (t.shop || t.fee === 'yes' || /puces|bestiaux|ancien|livre|fleurs|AMAP|rungis|food|suisse|frais|timbre|cerises|relai|orient|épi |epi |bergerie|entrep[oô]t|foraine|n[ôo]ël|usine|festiv|à côté|bretten|brocante|créateurs/i.test(n) || t.disused || t['disused:amenity'] || p && Math.hypot(p[0] - PUCES[0], p[1] - PUCES[1]) < 700 && !/Vieux|Ottino/.test(n)) return null
  const m = n.replace(/^Le (?=march)/i, '').replace(/ - .*$/, '').replace(/^March(é|e|ée) /i, 'marché ').replace(/^marché (Biologique|Bio)\b/i, 'marché bio').replace(/^marché Couvert/, 'marché couvert').replace(/ (Rue|Place|Avenue|Boulevard|Quai|Porte)(?= )/g, m => m.toLowerCase()).replace(/^marché Place/, 'marché de la place')
  if (/^marché \S/.test(m) && m.length <= 34 && !/mardi|mercredi|jeudi|samedi|dimanche|municipal|traditionnel|forain|alimentaire|public|bihebdo|place des |^marché (couvert|bio|du centre|du centre[- ]ville|de plein vent)$|de la place /i.test(m)) return { nom: m, article: 'le ', pluriel: false }
  return { nom: 'marché', article: 'un ', pluriel: false }
}

// La nature la plus tentante (eau, parc ou bois), puis un marché ; à défaut de marché, une seconde nature d'un autre genre.
const MINUTES = { nature: 12, marche: 10 }
/** `T` : [[rang dans `L`, secondes de marche], …]. */
export function choisir(T, L) {
  const c = T.map(([j, t]) => ({ j, m: Math.max(1, Math.round(t / 60)), ...L[j] }))
  const N = c.filter(o => o.genre !== 'marche' && o.m <= MINUTES.nature).map(o => ({ ...o, s: o.valeur - o.m / 4 })).sort((p, q) => q.s - p.s || p.j - q.j)
  // Un marché sans nom sur la carte laisse la place à un marché nommé s'il est à moins de 3 min de plus.
  const [m] = c.filter(o => o.genre === 'marche' && o.m <= MINUTES.marche).map(o => ({ ...o, s: o.m + (o.nom === 'marché' ? 3 : 0) })).sort((p, q) => p.s - q.s || p.j - q.j)
  const eau = o => o.genre === 'eau' || o.genre === 'lac'
  return N.length ? [N[0], m ?? N.find(o => eau(o) !== eau(N[0]))].filter(Boolean) : m ? [m] : []
}

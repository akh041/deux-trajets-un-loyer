// Accords et élisions, là où un nom de lieu ou un nombre entre dans une phrase.
const MUET = /^([AÀÂÆEÉÈÊIÎOÔŒUÛY]|H[ôéèe]|Hop)/i // un h muet s'élide comme une voyelle : « d’Herblay », mais « de Houilles »
const article = (nom, le, les) => nom.startsWith('Le ') ? `${le} ${nom.slice(3)}` : nom.startsWith('Les ') ? `${les} ${nom.slice(4)}` : null
/** « à Chelles », « au Raincy », « aux Lilas ». */
export const a_ = nom => article(nom, 'au', 'aux') ?? `à ${nom}`
/** « de Chelles », « d’Anvers », « du Raincy », « des Lilas », « de la gare d’Ablon ». */
export const de_ = nom => article(nom, 'du', 'des') ?? (nom.startsWith('Gare ') ? `de la gare ${nom.slice(5)}` : MUET.test(nom) ? `d’${nom}` : `de ${nom}`)
/** « 1 jour », « 12 jours ». */
export const jours = (n, mot = 'jour') => `${n} ${mot}${n > 1 ? 's' : ''}`
/** Les lettres du plus long mot d'un nom, pour que « Villacoublay » ne soit pas coupé sur un téléphone. */
export const lettres = nom => `--l:${Math.max(10, ...nom.split(/[- ]/).map(m => m.length))}`

// Saisie d'une adresse : gares du réseau (locales) et géocodeur de l'IGN, dans une liste accessible au clavier.
import { h } from './dom.mjs'

const GEOCODEUR = 'https://data.geopf.fr/geocodage/completion/?type=StreetAddress,PositionOfInterest&maximumResponses=8&bbox=1.44,48.12,3.56,49.24&text='
export const simple = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const MODES = ['tram', 'métro', 'train', 'bus']

/** Adresses d'Île-de-France proposées par l'IGN : [{ nom, la, lo }]. */
async function geocoder(texte, signal) {
  const r = await fetch(GEOCODEUR + encodeURIComponent(texte.replace(/[<>"`={}]+/g, ' ')), { signal })
  if (r.status === 400) return [] // texte que l'IGN refuse : rien à trouver, le service marche
  if (!r.ok) throw new Error(r.status)
  return (await r.json()).results.filter(x => /^(75|77|78|91|92|93|94|95)/.test(x.zipcode ?? '')).map(x => ({ nom: x.fulltext, la: x.y, lo: x.x, genre: x.country === 'PositionOfInterest' ? 'lieu' : 'adresse' }))
}
/** Écarte les lieux dont le nom n'a aucun mot du texte (« Pont, Guyancourt » pour « technocentre Guyancourt ») et ceux qui répètent une gare déjà proposée ou un autre résultat. */
export function trier(trouves, locales, texte) {
  const mots = simple(texte).split(' ').filter(m => m.length > 2), gardes = []
  const pres = (p, q) => Math.hypot(p.la - q.la, (p.lo - q.lo) * .66) < .0045 // 500 m
  for (const x of trouves) {
    const nom = simple(x.nom.split(',')[0])
    if (x.genre === 'lieu' && mots.length && !mots.some(m => nom.includes(m))) continue
    if (x.genre === 'lieu' && locales.some(g => simple(g.nom) === nom && pres(g, x)) || gardes.some(g => simple(g.nom.split(',')[0]) === nom && pres(g, x))) continue
    gardes.push(x)
  }
  return gardes
}

const ABREGES = new Set(['ave', 'bld', 'blvd', 'rue', 'les', 'des', 'sur'])
/** Chaque mot du texte commence-t-il un mot du nom ? Sinon le résultat est un à-peu-près (« Villa Marcelle » pour « Marseille »), à ne pas choisir d'office. */
export function proche(nom, texte) {
  const mots = simple(nom).split(' ')
  return simple(texte).split(' ').every(m => m.length < 3 && !/\d/.test(m) || ABREGES.has(m) || mots.some(n => n.startsWith(m)))
}
/** Les trois gares ou stations qui répondent le mieux au texte ; « gare de X » trouve aussi la gare nommée « X », trains d'abord. */
export function chercherGares(gares, texte) {
  const t = simple(texte), court = t.replace(/^gare( (de la|de l|des|du|de|d))?( |$)/, ''), textes = court.length > 1 && court !== t ? [t, court] : [t]
  const train = g => textes.length > 1 && g.lignes.some(l => l[1] === 2), exact = g => textes.includes(simple(g.nom)), debut = g => textes.some(x => simple(g.nom).startsWith(x))
  return gares.filter(g => textes.some(x => (' ' + simple(g.nom)).includes(' ' + x)))
    .sort((a, b) => train(b) - train(a) || exact(b) - exact(a) || debut(b) - debut(a) || b.lignes.length - a.lignes.length || a.nom.length - b.nom.length).slice(0, 3)
}

/** Branche `champ` (input) ; `gares()` : liste connue à cet instant ; `choisir({ nom, la, lo })`. Rend `ecrire(nom)`. */
export function brancher(champ, liste, gares, choisir) {
  let choix = [], actif = -1, attente = 0, requete = null, valide = '', enPanne = false, enCours = false
  const fermer = () => { liste.hidden = true; champ.setAttribute('aria-expanded', 'false'); champ.removeAttribute('aria-activedescendant'); actif = -1 }
  const prendre = c => { annuler(); valide = champ.value = c.nom; fermer(); choisir({ nom: c.nom, la: +c.la.toFixed(5), lo: +c.lo.toFixed(5) }) }
  const annuler = () => { clearTimeout(attente); requete?.abort(); requete = null }
  const activer = k => {
    actif = k
    liste.querySelectorAll('[role=option]').forEach((e, j) => { e.setAttribute('aria-selected', j === k); if (j === k) { champ.setAttribute('aria-activedescendant', e.id); e.scrollIntoView({ block: 'nearest' }) } })
  }
  const montrer = cherche => {
    enCours = cherche
    liste.replaceChildren(...choix.map((c, k) => h('li', { role: 'option', id: `${liste.id}-${k}`, 'aria-selected': 'false', onpointerdown: e => { e.preventDefault(); prendre(c) } }, h('span', {}, c.nom), h('small', {}, c.genre))))
    if (!choix.length) liste.append(h('li', { class: 'vide' }, cherche ? 'Recherche…' : enPanne ? 'Le service d’adresses ne répond pas. Essayez le nom d’une gare ou d’une station.' : `Aucun lieu trouvé en Île-de-France.${valide ? ` La recherche garde « ${valide} ».` : ''}`))
    else if (enPanne) liste.append(h('li', { class: 'vide' }, 'Service d’adresses indisponible : gares et stations seulement.'))
    liste.hidden = false; champ.setAttribute('aria-expanded', 'true')
    const sur = choix.findIndex(c => c.lignes || proche(c.nom, champ.value))
    if (sur >= 0) activer(sur)
    else if (choix.length) { actif = -1; champ.removeAttribute('aria-activedescendant'); if (!cherche) liste.prepend(h('li', { class: 'vide' }, 'Rien d’exact en Île-de-France. Choisissez un résultat approchant, ou précisez :')) }
  }
  champ.addEventListener('input', () => {
    annuler()
    const texte = champ.value.trim(), t = simple(texte)
    if (t.length < 2) return fermer()
    const locales = chercherGares(gares(), texte)
      .map(g => ({ ...g, genre: `${MODES[g.lignes[0][1]]} ${g.lignes.map(l => l[0]).slice(0, 4).join(', ')}` }))
    choix = locales; enPanne = false; montrer(texte.length > 2)
    if (texte.length < 3) return
    attente = setTimeout(async () => {
      const r = requete = new AbortController(), limite = setTimeout(() => r.abort('lent'), 6000)
      try { choix = [...locales, ...trier(await geocoder(texte, r.signal), locales, texte)].slice(0, 8) } catch { if (requete !== r) return; enPanne = true }
      clearTimeout(limite)
      if (requete === r && document.activeElement === champ) { const garde = actif; montrer(false); if (garde > 0 && garde < choix.length) activer(garde) }
    }, 250)
  })
  champ.addEventListener('keydown', e => {
    if (liste.hidden) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (choix.length) activer(actif < 0 ? e.key === 'ArrowDown' ? 0 : choix.length - 1 : (actif + (e.key === 'ArrowDown' ? 1 : -1) + choix.length) % choix.length) }
    else if (e.key === 'Enter') { e.preventDefault(); if (choix[actif]) prendre(choix[actif]); else if (!enCours && !choix.length) champ.value = valide }
    else if (e.key === 'Escape') { annuler(); champ.value = valide; fermer() }
  })
  champ.addEventListener('focus', () => champ.select())
  champ.addEventListener('blur', () => { annuler(); champ.value = valide; fermer() })
  return nom => { valide = champ.value = nom }
}

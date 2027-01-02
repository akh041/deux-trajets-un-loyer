// La page d'un lieu : ses photos, le loyer, ce qu'il y a autour, le choix de logements, les deux trajets, dont les étapes se déplient, puis le reste replié. Chargée au premier besoin.
import { h, remplir } from './dom.mjs'
import { LOCATION } from './annonces.mjs'
import { ANNONCE, PARIS, parisien, petite } from './compromis.mjs'
import { semaine } from './classement.mjs'
import { ecrire, joursDe, limite } from './lien.mjs'
import { BEAUCOUP } from './atouts.mjs'
import { lettres } from './mots.mjs'
import { ACCUEILS, leboncoin } from './offres.mjs'
import { bande, dessin, legende } from './photos.mjs'
import { quotidien, reperes, titre as tables } from './quotidien.mjs'
import { couleur, dessiner, duree, echelle, pas, tracer } from './trace.mjs'
import { principal } from './villes.mjs'

const nombre = new Intl.NumberFormat('fr-FR'), milliers = v => nombre.format(v).replace(/\s/g, '\u00a0'), euros = v => `${milliers(v)}\u00a0€`, dizaine = v => Math.round(v / 10) * 10
const heure = s => `${Math.floor(s / 3600)}\u00a0h${s % 3600 ? `\u00a0${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}` : ''}`
const court = l => l.nom.split(',')[0].replaceAll(' - ', '\u00a0- '), dehors = (href, attributs, texte) => h('a', { href, target: '_blank', rel: 'noopener noreferrer', ...attributs }, texte)

const MODES = ['Tram', 'Métro', 'Train', 'Bus']
/** Encre noire ou blanche, la plus lisible des deux sur la couleur `c`. */
export function encre(c) { const [r, g, b] = [1, 3, 5].map(k => (parseInt(c.slice(k, k + 2), 16) / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b > .18 ? '#000' : '#fff' }
export const mode = ({ ligne, type }) => type === 2 && /^[A-E]$/.test(ligne) ? 'RER' : MODES[type] ?? 'Ligne'
function pastille({ ligne, type }) { const c = couleur({ ligne, type }); return h('span', { class: `ligne${type === 1 ? ' rond' : ''}`, style: `background:${c};color:${encre(c)}` }, ligne) }
const prend = x => h('p', { class: 'prend' }, `${mode(x)} `, pastille(x), ` ${duree(x.minutes)}`)
/** « À pied, 5 min, arrivée 3 min avant l’heure » ; entre deux gares, la marche compte aussi l'attente. */
const marche = (x, k, L) => h('p', {}, [x.pied > 0 && `${k && k < L.length - 2 ? 'À pied et attente' : k || !L[1].ligne ? 'À pied' : L[1].type === 3 ? 'À pied jusqu’à l’arrêt' : 'À pied jusqu’au quai'}, ${duree(x.pied)}`, x.avance > 0 && `arrivée ${duree(x.avance)} avant l’heure`].filter(Boolean).join(', ') || 'Juste à côté')
const etape = (x, k, L) => h('li', { class: !x.ligne && 'w', style: x.ligne && `--c:${couleur(x)}` }, x.nom, x.change > 0 && h('p', {}, `${k ? 'Changement' : 'À pied'}, ${duree(x.change)}`), x.ligne ? prend(x) : k < L.length - 1 && marche(x, k, L))

/** Un trajet : pour qui, en combien de temps, et par où. `v` : la durée comparée dans la liste, `jours` : [aller, retour] si le retour compte, `hebdo` : la ligne de parSemaine, `plie` : les étapes sous un résumé des lignes prises. */
export function trajet(E, qui, ou, t, v, jours, hebdo, plie) {
  if (!t) return h('section', { class: 'trajet' }, h('h2', {}, qui && h('small', {}, qui), `Aucun trajet vers ${ou}`))
  const autre = v === Infinity ? `Aucun trajet ${jours ? 'au retour' : 'à d’autres heures'}.` : jours ? `${duree(jours[1])} au retour, ${duree(v)} en moyenne.` : v === t.minutes ? null : `Plutôt ${duree(v)} à d’autres heures.`
  const L = pas(t), etapes = h('ol', {}, L.map(etape)), lignes = L.filter(x => x.ligne)
  return h('section', { class: 'trajet' }, h('h2', {}, qui && h('small', {}, qui), `${duree(t.minutes)} vers ${ou}`),
    h('p', { class: 'quand' }, `Partir à ${heure(E.heure - 60 * t.minutes)} pour être là à ${heure(E.heure)}.`, autre && ` ${autre}`), hebdo,
    plie ? h('details', { class: 'pli' }, h('summary', {}, h('span', {}, lignes.length ? lignes.flatMap((x, k) => [k ? ' ' : '', h('span', { class: 'bloc' }, `${mode(x)} `, pastille(x))]) : 'À pied')), etapes) : etapes, h('p', { class: 'avelo simple', hidden: true }), h('p', { class: 'avelo velo', hidden: true }))
}

/** Des minutes par semaine, à dix près. */
export const environ = m => m < 10 ? m : dizaine(m)
/** Ce que les trajets `p` prennent par semaine, aller et retour ; `qui` : 'a', 'b', ou null pour deux personnes qui travaillent au même endroit. `regler` ouvre les réglages. */
function parSemaine(E, p, qui, regler) {
  const J = joursDe(E), s = semaine(p, J), dit = q => duree(environ(s[q])), jours = n => `${n}\u00a0jour${n > 1 ? 's' : ''} au bureau`, bouton = t => h('button', { type: 'button', class: 'lien', onclick: regler }, t)
  if (![qui ?? 'a', qui ?? 'b'].every(q => s[q] < Infinity && s[q] > 0)) return null
  return h('p', { class: 'hebdo' }, ...qui || J.a === J.b ? [h('b', {}, `${dit(qui ?? 'a')} par semaine`), qui ? '' : ' chacun', ', aller et retour, pour ', bouton(jours(J[qui ?? 'a']))]
    : [h('b', {}, `${dit('a')} par semaine`), ' pour vous, ', h('b', {}, dit('b')), ' pour l’autre personne, aller et retour, avec ', bouton(`${J.a} et ${jours(J.b)}`)], '.')
}

/** Le choix de logements en mots de tous les jours : [titre, phrase]. `v` : appartements reloués par mois, assez grands et dans le budget. */
export function choix(v, { surface, location, budget, commune }) {
  const cadence = v < 1 ? null : v < 4 ? [Math.round(v), 'mois'] : v < 28 ? [Math.round(v / 4.35), 'semaine'] : [Math.max(1, Math.round(v / 30.4)), 'jour'], [n, quand] = cadence ?? [1, 'mois'], s = n > 1 ? 's' : ''
  const quoi = `logement${s}${location === 'meuble' ? ` meublé${s}` : location === 'vide' ? ` vide${s}` : ''} de ${surface}\u00a0m² ou plus`, ou = `${budget < Infinity ? ' à votre prix' : ''}${commune.startsWith('Paris ') ? ' dans tout l’arrondissement' : ''}`
  return [v >= BEAUCOUP ? 'Beaucoup de choix' : v >= 10 ? 'Du choix' : v >= 3 ? 'Peu de choix' : 'Très peu de choix', `${cadence ? `Environ ${milliers(n)}` : 'Moins d’un'} ${quoi} ${n > 1 ? 'se libèrent' : 'se libère'} chaque ${quand}${ou}.`]
}

/** Ce qu'une gare sans horaires observés oblige à dire ; `B` : bilans des trajets, qui nomment les lignes prises ou quittées là ; vide s'il n'y en a pas. */
export const empruntes = B => { const L = [...new Set(B.flatMap(b => b?.suppose?.estime ?? []))]; return L.length ? ` Les retards d’une gare ${L.map(l => /^[A-E]$/.test(l) ? `du RER\u00a0${l}` : `de la ligne\u00a0${l}`).join(' et d’une gare ')} ne sont pas publiés\u00a0: nous avons pris ceux d’une gare voisine.` : '' }
/** Sans relevé dans toutes les gares, pas de compte exact. */
const souvent = part => part >= .9 ? 'à l’heure presque tous les jours' : part >= .7 ? 'à l’heure la plupart des jours' : part >= .5 ? 'à l’heure un peu plus d’un jour sur deux' : 'en retard plus d’un jour sur deux'
/** Les retards des trajets, en une phrase par personne ; `b` : bilan d'un aller sur les jours rejoués (voir jours.mjs). */
export function phraseRetards(b, t, vers) {
  if (!b || !t?.etapes.length) return null
  if (!b.connu) return `${vers} : aucune mesure de retard pour ces lignes.`
  const pire = b.parfois === Infinity ? 'un changement peut être manqué' : b.parfois > 5 && `comptez ${duree(t.minutes + b.parfois)}`
  return `${vers} : ${b.suppose?.estime?.length ? souvent(b.aTemps / b.jours) : `à l’heure ${b.aTemps} jours sur ${b.jours}`}.${pire ? ` Un mauvais jour, ${pire}.` : ''}`
}

// --- Plafond légal des loyers : Paris, Plaine Commune, Est Ensemble (service-public.gouv.fr, F1314)
const ENCADREES = new Set(['93001', '93031', '93039', '93027', '93066', '93070', '93072', '93079', '93059', '93006', '93008', '93010', '93061', '93045', '93048', '93053', '93055', '93063'])
/** La loi y limite-t-elle les loyers ? */
export const encadree = code => code.startsWith('75') || ENCADREES.has(code)
function plafond(p, E, donnees) {
  if (!encadree(p.code)) return null
  const verifier = () => dehors('https://www.service-public.gouv.fr/particuliers/vosdroits/F1314', {}, 'Vérifiez avant de signer'), e = h('p', {}, 'La loi limite le loyer ici. ', verifier(), '.')
  Promise.all([import('./plafond.mjs'), fetch('donnees/plafonds.json').then(r => r.json())]).then(([M, P]) => {
    const k = donnees.lieux.indexOf(p.i), S = M.secteursDe(P, M.carre(donnees.coins.subarray(8 * k, 8 * k + 8))).secteurs.filter(s => s.commune === p.code || p.code.startsWith('75') && s.commune.startsWith('75'))
    if (!S.length || M.perime(P, S, new Date().toISOString().slice(0, 10))) return
    const { min, max } = M.bornes(P, S, { pieces: petite(E.surface) ? [1, 2] : [3, 4], location: E.location })
    remplir(e, `La loi limite le loyer ici. Pour ${E.surface}\u00a0m², la limite va de ${euros(Math.floor(min * E.surface / 10) * 10)} à ${euros(Math.ceil(max * E.surface / 10) * 10)} hors charges, selon l’immeuble. Notre estimation n’en tient pas compte. `, verifier(), '.')
  }).catch(x => console.warn(x))
  return e
}
/** Ce qu'il y a autour : la maison, et un trait de marche par chose, aussi long que ses minutes. Rempli quand la table arrive. */
function voisinage(p, autour) {
  const e = h('section', { class: 'autour', hidden: true })
  quotidien().then(q => {
    const v = q(p.i) ?? { tables: 0, proches: {} }, R = reperes(v, autour); if (!R.length) return
    e.hidden = false; remplir(e, h('h2', {}, tables(v.tables)), h('ol', {}, R.map(({ nom, m }) => h('li', { style: `--m:${m}` }, h('span', {}, h('b', {}, duree(m)), ' ', nom)))))
  })
  return e
}
const bloc = (titre, ...suite) => h('div', {}, h('h3', {}, titre), ...suite)
function loyerEnDetail(p, E) {
  const [petit, grand] = p.voisines, voisines = E.surface < 72 && petit || E.surface > 37 && grand, pc = v => Math.round(100 * (v - 1))
  return h('p', {}, `Huit annonces sur dix devraient être entre ${euros(dizaine(p.bas))} et ${euros(dizaine(p.haut))}, charges comprises, pour ${E.surface}\u00a0m² ${LOCATION[E.location] ?? 'vides ou meublés'}. C’est une estimation de l’ANIL de 2025, ajustée aux prix d’${ANNONCE.date}.`,
    voisines && ' Peu d’annonces ici : elle s’appuie sur les communes voisines.', parisien(p.commune, E.surface) && ` Un site de location affiche ${pc(PARIS.de)} à ${pc(PARIS.a)}\u00a0% de plus à Paris, un autre des loyers proches des nôtres. Nous ne savons pas lequel a raison.`, ' ', h('a', { href: 'methode.html' }, 'Comment c’est calculé'))
}

/** `lieu`, `trajets` : réponses du moteur pour l'aller ; `fiche` : crédit de la photo s'il y en a une ; `retour` : le lien vers la liste ; `change` : la ligne qui le compare à aujourd'hui, ou null ; `garder` : le bouton du cœur, `ecart` : de quoi l'écarter, `envoyer(dire)` : envoie ce lieu et dit la suite dans l'élément `dire`, `regler()` : ouvre les réglages. Rend { contenu, retards(bilan) }, à appeler quand le bilan des jours rejoués arrive. */
export function page({ E, lieu: p, trajets: T, fiche, autour, change, donnees, retour, garder, ecart, envoyer, regler }) {
  const dire = h('p', { class: 'envoi', role: 'status' })
  const L = [E.a, E.b].filter(Boolean), noms = L.map(court), ensemble = E.b && E.a.la === E.b.la && E.a.lo === E.b.lo, budget = limite(E, 'budget'), max = echelle([p.a, p.b].filter(v => v < Infinity)), trace = tracer(p, ensemble ? ['pour l’un', 'pour l’autre'] : noms)
  trace.querySelectorAll('.bras').forEach((e, k) => dessiner(e, T[k], k ? p.b : p.a, max))
  const trop = [p.loyer > budget && 'votre budget', (p.a > limite(E, 'maxA') || p.b > limite(E, 'maxB')) && 'votre temps de trajet'].filter(Boolean)
  const [titre, phrase] = choix(p.reloues.budget, { ...E, budget, commune: p.commune }), retards = h('p', {}, 'Calcul en cours…'), chemin = h('div', { class: 'chemin', 'aria-hidden': 'true' }), regle = plafond(p, E, donnees)
  // La carte des trajets n'arrive que si l'on descend jusqu'à elle ; sans elle, sa place disparaît.
  let article, carte = null, fini = false; const voir = new IntersectionObserver(async vues => {
    if (!vues.some(x => x.isIntersecting)) return; voir.disconnect()
    try {
      const { Carte } = await import('./carte.mjs'); if (fini) return; const c = await Carte.creer(chemin, { fixe: true }); if (fini) return c.fermer()
      carte = c; c.poser(L, [p], new Map([[p.i, T]])); c.choisir(p.i); c.cadrer({ top: 60, bottom: 34, left: 60, right: 60 }, true)
    } catch (e) { console.warn(e); chemin.remove() }
  }, { rootMargin: '200px' }); voir.observe(chemin)
  return {
    fermer() { fini = true; voir.disconnect(); carte?.fermer() },
    /** `V` : { a, b }, les trajets à vélo jusqu'à la gare (voir velo.mjs), dits seulement s'ils font gagner du temps. */
    velo(V) {
      const S = article.querySelectorAll('.trajet')
      for (const [k, q] of (ensemble || !E.b ? ['a'] : ['a', 'b']).entries()) { const e = S[k].querySelector('.velo'), v = V[q]; if (e && v?.gare && p[q] - v.duree >= 4) { e.hidden = false; remplir(e, h('b', {}, `${duree(v.duree)} avec un vélo`), `, laissé à ${v.gare}.`) } }
    },
    /** `L` : pour chaque trajet, celui où l'on change moins pour quelques minutes de plus, ou null (voir `plusSimple`). */
    simple(L) {
      article.querySelectorAll('.trajet').forEach((s, k) => {
        const e = s.querySelector('.simple'), x = L[k]; if (!e || !x) return
        const n = x.lignes.length - 1, bas = t => t === 'RER' ? t : t.toLowerCase()
        e.hidden = false; remplir(e, h('b', {}, `${duree(x.minutes)} ${n ? `avec ${n > 1 ? `${n} changements` : 'un seul changement'}` : 'sans changer'}`), '\u00a0: ', x.lignes.flatMap((l, j) => [j ? 'puis ' : '', h('span', { class: 'bloc' }, `${bas(mode(l))} `, pastille(l), j < n ? ' ' : '')]))
      })
    },
    contenu: [
      h('div', { class: 'grande' }, fiche ? bande(p.code, fiche, p.commune) : [dessin(p.code, donnees), legende()], retour),
      article = h('article', { class: 'corps' }, h('h1', { class: 'nom', tabindex: -1, style: lettres(p.commune) }, p.commune),
        h('div', { class: 'essentiel' }, h('p', { class: 'loyer' }, h('b', {}, euros(p.loyer)), ` par mois, estimé entre ${euros(dizaine(p.bas))} et ${euros(dizaine(p.haut))}`),
          parisien(p.commune, E.surface) && h('p', { class: 'prudence' }, `À Paris, ce loyer est peut-être trop bas. Par prudence, comptez ${euros(dizaine(p.loyer * PARIS.a))}.`),
          trop.length > 0 && h('p', { class: 'hors' }, `Au-dessus de ${trop.join(' et de ')}.`), trace, change,
          principal(p, { surface: E.surface, budget, location: E.location }),
          h('div', { class: 'seconds' }, garder, h('button', { type: 'button', class: 'second', onclick: () => envoyer(dire) }, 'Envoyer')), dire,
          h('details', { class: 'pli' }, h('summary', {}, 'Autres sites et options'), h('ul', {}, h('li', {}, dehors(leboncoin(p, { surface: E.surface, budget }), {}, 'Même recherche sur leboncoin'), E.location in LOCATION && ', vides et meublés mélangés'),
            ACCUEILS.map(([nom, url]) => h('li', {}, dehors(url, {}, nom), ', à remplir vous-même')),
            h('li', {}, 'Une annonce vous plaît ? ', h('a', { href: '#' + ecrire({ ...E, i: null, ecran: 'annonces' }) }, E.b ? 'Vérifiez son loyer et vos deux trajets' : 'Vérifiez son loyer et votre trajet')), h('li', {}, ecart)))),
        voisinage(p, autour), h('section', { class: 'choix' }, h('h2', {}, titre), h('p', {}, phrase)),
        chemin, h('div', { class: 'trajets' }, p.repere && T.some(t => t?.etapes.length) && h('p', { class: 'depart' }, `Trajets comptés depuis un quartier à ${duree(Math.max(1, p.repere.minutes))} à pied de ${p.repere.lignes.length ? 'la station' : 'l’arrêt'} ${p.repere.nom}.`), !E.b || ensemble ? trajet(E, ensemble ? 'Vous deux' : 'Votre trajet', noms[0], T[0], p.a, p.jours?.a, parSemaine(E, p, ensemble ? null : 'a', regler), true) : [trajet(E, 'Vous', noms[0], T[0], p.a, p.jours?.a, parSemaine(E, p, 'a', regler), true), trajet(E, 'L’autre personne', noms[1], T[1], p.b, p.jours?.b, parSemaine(E, p, 'b', regler), true)]),
        h('details', { class: 'plus' }, h('summary', {}, 'En savoir plus'), h('div', { class: 'details' }, bloc('Les retards', retards), bloc('Le loyer', loyerEnDetail(p, E)), regle && bloc('La limite légale', regle),
          bloc('Le nombre de logements', h('p', {}, 'Compté d’après les emménagements du recensement de 2023. Certains se louent sans annonce.')), bloc('Autour', h('p', {}, 'D’après OpenStreetMap, à pied depuis le milieu du quartier. Des adresses peuvent manquer.')))))
    ],
    retards(J) {
      const L = J && (ensemble || !E.b ? [0] : [0, 1]).map(k => phraseRetards(J[k ? 'b' : 'a'][0], T[k], `Vers ${noms[k]}`)).filter(Boolean)
      remplir(retards, !L ? 'Les retards n’ont pas pu être chargés.' : !L.length ? 'Tout se fait à pied.' : !['a', 'b'].some(q => J[q][0]?.connu) ? 'Aucune mesure pour ces lignes. Seuls les retards des RER et des trains sont connus.' : [L.join(' '), empruntes([J.a[0], J.b[0]]), ' D’après 60 vrais jours de 2025, à 5\u00a0min près. Seuls les retards des RER et des trains sont connus.'])
    }
  }
}

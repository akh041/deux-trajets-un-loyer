// Les réglages, derrière leur bouton : temps de trajet, heures, trajet du soir, surface, type de location. Rien ne change avant « Appliquer ».
import { apresBoite, h, ouvrirBoite, remplir, remplirCurseur } from './dom.mjs'
import { ECHELLES, HEURES, SOIRS, neuve } from './lien.mjs'
import { duree } from './trace.mjs'

const heure = s => `${Math.floor(s / 3600)}\u00a0h${s % 3600 ? `\u00a0${s % 3600 / 60}` : ''}`, REGLES = ['maxA', 'maxB', 'joursA', 'joursB', 'heure', 'retour', 'soir', 'surface', 'location'], JOURS = [1, 2, 3, 4, 5].map(v => [v, v])
const boite = document.body.appendChild(h('dialog', { id: 'reglages', 'aria-labelledby': 'reglages-titre' }))
boite.addEventListener('click', e => { if (e.target === boite) boite.close() })


/** Ouvre les réglages de la recherche `E` ; `appliquer(change)` reçoit ceux qu'on a choisis. */
export function ouvrir(E, appliquer) {
  const S = Object.fromEntries(REGLES.map(c => [c, E[c]]))
  const curseur = (c, titre, dire) => {
    const { min, max, pas } = ECHELLES[c], valeur = h('output', { for: 'r-' + c }), e = h('input', { id: 'r-' + c, class: 'curseur', type: 'range', min, max, step: pas })
    const montrer = () => { valeur.textContent = dire(S[c]); e.setAttribute('aria-valuetext', valeur.textContent); remplirCurseur(e) }
    e.value = S[c]; e.addEventListener('input', () => { S[c] = +e.value; montrer() }); montrer()
    return h('div', { class: 'reglage' }, h('label', { for: 'r-' + c }, titre), valeur, e)
  }
  const crans = (c, titre, L) => h('fieldset', { class: 'crans' }, h('legend', {}, titre), L.map(([v, t]) => { const e = h('input', { type: 'radio', name: 'r-' + c, value: v }); e.checked = S[c] === v; e.addEventListener('change', () => { S[c] = v }); return h('label', {}, e, h('span', {}, t)) }))
  const long = v => v === ECHELLES.maxA.sans ? 'Peu importe' : duree(v), soir = crans('soir', 'Quitter le travail à', SOIRS.map(v => [v, heure(v)])), coche = h('input', { type: 'checkbox' })
  coche.checked = S.retour; soir.hidden = !S.retour; coche.addEventListener('change', () => { S.retour = coche.checked; soir.hidden = !S.retour })
  const ensemble = E.b && E.a.la === E.b.la && E.a.lo === E.b.lo
  remplir(boite, h('form', { method: 'dialog', onsubmit: () => apresBoite(() => appliquer(ensemble ? { ...S, maxB: S.maxA } : S)) },
    h('header', {}, h('h2', { id: 'reglages-titre', class: 'nom' }, 'Réglages'), h('button', { type: 'button', class: 'lien', onclick: () => boite.close() }, 'Fermer')),
    h('div', { class: 'corps-reglages' },
      curseur('maxA', ensemble ? 'Vos trajets, au plus' : 'Votre trajet, au plus', long), E.b && !ensemble && curseur('maxB', 'Celui de l’autre personne', long),
      crans('joursA', E.b ? 'Vos jours au bureau, par semaine' : 'Jours au bureau, par semaine', JOURS), E.b && crans('joursB', 'Ceux de l’autre personne', JOURS),
      crans('heure', 'Être au travail à', HEURES.map(v => [v, heure(v)])),
      h('label', { class: 'coche' }, coche, h('span', {}, 'Compter aussi le trajet du soir')), soir,
      curseur('surface', 'Surface', v => `${v}\u00a0m²`), crans('location', 'Logement', [['tous', 'Peu importe'], ['vide', 'Vide'], ['meuble', 'Meublé']])),
    h('footer', {}, h('button', { class: 'bouton' }, 'Appliquer'), h('button', { type: 'button', class: 'lien', onclick: () => { const n = neuve(E.seul); ouvrir({ ...E, ...Object.fromEntries(REGLES.map(c => [c, n[c]])) }, appliquer) } }, 'Tout remettre comme au début'))))
  ouvrirBoite(boite)
}

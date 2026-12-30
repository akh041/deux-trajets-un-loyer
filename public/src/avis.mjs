// L'avis de chacun sur les favoris. Le lien envoyé porte celui de la personne qui l'envoie ; l'appareil qui l'ouvre le range à côté du sien.
import { AVIS } from './annonces.mjs'
import { h, remplir } from './dom.mjs'
import { ranger } from './favoris.mjs'

const LETTRES = { o: 'oui', b: 'bof', n: 'non' }, lettre = a => a ? a[0] : '_', AVIS_MAX = 300
/** « 94080o-75112n », dans un lien : [{ code, avis }] ; ce qui est illisible ou en double est laissé. */
export function lireAvis(t) {
  const M = new Map(); for (const m of (t ?? '').split('-')) { const [, code, a] = m.match(/^(\d{5})([obn])$/) ?? []; if (code && !M.has(code) && M.size < AVIS_MAX) M.set(code, LETTRES[a]) }
  return [...M].map(([code, avis]) => ({ code, avis }))
}
export const ecrireAvis = L => L.map(x => x.code + lettre(x.avis)).join('-')
const lireTiroir = t => t.split('-').map(m => m.match(/^(\d{5})([obn_])([obn_])$/)).filter(Boolean).map(([, code, v, a]) => ({ code, vous: LETTRES[v] ?? null, autre: LETTRES[a] ?? null }))

/** Les avis gardés sur l'appareil : le sien et celui de l'autre personne, par commune. */
export function carnetAvis(coffre) {
  const { tous, ecrire } = ranger(coffre, 'deux-trajets-un-loyer:avis', { lire: lireTiroir, ecrire: L => L.map(x => x.code + lettre(x.vous) + lettre(x.autre)).join('-') })
  const de = code => tous().find(x => x.code === code) ?? { code, vous: null, autre: null }
  const changer = (code, c) => ecrire([...tous().filter(x => x.code !== code), { ...de(code), ...c }].filter(x => x.vous || x.autre).slice(-AVIS_MAX))
  return {
    de, noter: (code, vous) => changer(code, { vous }),
    /** Range ce que l'autre personne a dit ; ce qu'elle n'a pas dit cette fois reste. */
    recevoir(L) { for (const { code, avis } of L) changer(code, { autre: avis }) },
    /** Ses propres avis sur les endroits `P`, à mettre dans un lien. */
    miens: P => P.map(({ code }) => ({ code, avis: de(code).vous })).filter(x => x.avis)
  }
}
/** Ce lien de recherche `E` a-t-il été fait sur cet appareil pour l'autre personne ? Il montre alors la recherche `mienne` retournée. */
export function envoyeDIci(E, mienne) {
  const pareil = (p, q) => p.la === q.la && p.lo === q.lo
  return !!(mienne?.a && mienne.b && E.a && E.b) && !pareil(E.a, E.b) && pareil(E.a, mienne.b) && pareil(E.b, mienne.a)
}
/** Les endroits voulus par les deux d'abord, ceux dont l'un ne veut pas en dernier ; les autres gardent leur ordre. */
export function parAvis(P, de) { const rang = p => { const { vous, autre } = de(p.code); return vous === 'non' || autre === 'non' ? 2 : vous === 'oui' && autre === 'oui' ? 0 : 1 }; return [...P].sort((p, q) => rang(p) - rang(q)) }

/** Sous la carte de l'endroit `p` : trois réponses, et celle de l'autre personne. */
export function donner(p, de, noter) {
  const e = h('div', { class: 'avis' }), dire = () => {
    const { vous, autre } = de(p.code)
    remplir(e, h('div', { role: 'group', 'aria-label': `Votre avis sur ${p.commune}` }, Object.entries(AVIS).map(([a, mot]) => h('button', { type: 'button', 'aria-pressed': `${vous === a}`, onclick: () => { noter(p.code, vous === a ? null : a); dire(); e.querySelectorAll('button')[Object.keys(AVIS).indexOf(a)].focus({ preventScroll: true }) } }, mot))),
      autre && h('p', {}, 'L’autre personne : ', h('b', {}, AVIS[autre].toLowerCase())))
  }
  dire(); return e
}

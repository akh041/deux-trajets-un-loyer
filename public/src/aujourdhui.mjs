// Là où l'on habite aujourd'hui, gardé sur cet appareil et jamais dans un lien ; et ce que chaque endroit y change, en trajet par semaine et en loyer par mois.
import { PLEIN, semaine } from './classement.mjs'
import { h, remplir } from './dom.mjs'
import { duree } from './trace.mjs'

const CLE = 'deux-trajets-un-loyer:aujourdhui'
const adresse = l => l && Number.isFinite(l.la) && Number.isFinite(l.lo) && typeof l.nom === 'string' && l.nom ? { la: l.la, lo: l.lo, nom: l.nom.slice(0, 200) } : null
const montant = v => Number.isFinite(v) && v >= 0 && v <= 10000 ? v : null
/** « 1 250 € » -> 1250 ; 0 est un loyer, celui de qui n'en paie pas ; null si ce n'est pas un montant. */
export const lireLoyer = t => { const s = t.replace(/\s|€|euros?/gi, '').replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) ? montant(Math.round(s)) : null }
/** Un loyer que presque personne ne paie, sans doute un chiffre oublié : on le fait confirmer. */
export const douteux = v => v > 0 && v < 100
/** { a, loyer, separes, b, loyerB } ; `b` et `loyerB` : le logement de l'autre personne, quand on n'habite pas encore ensemble. Null si rien n'est dit. */
export function valider(x) {
  const separes = x?.separes === true, y = { a: adresse(x?.a), loyer: montant(x?.loyer), separes, b: separes ? adresse(x.b) : null, loyerB: separes ? montant(x.loyerB) : null }
  return y.a || y.b || y.loyer !== null || y.loyerB !== null ? y : null
}
/** Le logement gardé. `coffre` rend le stockage du navigateur ; s'il refuse, il dure le temps de la visite. */
export function logis(coffre) {
  let secours = null
  return {
    lire() { try { const t = coffre().getItem(CLE); return t === null ? secours : valider(JSON.parse(t)) } catch { return secours } },
    /** Null l'efface. */
    ecrire(x) { secours = x; try { x ? coffre().setItem(CLE, JSON.stringify(x)) : coffre().removeItem(CLE) } catch {} }
  }
}
/** Les logements `chez` qui comptent : celui de chacun, le même à deux sauf s'ils sont séparés ; une seule personne n'a que le sien. */
export function logements(chez, seul) {
  const deux = chez.separes && !seul, L = deux ? [chez.a, chez.b] : [chez.a], R = deux ? [chez.loyer, chez.loyerB] : [chez.loyer]
  return { adresses: L.every(Boolean) ? L : null, loyer: R.includes(null) ? null : R.reduce((s, v) => s + v, 0) }
}
/**
 * Ce que l'endroit `p` change par rapport à `avant`, tous deux { a, b, loyer } en minutes par trajet et en euros : { a, b, minutes, euros }.
 * Minutes par semaine, aller et retour, pour chacun puis au total. Négatif : il y en a moins qu'aujourd'hui. Null : l'un des deux n'est pas connu.
 */
export function changement(p, avant, J = PLEIN) {
  const ici = semaine(p, J), la = semaine(avant, J), [a, b] = ['a', 'b'].map(q => ici[q] - la[q]), connu = Number.isFinite(a) && Number.isFinite(b)
  return { a: connu ? a : null, b: connu ? b : null, minutes: connu ? a + b : null, euros: avant.loyer === null ? null : p.loyer - avant.loyer }
}

const nombre = new Intl.NumberFormat('fr-FR'), dizaine = v => Math.round(Math.abs(v) / 10) * 10, sens = v => v < 0 ? 'moins' : 'plus'
const euros = v => `${nombre.format(v).replace(/\s/g, '\u00a0')}\u00a0€`
/** À dix minutes et dix euros près : [en gras, la suite], pour ce qui est connu. En mots, ou avec un signe si c'est `bref`, pour une carte. */
export function dire({ minutes, euros: e }, seul, bref = false) {
  const pareil = mots => [mots, 'qu’aujourd’hui'], signe = v => v < 0 ? '−' : '+'
  return [minutes !== null && (dizaine(minutes) ? [bref ? `${signe(minutes)}${duree(dizaine(minutes))} de trajet` : `${duree(dizaine(minutes))} de trajet en ${sens(minutes)}`, `par semaine${seul ? '' : ' à deux'}`] : pareil('Autant de trajet')),
    e !== null && (dizaine(e) ? [bref ? `${signe(e)}${euros(dizaine(e))}` : `${euros(dizaine(e))} de ${sens(e)}`, 'par mois'] : pareil('Même loyer'))].filter(Boolean)
}
/** À deux, quand l'un gagne et pas l'autre, le total ne dit pas tout. */
export function partage({ a, b }, seul) {
  if (seul || a === null || !(dizaine(a) && dizaine(b) ? a < 0 !== b < 0 : dizaine(a) !== dizaine(b))) return null
  const dit = v => dizaine(v) ? `${duree(dizaine(v))} de ${sens(v)}` : 'autant qu’aujourd’hui'
  return `Vous, ${dit(a)}. L’autre personne, ${dit(b)}.`
}
/** « −4 h de trajet par semaine à deux » se lit « −4 h par semaine » là où la place manque (voir .petite). */
const alleger = t => /^[−+]|^par semaine/.test(t) ? t.split(/( de trajet| à deux)/).map((m, k) => k % 2 ? h('span', { class: 'long' }, m) : m) : t
/** La ligne d'un endroit : sa place est prise tout de suite, ses chiffres viennent avec `attendu`, la promesse de changement(). */
export function ligne(attendu, seul, detail = false) {
  const e = h('div', { class: 'change' })
  attendu.then(c => {
    const L = c ? dire(c, seul, !detail) : []; if (!L.length) return e.remove()
    remplir(e, L.map(([fort, suite]) => h('p', {}, h('b', {}, alleger(fort)), ' ', alleger(suite))), detail && partage(c, seul) && h('p', { class: 'partage' }, partage(c, seul)))
  }).catch(x => { console.warn(x); e.remove() })
  return e
}

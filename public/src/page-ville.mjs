// La page d'une ville, écrite d'avance par outils/pages-villes.mjs : fait passer ses photos, et ouvre ses trajets vers un ou deux lieux de travail cochés.
import { h, remplir } from './dom.mjs'
import { ecrire, neuve } from './lien.mjs'
import { boutons } from './photos.mjs'

/** La recherche vers les lieux `L` ({ la, lo, nom, minutes }), un ou deux, ouverte sur l'endroit `i` : les limites habituelles, élargies s'il le faut pour qu'il en soit. `loyers` : pour 30, 45 et 65 m². */
export function vers(L, i, loyers) {
  const seul = L.length < 2, E = neuve(seul), loyer = loyers[seul ? 0 : 1], cinq = m => Math.max(60, Math.ceil(m / 5) * 5), [a, b = null] = L.map(({ la, lo, nom }) => ({ la, lo, nom }))
  return ecrire({ ...E, a, b, i, budget: Math.max(E.budget, Math.ceil(loyer / 50) * 50), maxA: cinq(L[0].minutes), ...!seul && { maxB: cinq(L[1].minutes) } })
}

const F = globalThis.document?.querySelector('.poles')
if (F) {
  const e = document.querySelector('.bande'), { i, nom, loyers } = F.dataset, bouton = F.querySelector('.bouton'), dehors = bouton.innerHTML; let choisis = [] // du plus ancien au plus récent
  if (e.children.length > 1) e.after(boutons(e, nom))
  const suivre = () => {
    for (const c of F.querySelectorAll('input')) c.checked = choisis.includes(c)
    if (!choisis.length) { bouton.href = './'; bouton.innerHTML = dehors; return }
    const L = choisis.map(c => { const [la, lo] = c.value.split(',').map(Number); return { la, lo, nom: c.dataset.nom, minutes: +c.dataset.minutes } })
    bouton.href = './#' + vers(L, +i, loyers.split(',').map(Number))
    remplir(bouton, h('span', {}, L.length > 1 ? `Voir ${nom} pour vous deux` : 'Voir ce trajet'), ' ', h('span', {}, L.map(l => l.nom).join(' et ')))
  }
  F.addEventListener('change', ({ target: c }) => { choisis = c.checked ? [...choisis, c].slice(-2) : choisis.filter(x => x !== c); suivre() })
  addEventListener('pageshow', () => { choisis = [...F.querySelectorAll('input:checked')].slice(0, 2); suivre() }) // au retour, le navigateur recoche les cases après ce script
}

// « Et aujourd'hui, vous habitez où ? » : l'adresse et le loyer actuels, dans une boîte. Chargé au premier besoin.
import { brancher, manque } from './adresse.mjs'
import { douteux, lireLoyer, valider } from './aujourdhui.mjs'
import { apresBoite, fermerDehors, h, ouvrirBoite, remplir } from './dom.mjs'

const boite = document.body.appendChild(h('dialog', { id: 'habiter', 'aria-labelledby': 'habiter-titre' }))
fermerDehors(boite)

/** `chez` : ce qui est gardé, ou null ; `gares()` : pour chercher une adresse ; `noter(chez)` reçoit la suite, null pour tout oublier. */
export function ouvrir(chez, { seul, gares, noter }) {
  const S = { a: null, b: null, loyer: null, loyerB: null, separes: false, ...chez }; let attend = false
  const logement = (q, cle, ou, combien) => {
    const id = `chez-${q}`, liste = h('ul', { id: `${id}-liste`, role: 'listbox', 'aria-label': 'Lieux trouvés', hidden: true })
    const e = h('input', { id, type: 'text', role: 'combobox', autocomplete: 'off', spellcheck: 'false', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': liste.id, placeholder: 'Adresse, ou gare la plus proche' })
    const prix = h('input', { id: `${id}-loyer`, type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-describedby': `${id}-loyer-aide`, value: S[cle] ?? '' }), aide = h('p', { class: 'a-choisir', id: `${id}-loyer-aide`, role: 'status' })
    const bloc = h('div', { class: 'champs' }, h('div', { class: 'champ' }, h('label', { for: id }, ou), e, liste), h('div', { class: 'champ' }, h('label', { for: prix.id }, combien), prix, aide))
    const brancheA = () => { brancher(e, liste, gares, l => { S[q] = l; if (attend) valide() })(S[q]?.nom ?? ''); e.addEventListener('input', () => { attend = false }); prix.addEventListener('input', () => { aide.textContent = ''; prix.setAttribute('aria-invalid', false) }) }
    return { q, cle, e, prix, aide, bloc, brancheA }
  }
  const A = logement('a', 'loyer', 'Votre adresse', 'Votre loyer par mois, charges comprises'), B = logement('b', 'loyerB', 'L’adresse de l’autre personne', 'Son loyer par mois, charges comprises')
  const coche = h('input', { type: 'checkbox' }), separes = () => !seul && coche.checked
  coche.checked = S.separes; B.bloc.hidden = !separes(); coche.addEventListener('change', () => { B.bloc.hidden = !separes() })
  function valide() {
    const L = separes() ? [A, B] : [A]; attend = false
    for (const x of L) {
      const t = x.prix.value.trim(), v = lireLoyer(t), faux = !!t && v === null
      x.aide.textContent = faux ? 'Un montant en euros, ou 0 si vous n’en payez pas.' : ''; x.prix.setAttribute('aria-invalid', faux); if (faux) return x.prix.focus()
      if (douteux(v) && x.sur !== v) { x.sur = v; x.aide.textContent = `${v}\u00a0€ par mois, c’est bien cela\u00a0? Si oui, touchez encore Comparer.`; return x.prix.focus() }
      S[x.cle] = v
      if (x.e.value.trim() !== (S[x.q]?.nom ?? '')) { attend = true; return } // l'adresse se cherche encore, ou reste à choisir dans la liste
    }
    const y = valider({ ...S, separes: seul ? S.separes : coche.checked })
    if (!y) return manque(A.e, 'Il manque l’adresse, ou le loyer.')
    finir(y)
  }
  const finir = y => { apresBoite(() => noter(y)); boite.close() }
  remplir(boite, h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); valide() } },
    h('header', {}, h('h2', { id: 'habiter-titre', class: 'nom' }, 'Aujourd’hui'), h('button', { type: 'button', class: 'lien', onclick: () => boite.close() }, 'Fermer')),
    h('div', { class: 'corps-reglages champs' }, A.bloc, !seul && h('label', { class: 'coche' }, coche, h('span', {}, 'Nous n’habitons pas encore ensemble')), B.bloc, h('p', { class: 'a-choisir' }, 'Gardé sur cet appareil, jamais dans un lien que vous envoyez.')),
    h('footer', {}, h('button', { class: 'bouton' }, 'Comparer'), chez && h('button', { type: 'button', class: 'lien', onclick: () => finir(null) }, 'Oublier mon logement actuel'))))
  A.brancheA(); B.brancheA(); ouvrirBoite(boite)
  if (matchMedia('(hover: hover)').matches) A.e.focus() // sinon le curseur est sur « Fermer », et Entrée ferme tout ; au doigt, le clavier cacherait la boîte
}

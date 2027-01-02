/** Crée un élément ; les textes venus d'ailleurs passent toujours par des nœuds texte. */
export function h(balise, attributs = {}, ...enfants) {
  const e = document.createElement(balise)
  for (const [k, v] of Object.entries(attributs)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== null && v !== false) e.setAttribute(k, v === true ? '' : v)
  return remplir(e, ...enfants)
}
/** Remplace le contenu d'un élément ; les enfants vides (null, undefined, false) sont ignorés, alors que le navigateur les écrirait en toutes lettres. */
export function remplir(e, ...enfants) {
  e.replaceChildren(...enfants.flat().filter(x => x !== null && x !== undefined && x !== false))
  return e
}
/** La part verte d'un curseur, jusqu'à sa poignée. */
export const remplirCurseur = c => c.style.setProperty('--part', `${100 * (Math.min(c.value, c.max) - c.min) / (c.max - c.min)}%`)

let boites = 0, entree = null // l'entrée d'historique de la boîte ouverte
/** Ouvre une boîte de dialogue ; le bouton retour du navigateur la ferme, sans changer la page dessous. */
export function ouvrirBoite(boite) {
  if (boite.open) return
  const moi = entree = ++boites + Date.now(), retour = () => { if (boite.open) boite.close() }
  boite.showModal(); history.pushState({ boite: moi }, '')
  addEventListener('popstate', retour, { once: true })
  boite.addEventListener('close', () => { if (history.state?.boite === moi) history.back() }, { once: true })
}
/** Un toucher à côté ferme la boîte, sauf si l'on y a déjà écrit : une saisie ne se perd pas par mégarde. */
export function fermerDehors(boite) {
  let ecrit = false
  boite.addEventListener('input', () => { ecrit = true }); boite.addEventListener('close', () => { ecrit = false })
  boite.addEventListener('click', e => { if (e.target === boite && !ecrit) boite.close() })
}
/** Fait `suite` une fois la boîte refermée et son entrée d'historique quittée, pour que « retour » revienne ensuite à la page d'avant. */
export const apresBoite = suite => history.state?.boite === entree && entree ? addEventListener('popstate', suite, { once: true }) : suite()

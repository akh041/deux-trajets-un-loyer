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

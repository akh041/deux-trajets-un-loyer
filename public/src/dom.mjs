/** Crée un élément ; les textes venus d'ailleurs passent toujours par des nœuds texte. */
export function h(balise, attributs = {}, ...enfants) {
  const e = document.createElement(balise)
  for (const [k, v] of Object.entries(attributs)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== null && v !== false) e.setAttribute(k, v === true ? '' : v)
  e.append(...enfants.flat().filter(x => x !== null && x !== undefined && x !== false))
  return e
}

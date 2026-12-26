// Compare la lecture des textes d'essai aux réponses attendues.
import { readFileSync } from 'node:fs'
import { recherche } from '../outils/publie.mjs'
import { simple } from '../public/src/adresse.mjs'
import { lireAnnonce, preparerNoms } from '../public/src/coller.mjs'
import { TEXTES, LOT } from './annonces-collees.mjs'
import { LOT4 } from './annonces-neuves.mjs'
import { LOT5 } from './annonces-dernieres.mjs'

const R = recherche(), T = JSON.parse(readFileSync(new URL('../public/donnees/communes-gares.json', import.meta.url)))
export const noms = preparerNoms(R.lieux.communes, R.gares().map(g => ({ ...g, commune: T[g.nom]?.find(([, la, lo]) => Math.abs(la - g.la) < .02 && Math.abs(lo - g.lo) < .03)?.[0] })))
const CHAMPS = ['loyer', 'm2', 'adresse', 'gares', 'commune'], cle = L => L.map(simple).sort().join('|')
/** part : « regles » (les textes qui ont servi à écrire les règles) « cote » (mis de côté), « second » et « pieges » (écrits après, chacun avant les corrections suivantes). Une valeur fausse sans alerte est une faute grave ; un champ juste laissé vide avec une alerte n'est qu'un manque. */
export function noter(part) {
  const juste = Object.fromEntries(CHAMPS.map(c => [c, 0])), erreurs = []; let faux = 0, enTrop = 0, n = 0
  const apart = { neuf: LOT4, dernier: LOT5 }[part]
  ;(apart ?? TEXTES).forEach((t, i) => {
    if (!apart && part !== LOT(i)) return
    n++; const r = lireAnnonce(t.texte, noms), doute = t.doute ?? []
    for (const c of CHAMPS) {
      const vide = c !== 'gares' && r[c].valeur === null, lu = c === 'gares' ? cle(r.gares.valeur) : c === 'commune' ? r.commune.valeur && [r.commune.valeur.code, r.commune.valeur.nom] : c === 'adresse' ? r.adresse.valeur && simple(r.adresse.valeur) : r[c].valeur
      const voulu = c === 'gares' ? cle(t.gares ?? []) : c === 'adresse' ? t.adresse ? simple(t.adresse) : null : t[c] ?? null
      const pareil = (c === 'commune' && lu && voulu ? lu.includes(voulu) : lu === voulu) && (c !== 'loyer' || vide || r.loyer.charges === t.ch), alerte = !!r[c].dit, averti = !doute.includes(c) || alerte
      if (pareil && averti) juste[c]++; else erreurs.push(`${i} ${c} : lu ${JSON.stringify(lu)} ${r[c].charges ?? ''}, voulu ${JSON.stringify(voulu)} ; ${r[c].dit ?? 'sans alerte'}`)
      if (!pareil && !vide && !alerte && lu !== '' || !averti && !vide) faux++
      if (alerte && !doute.includes(c)) enTrop++
    }
  })
  return { n, taux: juste, faux, enTrop, erreurs }
}

// L'exemple de l'accueil, relu dans la page et refait sans outils/exemple.mjs : chaque durée redemandée au moteur, chaque loyer à la grille, chaque gain recompté à la main.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ACCUEIL, EXEMPLES, calculer, ecrireExemple } from '../outils/exemple.mjs'
import { recherche } from '../outils/publie.mjs'
import { lire } from '../public/src/lien.mjs'

const R = recherche(false), PAGE = readFileSync(ACCUEIL, 'utf8'), texte = t => t.replace(/<[^>]*>/g, ' ').replace(/[\s\u00a0]+/g, ' ')
const minutes = t => { const m = t.match(/(?:(\d+) h)? ?(?:(\d+)(?: min)?)?/); return 60 * (m[1] ?? 0) + +(m[2] ?? 0) }

for (const x of EXEMPLES) test(`${x.classe} : la page dit ce que dit le moteur`, async () => {
  assert.ok(PAGE.includes(ecrireExemple(x, await calculer(R, x))), 'relancer : node outils/exemple.mjs')
  const S = PAGE.split('<section class="exemple ').find(s => s.startsWith(x.classe)).split('</section>')[0], E = lire(x.lien), Q = [E.a, E.b].filter(Boolean), { mois } = R.loyers(E.surface, E.location)
  const lus = b => ({ loyer: +texte(b.match(/class="loyer">.*?<\/b>/s)[0].split('>').slice(1).join('>')).replace(/\D/g, ''), durees: [...b.matchAll(/<p><b>([^<]*)<\/b> [^<]*<\/p>/g)].slice(0, Q.length).map(m => minutes(texte(m[1]))), largeurs: [...b.matchAll(/<span style="width:([\d.]+)%/g)].map(m => +m[1]) })
  const depart = lus(S.split('class="depart"')[1].split('<ol>')[0].replace(/<p><b>Aujourd.*?<\/p>/, '')), porte = await R.porte(x.depart)
  for (const [k, q] of Q.entries()) assert.equal(depart.durees[k], (await R.itineraire(q, E.heure, porte)).minutes)
  const cartes = S.split('<li ').slice(1); assert.equal(cartes.length, 3)
  for (const c of cartes) {
    const i = lire(c.match(/href="#([^"]*)"/)[1].replaceAll('&amp;', '&')).i, l = lus(c); assert.equal(l.loyer, mois[i]); assert.ok(l.loyer <= E.budget)
    for (const [k, q] of Q.entries()) { const { minutes } = await R.itineraire(q, E.heure, R.lieu(i)); assert.equal(l.durees[k], minutes); assert.ok(minutes <= 60 && Math.abs(l.largeurs[k] * .6 - minutes) < .01) }
    const gain = texte(c.split('class="change">')[1]), [, duree, sens, argent, sensArgent] = gain.match(/^ *(.*?) de trajet en (moins|plus) par semaine(?: à deux)? (.*?) € de (moins|plus) par mois/), somme = D => D.reduce((s, v) => s + v, 0)
    assert.ok(Math.abs((sens === 'moins' ? -1 : 1) * minutes(duree) - 10 * (somme(l.durees) - somme(depart.durees))) <= 5, gain) // cinq jours, aller et retour
    assert.ok(Math.abs((sensArgent === 'moins' ? -1 : 1) * argent.replace(/\D/g, '') - (l.loyer - depart.loyer)) <= 5, gain)
  }
})

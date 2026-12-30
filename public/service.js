// Garde le site sur l'appareil : seconde visite sans attendre le réseau, et dernières recherches lisibles hors connexion.
// Chaque fichier est rangé sous son empreinte et vérifié à l'arrivée : une page n'est jamais faite de deux versions, même quand les horaires changent.
const VERSION = null // { noyau, besoin, groupes }, écrit à la publication par outils/version.mjs. Sans lui, ce fichier ne fait rien.
const CACHE = 'deux-trajets-un-loyer', ICI = new URL('./', self.location)
const { noyau = {}, besoin = {}, groupes = {} } = VERSION ?? {}

/** Le chemin d'une adresse dans le site, '' pour la page elle-même, null ailleurs. */
const chemin = adresse => { const u = new URL(adresse); return u.origin === ICI.origin && u.pathname.startsWith(ICI.pathname) ? u.pathname.slice(ICI.pathname.length).replace(/^index\.html$/, '') : null }
const groupe = c => /^donnees\/rues\/.+\.gz$/.test(c) ? 'rues' : /^photos\/.+\.webp$/.test(c) ? 'photos' : null
const empreinte = c => c === null ? undefined : noyau[c] ?? besoin[c] ?? groupes[groupe(c)]
const cle = c => `${new URL(c, ICI).href}?h=${empreinte(c)}`
const hacher = async corps => [...new Uint8Array(await crypto.subtle.digest('SHA-256', corps))].slice(0, 8).map(o => o.toString(16).padStart(2, '0')).join('')

/** Un fichier de cette version, ou null si le site en a déjà publié une autre. */
async function telecharger(c) {
  for (const cache of ['default', 'no-cache']) {
    const r = await fetch(new URL(c, ICI), { cache }); if (!r.ok) throw new Error(`${c} : ${r.status}`)
    const corps = await r.arrayBuffer()
    if (await hacher(corps) === empreinte(c)) return new Response(corps, { headers: { 'content-type': r.headers.get('content-type') ?? 'application/octet-stream' } })
  }
  return null
}
let verdict = null, le = 0
/** Les rues publiées sont-elles celles de cette version ? Elles sont trop nombreuses pour avoir chacune son empreinte. */
const memesRues = () => Date.now() - le < 5000 ? verdict : (le = Date.now(), verdict = fetch(self.location.href, { cache: 'no-store' }).then(r => r.text()).then(t => t.includes(groupes.rues), () => true))

async function donner(c, demande) {
  const C = await caches.open(CACHE), k = cle(c), deja = await C.match(k); if (deja) return deja
  const g = groupe(c), garder = async r => { await C.put(k, r.clone()).catch(() => {}); return r }
  if (g) {
    const [r, bon] = await Promise.all([fetch(new URL(c, ICI), { cache: demande && g === 'rues' ? 'no-cache' : 'default' }), g === 'rues' ? memesRues() : true])
    if (bon) return r.ok ? garder(r) : r
  } else { const r = await telecharger(c); if (r) return garder(r) }
  if (demande?.mode === 'navigate') return fetch(demande)
  registration.update().catch(() => {}); for (const p of await clients.matchAll({ type: 'window' })) p.postMessage('perime')
  return new Response('', { status: 409, statusText: 'version remplacée' })
}

let premiere = false
addEventListener('install', e => {
  premiere = !registration.active
  e.waitUntil((async () => {
    const C = await caches.open(CACHE), deja = new Set((await C.keys()).map(r => r.url)), file = Object.keys(noyau).filter(c => !deja.has(cle(c)))
    await Promise.all([1, 2, 3, 4].map(async () => { for (let c; (c = file.shift()) !== undefined;) { const r = await telecharger(c); if (!r) throw new Error(`${c} : autre version`); await C.put(cle(c), r) } }))
  })())
})
addEventListener('activate', e => e.waitUntil((async () => {
  const C = await caches.open(CACHE)
  for (const r of await C.keys()) if (new URL(r.url).searchParams.get('h') !== empreinte(chemin(r.url))) await C.delete(r)
  if (premiere && VERSION) await clients.claim() // la page ouverte vient d'arriver du réseau, dans cette même version
})()))
addEventListener('fetch', e => {
  const c = chemin(e.request.url)
  if (e.request.method === 'GET' && empreinte(c)) e.respondWith(donner(c, e.request))
})
addEventListener('message', e => {
  // Prendre la place de la version d'avant : seulement si aucun autre onglet ne s'en sert, sauf si elle ne peut plus rien charger.
  if (e.data === 'place' || e.data === 'force') e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(P => {
    const oui = e.data === 'force' || P.filter(p => chemin(p.url) !== null).length < 2
    e.ports[0]?.postMessage(oui); if (oui) return skipWaiting()
  }))
  // Ce que la première visite a chargé avant l'installation : photos et rues.
  else if (Array.isArray(e.data)) e.waitUntil(Promise.allSettled(e.data.map(u => chemin(u)).filter(c => empreinte(c)).map(c => donner(c))))
})

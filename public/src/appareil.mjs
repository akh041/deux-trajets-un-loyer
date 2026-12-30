// Le site gardé sur l'appareil (service.js) : inscription, passage à une version plus récente, bouton d'installation.
const S = navigator.serviceWorker
let tenue = !!S?.controller // cette page vient-elle déjà de l'appareil ?
S?.addEventListener('controllerchange', () => { if (tenue) location.reload(); tenue = true })
S?.addEventListener('message', e => { if (e.data === 'perime') forcer() })
const inscrit = async () => S?.controller ? S.getRegistration().catch(() => null) : null

/** Avant un calcul : si une version plus récente attend et que cet onglet est le seul, la page se recharge sur le même lien. */
export async function rafraichir() {
  const r = await inscrit(); if (!r?.waiting) return
  const { port1, port2 } = new MessageChannel(), attendre = ms => new Promise(ok => setTimeout(ok, ms, false))
  const oui = await Promise.race([new Promise(ok => { port1.onmessage = e => ok(e.data); r.waiting.postMessage('place', [port2]) }), attendre(1000)])
  if (oui) await attendre(4000) // le rechargement arrive avant
}
/** La version gardée ne peut plus rien charger, le site en a publié une autre : la prendre dès qu'elle est là. */
async function forcer() {
  const r = await inscrit(); if (!r) return
  if (r.waiting) return r.waiting.postMessage('force')
  const suivre = n => n?.addEventListener('statechange', () => { if (n.state === 'installed') n.postMessage('force') })
  r.installing ? suivre(r.installing) : r.addEventListener('updatefound', () => suivre(r.installing), { once: true })
}
/** À appeler quand la page a fini de charger ; `chargees()` : les adresses des fichiers déjà lus par l'ouvrier. */
export async function garderSite(chargees) {
  if (!S || navigator.connection?.saveData) return
  const neuve = !S.controller; await S.register(new URL('../service.js', import.meta.url), { updateViaCache: 'none' })
  if (neuve) { const r = await S.ready; r.active.postMessage([...performance.getEntriesByType('resource').map(e => e.name), ...await chargees()]) }
}

// Le navigateur propose l'installation : la question attend dans les favoris au lieu de couvrir la page.
addEventListener('beforeinstallprompt', e => {
  const p = document.getElementById('installer'), b = p.querySelector('button'); e.preventDefault(); p.hidden = false
  b.textContent = matchMedia('(pointer:coarse)').matches ? 'Ajouter à l’écran d’accueil' : 'Installer sur cet ordinateur'
  b.onclick = async () => { p.hidden = true; await e.prompt() }
})

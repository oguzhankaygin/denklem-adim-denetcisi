const ONBELLEK = 'denklem-adim-denetcisi-v2'
const ON_EK = 'denklem-adim-denetcisi-'
const DOSYALAR = [
  './', './index.html', './stil.css', './app.js', './sw.js',
  './manifest.webmanifest', './ikon.svg', './ikon-192.png', './ikon-512.png',
  './lib/ifade.js', './lib/denetim.js', './lib/hatalar.js', './lib/alistirma.js', './lib/claude.js', './lib/plan.js'
]
const PNG = new Set(['./ikon-192.png', './ikon-512.png'])

self.addEventListener('install', (olay) => {
  olay.waitUntil((async () => {
    const depo = await caches.open(ONBELLEK)
    await depo.addAll(DOSYALAR.filter(d => !PNG.has(d)))
    // PNG'ler şef tarafından eklendiğinde çevrimdışı önbelleğe de alınır.
    await Promise.all([...PNG].map(async (dosya) => {
      const yanit = await fetch(dosya, { cache: 'reload' })
      if (yanit.status !== 404) {
        if (!yanit.ok) throw new Error('Simge alınamadı: ' + dosya)
        await depo.put(dosya, yanit)
      }
    }))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (olay) => {
  olay.waitUntil((async () => {
    const adlar = await caches.keys()
    await Promise.all(adlar.filter(ad => ad.startsWith(ON_EK) && ad !== ONBELLEK).map(ad => caches.delete(ad)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', (olay) => {
  const istek = olay.request
  if (istek.method !== 'GET' || new URL(istek.url).origin !== self.location.origin) return
  const depo = caches.open(ONBELLEK)
  const yanit = fetch(istek)
  olay.waitUntil(Promise.all([yanit, depo]).then(([r, d]) => {
    if (r.ok && r.status !== 206) return d.put(istek, r.clone())
  }).catch(() => {}))
  olay.respondWith(yanit.catch(async () => (await depo).match(istek, { ignoreSearch: true })
    .then(r => r ?? Response.error())))
})

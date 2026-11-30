// Service worker de PokemonDND.
//
// Para qué: que la sala abra rápido en el celular con mala señal y que los
// sprites no se vuelvan a bajar en cada sesión. NO guarda nada del juego: las
// llamadas a /api y el tiempo real siempre van a la red.
//
//   - Navegación (el HTML): red primero; sin red, la última copia guardada.
//   - /assets/* (JS y CSS con hash en el nombre): caché primero, no cambian.
//   - Imágenes (sprites, avatares, fondos): caché primero y se refresca detrás.
//
// Al cambiar esta versión se tiran las cachés viejas.
const VERSION = 'v1'
const CASCARON = `cascaron-${VERSION}`
const ESTATICO = `estatico-${VERSION}`
const IMAGENES = `imagenes-${VERSION}`
const MAX_IMAGENES = 600

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CASCARON).then(c => c.add('/')).catch(() => {}).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const vigentes = [CASCARON, ESTATICO, IMAGENES]
    for (const k of await caches.keys()) if (!vigentes.includes(k)) await caches.delete(k)
    await self.clients.claim()
  })())
})

const recortar = async (nombre, max) => {
  const c = await caches.open(nombre)
  const claves = await c.keys()
  for (let i = 0; i < claves.length - max; i++) await c.delete(claves[i])
}

const sirveParaGuardar = (res) => res && (res.ok || res.type === 'opaque')

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return
  const propio = url.origin === self.location.origin

  // Datos del juego y tiempo real: nunca desde caché
  if (propio && url.pathname.startsWith('/api/')) return
  if (url.pathname.includes('/realtime/') || url.pathname.includes('/rest/v1/')) return

  // El HTML: red primero, y de respaldo la última copia
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req)
        if (res.ok) (await caches.open(CASCARON)).put('/', res.clone())
        return res
      } catch {
        return (await caches.match('/')) || Response.error()
      }
    })())
    return
  }

  // JS y CSS con hash: no cambian nunca
  if (propio && url.pathname.startsWith('/assets/')) {
    e.respondWith((async () => {
      const c = await caches.open(ESTATICO)
      const guardado = await c.match(req)
      if (guardado) return guardado
      const res = await fetch(req)
      if (res.ok) c.put(req, res.clone())
      return res
    })())
    return
  }

  // Imágenes: lo guardado al instante, y se refresca por detrás
  if (req.destination === 'image') {
    e.respondWith((async () => {
      const c = await caches.open(IMAGENES)
      const guardado = await c.match(req)
      const deRed = fetch(req).then(res => {
        if (sirveParaGuardar(res)) c.put(req, res.clone()).then(() => recortar(IMAGENES, MAX_IMAGENES)).catch(() => {})
        return res
      }).catch(() => guardado || Response.error())
      return guardado || deRed
    })())
  }
})

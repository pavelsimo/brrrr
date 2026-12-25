// The build supplies a versioned cache name and a list of essential files.
// Let a new worker wait for open runs to finish before retiring their cache.
const root = self.registration.scope
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(shell.map((file) => new Request(new URL(file, root), { cache: 'no-cache' }))),
      ),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('brrrr-game-') && key !== version) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(root) || request.headers.has('range')) return
  const path = request.url.slice(root.length).split('?')[0]
  if (request.mode === 'navigate' && (path === '' || path === 'index.html')) {
    // Always check for a new release online. A failed navigation can
    // use the last complete release, including its matching modules.
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request)
          if (response.ok) return response
        } catch {
          /* Offline */
        }
        const cache = await caches.open(version)
        return (await cache.match(new URL('index.html', root), { ignoreVary: true })) ?? Response.error()
      })(),
    )
    return
  }
  if (!files.includes(path)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(version)
      const saved = await cache.match(request, { ignoreVary: true })
      if (saved) return saved
      // Map artwork and music are downloaded on demand.
      const response = await fetch(request)
      if (response.ok && response.status === 200) {
        try {
          await cache.put(request, response.clone())
        } catch {
          /* Storage quota */
        }
      }
      return response
    })(),
  )
})

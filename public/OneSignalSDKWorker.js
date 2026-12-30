// Unified PWA + OneSignal Web Push v16 Service Worker (Fast Mobile Cache!)
// - Immutable Vite /assets/*, /stickers/*, /icons/* => Cache-First (<10ms instant startup!)
// - HTML navigation (index.html) => Network-First with cache: 'no-cache' (always gets latest GitHub Pages deploy immediately!)
try {
  importScripts('https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js')
} catch (err) {
  // Offline fallback
}

const STATIC_CACHE = 'chon-mon-static-v6'

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k))
      )
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin) return

  // 1. HTML navigation: always check fresh index.html (bypass 10-min GitHub Pages HTTP cache!)
  if (event.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((res) => {
          const copy = res.clone()
          caches.open(STATIC_CACHE).then((c) => c.put(event.request, copy)).catch(() => undefined)
          return res
        })
        .catch(() => caches.match(event.request))
    )
    return
  }

  // 2. Hashed Vite JS/CSS bundles, stickers & icons: Cache-First for instant mobile startup!
  if (
    url.pathname.includes('/assets/') ||
    url.pathname.includes('/stickers/') ||
    url.pathname.includes('/icons/') ||
    url.pathname.endsWith('/bg-default.svg')
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached
        return fetch(event.request).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(STATIC_CACHE).then((c) => c.put(event.request, copy)).catch(() => undefined)
          }
          return res
        })
      })
    )
    return
  }
})

// Focus or open the app when tapping a local PWA notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = (event.notification.data && event.notification.data.url) || './'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus()
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl)
    })
  )
})

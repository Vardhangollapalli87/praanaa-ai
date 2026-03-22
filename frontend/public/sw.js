/**
 * PRAANA Service Worker — Production Offline PWA
 * 
 * Strategy:
 *  - App shell (HTML/JS/CSS): Cache-first (works offline always)
 *  - API calls (/api/*): Network-only, never cached
 *  - Camera stream: Network-only (can't cache MJPEG)
 */

const CACHE_NAME    = 'praana-v2-prod'
const OFFLINE_PAGE  = '/offline.html'

// These get cached on install
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './offline.html',
]

// ── Install: precache app shell ─────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(PRECACHE_URLS).catch(err => {
        console.warn('[SW] Precache partial fail:', err)
      })
    }).then(() => self.skipWaiting())
  )
})

// ── Activate: clean old caches ──────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  )
})

// ── Fetch: routing strategy ─────────────────────────────────
self.addEventListener('fetch', event => {
  const url = event.request.url

  // Never cache API calls or MJPEG stream
  if (url.includes('/api/') || url.includes('/stream')) {
    return  // pass through to network
  }

  // Never cache hot-reload websocket (dev mode)
  if (url.includes('__vite') || url.includes('ws://')) {
    return
  }

  // App shell: cache-first with network fallback
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached

      return fetch(event.request)
        .then(response => {
          // Cache valid GET responses
          if (
            event.request.method === 'GET' &&
            response.status === 200 &&
            response.type !== 'opaque'
          ) {
            const toCache = response.clone()
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, toCache)
            })
          }
          return response
        })
        .catch(() => {
          // Offline fallback for navigation requests
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html')
          }
          return new Response('Offline', { status: 503 })
        })
    })
  )
})

// Service worker — esqueleto PWA do São Paulo Prime.
// Cache do shell do app e das imagens já baixadas; rede primeiro para notícias.
const CACHE = 'sp-prime-v3';
// A página de login NUNCA vai para o cache: uma cópia antiga dela deixava o
// botão sem função e expunha a senha na URL (submit GET). Só o shell estático entra.
const SHELL = ['/', '/index.html', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  // Imagens: cache primeiro, rede como fallback.
  if (request.destination === 'image') {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
            return res;
          })
      )
    );
    return;
  }
  // Shell / navegação: rede primeiro, cache como fallback offline.
  event.respondWith(
    fetch(request)
      .then((res) => {
        const path = new URL(request.url).pathname;
        const cacheable = path === '/' || path === '/index.html' || path === '/manifest.webmanifest';
        if (cacheable) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match('/index.html')))
  );
});

// Push (gol / início de jogo) — o servidor de push é configurado depois
// (Web Push). A assinatura do push é guardada no Supabase, tabela push_subscriptions.
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || 'São Paulo Prime', {
      body: data.body || '',
      icon: '/icons/icon-512.jpg',
      badge: '/icons/icon-512.jpg',
      data: { url: data.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data.url || '/'));
});

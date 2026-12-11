// Service worker — PWA do São Paulo Prime.
// Cache do shell do app e das imagens já baixadas; rede primeiro para notícias.
const CACHE = 'sp-prime-v5';
// A página de login NUNCA vai para o cache: uma cópia antiga dela deixava o
// botão sem função e expunha a senha na URL (submit GET). Só o shell estático entra.
// v5 (rodada 2, integrador): lista final dos arquivos que EXISTEM.
// Correção do integrador: screens-home-jogos.css e
// screens-setoristas-mais.css EXISTEM no repo (rodada 1) — o
// erro anterior era outro: eles não estavam ligados no index.html.
// screens-setoristas-mais.css é a base de Setoristas/Mais e agora
// está ligado no index.html (antes dos CSS da rodada 2), por isso
// entra no precache. screens-home-jogos.css continua sem link
// (a rodada 2 redefiniu as classes dele que ainda são usadas; o
// resto não é usado por nenhum JS atual), mas precacheado por
// existir. Imagens locais NÃO entram no precache: ainda não
// estão no repo (upload via navegador pendente); o fetch em
// runtime já as cacheia quando existirem.
const SHELL = [
  '/', '/index.html', '/manifest.webmanifest',
  '/app/', '/app/index.html',
  '/app/app.css', '/app/app.js',
  '/app/screens-home.js', '/app/screens-home.css',
  '/app/screens-noticias.js', '/app/screens-noticias.css',
  '/app/screens-elenco.js', '/app/screens-elenco.css',
  '/app/screens-escalacao.js', '/app/screens-escalacao.css',
  '/app/screens-jogos.js', '/app/screens-jogos.css',
  '/app/screens-setoristas.js', '/app/screens-setoristas.css',
  '/app/screens-mais.js', '/app/screens-mais.css',
  '/app/screens-home-jogos.css', '/app/screens-setoristas-mais.css',
  '/app/data/seed.json',
  '/js/supabase.min.js',
  '/icons/icon-512.jpg',
];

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
  const path = new URL(request.url).pathname;
  // /login.html NUNCA é cacheado nem servido do cache (ver regra acima).
  if (path === '/login.html') return;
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
        const cacheable =
          path === '/' || path === '/index.html' || path === '/manifest.webmanifest' ||
          path === '/app/' || path === '/app/index.html' ||
          (path.startsWith('/app/') && (path.endsWith('.js') || path.endsWith('.css') || path.endsWith('.json')));
        if (cacheable) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(request).then(
          (hit) => hit || caches.match(path.startsWith('/app/') ? '/app/index.html' : '/index.html')
        )
      )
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

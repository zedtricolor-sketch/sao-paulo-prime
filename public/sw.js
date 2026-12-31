// Service worker — PWA do São Paulo Prime.
// Cache do shell do app e das imagens já baixadas; rede primeiro para notícias.
const CACHE = 'sp-prime-v100'; // v100: ajustes Home v4 — Comunidade Viva empilhada no celular (chat em cima, enquete embaixo), escudo adversario eager no heroi, lua+menu no topo Home (2026-12-30). // v99: Home nova v3 igual ao mockup aprovado (proximo jogo vidracado, Comunidade Viva, Superliga+Ritual, Meu ID, noticias embaixo, canais por rede, pagina Noticias formatos intercalados) (2026-12-30). // v97: audio gol limpo de vez — so grito dele + torcida + guitarra real, corneta sintetizada removida tambem do trecho inicial (2026-12-22). // v96: Area do administrador de verdade (painel com dados reais do seed + atalhos; antes lia admin_status inexistente e abria vazia) (2026-12-22). // v95: audio gol restaurado — grito original dele + torcida + guitarra real da v85, sem voz TTS e sem corneta (2026-12-22). // v94: selo resumo so 19h-07h p/ todos (sem previa admin) + ordem escudo-nome x nome-escudo nos cards de jogo (2026-12-22). // v93: sem frase nas Regras e sem rodape nao-oficial dentro do app (aviso so na parte comercial/vitrine) (2026-12-22). // v92: titulo Comunidade inteiro no cabecalho, selo Regras encostado na lateral (2026-12-22). // v91: sem buraco nas secoes da Home — Cotia/Feminino/Politica destaque + 4 noticias (grade cheia celular/PC), tablet Jogos largura total (2026-12-22). // v89: topo da Comunidade redesenhado (padrao secoes Home, filete tricolor, selo Regras c/ flechinha, rituais colados ao topo; Relatar erro e Painel do administrador no menu) (2026-12-22). // v88: flecha ⌄ aposentada (chevron SVG limpo no selo do resumo e em Proximos jogos) + resumo ate 10 noticias (2026-12-22). // v87: confronto do card Jogos (proximo/ultimo) numa linha so, sem quebra Sao Paulo x Mirassol (2026-12-22). // v86: resumo vira selo flutuante vermelho apos 19h + popup, card sai da Home (2026-12-22). // v85: audio da comemoracao de gol sem corneta, guitarra real dominio publico + voz na frente + torcida (2026-12-22). // v84: onboarding 1a acao + pergunta de saida, lembrete salvador do ritual, resumo do dia 1min (2026-12-22). // v83: enquetes rapidas Resenha/Sala do jogo + selo fino de eventos no topo da Sala do jogo (2026-12-22). // v82: vitrine publica URLs limpas + robots/sitemap (2026-12-21). // v80: painel de emojis nao abre em branco (flex-wrap desligado) (2026-12-21). // v79: previsao do tempo (Open-Meteo) no card do proximo jogo (2026-12-21). // v78: corrige comentario HTML sem fechar que engolia a barra inferior (2026-12-21). // v77: auditoria PC/escuro/claro/mobile + extincao forum e comunidade externa (2026-12-21). // v76: circulo da setinha de responder menor (2026-12-21). // v73: emojis abre em Todos, grade nunca vazia (sem content-visibility) 2026-12-21. // v72: painel de emojis alto com abas de categoria visiveis (2026-12-21). // v71: flechinha curvada de responder ao lado do balao (2026-12-21). // v70: plano de fundo escuro SPFC nos chats da Comunidade (2026-12-21). // v69: grade de setoristas profissionais nas 3 redes (2026-12-21). // v66: hat-trick so jogador SPFC + caixinha de marcar (2026-12-21). // v65: janelas bolao/checkin/escalacao 12h, formulario pre-pronto, campinho da aposta (2026-12-21). // v62: Home reorganizada v21 (um carrossel por rede + bolinhas, sem Habito/Escalacao/Forum/Comunidade fechada, Jogos sem posicao, Cotia/Feminino/Politica premium) 2026-12-21. // v61: paginas separadas YouTube/X/Instagram + carrossel sem patinar (2026-12-21). // v60: Escalacao tecnico Guanaes fixo, previas salvas, compartilhar c/ link de venda, Comunidade FanHub (2026-12-21). // v57: Jogos menus grandes/card novo, fixtures 2027, Home proximo jogo enxuto (2026-12-21). // v56: escudos originais locais em tabelas/confrontos (2026-12-21). // v55: tela Jogos reorganizada, selos Todos/campeonatos (2026-12-21). // v54: Sala do jogo fixada abaixo da Resenha (2026-12-21). // v53: abertura branca + logo FH recortada sem preto (2026-12-21). // v52: emojis lista unica gigante 1927, sem correr de lado (2026-12-21). // v44: chat bolinha voltar ao fim + divisor de nao lidas (2026-12-21). // v35: chat da Comunidade (esqueleto completo, prévia local) 2026-12-21. // v34: barra Início/Notícias/COMUNIDADE vermelha/Jogos/Escalação + tela das salas (2026-12-21). // v29: abertura Santo opaca composta no fundo do cartao, sem alpha/fantasma, 7s velocidade natural (2026-12-14).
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
  '/app/screens-reader.js', '/app/reader.css', '/app/responsive.css',
  '/app/screens-habito.js', '/app/screens-habito.css', '/app/screens-perfil.js', '/app/screens-perfil.css', '/app/data/quiz.json',
  '/app/screens-comunidade.js', '/app/screens-comunidade.css', '/app/screens-ritual.js', '/app/screens-ritual.css', '/app/screens-claudio.js', '/app/screens-claudio.css',
  '/app/visual.css', '/app/screens-social.css', '/app/auditoria.css',
  '/app/screens-home-jogos.css', '/app/screens-setoristas-mais.css',
  '/app/data/seed.json',
  '/js/supabase.min.js',
  '/icons/icon-512.jpg',
  '/images/santo-paulo.jpg', '/app/images/chat-fundo-spfc.webp',
  '/app/images/crests/athletico-paranaense.webp', '/app/images/crests/atletico-mg.webp', '/app/images/crests/bahia.webp', '/app/images/crests/botafogo.webp', '/app/images/crests/chapecoense.webp', '/app/images/crests/corinthians.webp', '/app/images/crests/coritiba.webp', '/app/images/crests/cruzeiro.webp', '/app/images/crests/flamengo.webp', '/app/images/crests/fluminense.webp', '/app/images/crests/gremio.webp', '/app/images/crests/internacional.webp', '/app/images/crests/mirassol.webp', '/app/images/crests/palmeiras.webp', '/app/images/crests/red-bull-bragantino.webp', '/app/images/crests/remo.webp', '/app/images/crests/santos.webp', '/app/images/crests/sao-paulo.webp', '/app/images/crests/vasco-da-gama.webp', '/app/images/crests/vitoria.webp', '/app/images/crests/portuguesa.webp', '/app/images/crests/sao-bernardo.webp', '/app/images/crests/botafogo-sp.webp', '/app/images/crests/novorizontino.webp', '/app/images/crests/juventude.webp', '/app/images/crests/vila-nova.webp', '/app/images/crests/fortaleza.webp',
];

function contentType(res) {
  return (res.headers.get('content-type') || '').toLowerCase();
}

// Só cacheia resposta que é de verdade o que o URL promete: o
// fallback SPA do Cloudflare responde 200 text/html para arquivo
// inexistente, então res.ok sozinho NÃO basta.
function isCacheableResponse(path, res) {
  if (!res || !res.ok) return false;
  var type = contentType(res);
  if (path.endsWith('.jpg') || path.endsWith('.jpeg') || path.endsWith('.png') ||
      path.endsWith('.webp') || path.endsWith('.gif') || path.endsWith('.svg')) {
    return type.indexOf('image/') === 0;
  }
  if (path.endsWith('.webm')) return type.indexOf('video/') === 0;
  if (path.endsWith('.js')) return type.indexOf('javascript') !== -1 || type.indexOf('ecmascript') !== -1;
  if (path.endsWith('.css')) return type.indexOf('text/css') === 0;
  if (path.endsWith('.json') || path.endsWith('.webmanifest')) return type.indexOf('json') !== -1;
  return type.indexOf('text/html') === 0;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(SHELL.map((path) =>
        fetch(path).then((res) => {
          if (isCacheableResponse(path, res)) return cache.put(path, res);
        }).catch(() => {})
      ))
    ).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const path = url.pathname;
  // Login NUNCA é cacheado nem servido do cache (ver regra acima).
  if (path === '/login.html' || path === '/login') return;

  // Imagens: cache primeiro, rede como fallback — mas só entra no
  // cache o que for imagem de verdade (content-type image/* ou
  // resposta opaca de CDN externo). HTML do fallback SPA sob URL
  // de imagem nunca é guardado; se um cache antigo tiver um, ele
  // é descartado e a rede responde.
  if (request.destination === 'image') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request);
      if (hit && (hit.type === 'opaque' || contentType(hit).indexOf('image/') === 0)) {
        return hit;
      }
      if (hit) await cache.delete(request).catch(() => {});
      const res = await fetch(request);
      if (res.type === 'opaque' || (res.ok && contentType(res).indexOf('image/') === 0)) {
        cache.put(request, res.clone()).catch(() => {});
      }
      return res;
    })());
    return;
  }

  // Shell / navegação / seed.json: rede primeiro (notícia nunca
  // vem velha do precache), cache só como fallback offline e só
  // com resposta validada.
  event.respondWith(
    fetch(request)
      .then((res) => {
        const cacheable =
          path === '/' || path === '/index.html' || path === '/manifest.webmanifest' ||
          path === '/app/' || path === '/app/index.html' ||
          (path.startsWith('/app/') && (path.endsWith('.js') || path.endsWith('.css') || path.endsWith('.json'))) ||
          path === '/js/supabase.min.js' || path.startsWith('/icons/') ||
          path === '/app/images/logo-vermelha.jpg' ||
          path === '/app/images/santo-splash-poster.webp';
        if (cacheable && isCacheableResponse(path, res)) {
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
    self.registration.showNotification(data.title || 'FanHub - São Paulo FC', {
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

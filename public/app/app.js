/* ============================================================
   São Paulo Prime — app.js (rodada 2)
   Shell do app: config Supabase, auth guard, roteador por abas,
   camada de dados App.data e stubs de renderização.
   As telas registram seu renderizador via App.registerScreen —
   ver README.md. O roteador tolera a falta de uma tela
   (script que não carregou): mostra um estado neutro, sem
   quebrar o app.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 1. Configuração ---------- */
  // A anon key é pública por design (mesma chave já publicada em
  // /login.html). Extraída de https://fanhubsaopaulo.pages.dev/login.html
  // em 2026-12-10. Nunca colocar service_role ou senhas aqui.
  window.SPP_CONFIG = {
    supabaseUrl: 'https://sldwwwbghyalxukpsqms.supabase.co',
    supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNsZHd3d2JnaHlhbHh1a3BzcW1zIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MTQzNTEsImV4cCI6MjExMjQ5MDM1MX0.mRRQchYOeWsGR361KBRmOm46ocT6DkNtLqRAuWKPOMw',
    prices: { monthly: 9.90, yearly: 87 },
    loginUrl: '/login.html'
  };

  var App = window.App = window.App || {};
  App.config = window.SPP_CONFIG;

  /* ---------- 2. Estado ---------- */
  var state = {
    session: null,
    user: null,
    isAdmin: false,
    displayName: null,
    avatarUrl: null,
    localName: null,
    localAvatar: null,
    profileChecked: false,
    seed: null,
    seedLoaded: false,
    currentScreen: 'home',
    subscription: { status: 'prototype', plan: null }
  };
  App.state = state;

  /* ============================================================
     REGRA DOS ESCUDOS (Zed, 2026-12-21): sempre que citar times
     em TABELAS e CONFRONTOS (não em texto corrido), mostrar o
     ESCUDO ORIGINAL dos dois times. Arquivos locais otimizados
     em /app/images/crests/<slug>.webp (sem hotlink). Time sem
     escudo mapeado cai em iniciais elegantes — nunca desenhar
     escudo inventado. Ao entrar time novo no seed, baixar o
     escudo original, salvar na pasta e mapear aqui.
     ============================================================ */
  var CREST_FILES = {
    'athletico paranaense': 'athletico-paranaense',
    'atletico mg': 'atletico-mg', 'atletico mineiro': 'atletico-mg',
    'bahia': 'bahia', 'botafogo': 'botafogo',
    'chapecoense': 'chapecoense', 'corinthians': 'corinthians',
    'coritiba': 'coritiba', 'cruzeiro': 'cruzeiro',
    'flamengo': 'flamengo', 'fluminense': 'fluminense',
    'gremio': 'gremio', 'internacional': 'internacional',
    'mirassol': 'mirassol', 'palmeiras': 'palmeiras',
    'red bull bragantino': 'red-bull-bragantino',
    'bragantino': 'red-bull-bragantino', 'remo': 'remo',
    'santos': 'santos', 'sao paulo': 'sao-paulo',
    'vasco da gama': 'vasco-da-gama', 'vasco': 'vasco-da-gama',
    'vitoria': 'vitoria',
    'portuguesa': 'portuguesa', 'sao bernardo': 'sao-bernardo',
    'botafogo sp': 'botafogo-sp', 'novorizontino': 'novorizontino',
    'gremio novorizontino': 'novorizontino', 'furia novorizontino': 'novorizontino',
    'juventude': 'juventude', 'vila nova': 'vila-nova',
    'fortaleza': 'fortaleza', 'athletico pr': 'athletico-paranaense',
    'athletico': 'athletico-paranaense'
  };
  function crestKey(name) {
    return String(name || '').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ').trim()
      .replace(/\s+(fc|ec|sc|fr)$/, '');
  }
  function crestEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function crestInitials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2)
      .map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
  }
  App.crests = {
    url: function (name) {
      var slug = CREST_FILES[crestKey(name)];
      return slug ? '/app/images/crests/' + slug + '.webp' : null;
    },
    html: function (name, cls) {
      cls = cls || 'fh-crest';
      var url = App.crests.url(name);
      var ini = crestEsc(crestInitials(name));
      if (!url) {
        return '<span class="' + cls + ' fh-crest-fallback" aria-hidden="true">' + ini + '</span>';
      }
      return '<img class="' + cls + '" src="' + url + '" alt="Escudo do ' +
        crestEsc(name) + '" loading="lazy" decoding="async" ' +
        'onerror="this.outerHTML=\'<span class=&quot;' + cls +
        ' fh-crest-fallback&quot; aria-hidden=&quot;true&quot;>' + ini + '</span>\'">';
    },
    teamHtml: function (name, cls) {
      return '<span class="fh-team">' + App.crests.html(name, cls) +
        '<span>' + crestEsc(name) + '</span></span>';
    },
    matchHtml: function (home, away, sep, cls) {
      return App.crests.teamHtml(home, cls) +
        ' <span class="fh-vs" aria-hidden="true">' + crestEsc(sep || '×') + '</span> ' +
        App.crests.teamHtml(away, cls);
    },
    loadImage: function (name) {
      var url = App.crests.url(name);
      if (!url) return Promise.resolve(null);
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { resolve(null); };
        img.src = url;
      });
    }
  };

  /* ---------- 3. Cliente Supabase ---------- */
  function baseClient() {
    if (!window.supabase || !window.supabase.createClient) {
      throw new Error('supabase-js não carregou (/js/supabase.min.js).');
    }
    return window.supabase.createClient(
      window.SPP_CONFIG.supabaseUrl,
      window.SPP_CONFIG.supabaseAnonKey
    );
  }

  // Cliente autenticado para consultas de dados do usuário (lineups/mural).
  // Segue o padrão seguro do login: cliente novo com o access_token da
  // sessão enviado explicitamente no header Authorization — esse padrão
  // já provou funcionar em produção.
  function authedClient(accessToken) {
    return window.supabase.createClient(
      window.SPP_CONFIG.supabaseUrl,
      window.SPP_CONFIG.supabaseAnonKey,
      { global: { headers: { Authorization: 'Bearer ' + accessToken } } }
    );
  }

  /* ---------- 4. Camada de dados: App.data ---------- */
  App.data = {
    getSession: function () { return state.session; },
    getUser: function () { return state.user; },
    isAdmin: function () { return state.isAdmin; },
    getDisplayName: function () { return state.displayName; },
    getSeed: function () { return state.seed; },
    getSubscription: function () { return state.subscription; },

    // Cliente autenticado (com o token da sessão) para lineups/mural.
    // RLS: cada usuário só vê/edita as próprias linhas (user_id = auth.uid()).
    supa: function () {
      if (!state.session || !state.session.access_token) {
        throw new Error('Sem sessão ativa — faça login.');
      }
      return authedClient(state.session.access_token);
    },

    // Conteúdo inicial / fallback offline.
    // Caminho relativo: public/app/data/seed.json no repo.
    loadSeed: function (force) {
      if (state.seedLoaded && !force) return Promise.resolve(state.seed);
      var url = force ? 'data/seed.json?t=' + Date.now() : 'data/seed.json';
      return fetch(url, { cache: force ? 'no-store' : 'no-cache' })
        .then(function (res) {
          if (!res.ok) throw new Error('seed.json HTTP ' + res.status);
          return res.json();
        })
        .then(function (json) {
          state.seed = json;
          state.seedLoaded = true;
          return json;
        })
        .catch(function (err) {
          console.warn('[SPP] loadSeed falhou (segue sem conteúdo inicial):', err.message);
          if (force && state.seed) return state.seed; // refresh falhou: mantém o conteúdo atual
          state.seed = { version: 1, news: [], fixtures: [], setoristas: { youtube: [], x: [] } };
          state.seedLoaded = true;
          return state.seed;
        });
    }
  };

  /* ---------- 5. Auth guard ---------- */
  function goLogin() {
    window.location.href = window.SPP_CONFIG.loginUrl;
  }

  // Nome de exibição: perfil (display_name) → metadados da conta
  // (Google) → prefixo do e-mail → "torcedor".
  function resolveDisplayName(profileName) {
    var meta = (state.user && state.user.user_metadata) || {};
    var name = state.localName || profileName || meta.full_name || meta.name || '';
    if (!name && state.user && state.user.email) {
      name = state.user.email.split('@')[0].replace(/[._-]+/g, ' ').trim();
    }
    if (!name) return 'torcedor';
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  function updateGreeting() {
    var name = resolveDisplayName(state.displayName);
    var el = document.getElementById('greeting');
    if (el) el.textContent = 'Salve, ' + name + '!';
    var nameEl = document.getElementById('header-user-name');
    if (nameEl) nameEl.textContent = name.split(/\s+/)[0];
    syncHeaderAvatar();
  }
  // Foto circular do usuário no topo (rodada visual 2): mesma fonte
  // do perfil (bucket avatars -> avatar_url, senão foto local,
  // senão iniciais). Toque abre Meu perfil (initMenu).
  function syncHeaderAvatar() {
    var box = document.querySelector('[data-header-avatar]');
    if (!box) return;
    var url = (typeof avatarUrl === 'function') ? avatarUrl() : null;
    if (url) {
      box.innerHTML = '<img src="' + escHtml(url) + '" alt="" ' +
        'onerror="this.remove()">';
      box.classList.add('has-photo');
    } else {
      box.textContent = (typeof userInitials === 'function') ? userInitials() : 'SP';
      box.classList.remove('has-photo');
    }
  }
  App.syncHeaderAvatar = syncHeaderAvatar;
  App.updateGreeting = updateGreeting;

  // Verifica profiles.is_admin e display_name do usuário logado, com o
  // padrão do login: cliente novo + Authorization explícito.
  // Timeout de 15s como no login.
  function checkProfile(session) {
    var timeoutMs = 15000;
    var query = authedClient(session.access_token)
      .from('profiles')
      .select('is_admin,display_name,avatar_url')
      .eq('id', session.user.id)
      .single();
    var timeout = new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error('timeout ao verificar o perfil')); }, timeoutMs);
    });
    return Promise.race([query, timeout])
      .then(function (result) {
        state.profileChecked = true;
        if (result.error) {
          console.warn('[SPP] profiles indisponível:', result.error.message);
          state.isAdmin = false;
          state.displayName = null;
        } else {
          state.isAdmin = !!(result.data && result.data.is_admin);
          state.displayName = (result.data && result.data.display_name) || null;
          state.avatarUrl = (result.data && result.data.avatar_url) || null;
        }
        updateGreeting();
        return state.isAdmin;
      })
      .catch(function (err) {
        console.warn('[SPP] checkProfile falhou:', err.message);
        state.profileChecked = true;
        state.isAdmin = false;
        state.displayName = null;
        updateGreeting();
        return false;
      });
  }

  function authGuard() {
    var client;
    try {
      client = baseClient();
    } catch (err) {
      document.body.insertAdjacentHTML('beforeend',
        '<div class="notice error" style="margin:16px">Não foi possível carregar o Supabase. Recarregue a página.</div>');
      return Promise.resolve(false);
    }
    return client.auth.getSession().then(function (result) {
      var session = result.data && result.data.session;
      if (!session) {
        goLogin();
        return false;
      }
      state.session = session;
      state.user = session.user;
      try {
        state.localName = window.localStorage.getItem('spp-name-' + session.user.id);
        state.localAvatar = window.localStorage.getItem('spp-avatar-' + session.user.id);
      } catch (e) {}
      updateGreeting();
      return checkProfile(session).then(function () {
        // Sessão válida: app liberado. isAdmin fica disponível em
        // App.data.isAdmin() para as telas gatingarem funções de admin.
        // (O login já barra não-admin no acesso de administrador; aqui
        // não bloqueamos o app inteiro — as telas decidem o que é admin.)
        return true;
      });
    }).catch(function (err) {
      console.error('[SPP] authGuard:', err.message);
      goLogin();
      return false;
    });
  }

  /* ---------- 6. Logout ---------- */
  App.logout = function () {
    var client;
    try { client = baseClient(); } catch (e) { goLogin(); return Promise.resolve(); }
    return client.auth.signOut().finally(function () {
      state.session = null;
      state.user = null;
      state.isAdmin = false;
      state.displayName = null;
      goLogin();
    });
  };

  /* ---------- 7. Roteador por abas (#/) ---------- */
  // Navegação com 5 abas (rodada visual 2): home, noticias, jogos,
  // escalacao, forum. "mais" saiu da nav e virou rota oculta válida
  // (hub com assinatura/comunidade/admin — links #/mais antigos não
  // quebram). "elenco", "setoristas", "ingressos" e "historia"
  // também são rotas ocultas. Nenhum item de navegação fica ativo
  // numa rota oculta.
  var NAV_TABS = ['home', 'noticias', 'comunidade', 'jogos', 'escalacao'];
  var SCREENS = NAV_TABS.concat(['elenco', 'setoristas', 'youtube', 'x', 'instagram', 'mais', 'ingressos', 'historia', 'habito', 'perfil', 'forum']);
  // Intenção de navegação para telas com subvisões (ex.: abrir o
  // hub "mais" já na subvisão admin). Quem renderiza pode ler
  // App.intent e limpar depois de usar.
  App.intent = {};
  var renderers = {};
  var failedScreens = {};
  // Posição de rolagem preservada por aba (re-toque na aba ativa
  // volta ao topo; trocar de aba restaura onde o usuário estava).
  var scrollPositions = new Map();

  // Anúncio discreto para leitores de tela (região aria-live).
  App.announce = function (msg) {
    var live = document.getElementById('live-region');
    if (!live) return;
    live.textContent = '';
    setTimeout(function () { live.textContent = msg; }, 50);
  };

  // Chamado pelo onerror dos <script> de tela em index.html quando o
  // arquivo não carrega: a tela mostra um estado neutro, sem quebrar o app.
  window.__sppScreenError = function (name) {
    failedScreens[name] = true;
    console.warn('[SPP] script da tela não carregou:', name);
  };
  App.markScreenFailed = function (name) { failedScreens[name] = true; };

  // Telas registram a função de render aqui.
  // Ex.: App.registerScreen('home', function (el) { ... });
  // A função recebe o elemento <section> da tela e pode ser async.
  App.registerScreen = function (name, fn) {
    if (SCREENS.indexOf(name) === -1) {
      console.warn('[SPP] registerScreen: tela desconhecida:', name);
      return;
    }
    renderers[name] = fn;
  };

  function screenEl(name) {
    return document.getElementById('screen-' + name);
  }

  function setLoading(name, text) {
    var el = screenEl(name);
    if (!el) return;
    el.innerHTML = '<div class="loading" data-loading></div>';
    el.querySelector('[data-loading]').textContent = text || 'Carregando…';
  }

  function showUnavailable(name) {
    var el = screenEl(name);
    if (!el) return;
    el.innerHTML =
      '<div class="empty-state"><b>Seção em preparação</b>' +
      'Estamos preparando esta seção. Volte em breve.</div>';
  }

  var firstShow = true;
  App.showScreen = function (name) {
    var reduce = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!firstShow && !reduce && document.startViewTransition &&
        name !== state.currentScreen) {
      document.startViewTransition(function () { doShowScreen(name); });
      return;
    }
    firstShow = false;
    doShowScreen(name);
  };
  function doShowScreen(name) {
    if (SCREENS.indexOf(name) === -1) name = 'home';
    var previous = state.currentScreen;
    var isRetap = (name === previous);
    // Preserva a rolagem da aba que está sendo deixada.
    if (previous && previous !== name) {
      scrollPositions.set(previous, window.scrollY || 0);
    }
    state.currentScreen = name;
    SCREENS.forEach(function (n) {
      var el = screenEl(n);
      if (el) el.hidden = (n !== name);
    });
    document.querySelectorAll('.nav-item').forEach(function (a) {
      var active = a.getAttribute('data-nav') === name;
      a.classList.toggle('active', active);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    function restoreScroll() {
      // Re-toque na aba ativa volta ao topo; senão, restaura a
      // posição salva da aba (ou o topo na primeira visita).
      var y = isRetap ? 0 : (scrollPositions.get(name) || 0);
      window.scrollTo({ top: y, behavior: 'auto' });
    }
    if (failedScreens[name] || !renderers[name]) {
      showUnavailable(name);
      restoreScroll();
      return;
    }
    var fn = renderers[name];
    try {
      var out = fn(screenEl(name));
      if (out && typeof out.catch === 'function') {
        out.catch(function (err) {
          console.error('[SPP] render ' + name + ':', err);
          screenEl(name).innerHTML =
            '<div class="notice error">Não foi possível carregar esta tela. Tente novamente.</div>';
        });
      }
    } catch (err) {
      console.error('[SPP] render ' + name + ':', err);
      screenEl(name).innerHTML =
        '<div class="notice error">Não foi possível carregar esta tela. Tente novamente.</div>';
    }
    // Restaura após a renderização (a tela pode recriar o conteúdo).
    requestAnimationFrame(restoreScroll);
    App.announce(screenLabel(name));
  };

  function screenLabel(name) {
    var labels = {
      home: 'Início', noticias: 'Notícias', jogos: 'Jogos',
      elenco: 'Elenco', escalacao: 'Escalação',
      setoristas: 'YouTube', youtube: 'YouTube', x: 'X · Setoristas', instagram: 'Instagram', mais: 'Mais', forum: 'Fórum da Torcida', comunidade: 'Comunidade',
      ingressos: 'Ingressos', historia: 'São Paulo — História', habito: 'Hábito Tricolor', perfil: 'Meu perfil'
    };
    return labels[name] || 'Início';
  }

  // Atalho usado pelas telas (ex.: "Ver todas" na Início → Notícias).
  App.goTo = function (name, intent) {
    if (intent) App.intent = intent;
    if (SCREENS.indexOf(name) === -1) name = 'home';
    if (('#/' + name) !== window.location.hash) {
      window.location.hash = '#/' + name;
    }
    App.showScreen(name);
  };

  function routeFromHash() {
    var hash = (window.location.hash || '#/').replace(/^#\/?/, '');
    var name = hash.split('/')[0] || 'home';
    App.showScreen(name);
  }

  /* ---------- 8. Stubs de renderização ----------
     Estado "carregando" honesto. As telas substituem cada stub por
     App.registerScreen(nome, fn) — registrar por cima em
     screens-home.js / screens-noticias.js / etc. */
  App.renderHome = function (el) {
    setLoading('home', 'Carregando notícias…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Início</h2>' +
        '<div class="empty-state"><b>Novidades chegando</b>' +
        'O conteúdo desta tela ainda está sendo preparado.</div>';
    });
  };
  App.renderNoticias = function (el) {
    setLoading('noticias', 'Carregando notícias…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Notícias</h2>' +
        '<div class="empty-state"><b>Novidades chegando</b>' +
        'O conteúdo desta tela ainda está sendo preparado.</div>';
    });
  };
  App.renderJogos = function (el) {
    setLoading('jogos', 'Carregando jogos…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Jogos</h2>' +
        '<div class="empty-state"><b>Novidades chegando</b>' +
        'O conteúdo desta tela ainda está sendo preparado.</div>';
    });
  };
  App.renderElenco = function (el) {
    setLoading('elenco', 'Carregando elenco…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Elenco</h2>' +
        '<div class="empty-state"><b>Novidades chegando</b>' +
        'O conteúdo desta tela ainda está sendo preparado.</div>';
    });
  };
  App.renderEscalacao = function (el) {
    setLoading('escalacao', 'Carregando escalação…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Escalação</h2>' +
        '<div class="empty-state"><b>Novidades chegando</b>' +
        'O conteúdo desta tela ainda está sendo preparado.</div>';
    });
  };
  App.renderSetoristas = function (el) {
    setLoading('setoristas', 'Carregando vídeos…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>YouTube</h2>' +
        '<div class="empty-state"><b>Novidades chegando</b>' +
        'O conteúdo desta tela ainda está sendo preparado.</div>';
    });
  };
  App.renderMais = function (el) {
    setLoading('mais', 'Carregando…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Mais</h2>' +
        '<div class="card"><h3>Sua conta</h3>' +
        '<p class="small">' + (state.user ? state.user.email : '') + '</p></div>';
    });
  };

  /* Fórum como aba própria (rodada visual 2): a implementação do
     fórum mora em screens-mais.js (subvisão do hub). Este stub
     delega: renderiza o hub na seção do fórum e abre a subvisão
     "forum" clicando no botão dela assim que ele aparecer. Se
     screens-mais.js registrar 'forum' por cima, este stub some. */
  function openMaisSubview(el, view) {
    var tries = 0;
    (function poll() {
      var btn = el.querySelector('[data-action="mais-nav"][data-view="' + view + '"]');
      if (btn) { btn.click(); return; }
      if (++tries < 40) setTimeout(poll, 150);
    })();
  }
  App.openMaisSubview = openMaisSubview;
  App.renderForum = function (el) {
    if (!renderers.mais) { showUnavailable('forum'); return; }
    var out = renderers.mais(el);
    openMaisSubview(el, 'forum');
    return out;
  };
  /* Ingressos/História: páginas completas são de screens-mais.js
     (registerScreen por cima). Estes stubs são o estado digno
     enquanto isso — conteúdo real, sem inventar preço/data. */
  App.renderIngressos = function (el) {
    setLoading('ingressos', 'Carregando ingressos…');
    return App.data.loadSeed().then(function (seed) {
      var next = seed && seed.home && seed.home.nextMatch;
      var when = next && next.startsAt
        ? new Date(next.startsAt).toLocaleString('pt-BR', {
            timeZone: 'America/Sao_Paulo', weekday: 'long',
            day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
        : '';
      el.innerHTML = '<h2>Ingressos</h2>' +
        (next
          ? '<div class="card"><h3>Próximo jogo</h3><p class="fh-match"><strong>' +
            App.crests.matchHtml(next.homeTeam || '', next.awayTeam || '') +
            '</strong></p><p class="small">' +
            escHtml([next.competition, when, next.venue].filter(Boolean).join(' · ')) +
            '</p></div>'
          : '') +
        '<div class="card"><h3>Comprar no canal oficial</h3>' +
        '<p>Os ingressos dos jogos do Tricolor são vendidos na ' +
        'plataforma oficial de bilheteria do clube.</p>' +
        '<p><a class="btn btn-block" href="https://www.spfcticket.net" ' +
        'target="_blank" rel="noopener">Abrir spfcticket.net ↗</a></p>' +
        '<p class="small">Confira setores, preços e abertura de vendas ' +
        'direto na plataforma oficial.</p></div>';
    });
  };
  App.renderHistoria = function (el) {
    el.innerHTML = '<h2>São Paulo — História</h2>' +
      '<div class="card"><h3>Fundação</h3><p>O São Paulo Futebol Clube ' +
      'foi fundado em 25 de janeiro de 1930, na capital paulista, e ' +
      'carrega as cores vermelho, branco e preto.</p></div>' +
      '<div class="card"><h3>Títulos</h3><p>Três vezes campeão mundial ' +
      '(1992, 1993 e 2005), três Libertadores, seis Campeonatos ' +
      'Brasileiros e a Copa do Brasil de 2023 — o Tricolor é o clube ' +
      'brasileiro com mais títulos internacionais.</p></div>' +
      '<div class="card"><h3>MorumBIS</h3><p>A casa tricolor, inaugurada ' +
      'em 1960 no Morumbi, é um dos maiores estádios particulares do ' +
      'Brasil e palco das noites históricas da torcida.</p></div>';
  };

  // Registra os stubs como padrão; as telas sobrescrevem.
  App.registerScreen('home', App.renderHome);
  App.registerScreen('noticias', App.renderNoticias);
  App.registerScreen('jogos', App.renderJogos);
  App.registerScreen('elenco', App.renderElenco);
  App.registerScreen('escalacao', App.renderEscalacao);
  App.registerScreen('setoristas', App.renderSetoristas);
  App.registerScreen('mais', App.renderMais);
  App.registerScreen('forum', App.renderForum);
  App.registerScreen('ingressos', App.renderIngressos);
  App.registerScreen('historia', App.renderHistoria);

  /* ---------- 9. Splash (Santo Paulo animado, ~3,4s, toque pula) ---------- */
  var SPLASH_MS = 7200;
  var splashDone = false;

  function hideSplash() {
    if (splashDone) return;
    splashDone = true;
    var splash = document.getElementById('splash');
    if (!splash) return;
    splash.classList.add('splash-out');
    setTimeout(function () { splash.remove(); }, 550);
    var app = document.getElementById('app');
    if (app) app.hidden = false;
  }
  App.hideSplash = hideSplash;

  function initSplash() {
    var splash = document.getElementById('splash');
    if (splash) {
      splash.addEventListener('click', hideSplash, { once: true });
      splash.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') hideSplash();
      });
      splash.setAttribute('tabindex', '0');
    }
    // Versão rápida para quem prefere menos movimento: sem video,
    // so o poster do Santo Paulo.
    var quick = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (quick && splash) {
      var v = splash.querySelector('video');
      if (v) v.remove();
    }
    setTimeout(hideSplash, quick ? 600 : SPLASH_MS);
  }

  /* ---------- 10. Micro-efeitos de rolagem (camada de profundidade, rodada 2) ----------
     IntersectionObserver global: adiciona .in a elementos .reveal ao
     entrarem na tela (fade + translateY 8–12px, stagger curto via
     transition-delay por índice, só transform/opacity). As telas
     marcam seus cards com .reveal; aqui também marcamos
     automaticamente os cards das telas desta camada (jogos,
     escalação, setoristas) via MutationObserver, sem editar os JS
     das telas. Não toca no roteador. Depois da transição, as classes
     .reveal/.in são removidas para o lift (:hover/:active) voltar a
     funcionar — o estado final é idêntico ao natural. */
  var REVEAL_SELECTORS = '.reveal, .jogos-row, .jogos-standings-wrap, .esc-pitch, .esc-bench, .esc-lineup, .spp-video, .spp-channel-card';
  var revealObserver = null;
  var revealScanTimer = null;

  function observeReveals(root) {
    if (!revealObserver || !root || !root.querySelectorAll) return;
    var batch = [];
    root.querySelectorAll(REVEAL_SELECTORS).forEach(function (el) {
      if (el.dataset.sppReveal === '1') return;
      el.dataset.sppReveal = '1';
      el.classList.add('reveal');
      batch.push(el);
    });
    batch.forEach(function (el, i) {
      el.style.transitionDelay = Math.min(i * 40, 160) + 'ms';
      revealObserver.observe(el);
    });
  }
  App.observeReveals = observeReveals;

  function initReveals() {
    if (!('IntersectionObserver' in window) || !('MutationObserver' in window)) return;
    document.documentElement.classList.add('spp-reveal-on');
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        revealObserver.unobserve(entry.target);
        entry.target.classList.add('in');
        setTimeout(function () {
          entry.target.style.transitionDelay = '';
          entry.target.classList.remove('reveal', 'in');
        }, 600);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    observeReveals(document);
    var screens = document.getElementById('screens');
    if (screens) {
      new MutationObserver(function () {
        if (revealScanTimer) return;
        revealScanTimer = setTimeout(function () {
          revealScanTimer = null;
          observeReveals(screens);
        }, 60);
      }).observe(screens, { childList: true, subtree: true });
    }
  }

  /* ---------- 10b. Tema claro/escuro ----------
     Padrao inicial CLARO em qualquer largura (script inline do
     index.html, antes da primeira pintura, sem flash). Escolha
     salva no aparelho (spp-theme) manda; o botao no topo
     alterna claro/escuro e salva. Sem escolha, NAO segue o
     sistema: fica claro ate a pessoa alternar. */
  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light'
      ? 'light' : 'dark';
  }
  function syncThemeUi() {
    var theme = currentTheme();
    var btn = document.getElementById('btn-theme');
    if (btn) {
      btn.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
      btn.setAttribute('aria-label', theme === 'light'
        ? 'Usar tema escuro' : 'Usar tema claro');
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f4f1ea' : '#0a0a0c');
    var label = document.querySelector('[data-theme-label]');
    if (label) label.textContent = theme === 'light' ? 'Tema claro' : 'Tema escuro';
  }
  App.setTheme = function (theme, persist) {
    var reduce = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      document.documentElement.classList.add('spp-theme-anim');
      setTimeout(function () {
        document.documentElement.classList.remove('spp-theme-anim');
      }, 380);
    }
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) {
      try { window.localStorage.setItem('spp-theme', theme); } catch (e) {}
    }
    syncThemeUi();
  };
  App.toggleTheme = function () {
    App.setTheme(currentTheme() === 'light' ? 'dark' : 'light', true);
  };
  function initTheme() {
    syncThemeUi();
    var btn = document.getElementById('btn-theme');
    if (btn) btn.addEventListener('click', App.toggleTheme);
  }

  /* ---------- 10c. Menu hambúrguer (drawer) ----------
     Substitui o botão Sair do topo: Sair é o último item.
     Ordem aprovada pelo Zed: Meu perfil, Minha assinatura,
     Minhas escalações, Comunidade WhatsApp, Notificações,
     Ajuda, Termos e privacidade, (Tema), Sair no fim.
     Destinos reais: assinatura = painel de gestão dentro do
     próprio drawer (a âncora antiga do Mais não existe mais);
     comunidade (card do Mais); escalações salvas (Escalação);
     admin (só is_admin) abre #/mais/admin. Sem destino ainda:
     notificações em estado "em breve" honesto. */
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function userInitials() {
    var name = resolveDisplayName(state.displayName);
    var parts = name.split(/\s+/).filter(Boolean);
    var ini = (parts[0] || 'T').charAt(0);
    if (parts.length > 1) ini += parts[parts.length - 1].charAt(0);
    return ini.toUpperCase();
  }
  function avatarUrl() {
    var meta = (state.user && state.user.user_metadata) || {};
    return state.avatarUrl || state.localAvatar ||
      meta.avatar_url || meta.picture || null;
  }
  App.data.getAvatarUrl = avatarUrl;
  function avatarHtml(cls) {
    var url = avatarUrl();
    if (url) {
      return '<img class="' + cls + '" src="' + escHtml(url) +
        '" alt="" onerror="this.outerHTML=\'<span class=&quot;' + cls +
        '&quot; aria-hidden=&quot;true&quot;>' + escHtml(userInitials()) + '</span>\'">';
    }
    return '<span class="' + cls + '" aria-hidden="true">' +
      escHtml(userInitials()) + '</span>';
  }
  var DRAWER_ICONS = {
    perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
    assinatura: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z"/>',
    escalacoes: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M12 4.5v15M12 12m-2.8 0a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 1 0-5.6 0"/>',
    comunidade: '<path d="M21 12a9 9 0 1 1-4.4-7.6L21 3l-1.2 4.1c.8 1.4 1.2 3 1.2 4.9z"/><path d="M8.5 10.5c.5 2.5 2.5 4.5 5 5l1.5-1.5 3 1.5c-.3 1.7-1.7 2.5-3.5 2.3C9.6 17.1 6.9 14.4 6.2 9.5 6 7.7 6.8 6.3 8.5 6l1.5 3z"/>',
    notificacoes: '<path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
    ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3A2.6 2.6 0 1 1 12 12.4V14"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
    termos: '<path d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6z"/><path d="M9 12l2 2 4-4.5"/>',
    tema: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    admin: '<path d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6z"/><path d="M12 8v5M9.5 10.5h5"/>',
    gol: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.2 14.6 10v3.1L12 15l-2.6-1.9V10z"/>',
    forum: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/>',
    sair: '<path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3"/><path d="M16 17l5-5-5-5M21 12H9"/>'
  };
  function drawerItem(action, icon, title, sub, extraCls) {
    return '<button type="button" class="drawer-item' + (extraCls || '') +
      '" data-drawer="' + action + '">' +
      '<span class="drawer-item-ic"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      DRAWER_ICONS[icon] + '</svg></span>' +
      '<span class="drawer-item-text"><strong>' + title + '</strong>' +
      (sub ? '<small>' + sub + '</small>' : '') + '</span>' +
      '<span class="drawer-item-chev" aria-hidden="true">›</span></button>';
  }
  function drawerMenuHtml() {
    var name = resolveDisplayName(state.displayName);
    var email = (state.user && state.user.email) || '';
    return '<div class="drawer-head">' + avatarHtml('drawer-avatar') +
      '<div class="drawer-user"><strong>' + escHtml(name) + '</strong>' +
      '<span>' + escHtml(email) + '</span></div>' +
      '<button type="button" class="icon-btn drawer-close" data-drawer="close" aria-label="Fechar menu">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>' +
      '<nav class="drawer-nav" aria-label="Menu do torcedor">' +
      drawerItem('perfil', 'perfil', 'Meu perfil', 'Foto e nome de exibição') +
      drawerItem('assinatura', 'assinatura', 'Minha assinatura', 'Tricolor Premium') +
      drawerItem('escalacoes', 'escalacoes', 'Minhas escalações', 'Times que você montou') +
      drawerItem('comunidade', 'comunidade', 'Comunidade WhatsApp', 'Conversa fechada de assinantes') +
      drawerItem('forum', 'forum', 'Fórum da Torcida', 'Tópicos e debates da torcida') +
      drawerItem('notificacoes', 'notificacoes', 'Notificações', 'Alertas de gol e de jogo') +
      drawerItem('ajuda', 'ajuda', 'Ajuda', 'Como o app funciona') +
      drawerItem('termos', 'termos', 'Termos e privacidade', 'Uso, dados e fontes') +
      '<hr class="drawer-sep">' +
      '<button type="button" class="drawer-item" data-drawer="tema">' +
      '<span class="drawer-item-ic"><svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
      DRAWER_ICONS.tema + '</svg></span>' +
      '<span class="drawer-item-text"><strong>Tema</strong>' +
      '<small data-theme-label>' + (currentTheme() === 'light' ? 'Tema claro' : 'Tema escuro') +
      '</small></span><span class="drawer-item-chev" aria-hidden="true">›</span></button>' +
      drawerItem('gol', 'gol', 'Comemoração de gol', 'Testar confetes e som de estádio') +
      (state.isAdmin
        ? drawerItem('admin', 'admin', 'Área do Admin', 'Painel interno')
        : '') +
      '<hr class="drawer-sep">' +
      drawerItem('sair', 'sair', 'Sair', '', ' drawer-item--logout') +
      '</nav>';
  }
  function drawerSubHtml(title, body) {
    return '<div class="drawer-sub">' +
      '<button type="button" class="drawer-back" data-drawer="menu">‹ Menu</button>' +
      '<h3>' + title + '</h3>' + body + '</div>';
  }
  var pendingPhoto = null; // {blob, dataUrl} aguardando Salvar
  var photoRemoved = false;
  function drawerProfileHtml() {
    var meta = (state.user && state.user.user_metadata) || {};
    var name = state.localName || state.displayName ||
      meta.full_name || meta.name || '';
    var hasPhoto = !!avatarUrl();
    return drawerSubHtml('Meu perfil',
      '<div class="profile-photo-row"><span data-profile-preview>' +
      avatarHtml('profile-photo') + '</span>' +
      '<div><button type="button" class="btn btn-ghost btn-small" data-drawer="photo-pick">Alterar foto</button>' +
      (hasPhoto
        ? ' <button type="button" class="btn btn-ghost btn-small" data-drawer="photo-remove">Remover</button>'
        : '') +
      '<p class="drawer-note">A foto aparece no menu e no seu perfil.</p></div></div>' +
      '<input type="file" accept="image/*" data-profile-file hidden>' +
      '<label class="drawer-field"><span>Nome de exibição</span>' +
      '<input type="text" data-profile-name maxlength="60" autocomplete="name" ' +
      'placeholder="Seu nome" value="' + escHtml(name) + '"></label>' +
      '<button type="button" class="btn btn-block" data-drawer="profile-save">Salvar perfil</button>' +
      '<p class="drawer-msg" data-profile-msg role="status"></p>');
  }
  function drawerViewHtml(view) {
    if (view === 'perfil') return drawerProfileHtml();
    if (view === 'assinatura') {
      return drawerSubHtml('Minha assinatura',
        '<div data-subscription-box><div class="loading">' +
        'Verificando sua assinatura…</div></div>');
    }
    if (view === 'notificacoes') {
      return drawerSubHtml('Notificações',
        '<div class="drawer-soon"><b>Em breve</b>' +
        'Alertas de gol, início de jogo e notícias importantes vão ' +
        'chegar aqui. Quando estiverem prontos, você ativa neste ' +
        'mesmo lugar.</div>');
    }
    if (view === 'ajuda') {
      return drawerSubHtml('Ajuda',
        '<p><strong>Notícias</strong> — manchete, resumo, foto e link ' +
        'para a matéria original, com a fonte citada em cada card.</p>' +
        '<p><strong>Jogos</strong> — próximos jogos, resultados, tabela ' +
        'e estatísticas do Tricolor.</p>' +
        '<p><strong>Escalação</strong> — monte seu time ideal no campo, ' +
        'salve e compartilhe.</p>' +
        '<p><strong>Fórum</strong> — a resenha da torcida organizada ' +
        'por assunto. Na Início você encontra também Crias de Cotia, ' +
        'São Paulo Feminino, Política Tricolor, elenco, ingressos e ' +
        'a história do clube.</p>' +
        '<p>Algo não carregou? Feche e reabra o app; o conteúdo é ' +
        'atualizado ao longo do dia.</p>');
    }
    if (view === 'termos') {
      return drawerSubHtml('Termos e privacidade',
        '<p>O FanHub - São Paulo FC é um app feito por torcedores, ' +
        '<strong>não oficial</strong> e sem afiliação com o São Paulo ' +
        'Futebol Clube.</p>' +
        '<p>As notícias mostram manchete, resumo e link para a fonte ' +
        'original. Fotos e vídeos pertencem aos seus autores e são ' +
        'creditados.</p>' +
        '<p>Guardamos os dados da sua conta (e-mail, nome e foto de ' +
        'perfil), suas escalações e suas participações no fórum, ' +
        'para o app funcionar. O tema escolhido fica ' +
        'salvos neste aparelho.</p>' +
        '<p>Não vendemos seus dados. Para sair da conta, use ' +
        '<strong>Sair</strong> no fim do menu.</p>');
    }
    return drawerMenuHtml();
  }
  // Gestão de assinatura dentro do drawer: estado real da tabela
  // subscriptions (mesma leitura da Comunidade no Mais). Sem
  // propaganda e sem preços dentro do app.
  function loadSubscriptionPanel() {
    var box = document.querySelector('[data-subscription-box]');
    if (!box) return;
    function show(html) {
      var el = document.querySelector('[data-subscription-box]');
      if (el) el.innerHTML = html;
    }
    var notOpen = '<div class="drawer-soon"><b>Assinaturas ainda ' +
      'não estão abertas</b>Você ainda não tem uma assinatura ' +
      'ativa. Quando as assinaturas abrirem, a gestão do seu ' +
      'plano fica aqui mesmo, neste painel.</div>';
    var client;
    try { client = App.data.supa(); } catch (e) { show(notOpen); return; }
    if (!state.user) { show(notOpen); return; }
    client.from('subscriptions')
      .select('status')
      .eq('user_id', state.user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .then(function (res) {
        var row = (!res.error && res.data && res.data[0]) || null;
        if (row && row.status === 'active') {
          show('<div class="drawer-soon"><b>Assinatura ativa</b>' +
            'Sua assinatura está ativa. Alterações e cancelamento ' +
            'ficarão disponíveis neste painel.</div>');
        } else {
          show(notOpen);
        }
      })
      .catch(function () { show(notOpen); });
  }
  var drawerOpen = false;
  var lastFocus = null;
  function renderDrawer(view) {
    var box = document.getElementById('drawer-content');
    if (!box) return;
    pendingPhoto = null;
    photoRemoved = false;
    box.innerHTML = drawerViewHtml(view || 'menu');
    syncThemeUi();
    if (view === 'assinatura') loadSubscriptionPanel();
  }
  function openDrawer() {
    var drawer = document.getElementById('app-drawer');
    var backdrop = document.getElementById('drawer-backdrop');
    var burger = document.getElementById('btn-menu');
    if (!drawer || drawerOpen) return;
    lastFocus = document.activeElement;
    renderDrawer('menu');
    drawer.hidden = false;
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () {
      drawer.classList.add('open');
      backdrop.classList.add('open');
    });
    drawerOpen = true;
    if (burger) burger.setAttribute('aria-expanded', 'true');
    var close = drawer.querySelector('.drawer-close');
    if (close) close.focus();
  }
  function closeDrawer() {
    var drawer = document.getElementById('app-drawer');
    var backdrop = document.getElementById('drawer-backdrop');
    var burger = document.getElementById('btn-menu');
    if (!drawer || !drawerOpen) return;
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    drawerOpen = false;
    if (burger) burger.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    setTimeout(function () {
      if (!drawerOpen) { drawer.hidden = true; backdrop.hidden = true; }
    }, 380);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  App.openDrawer = openDrawer;
  App.closeDrawer = closeDrawer;

  // Vai para uma tela e rola até um card dela (comunidade,
  // escalações salvas), esperando a renderização.
  App.goToAnchor = function (screen, selector) {
    closeDrawer();
    App.goTo(screen);
    var tries = 0;
    (function poll() {
      var el = document.querySelector(selector);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (++tries < 24) setTimeout(poll, 150);
    })();
  };

  function profileMsg(text, ok) {
    var msg = document.querySelector('[data-profile-msg]');
    if (!msg) return;
    msg.textContent = text;
    msg.className = 'drawer-msg ' + (ok ? 'ok' : 'err');
  }
  function localKey(kind) {
    return 'spp-' + kind + '-' + ((state.user && state.user.id) || 'anon');
  }
  function saveProfileRow(fields) {
    var client = App.data.supa();
    return client.from('profiles').update(fields)
      .eq('id', state.user.id).select('id')
      .then(function (res) {
        if (res.error) throw res.error;
        if (res.data && res.data.length) return true;
        var insert = { id: state.user.id };
        if (fields.display_name != null) insert.display_name = fields.display_name;
        if (fields.avatar_url !== undefined) insert.avatar_url = fields.avatar_url;
        return client.from('profiles').insert(insert).then(function (res2) {
          if (res2.error) throw res2.error;
          return true;
        });
      });
  }
  function saveProfile() {
    var input = document.querySelector('[data-profile-name]');
    var name = input ? input.value.trim() : '';
    if (!name) { profileMsg('Escreva um nome para salvar.', false); return; }
    profileMsg('Salvando…', true);
    var notes = [];
    var chain = saveProfileRow({ display_name: name })
      .then(function () {
        state.displayName = name;
        state.localName = null;
        try { window.localStorage.removeItem(localKey('name')); } catch (e) {}
      })
      .catch(function () {
        // Sem rede/permissão: nome fica neste aparelho e a saudação usa.
        state.localName = name;
        try { window.localStorage.setItem(localKey('name'), name); } catch (e) {}
        notes.push('Nome salvo neste aparelho por enquanto.');
      });
    if (pendingPhoto) {
      var photo = pendingPhoto;
      chain = chain.then(function () {
        var client = App.data.supa();
        var path = state.user.id + '/avatar.jpg';
        return client.storage.from('avatars')
          .upload(path, photo.blob, { upsert: true, contentType: 'image/jpeg' })
          .then(function (res) {
            if (res.error) throw res.error;
            var pub = client.storage.from('avatars').getPublicUrl(path);
            var url = pub && pub.data && pub.data.publicUrl;
            if (!url) throw new Error('sem URL pública');
            url += '?v=' + Date.now();
            return saveProfileRow({ avatar_url: url }).then(function () {
              state.avatarUrl = url;
              state.localAvatar = null;
              try { window.localStorage.removeItem(localKey('avatar')); } catch (e) {}
            });
          })
          .catch(function () {
            // Bucket ainda não liberado: foto fica neste aparelho;
            // quando o SQL do bucket for aplicado, o mesmo botão
            // passa a sincronizar sem mudar o app.
            state.localAvatar = photo.dataUrl;
            try {
              window.localStorage.setItem(localKey('avatar'), photo.dataUrl);
            } catch (e) {}
            notes.push('Foto salva neste aparelho por enquanto.');
          });
      });
    } else if (photoRemoved) {
      chain = chain.then(function () {
        state.localAvatar = null;
        try { window.localStorage.removeItem(localKey('avatar')); } catch (e) {}
        return saveProfileRow({ avatar_url: null })
          .then(function () { state.avatarUrl = null; })
          .catch(function () { state.avatarUrl = null; });
      });
    }
    chain.then(function () {
      pendingPhoto = null;
      photoRemoved = false;
      updateGreeting();
      syncHeaderAvatar();
      profileMsg(notes.length ? notes.join(' ') : 'Perfil salvo.', true);
    });
  }
  function onPhotoFile(file) {
    if (!file) return;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var size = 256;
      var canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      var ctx = canvas.getContext('2d');
      var side = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2,
        side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      var dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      canvas.toBlob(function (blob) {
        pendingPhoto = { blob: blob, dataUrl: dataUrl };
        photoRemoved = false;
        var prev = document.querySelector('[data-profile-preview]');
        if (prev) {
          prev.innerHTML = '<img class="profile-photo" src="' + dataUrl + '" alt="">';
        }
        profileMsg('Foto pronta — toque em Salvar perfil.', true);
      }, 'image/jpeg', 0.85);
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      profileMsg('Não consegui ler essa imagem. Tente outra.', false);
    };
    img.src = url;
  }
  function initMenu() {
    var burger = document.getElementById('btn-menu');
    var profileBtn = document.getElementById('btn-profile');
    if (profileBtn) {
      profileBtn.addEventListener('click', function () {
        window.location.hash = '#/perfil';
        App.showScreen('perfil');
      });
    }
    var backdrop = document.getElementById('drawer-backdrop');
    var drawer = document.getElementById('app-drawer');
    if (burger) burger.addEventListener('click', openDrawer);
    if (backdrop) backdrop.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawerOpen) closeDrawer();
    });
    if (!drawer) return;
    drawer.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-drawer]') : null;
      if (!t) return;
      var action = t.getAttribute('data-drawer');
      if (action === 'close') closeDrawer();
      else if (action === 'menu') renderDrawer('menu');
      else if (action === 'perfil') renderDrawer('perfil');
      else if (action === 'notificacoes') renderDrawer('notificacoes');
      else if (action === 'ajuda') renderDrawer('ajuda');
      else if (action === 'termos') renderDrawer('termos');
      else if (action === 'tema') App.toggleTheme();
      else if (action === 'admin') {
        // Área admin (só is_admin; o item nem aparece para os
        // demais): rota #/mais/admin, que o renderMais lê e abre
        // a subvisão admin com gating próprio. (O hub não tem
        // botão admin, então openMaisSubview não serve aqui.)
        if (!state.isAdmin) return;
        closeDrawer();
        if (window.location.hash === '#/mais/admin') {
          App.showScreen('mais');
        } else {
          window.location.hash = '#/mais/admin';
        }
      }
      else if (action === 'gol') { closeDrawer(); App.celebrateGoal(); }
      else if (action === 'assinatura') renderDrawer('assinatura');
      else if (action === 'comunidade') App.goToAnchor('mais', '[data-anchor="comunidade"]');
      else if (action === 'forum') { closeDrawer(); App.goTo('forum'); }
      else if (action === 'escalacoes') App.goToAnchor('escalacao', '[data-my-lineups]');
      else if (action === 'sair') { closeDrawer(); App.logout(); }
      else if (action === 'photo-pick') {
        var file = drawer.querySelector('[data-profile-file]');
        if (file) file.click();
      } else if (action === 'photo-remove') {
        pendingPhoto = null;
        photoRemoved = true;
        var prev = drawer.querySelector('[data-profile-preview]');
        if (prev) {
          prev.innerHTML = '<span class="profile-photo" aria-hidden="true">' +
            escHtml(userInitials()) + '</span>';
        }
        profileMsg('Foto removida — toque em Salvar perfil.', true);
      } else if (action === 'profile-save') saveProfile();
    });
    drawer.addEventListener('change', function (e) {
      if (e.target.matches && e.target.matches('[data-profile-file]')) {
        onPhotoFile(e.target.files && e.target.files[0]);
      }
    });
  }

  /* ---------- 10d. Comemoração de gol (rodada visual 2) ----------
     Santo Paulo animado (mesmo asset do splash) pulando, confetes
     tricolores e som de estádio SINTETIZADO via WebAudio (solo de
     guitarra original + grito de torcida) — nenhum hino/trecho
     protegido. Disparo real (gol ao vivo) é
     outra frente; aqui fica App.celebrateGoal() + teste no menu
     hambúrguer ("Comemoração de gol"). */
  var goalPlaying = false;
  /* Som do gol (ajuste do Zed): SOLO DE GUITARRA elétrica — riff
     original sintetizado com distorção (WaveShaper) — junto com
     GRITO DE TORCIDA (rugido de multidão: ruído filtrado com
     envelope de explosão e cauda). ~3,8s, energia de estádio.
     Nada de gravação protegida nem trecho de hino. */
  function playGoalSound() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      var t0 = ctx.currentTime;
      var master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);

      /* --- grito da torcida: ruído filtrado, explosão + cauda --- */
      var dur = 4.0;
      var buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      function crowdLayer(type, freq, q, peak) {
        var src = ctx.createBufferSource();
        src.buffer = buf; src.loop = true;
        var f = ctx.createBiquadFilter();
        f.type = type; f.frequency.value = freq; f.Q.value = q;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(peak, t0 + 0.09);   // explosão
        g.gain.exponentialRampToValueAtTime(peak * 0.72, t0 + 0.7);
        g.gain.exponentialRampToValueAtTime(peak * 0.5, t0 + 1.8);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.8);  // cauda
        // Ondulação de multidão (sobe e desce como arquibancada).
        var lfo = ctx.createOscillator();
        var lfoG = ctx.createGain();
        lfo.frequency.value = 0.9; lfoG.gain.value = peak * 0.16;
        lfo.connect(lfoG).connect(g.gain);
        src.connect(f).connect(g).connect(master);
        src.start(t0); src.stop(t0 + dur);
        lfo.start(t0); lfo.stop(t0 + dur);
      }
      crowdLayer('bandpass', 750, 0.55, 0.42);   // corpo do rugido
      crowdLayer('bandpass', 1500, 0.8, 0.20);   // vozes agudas
      crowdLayer('highpass', 3200, 0.7, 0.07);   // assobios/hiss

      /* --- guitarra elétrica: riff original com distorção --- */
      var shaper = ctx.createWaveShaper();
      var curve = new Float32Array(512);
      for (var k = 0; k < 512; k++) {
        var x = k / 256 - 1;
        curve[k] = Math.tanh(3.2 * x);
      }
      shaper.curve = curve;
      var cab = ctx.createBiquadFilter();
      cab.type = 'lowpass'; cab.frequency.value = 4200;
      var gGain = ctx.createGain(); gGain.gain.value = 0.34;
      shaper.connect(cab).connect(gGain).connect(master);
      // Riff original em mi menor: ataque rápido e final sustentado.
      var riff = [
        { f: 329.63, t: 0.05, d: 0.16 }, { f: 392.00, t: 0.21, d: 0.16 },
        { f: 440.00, t: 0.37, d: 0.16 }, { f: 493.88, t: 0.53, d: 0.24 },
        { f: 587.33, t: 0.79, d: 0.16 }, { f: 493.88, t: 0.95, d: 0.16 },
        { f: 440.00, t: 1.11, d: 0.16 }, { f: 392.00, t: 1.27, d: 0.16 },
        { f: 329.63, t: 1.43, d: 0.30 }, { f: 659.25, t: 1.78, d: 1.15, bend: 739.99 }
      ];
      riff.forEach(function (n) {
        [0, 4].forEach(function (detune) {
          var o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(n.f, t0 + n.t);
          if (n.bend) {
            o.frequency.exponentialRampToValueAtTime(n.bend, t0 + n.t + 0.32);
          }
          o.detune.value = detune;
          var g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t0 + n.t);
          g.gain.exponentialRampToValueAtTime(0.5, t0 + n.t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.t + n.d);
          o.connect(g).connect(shaper);
          o.start(t0 + n.t); o.stop(t0 + n.t + n.d + 0.05);
        });
      });
      setTimeout(function () { ctx.close(); }, 4400);
    } catch (e) { /* sem som: só o visual */ }
  }
  App.celebrateGoal = function () {
    if (goalPlaying) return;
    goalPlaying = true;
    var reduced = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var overlay = document.createElement('div');
    overlay.className = 'goal-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-label', 'Gol do São Paulo!');
    var confetti = '';
    if (!reduced) {
      var colors = ['#d5001c', '#ffffff', '#ffd21f', '#111111'];
      for (var i = 0; i < 72; i++) {
        confetti += '<span class="goal-confetti" style="left:' +
          (Math.random() * 100).toFixed(1) + '%;animation-delay:' +
          (Math.random() * 0.9).toFixed(2) + 's;animation-duration:' +
          (2.2 + Math.random() * 1.6).toFixed(2) + 's;width:' +
          (6 + Math.floor(Math.random() * 8)) + 'px;height:' +
          (4 + Math.floor(Math.random() * 6)) + 'px;background:' +
          colors[i % colors.length] + ';border-radius:' +
          (i % 3 === 0 ? '50%' : '2px') + '"></span>';
      }
    }
    overlay.innerHTML =
      '<div class="goal-inner">' +
      '<div class="goal-santo" aria-hidden="true">' +
      (reduced ?
        '<img src="/app/images/santo-gol-poster.webp" alt="">' :
        '<video autoplay playsinline preload="auto" aria-hidden="true" ' +
        'oncanplay="this.classList.add(\'is-ready\')" onerror="this.remove()">' +
        '<source src="/app/images/santo-gol.webm" type="video/webm"></video>') +
      '</div>' +
      '<div class="goal-word">GOOOL!</div>' +
      '<div class="goal-sub">DO SÃO PAULO!</div>' +
      '<p class="goal-hint">Toque para fechar</p></div>' +
      (confetti ? '<div class="goal-confetti-layer" aria-hidden="true">' + confetti + '</div>' : '');
    function done() {
      if (overlay.parentNode) overlay.remove();
      goalPlaying = false;
    }
    overlay.addEventListener('click', done);
    document.body.appendChild(overlay);
    /* Som embutido no vídeo: voz do Santo Paulo na frente, guitarra +
       grito da torcida um pouco abaixo, os três em sintonia. Se o
       navegador bloquear som sem gesto, toca mudo e usa o som
       sintetizado como reserva. */
    var gv = overlay.querySelector('video');
    if (gv) {
      gv.volume = 1;
      var p = gv.play();
      if (p && p.catch) p.catch(function () {
        gv.muted = true; gv.play(); playGoalSound();
      });
    } else if (!reduced) playGoalSound();
    App.announce('Gol do São Paulo!');
    setTimeout(done, reduced ? 2400 : 6400);
  };


  /* Alerta de gol em texto (notificação na tela) com a opção de
     ver a comemoração do Santo Paulo. */
  App.goalAlert = function (text) {
    var old = document.querySelector('.goal-alert');
    if (old) old.remove();
    var box = document.createElement('div');
    box.className = 'goal-alert';
    box.setAttribute('role', 'alert');
    box.innerHTML =
      '<div class="goal-alert-text">⚽ <strong>GOOOL DO SÃO PAULO!</strong>' +
      (text ? '<span>' + String(text).replace(/[<>&]/g, '') + '</span>' : '') + '</div>' +
      '<button type="button" class="goal-alert-btn">VER A COMEMORAÇÃO DO SANTO PAULO</button>' +
      '<button type="button" class="goal-alert-close" aria-label="Fechar alerta">×</button>';
    box.querySelector('.goal-alert-btn').addEventListener('click', function () {
      box.remove(); App.celebrateGoal();
    });
    box.querySelector('.goal-alert-close').addEventListener('click', function () { box.remove(); });
    document.body.appendChild(box);
    App.announce('Gol do São Paulo!');
    setTimeout(function () { if (box.parentNode) box.remove(); }, 30000);
  };


  /* ---------- Puxar para atualizar (pull-to-refresh) ----------
     No topo das telas principais, puxar para baixo busca o
     seed.json novo (sem cache), checa atualização do service
     worker e re-renderiza a tela atual sem recarregar a página.
     Fora da conversa do chat (lá rolar é ler conversa antiga) e
     sem conflitar com carrosséis horizontais (trava de direção). */
  function initPullToRefresh() {
    var ALLOWED = { home: 1, noticias: 1, jogos: 1, escalacao: 1, comunidade: 1 };
    var THRESHOLD = 64, MAX_PULL = 96;
    var ind = document.createElement('div');
    ind.className = 'ptr-indicator';
    ind.setAttribute('aria-hidden', 'true');
    ind.innerHTML = '<span class="ptr-spinner"></span>';
    document.body.appendChild(ind);
    var startX = 0, startY = 0, tracking = false, pulling = false, refreshing = false, pull = 0;

    function eligible(target) {
      if (refreshing || !ALLOWED[state.currentScreen]) return false;
      // Comunidade: só na lista de salas, nunca dentro da conversa.
      if (state.currentScreen === 'comunidade' &&
          !/^#\/comunidade\/?$/.test(window.location.hash || '')) return false;
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 0) return false;
      if (target && target.closest &&
          target.closest('.chat-wrap--room, .drawer, .reader-sheet, .modal, input, textarea, select')) return false;
      return true;
    }
    function setPull(px) {
      pull = px;
      ind.style.transform = 'translate(-50%, ' + (px - 44) + 'px)';
      ind.style.opacity = px > 6 ? '1' : '0';
      ind.querySelector('.ptr-spinner').style.transform =
        'rotate(' + Math.min(270, px * 3) + 'deg)';
      ind.classList.toggle('ptr-ready', px >= THRESHOLD);
    }
    function reset() {
      tracking = false; pulling = false;
      ind.classList.add('ptr-settle');
      setPull(0);
      setTimeout(function () { ind.classList.remove('ptr-settle'); }, 260);
    }
    function doRefresh() {
      refreshing = true;
      ind.classList.add('ptr-refreshing', 'ptr-settle');
      setPull(52);
      var started = Date.now();
      var swCheck = ('serviceWorker' in navigator)
        ? navigator.serviceWorker.getRegistration()
            .then(function (r) { return r && r.update(); }).catch(function () {})
        : Promise.resolve();
      Promise.all([App.data.loadSeed(true), swCheck]).then(function () {
        var wait = Math.max(0, 650 - (Date.now() - started));
        setTimeout(function () {
          refreshing = false;
          ind.classList.remove('ptr-refreshing');
          doShowScreen(state.currentScreen); // re-renderiza preservando rota/tema
          window.scrollTo({ top: 0, behavior: 'auto' });
          reset();
          App.announce && App.announce('Conteúdo atualizado');
        }, wait);
      });
    }
    document.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || !eligible(e.target)) { tracking = false; return; }
      startX = e.touches[0].clientX; startY = e.touches[0].clientY;
      tracking = true; pulling = false; pull = 0;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!tracking || refreshing) return;
      var dx = e.touches[0].clientX - startX;
      var dy = e.touches[0].clientY - startY;
      if (!pulling) {
        if (Math.abs(dx) > 12 && Math.abs(dx) >= Math.abs(dy)) { tracking = false; return; } // carrossel horizontal
        if (dy < 8) return;
        if ((window.scrollY || 0) > 0) { tracking = false; return; }
        pulling = true;
      }
      if (dy <= 0) { setPull(0); return; }
      e.preventDefault(); // segura o overscroll nativo enquanto puxa
      setPull(Math.min(MAX_PULL, dy * 0.45)); // resistência natural
    }, { passive: false });
    function end() {
      if (!tracking) return;
      var fire = pulling && pull >= THRESHOLD;
      tracking = false; pulling = false;
      if (fire) doRefresh(); else reset(); // soltou antes: cancela
    }
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', end, { passive: true });
    App.pullToRefresh = { refresh: doRefresh, eligible: eligible };
  }

  /* ---------- 11. Boot ---------- */
  function boot() {
    initSplash();
    initReveals();
    initTheme();
    initMenu();
    initPullToRefresh();
    window.addEventListener('hashchange', routeFromHash);
    // Re-toque na aba ativa volta ao topo (o hash não muda, então o
    // hashchange não dispara — tratado aqui). Respeita o movimento
    // reduzido do aparelho.
    document.addEventListener('click', function (e) {
      var nav = e.target && e.target.closest ? e.target.closest('.nav-item') : null;
      if (!nav) return;
      var tab = nav.getAttribute('data-nav');
      if (tab && tab === state.currentScreen) {
        e.preventDefault();
        var reduce = window.matchMedia &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        scrollPositions.set(tab, 0);
      }
    });
    // Botões "Ver todas" e atalhos dentro das telas: data-goto="noticias".
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-goto]') : null;
      if (!t) return;
      e.preventDefault();
      App.goTo(t.getAttribute('data-goto'));
    });
    updateGreeting();
    authGuard().then(function (ok) {
      if (!ok) return; // sem sessão: authGuard já redirecionou
      routeFromHash();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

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
  // /login.html). Extraída de https://saopauloprime.pages.dev/login.html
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
    profileChecked: false,
    seed: null,
    seedLoaded: false,
    currentScreen: 'home',
    subscription: { status: 'prototype', plan: null }
  };
  App.state = state;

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
    loadSeed: function () {
      if (state.seedLoaded) return Promise.resolve(state.seed);
      return fetch('data/seed.json', { cache: 'no-cache' })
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
    var name = profileName || meta.full_name || meta.name || '';
    if (!name && state.user && state.user.email) {
      name = state.user.email.split('@')[0].replace(/[._-]+/g, ' ').trim();
    }
    if (!name) return 'torcedor';
    return name.charAt(0).toUpperCase() + name.slice(1);
  }

  function updateGreeting() {
    var el = document.getElementById('greeting');
    if (!el) return;
    el.textContent = 'Salve, ' + resolveDisplayName(state.displayName) + '!';
  }
  App.updateGreeting = updateGreeting;

  // Verifica profiles.is_admin e display_name do usuário logado, com o
  // padrão do login: cliente novo + Authorization explícito.
  // Timeout de 15s como no login.
  function checkProfile(session) {
    var timeoutMs = 15000;
    var query = authedClient(session.access_token)
      .from('profiles')
      .select('is_admin,display_name')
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
  // 6 abas na navegação: home, noticias, jogos, elenco, escalacao, mais.
  // "setoristas" não tem aba própria: vive dentro de Mais e no carrossel
  // da Início, mas a rota continua existindo por compatibilidade.
  var SCREENS = ['home', 'noticias', 'jogos', 'elenco', 'escalacao', 'mais', 'setoristas'];
  var renderers = {};
  var failedScreens = {};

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

  App.showScreen = function (name) {
    if (SCREENS.indexOf(name) === -1) name = 'home';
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
    if (failedScreens[name] || !renderers[name]) {
      showUnavailable(name);
      window.scrollTo({ top: 0 });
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
    window.scrollTo({ top: 0 });
  };

  // Atalho usado pelas telas (ex.: "Ver todas" na Início → Notícias).
  App.goTo = function (name) {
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
    setLoading('setoristas', 'Carregando setoristas…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Setoristas</h2>' +
        '<div class="empty-state"><b>Novidades chegando</b>' +
        'O conteúdo desta tela ainda está sendo preparado.</div>';
    });
  };
  App.renderMais = function (el) {
    setLoading('mais', 'Carregando…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Mais</h2>' +
        '<div class="card"><h3>Assinatura</h3>' +
        '<p>Mensal: <strong>R$ 9,90</strong> · Anual: <strong>R$ 87</strong> à vista.</p></div>' +
        '<div class="card"><h3>Sua conta</h3>' +
        '<p class="small">' + (state.user ? state.user.email : '') + '</p></div>';
    });
  };

  // Registra os stubs como padrão; as telas sobrescrevem.
  App.registerScreen('home', App.renderHome);
  App.registerScreen('noticias', App.renderNoticias);
  App.registerScreen('jogos', App.renderJogos);
  App.registerScreen('elenco', App.renderElenco);
  App.registerScreen('escalacao', App.renderEscalacao);
  App.registerScreen('setoristas', App.renderSetoristas);
  App.registerScreen('mais', App.renderMais);

  /* ---------- 9. Splash (~3s, toque para pular) ---------- */
  var SPLASH_MS = 3000;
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
    // Versão rápida para quem prefere menos movimento.
    var quick = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(hideSplash, quick ? 600 : SPLASH_MS);
  }

  /* ---------- 10. Boot ---------- */
  function boot() {
    initSplash();
    var logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) logoutBtn.addEventListener('click', App.logout);
    window.addEventListener('hashchange', routeFromHash);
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

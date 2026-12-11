/* ============================================================
   São Paulo Prime — app.js (frente b)
   Shell do app: config Supabase, auth guard, roteador por abas,
   camada de dados App.data e stubs de renderização.
   As frentes (c) e (d) implementam os render* e registram telas
   via App.registerScreen — ver README.md.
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
    profileChecked: false,
    seed: null,
    seedLoaded: false,
    currentScreen: 'home',
    // Assinatura em MODO PROTÓTIPO: sem cobrança real.
    // Mercado Pago TEST ainda pendente — nunca inventar checkout aqui.
    subscription: { status: 'prototype', plan: null, note: 'Assinatura real ainda não ligada (Mercado Pago TEST pendente).' }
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

    // Seed estático (conteúdo inicial / fallback offline).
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
          console.warn('[SPP] loadSeed falhou (segue sem seed):', err.message);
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

  // Verifica profiles.is_admin do usuário logado, com o padrão do login:
  // cliente novo + Authorization explícito. Timeout de 15s como no login.
  function checkProfile(session) {
    var timeoutMs = 15000;
    var query = authedClient(session.access_token)
      .from('profiles')
      .select('is_admin')
      .eq('id', session.user.id)
      .single();
    var timeout = new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error('timeout ao verificar o perfil')); }, timeoutMs);
    });
    return Promise.race([query, timeout])
      .then(function (result) {
        state.profileChecked = true;
        if (result.error) {
          console.warn('[SPP] profiles.is_admin indisponível:', result.error.message);
          state.isAdmin = false;
          return false;
        }
        state.isAdmin = !!(result.data && result.data.is_admin);
        return state.isAdmin;
      })
      .catch(function (err) {
        console.warn('[SPP] checkProfile falhou:', err.message);
        state.profileChecked = true;
        state.isAdmin = false;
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
      goLogin();
    });
  };

  /* ---------- 7. Roteador por abas (#/) ---------- */
  var SCREENS = ['home', 'jogos', 'setoristas', 'mais'];
  var renderers = {};

  // Frentes (c)/(d): registrem a função de render de cada tela aqui.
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
    var fn = renderers[name];
    if (fn) {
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
    }
    window.scrollTo({ top: 0 });
  };

  function routeFromHash() {
    var hash = (window.location.hash || '#/').replace(/^#\/?/, '');
    var name = hash.split('/')[0] || 'home';
    App.showScreen(name);
  }

  /* ---------- 8. Stubs de renderização ----------
     Estado "carregando" honesto. As frentes (c)/(d) substituem cada
     stub por App.registerScreen(nome, fn) — NÃO editar aqui, registrar
     por cima em app-home.js / app-jogos.js / etc. ou no próprio app.js
     da frente correspondente. */
  App.renderHome = function (el) {
    setLoading('home', 'Carregando notícias…');
    return App.data.loadSeed().then(function () {
      // Placeholder até a frente (c) implementar o feed de notícias.
      el.innerHTML =
        '<h2>Início</h2>' +
        '<div class="empty-state"><b>Notícias chegando</b>' +
        'O feed de notícias ainda está sendo ligado nesta tela.</div>';
    });
  };
  App.renderJogos = function (el) {
    setLoading('jogos', 'Carregando jogos…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Jogos</h2>' +
        '<div class="empty-state"><b>Jogos chegando</b>' +
        'Próximos jogos, resultados e tabela ainda estão sendo ligados nesta tela.</div>';
    });
  };
  App.renderSetoristas = function (el) {
    setLoading('setoristas', 'Carregando setoristas…');
    return App.data.loadSeed().then(function () {
      el.innerHTML =
        '<h2>Setoristas</h2>' +
        '<div class="empty-state"><b>Setoristas chegando</b>' +
        'As galerias de YouTube e X ainda estão sendo ligadas nesta tela.</div>';
    });
  };
  App.renderMais = function (el) {
    setLoading('mais', 'Carregando…');
    return App.data.loadSeed().then(function () {
      var sub = state.subscription;
      el.innerHTML =
        '<h2>Mais</h2>' +
        '<div class="card"><h3>Assinatura</h3>' +
        '<p>Mensal: <strong>R$ 9,90</strong> · Anual: <strong>R$ 87</strong> à vista.</p>' +
        '<p class="muted small">Status: ' + sub.status + ' — ' + sub.note + '</p></div>' +
        '<div class="card"><h3>Sua conta</h3>' +
        '<p class="small">' + (state.user ? state.user.email : '') + '</p>' +
        '<p class="small">Admin: ' + (state.isAdmin ? 'sim' : 'não') + '</p></div>' +
        '<div class="empty-state"><b>Mais opções chegando</b>' +
        'Escalação, mural e outras seções ainda estão sendo ligadas.</div>';
    });
  };

  // Registra os stubs como padrão; frentes (c)/(d) sobrescrevem.
  App.registerScreen('home', App.renderHome);
  App.registerScreen('jogos', App.renderJogos);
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

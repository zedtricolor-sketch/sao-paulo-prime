/* ============================================================
   São Paulo Prime — screens-reader.js (2026-12-12)
   Leitor interno de notícias.

   Objetivo (pedido do Zed): tocar numa notícia NÃO tira o
   torcedor do app. O leitor é um overlay sobre a área de
   conteúdo; a bottom-nav continua visível e funcional
   (tocar numa aba fecha o leitor e navega).

   Dois modos, decididos pelo domínio da fonte:
   1) Iframe — só para domínios que permitem embutir
      (saopaulofc.net, nacaotricolor.com, ig.com.br e
      desconhecidos). Timeout de ~7s e detecção de bloqueio
      tardio caem para o modo resumo automaticamente.
   2) Resumo interno — para domínios que BLOQUEIAM iframe
      (validados por cabeçalho em 2026-12-12: X-Frame-Options
      / CSP frame-ancestors / intersticial): foto grande,
      manchete, NOSSO resumo completo, fonte/data e botão
      grande "Ler na fonte ↗" (nova aba). Nunca copiamos o
      texto integral da matéria.

   Interceptação: clique (capture) em links externos dentro
   dos cards de notícia (.news-hero/.news-row da Home e da aba
   Notícias, .news-card das seções Cotia/Feminino/Política).
   Tocar no corpo do card também abre. Ctrl/Cmd/clique do meio
   continuam abrindo em nova aba, como o navegador manda.

   Voltar: botão, Escape e gesto/botão voltar do aparelho
   (pushState com a MESMA URL — o router por hash não é
   afetado; o popstate só fecha o leitor). A tela de origem
   nunca é desmontada, então a rolagem da lista se preserva.
   ============================================================ */
(function () {
  'use strict';

  /* Domínios que bloqueiam iframe (2026-12-12). Nesses, nem
     tentamos embutir: vai direto para a tela de resumo. */
  var BLOCKED_HOST = [
    /(^|\.)globo\.com$/,          /* ge, g1, globoesporte… */
    /(^|\.)uol\.com\.br$/,        /* UOL / Placar UOL */
    /(^|\.)espn\.com(\.br)?$/,    /* ESPN (CSP frame-ancestors) */
    /(^|\.)lance\.com\.br$/,      /* LANCE! */
    /(^|\.)estadao\.com\.br$/,    /* Estadão */
    /(^|\.)gazetaesportiva\.com$/,/* Gazeta Esportiva */
    /(^|\.)spfc\.net$/,           /* SPFC.Net (X-Frame-Options) */
    /^news\.google\.com$/,        /* intersticial do Google News */
    /(^|\.)sbt\.com\.br$/         /* SBT */
  ];

  var CARD_SELECTOR = '.news-hero, .news-row, .news-card';
  var FRAME_TIMEOUT_MS = 7000;

  var reader = null;      /* elemento raiz do overlay */
  var els = {};           /* referências internas */
  var isOpen = false;
  var pushedState = false;/* fizemos pushState ao abrir? */
  var pendingNav = null;  /* aba tocada com o leitor aberto */
  var lastTrigger = null; /* elemento que abriu (retorno de foco) */
  var current = null;     /* item atual {headline,url,source,…} */
  var frameTimer = null;
  var savedScrollY = 0; /* rolagem da lista ao abrir */
  var toastTimer = null;

  function hostOf(url) {
    try { return new URL(url, window.location.href).hostname.toLowerCase(); }
    catch (e) { return ''; }
  }

  function isBlocked(url) {
    var host = hostOf(url);
    if (!host) return true;
    for (var i = 0; i < BLOCKED_HOST.length; i++) {
      if (BLOCKED_HOST[i].test(host)) return true;
    }
    return false;
  }

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    try {
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit', month: 'short', year: 'numeric'
      }) + ' · ' + d.toLocaleTimeString('pt-BR', {
        hour: '2-digit', minute: '2-digit'
      });
    } catch (e) { return ''; }
  }

  /* ---------- extração do card + enriquecimento pelo seed ---------- */

  function seedItemFor(url) {
    try {
      var seed = window.App && App.data && App.data.getSeed
        ? App.data.getSeed() : null;
      if (!seed) return null;
      var pools = [];
      if (Array.isArray(seed.news)) pools.push(seed.news);
      if (seed.home && Array.isArray(seed.home.topNews)) {
        pools.push(seed.home.topNews);
      }
      if (seed.sections) {
        ['cotia', 'feminino', 'politica'].forEach(function (k) {
          var sec = seed.sections[k];
          if (sec && Array.isArray(sec.items)) pools.push(sec.items);
        });
      }
      for (var p = 0; p < pools.length; p++) {
        for (var i = 0; i < pools[p].length; i++) {
          var it = pools[p][i];
          if (it && (it.sourceUrl === url || it.source_url === url)) return it;
        }
      }
    } catch (e) { /* seed é só enriquecimento; o card basta */ }
    return null;
  }

  function extractFromCard(card, link) {
    var url = link ? link.href : '';
    var headlineEl = card.querySelector('h3');
    var summaryEl = card.querySelector('.news-summary') ||
      card.querySelector('p:not(.news-meta)');
    var imgEl = card.querySelector('img');
    var metaEl = card.querySelector('.news-meta-text') ||
      card.querySelector('.news-meta');

    var source = '';
    var dateText = '';
    if (metaEl) {
      var metaText = metaEl.textContent.replace(/\s+/g, ' ').trim();
      /* "Fonte: X · há 2 h · Ler a matéria ↗" / "X · 11 de dez · Ler na fonte ↗" */
      metaText = metaText.replace(/·?\s*Ler (a matéria|na fonte)\s*↗?\s*$/i, '').trim();
      var parts = metaText.split('·').map(function (s) { return s.trim(); })
        .filter(Boolean);
      if (parts.length) {
        source = parts[0].replace(/^Fonte:\s*/i, '');
        dateText = parts.slice(1).join(' · ');
      }
    }

    var item = {
      url: url,
      headline: headlineEl ? headlineEl.textContent.replace(/\s+/g, ' ').trim() : '',
      summary: summaryEl ? summaryEl.textContent.replace(/\s+/g, ' ').trim() : '',
      imageUrl: imgEl ? (imgEl.currentSrc || imgEl.src || '') : '',
      source: source,
      dateText: dateText,
      publishedAt: '',
      imageCredit: (function () {
        var c = card.querySelector('.spp-illus-credit');
        return c ? c.textContent.replace(/\s+/g, ' ').trim() : '';
      })()
    };

    /* O seed tem o resumo COMPLETO (o card pode truncar com
       line-clamp), a data exata e o crédito da foto. */
    var seedItem = seedItemFor(url);
    if (seedItem) {
      item.headline = seedItem.headline || seedItem.title || item.headline;
      item.summary = seedItem.summary || item.summary;
      item.source = seedItem.sourceName || seedItem.source_name || item.source;
      item.publishedAt = seedItem.publishedAt || seedItem.published_at || '';
      item.imageUrl = seedItem.imageUrl || seedItem.image_url || item.imageUrl;
      item.imageCredit = String(seedItem.imageCredit || seedItem.image_credit || '')
        .replace(/São Paulo Prime/g, 'FanHub - São Paulo FC') ||
        ((seedItem.imageKind || seedItem.image_kind) === 'illustration'
          ? 'Ilustração: FanHub - São Paulo FC' : '');
    }
    if (!item.source) item.source = hostOf(url).replace(/^www\./, '') || 'Fonte';
    return item;
  }

  /* ---------- construção do overlay (uma vez) ---------- */

  function buildReader() {
    if (reader) return reader;
    reader = document.createElement('div');
    reader.id = 'spp-reader';
    reader.className = 'spp-reader';
    reader.setAttribute('role', 'dialog');
    reader.setAttribute('aria-modal', 'false');
    reader.setAttribute('aria-label', 'Leitor de notícia');
    reader.hidden = true;
    reader.innerHTML =
      '<div class="spp-reader-bar">' +
        '<button type="button" class="spp-reader-back" data-reader-back ' +
          'aria-label="Voltar para a lista de notícias">' +
          '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" ' +
            'fill="none" stroke="currentColor" stroke-width="2.4" ' +
            'stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M15 5l-7 7 7 7"/></svg>Voltar</button>' +
        '<div class="spp-reader-source"><strong data-reader-source></strong>' +
          '<small data-reader-domain></small></div>' +
        '<button type="button" class="spp-reader-share" data-reader-share ' +
          'aria-label="Compartilhar notícia">' +
          '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" ' +
            'fill="none" stroke="currentColor" stroke-width="2" ' +
            'stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/>' +
            '<path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button>' +
      '</div>' +
      '<div class="spp-reader-body">' +
        '<div class="spp-reader-frame-wrap" data-reader-frame-wrap hidden>' +
          '<div class="spp-reader-loading" data-reader-loading>' +
            '<span class="spp-reader-spinner" aria-hidden="true"></span>' +
            '<span data-reader-loading-text>Carregando matéria…</span></div>' +
          '<a class="spp-reader-fallback-link" data-reader-fallback ' +
            'target="_blank" rel="noopener noreferrer">' +
            'Não carregou? Ler na fonte&nbsp;↗</a>' +
        '</div>' +
        '<article class="spp-reader-summary" data-reader-summary hidden>' +
          '<div class="spp-reader-summary-inner">' +
            '<figure class="spp-reader-photo" data-reader-photo hidden>' +
              '<img data-reader-img alt="" decoding="async"></figure>' +
            '<p class="spp-reader-credit" data-reader-credit hidden></p>' +
            '<p class="spp-reader-kicker" data-reader-kicker></p>' +
            '<h2 class="spp-reader-title" data-reader-title></h2>' +
            '<p class="spp-reader-meta" data-reader-meta></p>' +
            '<p class="spp-reader-text" data-reader-text></p>' +
            '<p class="spp-reader-note" data-reader-note></p>' +
            '<a class="spp-reader-cta" data-reader-cta target="_blank" ' +
              'rel="noopener noreferrer">Ler na fonte&nbsp;↗</a>' +
            '<p class="spp-reader-disclaimer">Resumo do FanHub - São Paulo FC ' +
              '(app de torcedores, não oficial). A matéria completa é da ' +
              'fonte indicada.</p>' +
          '</div>' +
        '</article>' +
      '</div>' +
      '<div class="spp-reader-toast" data-reader-toast role="status" ' +
        'aria-live="polite"></div>';

    els = {
      back: reader.querySelector('[data-reader-back]'),
      share: reader.querySelector('[data-reader-share]'),
      source: reader.querySelector('[data-reader-source]'),
      domain: reader.querySelector('[data-reader-domain]'),
      frameWrap: reader.querySelector('[data-reader-frame-wrap]'),
      loading: reader.querySelector('[data-reader-loading]'),
      loadingText: reader.querySelector('[data-reader-loading-text]'),
      fallback: reader.querySelector('[data-reader-fallback]'),
      summary: reader.querySelector('[data-reader-summary]'),
      photo: reader.querySelector('[data-reader-photo]'),
      img: reader.querySelector('[data-reader-img]'),
      credit: reader.querySelector('[data-reader-credit]'),
      kicker: reader.querySelector('[data-reader-kicker]'),
      title: reader.querySelector('[data-reader-title]'),
      meta: reader.querySelector('[data-reader-meta]'),
      text: reader.querySelector('[data-reader-text]'),
      note: reader.querySelector('[data-reader-note]'),
      cta: reader.querySelector('[data-reader-cta]'),
      toast: reader.querySelector('[data-reader-toast]')
    };

    els.back.addEventListener('click', function () { requestClose(); });
    els.share.addEventListener('click', shareCurrent);
    els.img.addEventListener('error', function () {
      els.photo.hidden = true;
      els.credit.hidden = true;
    });

    var app = document.getElementById('app');
    (app || document.body).appendChild(reader);
    return reader;
  }

  /* Alinha o overlay à coluna do app (480/960/1240 conforme o
     breakpoint) e termina logo acima da bottom-nav flutuante,
     que permanece visível e tocável. */
  function measure() {
    if (!reader || reader.hidden) return;
    var app = document.getElementById('app');
    var nav = document.querySelector('.bottom-nav');
    if (app) {
      var r = app.getBoundingClientRect();
      reader.style.left = r.left + 'px';
      reader.style.width = r.width + 'px';
      reader.style.transform = 'none';
    }
    if (nav) {
      var nr = nav.getBoundingClientRect();
      var bottom = Math.max(0, window.innerHeight - nr.top + 8);
      reader.style.bottom = bottom + 'px';
    }
  }

  /* ---------- modos de exibição ---------- */

  function showSummary(item, reason) {
    clearTimeout(frameTimer);
    removeFrame();
    els.frameWrap.hidden = true;
    els.summary.hidden = false;
    els.summary.scrollTop = 0;

    if (item.imageUrl) {
      els.img.src = item.imageUrl;
      els.img.alt = item.headline || '';
      els.photo.hidden = false;
    } else {
      els.photo.hidden = true;
    }
    if (item.imageCredit) {
      els.credit.textContent = item.imageCredit;
      els.credit.hidden = false;
    } else {
      els.credit.hidden = true;
    }
    els.kicker.textContent = item.source || '';
    els.title.textContent = item.headline || 'Notícia';
    var date = fmtDate(item.publishedAt) || item.dateText || '';
    els.meta.textContent = 'Fonte: ' + (item.source || 'não informada') +
      (date ? ' · ' + date : '');
    if (item.summary) {
      els.text.textContent = item.summary;
      els.text.hidden = false;
    } else {
      els.text.hidden = true;
    }
    els.note.textContent = reason === 'timeout'
      ? 'A matéria não carregou aqui dentro. Você pode ler o resumo ' +
        'acima ou abrir a matéria completa direto na fonte.'
      : 'A ' + (item.source || 'fonte') + ' não permite abrir a matéria ' +
        'dentro de outros apps. Leia o resumo acima ou abra a matéria ' +
        'completa direto na fonte.';
    els.cta.href = item.url;
    els.cta.setAttribute('aria-label',
      'Ler a matéria completa em ' + (item.source || 'outro site') +
      ' (abre em nova aba)');
  }

  function removeFrame() {
    var old = els.frameWrap.querySelector('iframe');
    if (old) old.remove();
  }

  function showFrame(item) {
    els.summary.hidden = true;
    els.frameWrap.hidden = false;
    els.loading.hidden = false;
    els.loadingText.textContent =
      'Carregando matéria de ' + (item.source || 'fonte externa') + '…';
    els.fallback.href = item.url;
    removeFrame();

    var iframe = document.createElement('iframe');
    iframe.className = 'spp-reader-frame';
    iframe.title = item.headline || 'Matéria completa';
    iframe.setAttribute('sandbox',
      'allow-scripts allow-same-origin allow-popups allow-forms');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    iframe.setAttribute('loading', 'eager');

    var settled = false;
    function failToSummary() {
      if (settled || !isOpen || current !== item) return;
      settled = true;
      showSummary(item, 'timeout');
    }
    iframe.addEventListener('load', function () {
      if (settled || !isOpen || current !== item) return;
      /* Alguns bloqueios tardios deixam um documento about:blank
         acessível — esses caem para o resumo. Limite honesto:
         no Chrome atual, um frame recusado por X-Frame-Options/
         CSP é indistinguível de um carregado (ambos lançam
         SecurityError); por isso os domínios conhecidos são
         barrados ANTES, na lista BLOCKED_HOST, e o link
         permanente "Não carregou? Ler na fonte" cobre o resto. */
      var blockedLate = false;
      try {
        var href = iframe.contentWindow.location.href;
        if (!href || href === 'about:blank') blockedLate = true;
      } catch (e) {
        blockedLate = false; /* cross-origin de verdade: carregou */
      }
      if (blockedLate) { failToSummary(); return; }
      settled = true;
      clearTimeout(frameTimer);
      els.loading.hidden = true;
    });
    iframe.addEventListener('error', failToSummary);

    clearTimeout(frameTimer);
    frameTimer = setTimeout(failToSummary, FRAME_TIMEOUT_MS);

    iframe.src = item.url;
    els.frameWrap.insertBefore(iframe, els.fallback);
  }

  /* ---------- abrir / fechar ---------- */

  function openReader(item, trigger) {
    buildReader();
    current = item;
    lastTrigger = trigger || document.activeElement;
    isOpen = true;

    els.source.textContent = item.source || 'Notícia';
    els.domain.textContent = hostOf(item.url).replace(/^www\./, '');
    reader.setAttribute('aria-label',
      'Leitor de notícia: ' + (item.headline || item.source || ''));

    savedScrollY = window.scrollY || 0;
    reader.hidden = false;
    document.documentElement.classList.add('spp-reader-open');
    measure();

    if (isBlocked(item.url)) showSummary(item, 'blocked');
    else showFrame(item);

    /* Entrada de histórico com a MESMA URL: o botão/gesto voltar
       fecha o leitor (popstate) sem tocar no router por hash. */
    try {
      window.history.pushState({ sppReader: true }, '', window.location.href);
      pushedState = true;
    } catch (e) {
      pushedState = false;
    }

    els.back.focus({ preventScroll: true });
  }

  function closeInternal() {
    if (!isOpen) return;
    isOpen = false;
    current = null;
    clearTimeout(frameTimer);
    removeFrame();
    reader.hidden = true;
    document.documentElement.classList.remove('spp-reader-open');
    /* A lista volta exatamente onde estava. */
    if (Math.abs((window.scrollY || 0) - savedScrollY) > 1) {
      window.scrollTo({ top: savedScrollY, behavior: 'auto' });
    }
    if (lastTrigger && document.contains(lastTrigger) &&
        typeof lastTrigger.focus === 'function') {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  }

  function requestClose() {
    if (!isOpen) return;
    if (pushedState) {
      /* O popstate fecha de fato (e consome a entrada). */
      window.history.back();
    } else {
      closeInternal();
      afterCloseNav();
    }
  }

  function afterCloseNav() {
    if (!pendingNav) return;
    var hash = pendingNav;
    pendingNav = null;
    if (hash === window.location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      window.location.hash = hash;
    }
  }

  window.addEventListener('popstate', function () {
    if (!isOpen) return; /* voltar comum do app: não é com o leitor */
    pushedState = false;
    closeInternal();
    afterCloseNav();
  });

  /* ---------- compartilhar ---------- */

  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove('show');
    }, 2600);
  }

  function shareCurrent() {
    if (!current) return;
    var data = { title: current.headline || 'FanHub - São Paulo FC', url: current.url };
    if (navigator.share) {
      navigator.share(data).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyLink();
      });
    } else {
      copyLink();
    }
  }

  function copyLink() {
    if (!current) return;
    var url = current.url;
    function done() { toast('Link copiado'); }
    function fail() { toast('Não foi possível copiar o link'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fail);
      return;
    }
    try {
      var ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      if (ok) done(); else fail();
    } catch (e) { fail(); }
  }

  /* ---------- interceptação global ---------- */

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    var target = e.target;
    if (!target || !target.closest) return;

    /* Com o leitor aberto, tocar numa aba fecha e navega. */
    if (isOpen) {
      var nav = target.closest('.bottom-nav a');
      if (nav) {
        e.preventDefault();
        e.stopPropagation();
        pendingNav = nav.getAttribute('href') || '#/';
        requestClose();
        return;
      }
      if (reader && reader.contains(target)) return; /* dentro do leitor */
      return; /* overlay cobre o resto */
    }

    /* Respeita o navegador: nova aba/janela continua valendo. */
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }

    var card = target.closest(CARD_SELECTOR);
    if (!card) return;
    /* Botões e outros controles dentro do card não abrem o leitor. */
    var interactive = target.closest('button, input, select, textarea, [data-action]');
    if (interactive && card.contains(interactive)) return;

    var link = target.closest('a[href]');
    if (!link || !card.contains(link)) {
      /* Toque no corpo do card: usa o link da matéria do card. */
      link = card.querySelector('a[href^="http"]');
    }
    if (!link) return;
    var url = link.href || '';
    if (!/^https?:\/\//i.test(url)) return;
    if (hostOf(url) === window.location.hostname) return; /* interno */

    e.preventDefault();
    e.stopPropagation();
    openReader(extractFromCard(card, link), link);
  }, true); /* capture: antes dos handlers das telas */

  document.addEventListener('keydown', function (e) {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      requestClose();
      return;
    }
    if (e.key === 'Tab' && reader) {
      /* Ciclo de foco: leitor + bottom-nav (que segue acessível).
         Nada de foco perdido atrás do overlay. */
      var focusables = Array.prototype.slice.call(
        reader.querySelectorAll('button, a[href], iframe'));
      var navItems = Array.prototype.slice.call(
        document.querySelectorAll('.bottom-nav a'));
      var all = focusables.concat(navItems).filter(function (el) {
        return !el.hidden && el.offsetParent !== null;
      });
      if (!all.length) return;
      var idx = all.indexOf(document.activeElement);
      if (e.shiftKey && idx <= 0) {
        e.preventDefault();
        all[all.length - 1].focus();
      } else if (!e.shiftKey && idx === all.length - 1) {
        e.preventDefault();
        all[0].focus();
      } else if (idx === -1) {
        e.preventDefault();
        els.back.focus();
      }
    }
  });

  window.addEventListener('resize', measure);
  window.addEventListener('orientationchange', function () {
    setTimeout(measure, 60);
  });

  /* API mínima (testes/depuração e uso futuro das telas). */
  window.SppReader = {
    open: function (item) { openReader(item, null); },
    close: requestClose,
    isOpen: function () { return isOpen; },
    isBlocked: isBlocked
  };
})();

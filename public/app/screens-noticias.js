/* ============================================================
   São Paulo Prime — screens-noticias.js (frente b, rodada 2)
   Aba Notícias: lista completa (fixadas primeiro, mais recentes
   primeiro), filtro por categoria, renderização em lotes com
   IntersectionObserver — tudo a partir de data/seed.json.
   NENHUM dado inventado: só o que está no seed.
   Cards seguem B-04: caixa de mídia nunca colapsa — sem foto,
   fallback em gradiente determinístico (djb2 do título) + "SPFC";
   imagem quebrada some via onerror e o fallback aparece.
   Camada visual do Zed: reveal ao rolar, lift 3D, vidro líquido
   nos chips, curtida local (localStorage, sem backend).
   Registra por cima do stub App.renderNoticias (app.js) via
   App.registerScreen — este arquivo deve ser carregado DEPOIS
   de app.js.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- utilidades ---------- */

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pick(obj, camel, snake) {
    if (!obj) return null;
    if (obj[camel] != null && obj[camel] !== '') return obj[camel];
    if (snake && obj[snake] != null && obj[snake] !== '') return obj[snake];
    return null;
  }

  function isUsableImg(value) {
    return typeof value === 'string' && value !== '' &&
      (/^https?:\/\//i.test(value) || value.charAt(0) === '/') &&
      value.indexOf('googleusercontent.com') === -1 &&
      value.indexOf('gstatic.com') === -1;
  }

  function fmtUpdated(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var date = d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'short', year: 'numeric'
    });
    var time = d.toLocaleTimeString('pt-BR', {
      timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit'
    });
    return 'Conteúdo atualizado ' + date + ', ' + time;
  }

  function relTime(iso) {
    if (!iso) return '';
    var t = new Date(iso).getTime();
    if (isNaN(t)) return '';
    var diff = Date.now() - t;
    if (diff < 0) diff = 0;
    var min = Math.floor(diff / 60000);
    if (min < 1) return 'agora mesmo';
    if (min < 60) return 'há ' + min + 'min';
    var h = Math.floor(min / 60);
    if (h < 24) return 'há ' + h + 'h';
    var d = Math.floor(h / 24);
    if (d < 7) return 'há ' + d + 'd';
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  }

  function reduceMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ---------- fallback em gradiente (B-04) ---------- */

  var FB_GRADIENTS = [
    'linear-gradient(135deg,#7a0d08,#e63329 55%,#1a1a1c)',
    'linear-gradient(135deg,#1a1a1c,#3d0a08 60%,#7a0d08)',
    'linear-gradient(135deg,#8f1d1d,#141416 65%,#e63329)',
    'linear-gradient(135deg,#b91c1c,#450a0a 55%,#1a1a1c)'
  ];

  function djb2(str) {
    var hash = 5381;
    for (var i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
    }
    return Math.abs(hash);
  }

  function gradientFor(title) {
    return FB_GRADIENTS[djb2(String(title || 'SPFC')) % FB_GRADIENTS.length];
  }

  /* ---------- curtidas locais (sem backend) ---------- */

  var LIKE_KEY = 'spp-likes-v1';

  function loadLikes() {
    try {
      var raw = window.localStorage.getItem(LIKE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function saveLikes(map) {
    try { window.localStorage.setItem(LIKE_KEY, JSON.stringify(map)); } catch (e) { /* sem armazenamento: segue sem persistir */ }
  }

  function likeKey(item) {
    return 'news-' + (item.id != null ? item.id : djb2(pick(item, 'headline', 'title') || ''));
  }

  /* ---------- cards de notícia (B-04) ---------- */

  var CATEGORY_CHIPS = {
    oficial: { label: 'Oficial', cls: '' },
    interno: { label: 'Interno', cls: 'chip-gold' },
    setorista: { label: 'Setorista', cls: 'chip-dark' },
    midia: { label: 'Mídia', cls: 'chip-grey' }
  };

  var FILTER_LABELS = {
    todas: 'Todas',
    oficial: 'Oficial',
    interno: 'Interno',
    setorista: 'Setorista',
    midia: 'Mídia'
  };

  // Categoria (e selo Fixada) UMA vez, discreta, na área de texto
  // do card — nunca sobre a foto.
  function chipHtml(item) {
    var cat = (pick(item, 'category', 'category') || '').toLowerCase();
    var chip = CATEGORY_CHIPS[cat];
    var out = '';
    if (chip) {
      out += '<span class="chip ' + chip.cls + '">' + esc(chip.label) + '</span>';
    }
    if (item.pinned) {
      out += '<span class="pinned-badge">Fixada</span>';
    }
    return out ? '<div class="news-cat-row">' + out + '</div>' : '';
  }

  function likeBtnHtml(item) {
    var key = likeKey(item);
    var liked = !!loadLikes()[key];
    return '<button type="button" class="like-btn pressable' + (liked ? ' liked' : '') + '" data-like="' + esc(key) + '"' +
      ' aria-pressed="' + (liked ? 'true' : 'false') + '" aria-label="Curtir esta notícia">' +
      '<span class="like-heart" aria-hidden="true">♥</span></button>';
  }

  function newsMediaHtml(item, kind) {
    var title = pick(item, 'headline', 'title') || 'Sem título';
    var img = pick(item, 'imageUrl', 'image_url');
    var fb = gradientFor(title);
    if (kind === 'hero') {
      var imgTag = '';
      if (isUsableImg(img)) {
        imgTag = '<img src="' + esc(img) + '" alt="" loading="eager" decoding="async" width="800" height="450"' +
          ' onerror="this.remove();this.parentNode.classList.add(\'show-fallback\')">';
      }
      return '<div class="news-media' + (imgTag ? '' : ' show-fallback') + '" style="--fb:' + fb + '">' +
        imgTag + '<span class="news-fallback" aria-hidden="true">SPFC</span></div>';
    }
    var thumbTag = '';
    if (isUsableImg(img)) {
      thumbTag = '<img src="' + esc(img) + '" alt="" loading="lazy" decoding="async" width="192" height="144"' +
        ' onerror="this.remove();this.parentNode.classList.add(\'show-fallback\')">';
    }
    return '<div class="news-thumb' + (thumbTag ? '' : ' show-fallback') + '" style="--fb:' + fb + '">' +
      thumbTag + '<span class="news-fallback" aria-hidden="true">SPFC</span></div>';
  }

  function newsMetaHtml(item) {
    var source = pick(item, 'sourceName', 'source_name') || 'Fonte não informada';
    var published = pick(item, 'publishedAt', 'published_at');
    var url = pick(item, 'sourceUrl', 'source_url');
    var meta = 'Fonte: ' + esc(source);
    if (published) meta += ' · ' + esc(relTime(published));
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      meta += ' · <a class="news-read-link" href="' + esc(url) + '" target="_blank" rel="noopener">Ler a matéria&nbsp;↗</a>';
    }
    return '<p class="news-meta"><span class="news-meta-text">' + meta + '</span>' +
      likeBtnHtml(item) + '</p>';
  }

  function newsCardHtml(item, featured) {
    var headline = pick(item, 'headline', 'title') || 'Sem título';
    var summary = pick(item, 'summary', 'summary') || '';
    var url = pick(item, 'sourceUrl', 'source_url');
    var titleHtml = (typeof url === 'string' && /^https?:\/\//i.test(url))
      ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(headline) + '</a>'
      : esc(headline);
    if (featured) {
      return '<article class="news-hero reveal pressable">' + newsMediaHtml(item, 'hero') +
        chipHtml(item) +
        '<h3 class="clamp-3">' + titleHtml + '</h3>' +
        (summary ? '<p class="news-summary">' + esc(summary) + '</p>' : '') +
        newsMetaHtml(item) + '</article>';
    }
    return '<article class="news-row reveal pressable">' +
      '<div class="news-row-text">' + chipHtml(item) +
      '<h3 class="clamp-2">' + titleHtml + '</h3>' +
      (summary ? '<p class="news-summary">' + esc(summary) + '</p>' : '') +
      newsMetaHtml(item) + '</div>' +
      newsMediaHtml(item, 'thumb') + '</article>';
  }

  function sortNews(news) {
    return news.slice().sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      var ta = new Date(a.publishedAt || 0).getTime();
      var tb = new Date(b.publishedAt || 0).getTime();
      return tb - ta;
    });
  }

  function skeletonHtml() {
    var rows = '';
    for (var i = 0; i < 3; i++) {
      rows += '<div class="news-row sk sk-row" aria-hidden="true">' +
        '<div><div class="sk-line"></div><div class="sk-line short"></div></div>' +
        '<div class="sk-thumb"></div></div>';
    }
    return '<div class="news-feed" aria-hidden="true">' +
      '<div class="news-hero sk sk-hero"><div class="sk-media"></div>' +
      '<div class="sk-line"></div><div class="sk-line short"></div><div class="sk-line meta"></div></div>' +
      rows + '</div>';
  }

  /* ---------- reveal ao rolar + curtidas ---------- */

  var revealObserver = null;

  function setupReveal(root) {
    if (reduceMotion()) {
      root.querySelectorAll('.reveal').forEach(function (n) { n.classList.add('in'); });
      return;
    }
    if (!('IntersectionObserver' in window)) {
      root.querySelectorAll('.reveal').forEach(function (n) { n.classList.add('in'); });
      return;
    }
    if (revealObserver) revealObserver.disconnect();
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry, idx) {
        if (!entry.isIntersecting) return;
        var n = entry.target;
        n.style.transitionDelay = Math.min(idx * 50, 200) + 'ms';
        n.classList.add('in');
        revealObserver.unobserve(n);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    root.querySelectorAll('.reveal').forEach(function (n) { revealObserver.observe(n); });
  }

  // Explosão de coração: anel + partículas (só transform/opacity).
  function burst(btn) {
    if (reduceMotion()) return;
    var old = btn.querySelector('.burst');
    if (old) old.remove();
    var burstEl = document.createElement('span');
    burstEl.className = 'burst';
    burstEl.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 6; i++) {
      var p = document.createElement('i');
      p.style.setProperty('--a', (i * 60) + 'deg');
      burstEl.appendChild(p);
    }
    btn.appendChild(burstEl);
    burstEl.addEventListener('animationend', function () { burstEl.remove(); });
  }

  function setupLikes(root) {
    root.querySelectorAll('[data-like]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var key = btn.getAttribute('data-like');
        var likes = loadLikes();
        var liked = !likes[key];
        if (liked) { likes[key] = true; } else { delete likes[key]; }
        saveLikes(likes);
        btn.classList.toggle('liked', liked);
        btn.setAttribute('aria-pressed', liked ? 'true' : 'false');
        if (liked) burst(btn);
      });
    });
  }

  /* ---------- render ---------- */

  var BATCH = 8;
  var currentFilter = 'todas';
  var allNews = [];
  var shownCount = 0;
  var batchObserver = null;
  var listEl = null;

  function filteredNews() {
    if (currentFilter === 'todas') return allNews;
    return allNews.filter(function (n) {
      return (pick(n, 'category', 'category') || '').toLowerCase() === currentFilter;
    });
  }

  function renderBatch() {
    if (!listEl) return;
    var list = filteredNews();
    var next = list.slice(shownCount, shownCount + BATCH);
    var html = '';
    next.forEach(function (item, i) {
      html += newsCardHtml(item, shownCount === 0 && i === 0);
    });
    shownCount += next.length;
    var temp = document.createElement('div');
    temp.innerHTML = html;
    while (temp.firstChild) {
      listEl.appendChild(temp.firstChild);
    }
    setupReveal(listEl);
    setupLikes(listEl);
    var sentinel = listEl.parentNode ? listEl.parentNode.querySelector('.news-batch-sentinel') : null;
    var countEl = document.getElementById('noticias-count');
    if (countEl) {
      countEl.textContent = shownCount + ' de ' + list.length + ' notícias';
    }
    if (sentinel) {
      sentinel.style.display = shownCount < list.length ? '' : 'none';
    }
  }

  function setupBatchObserver(container) {
    if (batchObserver) batchObserver.disconnect();
    var sentinel = container.querySelector('.news-batch-sentinel');
    if (!sentinel) return;
    if (!('IntersectionObserver' in window) || reduceMotion()) {
      // Sem observador (ou movimento reduzido): renderiza tudo de uma vez.
      while (shownCount < filteredNews().length) renderBatch();
      return;
    }
    batchObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) renderBatch();
      });
    }, { rootMargin: '600px 0px' });
    batchObserver.observe(sentinel);
  }

  function renderList(container) {
    var list = filteredNews();
    shownCount = 0;
    listEl = container.querySelector('.noticias-list');
    if (!listEl) return;
    listEl.innerHTML = '';
    var countEl = container.querySelector('#noticias-count');
    if (countEl) countEl.textContent = list.length + ' notícias';
    if (!list.length) {
      listEl.innerHTML = '<div class="empty-state"><b>Nenhuma notícia nesta categoria</b>' +
        'Tente outro filtro ou volte depois.</div>';
      var sentinel = container.querySelector('.news-batch-sentinel');
      if (sentinel) sentinel.style.display = 'none';
      return;
    }
    renderBatch();
    setupBatchObserver(container);
  }

  async function renderNoticias(el) {
    if (!el) return;
    el.innerHTML = skeletonHtml();
    var seed;
    try {
      seed = await App.data.loadSeed();
    } catch (err) {
      el.innerHTML = '<h2 class="screen-title">Notícias</h2>' +
        '<div class="empty-state"><b>Não foi possível carregar</b>' +
        'Verifique a conexão e tente novamente.</div>';
      return;
    }
    allNews = sortNews((seed && Array.isArray(seed.news)) ? seed.news : []);
    var updatedIso = seed.generated_at || null;
    var updatedLine = updatedIso
      ? '<p class="spp-updated">' + esc(fmtUpdated(updatedIso)) + '</p>'
      : '';

    // Chips só para as categorias que existem nos dados.
    var cats = [];
    allNews.forEach(function (n) {
      var c = (pick(n, 'category', 'category') || '').toLowerCase();
      if (c && FILTER_LABELS[c] && cats.indexOf(c) === -1) cats.push(c);
    });
    var chipsHtml = '<button type="button" class="f-chip pressable' + (currentFilter === 'todas' ? ' active' : '') + '" data-filter="todas">Todas</button>';
    cats.forEach(function (c) {
      chipsHtml += '<button type="button" class="f-chip pressable' + (currentFilter === c ? ' active' : '') + '" data-filter="' + esc(c) + '">' + esc(FILTER_LABELS[c]) + '</button>';
    });

    el.innerHTML =
      '<h2 class="screen-title">Notícias</h2>' + updatedLine +
      '<div class="filter-chips" role="group" aria-label="Filtrar por categoria">' + chipsHtml + '</div>' +
      '<p class="noticias-count" id="noticias-count"></p>' +
      '<div class="noticias-list"></div>' +
      '<div class="news-batch-sentinel" aria-hidden="true"></div>';

    el.querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFilter = btn.getAttribute('data-filter');
        el.querySelectorAll('[data-filter]').forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        renderList(el);
        window.scrollTo({ top: 0 });
      });
    });

    renderList(el);
  }

  App.renderNoticias = renderNoticias;
  App.registerScreen('noticias', renderNoticias);
})();

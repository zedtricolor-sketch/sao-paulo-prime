/* ============================================================
   São Paulo Prime — screens-home.js (frente b, rodada 2)
   Tela Início: hero centro de jogo (B-03), último resultado +
   forma, faixa Santo Paulo, carrossel de vídeos dos setoristas
   e feed "Últimas do Tricolor" — tudo a partir de data/seed.json.
   NENHUM dado inventado: só o que está no seed.
   Cards de notícia seguem B-04: caixa de mídia nunca colapsa —
   sem foto, fallback em gradiente determinístico (djb2 do título)
   + "SPFC"; imagem quebrada some via onerror e o fallback aparece.
   Registra por cima do stub App.renderHome (app.js) via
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

  // "domingo, 10 de janeiro · 18:00" (BRT, sem ano — o ano está no contexto).
  function fmtDateTimeBRT(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var date = d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long'
    });
    var time = d.toLocaleTimeString('pt-BR', {
      timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit'
    });
    return date + ' · ' + time;
  }

  // "DOM 10 JAN · 18:00" (BRT).
  function fmtScoreDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var date = d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: 'short'
    }).replace(/\./g, '').toUpperCase();
    var time = d.toLocaleTimeString('pt-BR', {
      timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit'
    });
    return date + ' · ' + time;
  }

  // "qua, 2 de dez · 21:30" (BRT).
  function fmtResultDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var date = d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo', weekday: 'short', day: 'numeric', month: 'short'
    }).replace(/\./g, '');
    var time = d.toLocaleTimeString('pt-BR', {
      timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit'
    });
    return date + ' · ' + time;
  }

  // "Conteúdo atualizado 10 de dez. de 2026, 23:42" — sempre a partir
  // de seed.generated_at (a hora real da última atualização dos dados).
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

  // Tempo relativo: "há 6h", "há 25min", "há 2d".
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

  // 4 gradientes curados (família vermelho/preto/branco). djb2 do
  // título escolhe um — mesmo título ⇒ mesmo gradiente, sempre.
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

  function chipHtml(item, inline) {
    var cat = (pick(item, 'category', 'category') || '').toLowerCase();
    var chip = CATEGORY_CHIPS[cat];
    var out = '';
    if (chip) {
      out += '<span class="chip ' + chip.cls + (inline ? ' chip-inline' : '') + '">' + esc(chip.label) + '</span>';
    }
    if (item.pinned) {
      out += '<span class="pinned-badge">Fixada</span>';
    }
    return out;
  }

  function likeBtnHtml(item) {
    var key = likeKey(item);
    var liked = !!loadLikes()[key];
    return '<button type="button" class="like-btn pressable' + (liked ? ' liked' : '') + '" data-like="' + esc(key) + '"' +
      ' aria-pressed="' + (liked ? 'true' : 'false') + '" aria-label="Curtir esta notícia">' +
      '<span class="like-heart" aria-hidden="true">♥</span></button>';
  }

  // Caixa de mídia: a imagem cobre a caixa; sem imageUrl (ou se ela
  // quebrar — onerror remove o <img>), aparece o fallback em gradiente.
  function newsMediaHtml(item, kind) {
    var title = pick(item, 'headline', 'title') || 'Sem título';
    var img = pick(item, 'imageUrl', 'image_url');
    var fb = gradientFor(title);
    var chips = chipHtml(item, false);
    var chipRow = chips ? '<span class="news-chip-row">' + chips + '</span>' : '';
    var like = likeBtnHtml(item);
    if (kind === 'hero') {
      var imgTag = '';
      if (isUsableImg(img)) {
        imgTag = '<img src="' + esc(img) + '" alt="" loading="eager" decoding="async" width="800" height="450"' +
          ' onerror="this.remove();this.parentNode.classList.add(\'show-fallback\')">';
      }
      return '<div class="news-media' + (imgTag ? '' : ' show-fallback') + '" style="--fb:' + fb + '">' +
        imgTag + '<span class="news-fallback" aria-hidden="true">SPFC</span>' + chipRow + like + '</div>';
    }
    var thumbTag = '';
    if (isUsableImg(img)) {
      thumbTag = '<img src="' + esc(img) + '" alt="" loading="lazy" decoding="async" width="192" height="144"' +
        ' onerror="this.remove();this.parentNode.classList.add(\'show-fallback\')">';
    }
    return '<div class="news-thumb' + (thumbTag ? '' : ' show-fallback') + '" style="--fb:' + fb + '">' +
      thumbTag + '<span class="news-fallback" aria-hidden="true">SPFC</span>' + chipRow + like + '</div>';
  }

  function newsMetaHtml(item) {
    var source = pick(item, 'sourceName', 'source_name') || 'Fonte não informada';
    var published = pick(item, 'publishedAt', 'published_at');
    var url = pick(item, 'sourceUrl', 'source_url');
    var meta = 'Fonte: ' + esc(source);
    if (published) meta += ' · ' + esc(relTime(published));
    if (isUsableImg(url) || (typeof url === 'string' && /^https?:\/\//i.test(url))) {
      meta += ' · <a href="' + esc(url) + '" target="_blank" rel="noopener">Ler a matéria ↗</a>';
    }
    return '<p class="news-meta">' + meta + '</p>';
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
        '<h3 class="clamp-3">' + titleHtml + '</h3>' +
        (summary ? '<p class="news-summary">' + esc(summary) + '</p>' : '') +
        newsMetaHtml(item) + '</article>';
    }
    return '<article class="news-row reveal pressable">' +
      '<div class="news-row-text">' + chipHtml(item, true) +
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

  /* ---------- skeletons (B-04): 4 cards no primeiro paint ---------- */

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

  /* ---------- contagem regressiva (1s, B-03) ---------- */

  var countdownTimer = null;

  function stopCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    if (document.removeEventListener) {
      document.removeEventListener('visibilitychange', onVisibility);
    }
  }

  function onVisibility() {
    // A célula guarda o alvo em data-target; pausa fora da aba.
    var el = document.querySelector('[data-countdown]');
    if (!el) return;
    if (document.hidden) {
      if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
    } else if (!countdownTimer && el.getAttribute('data-target')) {
      startCountdown(el.getAttribute('data-target'), el);
    }
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function startCountdown(targetIso, el) {
    stopCountdown();
    var target = new Date(targetIso).getTime();
    el.setAttribute('data-target', targetIso);
    function tick() {
      var diff = target - Date.now();
      if (isNaN(target) || diff <= 0) {
        el.innerHTML = '<span class="cd-cell"><b>00</b><i>dias</i></span>' +
          '<span class="cd-cell"><b>00</b><i>horas</i></span>' +
          '<span class="cd-cell"><b>00</b><i>min</i></span>' +
          '<span class="cd-cell"><b>00</b><i>seg</i></span>';
        stopCountdown();
        return;
      }
      var days = Math.floor(diff / 86400000);
      var hours = Math.floor((diff % 86400000) / 3600000);
      var mins = Math.floor((diff % 3600000) / 60000);
      var secs = Math.floor((diff % 60000) / 1000);
      el.innerHTML = '<span class="cd-cell"><b>' + pad2(days) + '</b><i>dias</i></span>' +
        '<span class="cd-cell"><b>' + pad2(hours) + '</b><i>horas</i></span>' +
        '<span class="cd-cell"><b>' + pad2(mins) + '</b><i>min</i></span>' +
        '<span class="cd-cell"><b>' + pad2(secs) + '</b><i>seg</i></span>';
    }
    tick();
    countdownTimer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', onVisibility);
  }

  /* ---------- forma (V/E/D) a partir dos resultados ---------- */

  function spfcOutcome(match) {
    var hs = match.homeScore;
    var as = match.awayScore;
    if (hs == null || as == null) return null;
    var spfcHome = match.homeTeam === 'São Paulo';
    var spfcAway = match.awayTeam === 'São Paulo';
    if (!spfcHome && !spfcAway) return null;
    var gf = spfcHome ? hs : as;
    var ga = spfcHome ? as : hs;
    if (gf > ga) return 'V';
    if (gf < ga) return 'D';
    return 'E';
  }

  function formDotsHtml(results) {
    var dots = [];
    var list = (results || []).slice(0, 5);
    list.forEach(function (m) {
      var out = spfcOutcome(m);
      if (!out) return;
      var label = m.homeTeam + ' ' + m.homeScore + ' × ' + m.awayScore + ' ' + m.awayTeam;
      var cls = out === 'V' ? 'w' : (out === 'D' ? 'l' : 'd');
      var word = out === 'V' ? 'Vitória' : (out === 'D' ? 'Derrota' : 'Empate');
      dots.push('<span class="form-dot ' + cls + '" title="' + esc(word + ' · ' + label) + '" aria-label="' + esc(word + ' · ' + label) + '"></span>');
    });
    if (!dots.length) return '';
    return '<div class="form-row"><span>Últimos 5 jogos</span>' +
      '<span class="form-dots" role="img" aria-label="Forma nos últimos 5 jogos">' + dots.join('') + '</span></div>';
  }

  /* ---------- vídeos dos setoristas ---------- */

  function videosHtml(media) {
    var videos = (media && Array.isArray(media.videos)) ? media.videos : [];
    var seen = {};
    var list = [];
    videos.slice().sort(function (a, b) {
      return new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime();
    }).forEach(function (v) {
      if (!v || !v.videoId || seen[v.videoId]) return;
      seen[v.videoId] = true;
      list.push(v);
    });
    list = list.slice(0, 8);
    if (!list.length) return '';
    var cards = list.map(function (v) {
      var thumb = v.thumbUrl || ('https://i.ytimg.com/vi/' + v.videoId + '/hqdefault.jpg');
      return '<article class="video-card reveal pressable" data-video-id="' + esc(v.videoId) + '" data-video-title="' + esc(v.title || 'Vídeo') + '">' +
        '<div class="video-thumb"><img src="' + esc(thumb) + '" alt="" loading="lazy" decoding="async" width="480" height="270">' +
        '<span class="video-play" aria-hidden="true">▶</span></div>' +
        '<div class="video-card-body"><h3 class="video-card-title">' + esc(v.title || 'Vídeo') + '</h3>' +
        '<p class="video-card-meta">' + esc(v.channelName || '') + '</p></div></article>';
    }).join('');
    return '<div class="video-carousel-wrap" id="home-videos">' +
      '<div class="section-head"><h2>Vídeos dos setoristas</h2></div>' +
      '<div class="video-carousel" role="list">' + cards + '</div></div>';
  }

  /* ---------- reveal ao rolar + curtidas + parallax do hero ---------- */

  var revealObserver = null;
  var parallaxRaf = null;
  var parallaxTarget = null;

  function setupReveal(root) {
    if (reduceMotion() || !('IntersectionObserver' in window)) {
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
        n.addEventListener('transitionend', function () { n.style.transitionDelay = ''; }, { once: true });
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

  // Parallax sutil do hero: só transform, com rAF, pausado fora da aba.
  function onScrollParallax() {
    if (parallaxRaf) return;
    parallaxRaf = requestAnimationFrame(function () {
      parallaxRaf = null;
      if (!parallaxTarget || !parallaxTarget.bg.isConnected) return;
      var home = document.getElementById('screen-home');
      if (!home || home.hidden || document.hidden) return;
      var r = parallaxTarget.hero.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var center = r.top + r.height / 2;
      var offset = (window.innerHeight / 2 - center) * 0.06;
      offset = Math.max(-24, Math.min(24, offset));
      parallaxTarget.bg.style.transform = 'translateY(' + offset.toFixed(1) + 'px) scale(1.08)';
    });
  }

  function setupHeroParallax(el) {
    teardownHeroParallax();
    if (reduceMotion()) return;
    var bg = el.querySelector('.match-hero-bg');
    var hero = el.querySelector('.match-hero');
    if (!bg || !hero) return;
    parallaxTarget = { bg: bg, hero: hero };
    window.addEventListener('scroll', onScrollParallax, { passive: true });
    onScrollParallax();
  }

  function teardownHeroParallax() {
    window.removeEventListener('scroll', onScrollParallax);
    if (parallaxRaf) { cancelAnimationFrame(parallaxRaf); parallaxRaf = null; }
    parallaxTarget = null;
  }

  /* ---------- render ---------- */

  function teamCode(name) {
    if (!name) return '???';
    if (/são paulo/i.test(name)) return 'SPFC';
    var clean = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z ]/g, '');
    return clean.replace(/ /g, '').slice(0, 3).toUpperCase() || '???';
  }

  async function renderHome(el) {
    if (!el) return;
    stopCountdown();
    teardownHeroParallax();
    el.innerHTML = skeletonHtml();
    var seed;
    try {
      seed = await App.data.loadSeed();
    } catch (err) {
      el.innerHTML = '<div class="empty-state"><b>Não foi possível carregar</b>' +
        'Verifique a conexão e tente novamente.</div>';
      return;
    }
    stopCountdown();

    var home = (seed && seed.home) || {};
    var news = sortNews((seed && Array.isArray(seed.news)) ? seed.news : []);
    var next = home.nextMatch || null;
    var last = home.lastResult || null;
    var media = (seed && seed.media) || {};
    var results = (seed && seed.fixtures && Array.isArray(seed.fixtures.results)) ? seed.fixtures.results : [];
    var updatedIso = seed.generated_at || (home.status && home.status.asOf) || null;
    var updatedLine = updatedIso
      ? '<p class="spp-updated">' + esc(fmtUpdated(updatedIso)) + '</p>'
      : '';

    var html = '';

    /* --- hero: centro de jogo (B-03) --- */
    if (next) {
      var nextDate = pick(next, 'startsAt', 'starts_at');
      var nextDateMs = nextDate ? new Date(nextDate).getTime() : NaN;
      var passed = isNaN(nextDateMs) || nextDateMs <= Date.now();
      var homeTeam = pick(next, 'homeTeam', 'home_team') || '';
      var awayTeam = pick(next, 'awayTeam', 'away_team') || '';
      var competition = pick(next, 'competition', 'competition') || '';
      var venue = pick(next, 'venue', 'venue') || '';
      var hs = next.homeScore;
      var as = next.awayScore;
      var score = (hs != null && as != null) ? esc(hs) + ' : ' + esc(as) : '— : —';
      html += '<section class="match-hero reveal" aria-label="Próximo jogo">' +
        '<img class="match-hero-bg" src="/app/images/morumbi.jpg" alt="Estádio do Morumbi à noite" loading="eager" decoding="async" width="1600" height="900"' +
        ' onerror="this.remove()">' +
        '<div class="match-hero-content">' +
        (competition ? '<p class="hero-eyebrow"><span class="live-dot" aria-hidden="true"></span>' + esc(competition.toUpperCase()) + '</p>' : '') +
        '<div class="hero-teams">' +
        '<div class="hero-team"><span class="hero-crest hero-crest-spfc" aria-hidden="true">' + esc(teamCode(homeTeam)) + '</span><b>' + esc(homeTeam.toUpperCase()) + '</b></div>' +
        '<div class="hero-score"><strong>' + score + '</strong>' +
        (nextDate ? '<time>' + esc(fmtScoreDate(nextDate)) + '</time>' : '') + '</div>' +
        '<div class="hero-team"><span class="hero-crest hero-crest-opp" aria-hidden="true">' + esc(teamCode(awayTeam)) + '</span><b>' + esc(awayTeam.toUpperCase()) + '</b></div>' +
        '</div>' +
        '<div class="hero-countdown" data-countdown role="timer" aria-live="off">' +
        '<span class="cd-cell"><b>--</b><i>dias</i></span>' +
        '<span class="cd-cell"><b>--</b><i>horas</i></span>' +
        '<span class="cd-cell"><b>--</b><i>min</i></span>' +
        '<span class="cd-cell"><b>--</b><i>seg</i></span></div>' +
        (nextDate || venue
          ? '<p class="hero-meta">' + (venue ? esc(venue) + ' · ' : '') + (nextDate ? esc(fmtDateTimeBRT(nextDate)) : '') + '</p>'
          : '') +
        '<p class="hero-credit">Foto: Horcoff / Wikimedia Commons (CC BY 4.0)</p>' +
        '</div></section>';
      var countdownTarget = passed ? null : nextDate;
    } else {
      html += '<div class="empty-state"><b>Próximo jogo a definir</b>' +
        'Ainda não há um próximo jogo agendado.</div>';
    }

    /* --- último resultado + forma --- */
    if (last) {
      var lHome = pick(last, 'homeTeam', 'home_team') || '';
      var lAway = pick(last, 'awayTeam', 'away_team') || '';
      var lVenue = pick(last, 'venue', 'venue') || '';
      var lDate = pick(last, 'startsAt', 'starts_at');
      var outcome = spfcOutcome(last);
      var badge = outcome === 'V' ? 'Vitória' : (outcome === 'D' ? 'Derrota' : 'Empate');
      html += '<section class="last-result reveal" aria-label="Último resultado">' +
        '<div class="last-result-head"><h3>Último resultado</h3>' +
        '<span class="result-badge">' + esc(badge.toUpperCase()) + '</span></div>' +
        '<p class="last-result-score"><span>' + esc(lHome) + '</span> <strong>' +
        esc(last.homeScore) + ' × ' + esc(last.awayScore) + '</strong> <span>' + esc(lAway) + '</span></p>' +
        '<p class="last-result-meta">' + (lDate ? esc(fmtResultDate(lDate)) : '') + (lVenue ? ' · ' + esc(lVenue) : '') + '</p>' +
        formDotsHtml(results) + '</section>';
    }

    /* --- faixa Santo Paulo --- */
    html += '<section class="santo-strip reveal" aria-label="Santo Paulo">' +
      '<img class="santo-strip-img" src="/images/santo-paulo.jpg" alt="Santo Paulo, mascote do São Paulo Prime" width="86" height="86" loading="lazy" decoding="async"' +
      ' onerror="this.outerHTML=\'<span class=&quot;santo-strip-fallback&quot; aria-hidden=&quot;true&quot;><svg viewBox=&quot;0 0 100 100&quot; width=&quot;44&quot; height=&quot;44&quot;><polygon points=&quot;50,4 61,36 96,36 68,57 78,92 50,71 22,92 32,57 4,36 39,36&quot; fill=&quot;#ffd21f&quot; stroke=&quot;#d5001c&quot; stroke-width=&quot;3&quot; stroke-linejoin=&quot;round&quot;/></svg></span>\'">' +
      '<div class="santo-strip-text"><strong>SANTO PAULO NA ÁREA!</strong>' +
      '<span>O mascote tricolor chegou com vídeos, notícias e resenha.</span></div>' +
      '<button type="button" class="btn btn-small" data-scroll-videos>Ver vídeos</button></section>';

    /* --- carrossel de vídeos --- */
    html += videosHtml(media);

    /* --- últimas do Tricolor --- */
    html += '<div class="section-head"><h2>Últimas do Tricolor</h2>' +
      '<a class="see-all" href="#/noticias" data-goto="noticias">Ver todas →</a></div>';
    html += updatedLine;
    if (news.length === 0) {
      html += '<div class="empty-state"><b>Nenhuma notícia por aqui ainda</b>' +
        'Volte após o próximo jogo.<br><a class="btn btn-small" href="#/jogos" data-goto="jogos">Ver jogos</a></div>';
    } else {
      html += '<div class="news-feed">';
      news.slice(0, 8).forEach(function (item, i) {
        html += newsCardHtml(item, i === 0);
      });
      html += '</div>';
    }

    html += '<p class="muted small home-disclaimer">App de torcedores — não oficial. Notícias com manchete, resumo e link para a fonte original.</p>';

    el.innerHTML = html;

    // Efeitos de entrada, curtidas e parallax do hero.
    setupReveal(el);
    setupLikes(el);
    setupHeroParallax(el);

    // Liga a contagem regressiva (só se houver jogo futuro).
    if (typeof countdownTarget !== 'undefined' && countdownTarget) {
      var cdEl = el.querySelector('[data-countdown]');
      if (cdEl) startCountdown(countdownTarget, cdEl);
    }

    // "Ver vídeos" rola até o carrossel.
    var scrollBtn = el.querySelector('[data-scroll-videos]');
    if (scrollBtn) {
      scrollBtn.addEventListener('click', function () {
        var target = el.querySelector('#home-videos');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    // Vídeo: toque no card troca a thumb pelo player do YouTube.
    el.querySelectorAll('.video-card').forEach(function (card) {
      card.addEventListener('click', function () {
        var id = card.getAttribute('data-video-id');
        var title = card.getAttribute('data-video-title') || 'Vídeo';
        var thumb = card.querySelector('.video-thumb');
        if (!id || !thumb || thumb.querySelector('iframe')) return;
        thumb.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(id) +
          '?autoplay=1&rel=0" title="' + esc(title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>';
      });
    });
  }

  App.renderHome = renderHome;
  App.registerScreen('home', renderHome);
})();

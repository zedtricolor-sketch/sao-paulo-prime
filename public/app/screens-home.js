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
    return '<div class="video-carousel-wrap home-section" id="home-videos">' +
      sectionHeadHtml('Vídeos dos setoristas', 'setoristas', 'Ver tudo') +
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
    var bg = el.querySelector('.home-next-bg, .match-hero-bg');
    var hero = el.querySelector('.home-next, .match-hero');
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



  /* ---------- próximos jogos (accordion da faixa) ---------- */

  var CRESTS = {
    'Athletico Paranaense': 'https://a.espncdn.com/i/teamlogos/soccer/500/3458.png',
    'Atlético-MG': 'https://a.espncdn.com/i/teamlogos/soccer/500/7632.png',
    'Bahia': 'https://a.espncdn.com/i/teamlogos/soccer/500/9967.png',
    'Botafogo': 'https://a.espncdn.com/i/teamlogos/soccer/500/6086.png',
    'Chapecoense': 'https://a.espncdn.com/i/teamlogos/soccer/500/9318.png',
    'Corinthians': 'https://a.espncdn.com/i/teamlogos/soccer/500/874.png',
    'Coritiba': 'https://a.espncdn.com/i/teamlogos/soccer/500/3456.png',
    'Cruzeiro': 'https://a.espncdn.com/i/teamlogos/soccer/500/2022.png',
    'Flamengo': 'https://a.espncdn.com/i/teamlogos/soccer/500/819.png',
    'Fluminense': 'https://a.espncdn.com/i/teamlogos/soccer/500/3445.png',
    'Grêmio': 'https://a.espncdn.com/i/teamlogos/soccer/500/6273.png',
    'Internacional': 'https://a.espncdn.com/i/teamlogos/soccer/500/1936.png',
    'Mirassol': 'https://a.espncdn.com/i/teamlogos/soccer/500/9169.png',
    'Palmeiras': 'https://a.espncdn.com/i/teamlogos/soccer/500/2029.png',
    'Red Bull Bragantino': 'https://a.espncdn.com/i/teamlogos/soccer/500/6079.png',
    'Remo': 'https://a.espncdn.com/i/teamlogos/soccer/500/4936.png',
    'Santos': 'https://a.espncdn.com/i/teamlogos/soccer/500/2674.png',
    'São Paulo': 'https://a.espncdn.com/i/teamlogos/soccer/500/2026.png',
    'Vasco da Gama': 'https://a.espncdn.com/i/teamlogos/soccer/500/3454.png',
    'Vitória': 'https://a.espncdn.com/i/teamlogos/soccer/500/3457.png'
  };

  function crestHtml(name) {
    var url = CRESTS[name];
    if (!url) {
      return '<span class="home-upcoming-crest home-upcoming-crest-fallback" aria-hidden="true">' +
        esc(teamCode(name)) + '</span>';
    }
    return '<img class="home-upcoming-crest" src="' + esc(url) + '" alt="" loading="lazy" decoding="async" width="34" height="34" ' +
      'onerror="this.outerHTML=\'<span class=&quot;home-upcoming-crest home-upcoming-crest-fallback&quot; aria-hidden=&quot;true&quot;>' +
      esc(teamCode(name)) + '</span>\'">';
  }

  function upcomingHtml(fixtures, next) {
    var list = (fixtures && Array.isArray(fixtures.upcoming)) ? fixtures.upcoming.slice() : [];
    if (!list.length && next) list = [next];
    list.sort(function (a, b) {
      return new Date(a.startsAt || 0).getTime() - new Date(b.startsAt || 0).getTime();
    });
    list = list.slice(0, 10);
    if (!list.length) return '';
    var rows = list.map(function (match) {
      var home = pick(match, 'homeTeam', 'home_team') || '';
      var away = pick(match, 'awayTeam', 'away_team') || '';
      var spfcHome = typeof match.spfcHome === 'boolean' ? match.spfcHome : home === 'São Paulo';
      var opponent = spfcHome ? away : home;
      var when = pick(match, 'startsAt', 'starts_at');
      var meta = [pick(match, 'competition', 'competition'), pick(match, 'venue', 'venue')]
        .filter(Boolean).join(' · ');
      return '<a class="home-upcoming-row pressable" href="#/jogos" data-goto="jogos">' +
        '<span class="home-upcoming-when">' + esc(fmtScoreDate(when)) + '</span>' +
        '<span class="home-upcoming-crests">' + crestHtml('São Paulo') + crestHtml(opponent) + '</span>' +
        '<span class="home-upcoming-main"><strong class="clamp-1">' + esc(home) + ' × ' + esc(away) + '</strong>' +
        (meta ? '<span class="clamp-1">' + esc(meta) + '</span>' : '') + '</span>' +
        '<span class="home-upcoming-badge">' + (spfcHome ? 'Casa' : 'Fora') + '</span></a>';
    }).join('');
    return '<button type="button" class="home-next-toggle pressable" data-upcoming-toggle ' +
      'aria-expanded="false" aria-controls="home-upcoming-panel">' +
      '<span>Próximos jogos</span><span class="home-next-chevron" aria-hidden="true">⌄</span></button>' +
      '<div class="home-upcoming-panel" id="home-upcoming-panel" data-upcoming-panel aria-hidden="true">' +
      '<div class="home-upcoming-list">' + rows + '</div></div>';
  }

  function setupUpcomingAccordion(el) {
    var toggle = el.querySelector('[data-upcoming-toggle]');
    var panel = el.querySelector('[data-upcoming-panel]');
    if (!toggle || !panel) return;
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      var nextOpen = !open;
      toggle.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      toggle.classList.toggle('is-open', nextOpen);
      panel.classList.toggle('is-open', nextOpen);
      panel.setAttribute('aria-hidden', nextOpen ? 'false' : 'true');
      panel.style.maxHeight = nextOpen ? panel.scrollHeight + 'px' : '0px';
    });
  }

  /* ---------- vitrine da Home: seções de todas as áreas ---------- */

  function sectionHeadHtml(title, gotoName, label) {
    return '<div class="section-head home-section-head"><h2>' + esc(title) + '</h2>' +
      (gotoName ? '<a class="see-all" href="#/' + esc(gotoName) + '" data-goto="' + esc(gotoName) + '">' +
        esc(label || 'Ver tudo') + ' <span aria-hidden="true">›</span></a>' : '') + '</div>';
  }

  function money(value) {
    var n = Number(value);
    if (!isFinite(n)) return '';
    return 'R$ ' + n.toFixed(2).replace('.', ',');
  }

  function lineupDraftCount() {
    try {
      var raw = window.localStorage.getItem('spfc-xi');
      if (!raw) return 0;
      var draft = JSON.parse(raw);
      var picks = draft && draft.picks;
      return picks && typeof picks === 'object' ? Object.keys(picks).length : 0;
    } catch (e) { return 0; }
  }

  function calloutHtml(opts) {
    return '<a class="home-callout home-callout-' + esc(opts.variant || 'plain') + ' reveal pressable" href="#/' +
      esc(opts.gotoName) + '" data-goto="' + esc(opts.gotoName) + '">' +
      '<span class="home-callout-ic" aria-hidden="true">' + esc(opts.icon || '›') + '</span>' +
      '<span class="home-callout-text"><strong>' + esc(opts.title) + '</strong>' +
      '<span>' + esc(opts.text || '') + '</span>' +
      (opts.meta ? '<small>' + esc(opts.meta) + '</small>' : '') + '</span>' +
      '<span class="home-callout-chev" aria-hidden="true">›</span></a>';
  }

  function standingsHtml(seed) {
    var rows = (seed && Array.isArray(seed.standings)) ? seed.standings : [];
    var row = null;
    rows.forEach(function (r) { if (!row && r && r.team === 'São Paulo') row = r; });
    if (!row) return '';
    var competition = (seed.standings_meta && seed.standings_meta.competition) || 'Brasileirão Série A';
    return '<a class="home-standing reveal pressable" href="#/jogos" data-goto="jogos" aria-label="Ver tabela do ' + esc(competition) + '">' +
      '<span class="home-standing-pos"><b>' + esc(row.position) + 'º</b><small>posição</small></span>' +
      '<span class="home-standing-main"><strong>São Paulo · ' + esc(row.points) + ' pontos</strong>' +
      '<span>' + esc(competition) + '</span>' +
      '<small>' + esc(row.played) + ' jogos · ' + esc(row.won) + 'V ' + esc(row.drawn) + 'E ' + esc(row.lost) + 'D · saldo ' +
      (Number(row.goalDiff) > 0 ? '+' : '') + esc(row.goalDiff) + '</small></span>' +
      '<span class="home-callout-chev" aria-hidden="true">›</span></a>';
  }

  function universeSectionHtml(title, subtitle, section) {
    var items = section && Array.isArray(section.items) ? section.items.slice() : [];
    items.sort(function (a, b) {
      return new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime();
    });
    var item = items[0];
    var body;
    if (!item) {
      body = calloutHtml({ gotoName: 'mais', variant: 'plain', icon: 'SP', title: title, text: subtitle });
    } else {
      var img = pick(item, 'imageUrl', 'image_url');
      var media = '<span class="home-universe-media' + (isUsableImg(img) ? '' : ' show-fallback') +
        '" style="--fb:' + gradientFor(item.headline || title) + '">' +
        (isUsableImg(img)
          ? '<img src="' + esc(img) + '" alt="" loading="lazy" decoding="async" width="192" height="144" onerror="this.remove();this.parentNode.classList.add(\'show-fallback\')">'
          : '') +
        '<span class="news-fallback" aria-hidden="true">SPFC</span></span>';
      var meta = [item.sourceName, item.publishedAt ? relTime(item.publishedAt) : '']
        .filter(Boolean).join(' · ');
      body = '<a class="home-universe-card reveal pressable" href="#/mais" data-goto="mais">' + media +
        '<span class="home-universe-text"><small>' + esc(subtitle) + '</small>' +
        '<strong class="clamp-2">' + esc(item.headline || 'Sem título') + '</strong>' +
        (meta ? '<span>' + esc(meta) + '</span>' : '') + '</span>' +
        '<span class="home-callout-chev" aria-hidden="true">›</span></a>';
    }
    return '<section class="home-section" aria-label="' + esc(title) + '">' +
      sectionHeadHtml(title, 'mais', 'Ver tudo') + body + '</section>';
  }

  var FORUM_CATEGORIES = {
    'jogos': 'Jogos', 'escalações': 'Escalações', 'mercado': 'Mercado',
    'política-tricolor': 'Política Tricolor', 'geral': 'Geral'
  };
  var forumRenderToken = 0;

  async function loadForumPreview(el, token) {
    var box = el.querySelector('[data-home-forum-preview]');
    if (!box) return;
    try {
      var client = App.data.supa();
      var res = await client.from('forum_topics')
        .select('id,title,category,body,is_pinned,is_closed,created_at')
        .eq('is_deleted', false)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(3);
      if (token !== forumRenderToken || !box.isConnected) return;
      if (res.error || !Array.isArray(res.data) || !res.data.length) return;
      var counts = {};
      try {
        var posts = await client.from('forum_posts')
          .select('topic_id').eq('is_deleted', false).limit(1000);
        if (!posts.error && Array.isArray(posts.data)) {
          posts.data.forEach(function (post) {
            counts[post.topic_id] = (counts[post.topic_id] || 0) + 1;
          });
        }
      } catch (e) { /* contagem é opcional */ }
      if (token !== forumRenderToken || !box.isConnected) return;
      box.innerHTML = res.data.map(function (topic) {
        var replies = counts[topic.id] || 0;
        var meta = [FORUM_CATEGORIES[topic.category] || 'Geral',
          topic.created_at ? relTime(topic.created_at) : '',
          replies + (replies === 1 ? ' resposta' : ' respostas')].filter(Boolean).join(' · ');
        return '<a class="home-topic pressable" href="#/mais" data-goto="mais">' +
          '<strong class="clamp-2">' + esc(topic.title || 'Tópico sem título') + '</strong>' +
          '<span>' + esc(meta) + (topic.is_pinned ? ' · Fixado' : '') +
          (topic.is_closed ? ' · Fechado' : '') + '</span></a>';
      }).join('');
    } catch (e) {
      /* Sem sessão/tabela: a chamada estática do fórum permanece. */
    }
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
    var topNews = (home && Array.isArray(home.topNews) && home.topNews.length)
      ? home.topNews.slice(0, 5) : news.slice(0, 5);
    var sections = (seed && seed.sections) || {};
    var prices = (window.App && App.config && App.config.prices) || { monthly: 9.90, yearly: 87 };
    var myForumToken = ++forumRenderToken;
    var updatedIso = seed.generated_at || (home.status && home.status.asOf) || null;
    var updatedLine = updatedIso
      ? '<p class="spp-updated">' + esc(fmtUpdated(updatedIso)) + '</p>'
      : '';

    var html = '';
    var countdownTarget = null;

    /* --- faixa compacta do próximo jogo --- */
    if (next) {
      var nextDate = pick(next, 'startsAt', 'starts_at');
      var nextDateMs = nextDate ? new Date(nextDate).getTime() : NaN;
      var passed = isNaN(nextDateMs) || nextDateMs <= Date.now();
      var homeTeam = pick(next, 'homeTeam', 'home_team') || '';
      var awayTeam = pick(next, 'awayTeam', 'away_team') || '';
      var competition = pick(next, 'competition', 'competition') || '';
      var venue = pick(next, 'venue', 'venue') || '';
      countdownTarget = passed ? null : nextDate;
      html += '<section class="home-next reveal" aria-label="Próximo jogo">' +
        '<img class="home-next-bg" src="/app/images/morumbi.jpg" alt="" loading="eager" decoding="async" width="1600" height="900" onerror="this.remove()">' +
        '<div class="home-next-content">' +
        '<div class="home-next-top"><span class="home-next-eyebrow"><span class="live-dot" aria-hidden="true"></span>PRÓXIMO JOGO' +
        (competition ? ' · ' + esc(competition.toUpperCase()) : '') + '</span>' +
        '<a class="see-all" href="#/jogos" data-goto="jogos">Jogos <span aria-hidden="true">›</span></a></div>' +
        '<div class="home-next-teams"><strong>' + esc(homeTeam) + '</strong><span>×</span><strong>' + esc(awayTeam) + '</strong></div>' +
        '<p class="home-next-meta">' + (nextDate ? esc(fmtDateTimeBRT(nextDate)) : '') +
        (venue ? ' · ' + esc(venue) : '') + '</p>' +
        '<div class="hero-countdown home-next-countdown" data-countdown role="timer" aria-live="off">' +
        '<span class="cd-cell"><b>--</b><i>dias</i></span><span class="cd-cell"><b>--</b><i>horas</i></span>' +
        '<span class="cd-cell"><b>--</b><i>min</i></span><span class="cd-cell"><b>--</b><i>seg</i></span></div>' +
        '<p class="hero-credit">Foto: Horcoff / Wikimedia Commons (CC BY 4.0)</p>' +
        upcomingHtml(seed && seed.fixtures, next) +
        '</div></section>';
    } else {
      html += '<div class="empty-state"><b>Próximo jogo a definir</b>' +
        'Ainda não há um próximo jogo agendado.</div>';
    }

    /* Ordem definida pelo Zed: notícias primeiro; maior repercussão
       depois; fórum no meio; menor repercussão por último. Cada
       bloco é uma string independente para reordenar sem cirurgia. */
    var sectionBlocks = [];

    /* 1 — Notícias */
    var newsBlock = '<section class="home-section" aria-label="Últimas notícias">' +
      sectionHeadHtml('Últimas notícias', 'noticias', 'Ver tudo') + updatedLine;
    if (!topNews.length) {
      newsBlock += '<div class="empty-state"><b>Nenhuma notícia por aqui ainda</b>' +
        'Volte após o próximo jogo.</div>';
    } else {
      newsBlock += '<div class="news-feed">';
      topNews.forEach(function (item, i) { newsBlock += newsCardHtml(item, i === 0); });
      newsBlock += '</div>';
    }
    sectionBlocks.push(newsBlock + '</section>');

    /* 2 — Vídeos dos setoristas */
    var videosBlock = videosHtml(media);
    if (videosBlock) sectionBlocks.push(videosBlock);

    /* 3 — Jogos */
    var gamesBlock = '<section class="home-section" aria-label="Jogos">' +
      sectionHeadHtml('Jogos', 'jogos', 'Ver tudo');
    if (next) {
      gamesBlock += '<a class="home-match-row reveal pressable" href="#/jogos" data-goto="jogos">' +
        '<span class="home-match-when">' + esc(fmtScoreDate(pick(next, 'startsAt', 'starts_at'))) + '</span>' +
        '<span class="home-match-main"><strong>' + esc(pick(next, 'homeTeam', 'home_team') || '') +
        ' × ' + esc(pick(next, 'awayTeam', 'away_team') || '') + '</strong>' +
        '<span>' + esc(pick(next, 'competition', 'competition') || '') +
        (pick(next, 'venue', 'venue') ? ' · ' + esc(pick(next, 'venue', 'venue')) : '') + '</span></span>' +
        '<span class="home-match-side">Próximo</span></a>';
    }
    if (last) {
      var lHome = pick(last, 'homeTeam', 'home_team') || '';
      var lAway = pick(last, 'awayTeam', 'away_team') || '';
      var lVenue = pick(last, 'venue', 'venue') || '';
      var lDate = pick(last, 'startsAt', 'starts_at');
      var outcome = spfcOutcome(last);
      var badge = outcome === 'V' ? 'Vitória' : (outcome === 'D' ? 'Derrota' : 'Empate');
      gamesBlock += '<section class="last-result reveal" aria-label="Último resultado">' +
        '<div class="last-result-head"><h3>Último resultado</h3>' +
        '<span class="result-badge">' + esc(badge.toUpperCase()) + '</span></div>' +
        '<p class="last-result-score"><span>' + esc(lHome) + '</span> <strong>' +
        esc(last.homeScore) + ' × ' + esc(last.awayScore) + '</strong> <span>' + esc(lAway) + '</span></p>' +
        '<p class="last-result-meta">' + (lDate ? esc(fmtResultDate(lDate)) : '') +
        (lVenue ? ' · ' + esc(lVenue) : '') + '</p>' + formDotsHtml(results) + '</section>';
    }
    gamesBlock += standingsHtml(seed);
    sectionBlocks.push(gamesBlock + '</section>');

    /* 4 — Escalação */
    var draftCount = lineupDraftCount();
    sectionBlocks.push('<section class="home-section" aria-label="Escalação">' +
      sectionHeadHtml('Escalação', 'escalacao', 'Montar') +
      calloutHtml({
        gotoName: 'escalacao', variant: 'lineup', icon: 'XI',
        title: 'Monte sua escalação',
        text: 'Escolha a formação e coloque os 11 em campo.',
        meta: draftCount ? draftCount + '/11 escalados no seu rascunho' : 'Toque em um círculo para começar'
      }) +
      '<p class="home-inline-link"><a href="#/elenco" data-goto="elenco">Ver elenco completo ›</a></p></section>');

    /* 5 — Fórum */
    sectionBlocks.push('<section class="home-section" aria-label="Fórum da Torcida">' +
      sectionHeadHtml('Fórum da Torcida', 'mais', 'Ver tudo') +
      calloutHtml({
        gotoName: 'mais', variant: 'forum', icon: '💬',
        title: 'Resenha organizada por assunto',
        text: 'Jogos, escalações, mercado e política tricolor.'
      }) + '<div class="home-forum-preview" data-home-forum-preview></div></section>');

    /* 6 — Comunidade */
    sectionBlocks.push('<section class="home-section" aria-label="Comunidade">' +
      sectionHeadHtml('Comunidade', 'mais', 'Ver tudo') +
      calloutHtml({
        gotoName: 'mais', variant: 'community', icon: '☎',
        title: 'Comunidade fechada no WhatsApp',
        text: 'A conversa em tempo real da torcida, só para assinantes.',
        meta: 'Convite liberado dentro do app para assinantes ativos'
      }) + '</section>');

    /* 7–9 — Menor repercussão, nesta ordem */
    sectionBlocks.push(universeSectionHtml('Crias de Cotia', 'Base e Cotia', sections.cotia));
    sectionBlocks.push(universeSectionHtml('São Paulo Feminino', 'Futebol feminino', sections.feminino));
    sectionBlocks.push(universeSectionHtml('Política Tricolor', 'Bastidores do clube', sections.politica));

    /* 10 — Assinatura, fechamento compacto */
    sectionBlocks.push('<section class="home-section" aria-label="Assinatura">' +
      sectionHeadHtml('Assinatura', 'mais', 'Ver planos') +
      '<a class="home-callout home-callout-subscription reveal pressable" href="#/mais" data-goto="mais">' +
      '<span class="home-callout-ic" aria-hidden="true">★</span>' +
      '<span class="home-callout-text"><strong>Tricolor Premium</strong>' +
      '<span>' + esc(money(prices.monthly)) + '/mês ou ' + esc(money(prices.yearly)) + ' por 1 ano</span>' +
      '<small>Em breve · Economize 27% no anual</small></span>' +
      '<span class="home-callout-chev" aria-hidden="true">›</span></a></section>');

    html += sectionBlocks.join('');

    html += '<p class="muted small home-disclaimer">App de torcedores — não oficial. Notícias com manchete, resumo e link para a fonte original.</p>';

    el.innerHTML = html;

    // Efeitos de entrada, curtidas e parallax do hero.
    setupReveal(el);
    setupLikes(el);
    setupUpcomingAccordion(el);
    loadForumPreview(el, myForumToken);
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

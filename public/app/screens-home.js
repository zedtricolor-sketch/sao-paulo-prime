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

  /* ---------- cards de notícia (B-04) ---------- */

  var CATEGORY_CHIPS = {
    oficial: { label: 'Oficial', cls: '' },
    interno: { label: 'Interno', cls: 'chip-gold' },
    setorista: { label: 'Setorista', cls: 'chip-dark' },
    midia: { label: 'Mídia', cls: 'chip-grey' }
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

  // Caixa de mídia: a imagem cobre a caixa; sem imageUrl (ou se ela
  // quebrar — onerror remove o <img>), aparece o fallback em gradiente.

  // Crédito de ilustração (2026-12-14): arte gerada nunca passa por
  // foto — selo discreto sobre a imagem. Foto não ganha crédito extra.
  function illustrationCreditHtml(item) {
    var kind = pick(item, 'imageKind', 'image_kind');
    if (!item || kind !== 'illustration') return '';
    var credit = pick(item, 'imageCredit', 'image_credit') ||
      'Ilustração: FanHub - São Paulo FC';
    /* Seed antigo pode trazer o nome anterior: exibe o novo. */
    credit = String(credit).replace(/São Paulo Prime/g, 'FanHub - São Paulo FC');
    return '<span class="spp-illus-credit">' + esc(credit) + '</span>';
  }

  function newsMediaHtml(item, kind) {
    var title = pick(item, 'headline', 'title') || 'Sem título';
    var img = pick(item, 'imageUrl', 'image_url');
    var fb = gradientFor(title);
    if (kind === 'hero') {
      var imgTag = '';
      if (isUsableImg(img)) {
        imgTag = '<img src="' + esc(img) + '" alt="" loading="eager" decoding="async" width="800" height="450"' +
          ' onerror="var p=this.parentNode;this.remove();if(p)p.classList.add(\'show-fallback\')">';
      }
      return '<div class="news-media' + (imgTag ? '' : ' show-fallback') + '" style="--fb:' + fb + '">' +
        imgTag + illustrationCreditHtml(item) +
        '<span class="news-fallback" aria-hidden="true">SPFC</span></div>';
    }
    var thumbTag = '';
    if (isUsableImg(img)) {
      thumbTag = '<img src="' + esc(img) + '" alt="" loading="lazy" decoding="async" width="192" height="144"' +
        ' onerror="var p=this.parentNode;this.remove();if(p)p.classList.add(\'show-fallback\')">';
    }
    return '<div class="news-thumb' + (thumbTag ? '' : ' show-fallback') + '" style="--fb:' + fb + '">' +
      thumbTag + illustrationCreditHtml(item) +
      '<span class="news-fallback" aria-hidden="true">SPFC</span></div>';
  }

  function newsMetaHtml(item) {
    var source = pick(item, 'sourceName', 'source_name') || 'Fonte não informada';
    var published = pick(item, 'publishedAt', 'published_at');
    var url = pick(item, 'sourceUrl', 'source_url');
    var meta = 'Fonte: ' + esc(source);
    if (published) meta += ' · ' + esc(relTime(published));
    if (isUsableImg(url) || (typeof url === 'string' && /^https?:\/\//i.test(url))) {
      meta += ' · <a class="news-read-link" href="' + esc(url) + '" target="_blank" rel="noopener">Ler a matéria&nbsp;↗</a>';
    }
    return '<p class="news-meta"><span class="news-meta-text">' + meta + '</span></p>';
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

  /* ---------- YouTube (integrador rodada visual 2) ----------
     A seção é a do worker B (screens-setoristas.js): carrossel
     round-robin alternando canais + rail de círculos com filtro
     Todos/canal, via App.renderYoutubeSection. Aqui fica só o
     cabeçalho de seção do worker A (ícone em chip, filete
     tricolor, "Ver tudo" -> tela YouTube) e o placeholder onde
     a seção entra depois do innerHTML (mountYoutubeSection). */
  function videosHtml(media) {
    var videos = (media && Array.isArray(media.videos)) ? media.videos : [];
    var channels = (media && Array.isArray(media.channels)) ? media.channels : [];
    var hasYoutube = videos.length || channels.some(function (c) {
      return c && c.platform === 'youtube';
    });
    if (!hasYoutube) return '';
    return '<div class="video-carousel-wrap home-section" id="home-videos">' +
      sectionHeadHtml('YOUTUBE', 'setoristas', 'Ver tudo', 'youtube') +
      '<div data-home-youtube><div class="loading">Carregando vídeos…</div></div></div>';
  }


  /* ---------- Instagram + X (Zed, 2026-12-14) ----------
     Prévias reais capturadas no seed (media.instagramPosts /
     media.xPosts), dois carrosséis por seção como o YouTube.
     Sem posts no seed, degrada para cartões de perfil. */
  function socialRows(cards) {
    var rows = [[], []];
    cards.forEach(function (c, i) { rows[i % 2].push(c); });
    return rows.filter(function (r) { return r.length; }).map(function (r) {
      return '<div class="social-carousel">' + r.join('') + '</div>';
    }).join('');
  }
  function profileCards(media, platform) {
    return (media.channels || []).filter(function (c) { return c.platform === platform; })
      .map(function (c) {
        return '<a class="social-card social-profile pressable" href="' + esc(c.profileUrl) +
          '" target="_blank" rel="noopener"><strong>' + esc(c.name) + '</strong><span>' +
          esc(c.handle) + '</span><em>Ver perfil ›</em></a>';
      });
  }
  function instagramHtml(media) {
    var posts = (media && media.instagramPosts) || [];
    var cards = posts.map(function (p) {
      return '<a class="social-card ig-card pressable" href="' + esc(p.url) + '" target="_blank" rel="noopener">' +
        '<img src="' + esc(p.imageUrl) + '" alt="" decoding="async">' +
        '<span class="social-author">' + esc(p.author) + ' <i>' + esc(p.handle) + '</i></span>' +
        '<span class="social-caption">' + esc(p.caption) + '</span>' +
        '<span class="social-date">' + esc(fmtResultDate(p.publishedAt)) + '</span></a>';
    });
    if (!cards.length) cards = profileCards(media, 'instagram');
    if (!cards.length) return '';
    return '<section class="home-section social-section" aria-label="Instagram">' +
      sectionHeadHtml('INSTAGRAM', 'setoristas', 'Ver tudo', 'instagram') + socialRows(cards) + '</section>';
  }
  function xHtml(media) {
    var posts = (media && media.xPosts) || [];
    var cards = posts.map(function (p) {
      return '<a class="social-card x-card pressable" href="' + esc(p.url) + '" target="_blank" rel="noopener">' +
        '<span class="social-author">' + esc(p.author) + ' <i>' + esc(p.handle) + '</i></span>' +
        '<span class="social-text">' + esc(p.text) + '</span>' +
        '<span class="social-date">' + esc(fmtResultDate(p.publishedAt)) + ' · ver no X ›</span></a>';
    });
    cards = cards.concat(profileCards(media, 'x'));
    if (!cards.length) return '';
    return '<section class="home-section social-section" aria-label="X">' +
      sectionHeadHtml('X · SETORISTAS', 'setoristas', 'Ver tudo', 'x') + socialRows(cards) + '</section>';
  }

  function mountYoutubeSection(el, media) {
    var box = el.querySelector('[data-home-youtube]');
    if (!box) return;
    if (typeof App.renderYoutubeSection === 'function') {
      App.renderYoutubeSection(box, media, { showTitle: false, limit: 24, rows: 2 })
        .catch(function () {
          box.innerHTML = '<div class="empty-state"><b>Vídeos indisponíveis</b>' +
            'Não foi possível carregar os vídeos agora.</div>';
        });
    } else {
      // screens-setoristas.js não carregou: estado honesto, sem
      // carrossel duplicado aqui.
      box.innerHTML = '<div class="empty-state"><b>Vídeos indisponíveis</b>' +
        'Não foi possível carregar os vídeos agora.</div>';
    }
  }

  /* ---------- reveal ao rolar + parallax do hero ---------- */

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

  /* Fronteira de seção (rodada visual 2): faixa/card próprio com
     ícone em chip, título forte, filete tricolor fino e "Ver tudo"
     consistente — rolando, fica óbvio onde uma seção começa. */
  var SECTION_ICONS = {
    noticias: '<path d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5zM8 8.5h8M8 12h8M8 15.5h5"/>',
    youtube: '<rect x="3" y="6" width="18" height="12" rx="3.5"/><path d="M10.5 9.8v4.4L14.5 12z" fill="currentColor" stroke="none"/>',
    jogos: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.2 14.6 10v3.1L12 15l-2.6-1.9V10zM12 3.5v4.7M15.9 5.6l-1.3 4.4M20.5 9.4l-4.3.9M8.1 5.6l1.3 4.4M3.5 9.4l4.3.9"/>',
    escalacao: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M12 4.5v15M12 12m-2.8 0a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 1 0-5.6 0"/>',
    forum: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/>',
    comunidade: '<path d="M21 12a9 9 0 1 1-4.4-7.6L21 3l-1.2 4.1c.8 1.4 1.2 3 1.2 4.9z"/><path d="M8.5 10.5c.5 2.5 2.5 4.5 5 5l1.5-1.5 3 1.5c-.3 1.7-1.7 2.5-3.5 2.3C9.6 17.1 6.9 14.4 6.2 9.5 6 7.7 6.8 6.3 8.5 6l1.5 3z"/>',
    cotia: '<path d="M12 21v-8"/><path d="M12 13c0-3.5-2.8-6-7-6 0 4.2 2.5 7 7 6z"/><path d="M12 11c0-3.2 2.5-5.5 6.5-5.5 0 3.9-2.3 6.5-6.5 5.5z"/>',
    feminino: '<circle cx="12" cy="8" r="4.5"/><path d="M12 12.5V21M8.5 17.5h7"/>',
    politica: '<path d="M4 21h16M5 21V10M9.5 21V10M14.5 21V10M19 21V10M3 10l9-6 9 6z"/>',
    elenco: '<circle cx="9" cy="8.5" r="3.5"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.6a3.5 3.5 0 0 1 0 5.9M17.8 14.9c2 .7 3.2 2.5 3.2 5.1"/>',
    ingressos: '<path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2.5 2.5 0 0 0 0 5v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1a2.5 2.5 0 0 0 0-5z"/><path d="M14 6v2M14 11v2M14 16v2"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none"/>',
    x: '<path d="M4 4l16 16M20 4L4 20"/>',
    historia: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7z"/><path d="M5 19.5A1.5 1.5 0 0 1 6.5 18H19v3H6.5A1.5 1.5 0 0 1 5 19.5z"/><path d="M12 7l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2L8.8 9.3 11 9z"/>'
  };
  function sectionHeadHtml(title, gotoName, label, icon) {
    var ic = SECTION_ICONS[icon] || SECTION_ICONS.noticias;
    return '<div class="section-head home-section-head">' +
      '<span class="section-chip" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ic + '</svg></span>' +
      '<h2>' + esc(title) + '</h2>' +
      (gotoName ? '<a class="see-all" href="#/' + esc(gotoName) + '" data-goto="' + esc(gotoName) + '">' +
        esc(label || 'Ver tudo') + ' <span aria-hidden="true">›</span></a>' : '') +
      '<span class="section-filete" aria-hidden="true"></span></div>';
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

  function universeSectionHtml(title, subtitle, section, icon) {
    var items = section && Array.isArray(section.items) ? section.items.slice() : [];
    items.sort(function (a, b) {
      return new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime();
    });
    var route = icon; /* cotia | feminino | politica */
    var body;
    if (!items.length) {
      body = calloutHtml({ gotoName: route, variant: 'plain', icon: 'SP', title: title, text: subtitle });
    } else {
      body = '<div class="home-preview-grid">' + items.slice(0, 4).map(function (item) {
        var img = pick(item, 'imageUrl', 'image_url');
        var url = pick(item, 'sourceUrl', 'source_url');
        var media = '<span class="home-preview-media' + (isUsableImg(img) ? '' : ' show-fallback') +
          '" style="--fb:' + gradientFor(item.headline || title) + '">' +
          (isUsableImg(img)
            ? '<img src="' + esc(img) + '" alt="" loading="lazy" decoding="async" width="320" height="200" onerror="var p=this.parentNode;this.remove();if(p)p.classList.add(\'show-fallback\')">'
            : '') +
          illustrationCreditHtml(item) +
          '<span class="news-fallback" aria-hidden="true">SPFC</span></span>';
        var meta = [item.sourceName, item.publishedAt ? relTime(item.publishedAt) : '']
          .filter(Boolean).join(' · ');
        var inner = media + '<span class="home-preview-text">' +
          '<strong class="clamp-3">' + esc(item.headline || 'Sem título') + '</strong>' +
          (meta ? '<small>' + esc(meta) + '</small>' : '') + '</span>';
        return (typeof url === 'string' && /^https?:\/\//i.test(url))
          ? '<a class="home-preview-card news-card reveal pressable" href="' + esc(url) + '" target="_blank" rel="noopener">' + inner + '</a>'
          : '<a class="home-preview-card reveal pressable" href="#/' + esc(route) + '" data-goto="' + esc(route) + '">' + inner + '</a>';
      }).join('') + '</div>' +
      '<p class="home-inline-link"><a href="#/' + esc(route) + '" data-goto="' + esc(route) + '">' +
      'Ver todas as notícias de ' + esc(title) + ' ›</a></p>';
    }
    return '<section class="home-section" aria-label="' + esc(title) + '">' +
      sectionHeadHtml(title, route, 'Ver tudo', icon) + body + '</section>';
  }

  var FORUM_CATEGORIES = {
    'jogos': 'Jogos', 'escalações': 'Escalações', 'mercado': 'Mercado',
    'política-tricolor': 'Política Tricolor', 'geral': 'Geral'
  };
  var forumRenderToken = 0;

  /* Link da comunidade FECHADA do WhatsApp: ainda NÃO passado
     pelo Zed (2026-12-14). Quando ele passar, colar aqui (e no
     slot de screens-mais.js). Vazio = botão leva ao slot da
     comunidade, que verifica assinatura; NUNCA usar o link do
     grupo gratuito como se fosse o fechado. */
  var WHATSAPP_CLOSED_INVITE_URL = 'https://chat.whatsapp.com/DOL3XSIVjU7Kks6Dd0w30u?s=cl&p=a&iam=2'; // confirmado pelo Zed 2026-12-14

  function forumEmptyHtml() {
    return '<a class="home-topic home-topic--empty pressable" href="#/forum">' +
      '<strong>Abra o primeiro assunto da torcida</strong>' +
      '<span>Nenhum assunto aberto ainda — jogos, escalações, mercado e ' +
      'política tricolor esperam a sua resenha. Toque para começar ›</span></a>';
  }

  async function loadForumPreview(el, token) {
    var box = el.querySelector('[data-home-forum-preview]');
    if (!box) return;
    box.innerHTML = '<div class="home-topic home-topic--loading" aria-hidden="true">' +
      '<strong>Carregando assuntos do fórum…</strong></div>';
    try {
      var client = App.data.supa();
      var res = await client.from('forum_topics')
        .select('id,author_id,title,category,body,is_pinned,is_closed,created_at')
        .eq('is_deleted', false)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(3);
      if (token !== forumRenderToken || !box.isConnected) return;
      if (res.error || !Array.isArray(res.data) || !res.data.length) {
        box.innerHTML = forumEmptyHtml();
        return;
      }
      var counts = {};
      var authors = {};
      try {
        var posts = await client.from('forum_posts')
          .select('topic_id').eq('is_deleted', false).limit(1000);
        if (!posts.error && Array.isArray(posts.data)) {
          posts.data.forEach(function (post) {
            counts[post.topic_id] = (counts[post.topic_id] || 0) + 1;
          });
        }
      } catch (e) { /* contagem é opcional */ }
      try {
        var ids = res.data.map(function (t) { return t.author_id; }).filter(Boolean);
        if (ids.length) {
          var profs = await client.from('profiles')
            .select('id,display_name').in('id', ids);
          if (!profs.error && Array.isArray(profs.data)) {
            profs.data.forEach(function (p) {
              if (p.display_name) authors[p.id] = p.display_name;
            });
          }
        }
      } catch (e) { /* autor é opcional */ }
      if (token !== forumRenderToken || !box.isConnected) return;
      box.innerHTML = res.data.map(function (topic) {
        var replies = counts[topic.id] || 0;
        var author = authors[topic.author_id] || 'Torcedor tricolor';
        var meta = ['por ' + author,
          topic.created_at ? relTime(topic.created_at) : '',
          replies + (replies === 1 ? ' resposta' : ' respostas')].filter(Boolean).join(' · ');
        var excerpt = (topic.body || '').trim();
        if (excerpt.length > 110) excerpt = excerpt.slice(0, 110) + '…';
        return '<a class="home-topic pressable" href="#/forum/' + esc(topic.id) + '">' +
          '<span class="home-topic-top"><span class="home-topic-cat">' +
          esc(FORUM_CATEGORIES[topic.category] || 'Geral') + '</span>' +
          (topic.is_pinned ? '<span class="home-topic-flag">Fixado</span>' : '') +
          (topic.is_closed ? '<span class="home-topic-flag">Fechado</span>' : '') +
          '<span class="home-topic-chev" aria-hidden="true">›</span></span>' +
          '<strong class="clamp-2">' + esc(topic.title || 'Assunto sem título') + '</strong>' +
          (excerpt ? '<span class="home-topic-excerpt clamp-2">' + esc(excerpt) + '</span>' : '') +
          '<span class="home-topic-meta">' + esc(meta) + '</span></a>';
      }).join('');
    } catch (e) {
      if (token === forumRenderToken && box.isConnected) box.innerHTML = forumEmptyHtml();
    }
  }

  /* Comunidade fechada (Home): o CTA verde só abre o WhatsApp
     para assinante ativo/admin E com o link já configurado;
     sem link ou sem assinatura, leva ao slot da comunidade
     (verificação de assinatura em screens-mais.js). */
  async function wireCommunityCta(el) {
    var cta = el.querySelector('[data-home-community-cta]');
    var note = el.querySelector('[data-home-community-note]');
    if (!cta) return;
    var eligible = false;
    try { eligible = !!(App.data.isAdmin && App.data.isAdmin()); } catch (e) {}
    if (!eligible) {
      try {
        var user = App.data.getUser && App.data.getUser();
        if (user) {
          var res = await App.data.supa().from('subscriptions')
            .select('status').eq('user_id', user.id)
            .order('created_at', { ascending: false }).limit(1);
          var row = res && !res.error && res.data && res.data[0];
          eligible = !!(row && row.status === 'active');
        }
      } catch (e) { /* segue para o slot */ }
    }
    if (!cta.isConnected) return;
    if (eligible && WHATSAPP_CLOSED_INVITE_URL) {
      cta.setAttribute('href', WHATSAPP_CLOSED_INVITE_URL);
      cta.setAttribute('target', '_blank');
      cta.setAttribute('rel', 'noopener');
      if (note) note.textContent = 'Convite liberado para você, assinante ativo.';
    } else if (eligible) {
      if (note) note.textContent = 'Você tem acesso: o link de convite aparece aqui assim que a comunidade abrir.';
    }
  }

  /* ---------- Onde assistir + compartilhar o card do jogo ----------
     Campo esperado no seed (preenchido pelo refresh, frente
     separada): home.nextMatch.broadcasters = [{name, type}] com
     type em "aberta" | "fechada" | "streaming". Aceita também
     fixtures.upcoming[0].broadcasters. Sem dado: "Transmissão a
     confirmar" — nunca inventar canal. */
  var BROADCASTER_TYPES = {
    aberta: 'TV aberta', fechada: 'TV fechada', streaming: 'Streaming'
  };
  function broadcastersOf(seed, next) {
    var list = next && Array.isArray(next.broadcasters) ? next.broadcasters : null;
    if ((!list || !list.length) && seed && seed.fixtures &&
        Array.isArray(seed.fixtures.upcoming) && seed.fixtures.upcoming[0]) {
      list = seed.fixtures.upcoming[0].broadcasters;
    }
    if (!Array.isArray(list)) return [];
    return list.filter(function (b) {
      return b && typeof b.name === 'string' && b.name.trim();
    }).map(function (b) {
      return { name: b.name.trim(), type: BROADCASTER_TYPES[b.type] ? b.type : null };
    });
  }
  function broadcastersHtml(seed, next) {
    var list = broadcastersOf(seed, next);
    var body;
    if (!list.length) {
      body = '<span class="home-broadcast-tbd">Transmissão a confirmar</span>';
    } else {
      body = list.map(function (b) {
        return '<span class="home-broadcast-chip"><strong>' + esc(b.name) + '</strong>' +
          (b.type ? '<small>' + esc(BROADCASTER_TYPES[b.type]) + '</small>' : '') + '</span>';
      }).join('');
    }
    return '<div class="home-broadcast"><span class="home-broadcast-label">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3" y="7" width="18" height="12" rx="2.5"/><path d="M8.5 3.5 12 7l3.5-3.5"/></svg>' +
      'Onde assistir</span><span class="home-broadcast-list">' + body + '</span></div>';
  }

  /* Compartilhar o card do próximo jogo (integrador rodada
     visual 2): o desenho é o motor do worker C
     (window.SPPShareImage, em screens-escalacao.js — todos os
     scripts de tela carregam no index.html, então está
     disponível na Home), com QR embutido e rodapé com link.
     Escudos: só cores/iniciais — imagem de escudo de outra
     origem sem CORS sujaria o canvas e bloquearia o toBlob. */
  var TEAM_COLORS = {
    'São Paulo': ['#d5001c', '#ffffff', '#111111'],
    'Palmeiras': ['#006437', '#ffffff'],
    'Corinthians': ['#111111', '#ffffff'],
    'Santos': ['#ffffff', '#111111'],
    'Flamengo': ['#d5001c', '#111111'],
    'Fluminense': ['#7a1220', '#006437', '#ffffff'],
    'Botafogo': ['#111111', '#ffffff'],
    'Vasco': ['#111111', '#ffffff', '#d5001c'],
    'Grêmio': ['#0d80bf', '#111111', '#ffffff'],
    'Internacional': ['#d5001c', '#ffffff'],
    'Atlético-MG': ['#111111', '#ffffff'],
    'Cruzeiro': ['#003da5', '#ffffff'],
    'Bahia': ['#003da5', '#d5001c', '#ffffff'],
    'Fortaleza': ['#003da5', '#d5001c', '#ffffff'],
    'Athletico Paranaense': ['#d5001c', '#111111'],
    'Coritiba': ['#006437', '#ffffff'],
    'Mirassol': ['#ffd21f', '#006437'],
    'Red Bull Bragantino': ['#ffffff', '#d5001c'],
    'Bragantino': ['#ffffff', '#d5001c'],
    'Ceará': ['#111111', '#ffffff'],
    'Sport': ['#d5001c', '#111111'],
    'Vitória': ['#d5001c', '#111111'],
    'Juventude': ['#006437', '#ffffff'],
    'Goiás': ['#006437', '#ffffff'],
    'América-MG': ['#006437', '#111111']
  };
  function teamColors(name) {
    return TEAM_COLORS[name] || ['#26262a', '#3a3a40', '#16161a'];
  }
  function shareMatchCard(seed, next, btn) {
    var homeTeam = pick(next, 'homeTeam', 'home_team') || '';
    var awayTeam = pick(next, 'awayTeam', 'away_team') || '';
    var list = broadcastersOf(seed, next);
    var broadcast = list.length
      ? list.map(function (b) { return b.name; }).join(' · ') : 'A confirmar';
    var startsAt = pick(next, 'startsAt', 'starts_at');
    var when = fmtDateTimeBRT(startsAt);
    var dateLabel = '';
    var timeLabel = '';
    if (startsAt) {
      var d = new Date(startsAt);
      if (!isNaN(d.getTime())) {
        dateLabel = d.toLocaleDateString('pt-BR', {
          timeZone: 'America/Sao_Paulo', weekday: 'long',
          day: 'numeric', month: 'long'
        });
        timeLabel = d.toLocaleTimeString('pt-BR', {
          timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit'
        }) + ' BRT';
      }
    }
    var venue = pick(next, 'venue', 'venue') || '';
    var text = homeTeam + ' × ' + awayTeam +
      (when ? ' — ' + when : '') + (venue ? ', ' + venue : '') +
      '. Onde assistir: ' + broadcast +
      '. Acompanhe no FanHub - São Paulo FC: https://fanhubsaopaulo.pages.dev';
    var engine = window.SPPShareImage;
    if (!engine || typeof engine.buildMatchCanvas !== 'function' ||
        typeof engine.shareCanvas !== 'function') {
      // Motor de imagem indisponível: compartilha só o texto/link.
      if (navigator.share) {
        navigator.share({ title: 'FanHub - São Paulo FC', text: text }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
      }
      return;
    }
    if (btn) { btn.disabled = true; }
    try {
      var canvas = engine.buildMatchCanvas({
        homeName: homeTeam, awayName: awayTeam,
        homeShort: teamCode(homeTeam), awayShort: teamCode(awayTeam),
        homeColors: teamColors(homeTeam), awayColors: teamColors(awayTeam),
        competition: pick(next, 'competition', 'competition') || '',
        dateLabel: dateLabel, timeLabel: timeLabel,
        stadium: venue, broadcast: broadcast
      });
      // Web Share imagem+texto com link; sem suporte, o motor
      // baixa a imagem e copia o texto (fallback download).
      engine.shareCanvas(canvas, 'sao-paulo-prime-jogo.png',
        'FanHub - São Paulo FC', text)
        .catch(function () { /* usuário cancelou: silêncio */ })
        .then(function () { if (btn) btn.disabled = false; });
    } catch (e) {
      if (btn) btn.disabled = false;
    }
  }
  App.shareMatchCard = shareMatchCard;


  /* ---------- centro de jogo ao vivo (2026-12-14) ----------
     Lê live_match/live_events (Supabase, RLS leitura só para
     logado) com o cliente autenticado do app. Sem linha, erro ou
     jogo fora da janela: o card do próximo jogo (seed) fica como
     está — nunca erro técnico nem placar inventado. Poll leve de
     25s só com status live/halftime e aba visível; na véspera do
     apito (scheduled a <=30min) recheca a cada 60s para virar
     sozinho. O motor atualiza a cada ~120s: a UI mostra
     "atualizado há X", sem prometer tempo real. */
  var liveTimer = null;
  var liveToken = 0;
  var liveSeenEvents = {};   /* ids já vistos nesta sessão */
  var liveCelebrated = {};   /* ids de gol já comemorados */
  var liveFirstLoadFor = null;

  function stopLiveMatch() {
    liveToken++;
    if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; }
  }

  function liveUpdatedLabel(iso) {
    var t = iso ? new Date(iso).getTime() : NaN;
    if (isNaN(t)) return '';
    var sec = Math.max(0, Math.floor((Date.now() - t) / 1000));
    if (sec < 10) return 'atualizado agora há pouco';
    if (sec < 60) return 'atualizado há ' + sec + 's';
    var min = Math.floor(sec / 60);
    if (min < 60) return 'atualizado há ' + min + ' min';
    return 'atualizado há ' + Math.floor(min / 60) + 'h';
  }

  function liveStatusLabel(m) {
    if (m.status === 'halftime' || m.status_short === 'HT') return 'Intervalo';
    if (m.status_short === 'ET') return 'Prorrogação' + (m.elapsed ? ' · ' + m.elapsed + "'" : '');
    if (m.status_short === 'P') return 'Pênaltis';
    if (m.status === 'finished') {
      return m.status_short === 'PEN' ? 'Fim de jogo — pênaltis' : 'Fim de jogo';
    }
    if (m.elapsed != null) return m.elapsed + "'";
    return 'Em andamento';
  }

  function liveEventMinute(ev) {
    if (ev.minute == null) return '';
    return ev.minute + (ev.minute_extra ? '+' + ev.minute_extra : '') + "'";
  }

  function liveTimelineHtml(events) {
    if (!events || !events.length) {
      return '<p class="spp-live-empty">O jogo começou. Os lances aparecem aqui.</p>';
    }
    var rows = events.slice().reverse().map(function (ev) {
      var cls = 'spp-live-ev';
      if (ev.type === 'goal' && ev.is_goal_spfc && !ev.corrected) cls += ' is-spfc-goal';
      else if (ev.type === 'goal') cls += ' is-goal';
      if (ev.corrected) cls += ' is-corrected';
      if (ev.type === 'card' || ev.type === 'subst') cls += ' is-minor';
      return '<li class="' + cls + '"><span class="spp-live-ev-min">' +
        esc(liveEventMinute(ev)) + '</span><span class="spp-live-ev-text">' +
        esc(ev.text_pt || '') + '</span></li>';
    }).join('');
    return '<ul class="spp-live-timeline" aria-label="Lances do jogo">' + rows + '</ul>';
  }

  function liveCardHtml(m, events, notice) {
    var isLive = m.status === 'live' || m.status === 'halftime';
    var postponed = m.status === 'postponed' || m.status === 'cancelled';
    var eyebrow = postponed ? 'JOGO ADIADO'
      : (isLive ? 'AO VIVO' : 'RESULTADO');
    if (m.competition) eyebrow += ' · ' + String(m.competition).toUpperCase();
    var score = (m.home_score == null ? '–' : m.home_score) + ' × ' +
      (m.away_score == null ? '–' : m.away_score);
    var html = '<section class="home-next spp-live reveal in" data-next-match data-live-card aria-label="' +
      (isLive ? 'Jogo ao vivo' : 'Placar do jogo') + '">' +
      '<img class="home-next-bg" src="/app/images/morumbi.jpg" alt="" loading="eager" decoding="async" width="1600" height="900" onerror="this.remove()">' +
      '<div class="home-next-content">' +
      '<div class="home-next-top"><span class="home-next-eyebrow">' +
      (isLive ? '<span class="live-dot" aria-hidden="true"></span>' : '') +
      esc(eyebrow) + '</span>' +
      '<a class="see-all" href="#/jogos" data-goto="jogos">Jogos <span aria-hidden="true">›</span></a></div>';
    if (postponed) {
      html += '<div class="home-next-teams"><strong>' + esc(m.home_team || '') +
        '</strong><span>×</span><strong>' + esc(m.away_team || '') + '</strong></div>' +
        '<p class="home-next-meta">' + (m.status === 'cancelled'
          ? 'Jogo cancelado.' : 'Jogo adiado — nova data a confirmar.') + '</p>';
    } else {
      html += '<div class="spp-live-score">' +
        '<span class="spp-live-team">' + esc(m.home_team || '') + '</span>' +
        '<strong class="spp-live-numbers">' + esc(score) + '</strong>' +
        '<span class="spp-live-team">' + esc(m.away_team || '') + '</span></div>' +
        '<p class="spp-live-state">' + esc(liveStatusLabel(m)) +
        (m.venue ? ' · ' + esc(m.venue) : '') + '</p>' +
        (notice ? '<p class="spp-live-notice" role="status">' + esc(notice) + '</p>' : '') +
        liveTimelineHtml(events) +
        '<div class="home-next-actions">' +
        ((events || []).some(function (ev) { return ev.is_goal_spfc && !ev.corrected; })
          ? '<button type="button" class="home-share-btn goal-celebrate-btn pressable" data-celebrate-goal>' +
            'VER A COMEMORAÇÃO DO SANTO PAULO</button>' : '') +
        '<button type="button" class="home-share-btn pressable" data-share-live>' +
        'Compartilhar placar</button></div>';
    }
    var upd = liveUpdatedLabel(m.source_updated_at || m.updated_at);
    if (upd) html += '<p class="spp-live-updated">' + esc(upd) + '</p>';
    html += '</div></section>';
    return html;
  }

  function shareLiveCard(m, btn) {
    var score = (m.home_score == null ? '–' : m.home_score) + ' × ' +
      (m.away_score == null ? '–' : m.away_score);
    var text = (m.home_team || '') + ' ' + score + ' ' + (m.away_team || '') +
      ' — ' + liveStatusLabel(m) +
      '. Acompanhe no FanHub - São Paulo FC: https://fanhubsaopaulo.pages.dev';
    var engine = window.SPPShareImage;
    if (!engine || typeof engine.buildMatchCanvas !== 'function' ||
        typeof engine.shareCanvas !== 'function') {
      if (navigator.share) navigator.share({ title: 'FanHub - São Paulo FC', text: text }).catch(function () {});
      else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(function () {});
      }
      return;
    }
    if (btn) btn.disabled = true;
    try {
      var canvas = engine.buildMatchCanvas({
        homeName: m.home_team || '', awayName: m.away_team || '',
        homeShort: teamCode(m.home_team || ''), awayShort: teamCode(m.away_team || ''),
        homeColors: teamColors(m.home_team || ''), awayColors: teamColors(m.away_team || ''),
        competition: m.competition || '',
        dateLabel: score, timeLabel: liveStatusLabel(m),
        stadium: m.venue || '', broadcast: liveUpdatedLabel(m.source_updated_at || m.updated_at)
      });
      engine.shareCanvas(canvas, 'fanhub-placar.png', 'FanHub - São Paulo FC', text)
        .catch(function () {})
        .then(function () { if (btn) btn.disabled = false; });
    } catch (e) { if (btn) btn.disabled = false; }
  }

  function startLiveMatch(el, seed, next) {
    stopLiveMatch();
    var token = liveToken;
    var section = el.querySelector('[data-next-match]');
    if (!section) return;
    var originalHtml = section.outerHTML;
    var showingLive = false;
    var notice = '';

    function restoreSeedCard() {
      if (!showingLive) return;
      showingLive = false;
      var cur = el.querySelector('[data-next-match]');
      if (!cur) return;
      var tmp = document.createElement('div');
      tmp.innerHTML = originalHtml;
      cur.replaceWith(tmp.firstChild);
      var btn = el.querySelector('[data-share-match]');
      if (btn && next) btn.addEventListener('click', function () { shareMatchCard(seed, next, btn); });
      var cd = el.querySelector('[data-countdown]');
      var target = next ? pick(next, 'startsAt', 'starts_at') : null;
      if (cd && target && new Date(target).getTime() > Date.now()) startCountdown(target, cd);
      setupReveal(el);
    }

    function schedule(ms) {
      if (liveTimer) clearTimeout(liveTimer);
      liveTimer = setTimeout(tick, ms);
    }

    function handleEvents(m, events) {
      var firstLoad = liveFirstLoadFor !== m.id;
      var celebrate = false;
      (events || []).forEach(function (ev) {
        var seen = !!liveSeenEvents[ev.id];
        liveSeenEvents[ev.id] = true;
        if (seen) return;
        if (ev.is_goal_spfc && !ev.corrected) {
          var ageMs = Date.now() - new Date(ev.created_at || 0).getTime();
          /* Ao abrir no meio do jogo, só comemora gol de até ~3min. */
          if (!firstLoad || ageMs <= 3 * 60 * 1000) celebrate = true;
          if (celebrate) liveCelebrated[ev.id] = true;
        }
        if (!firstLoad && ev.type === 'correction' &&
            Object.keys(liveCelebrated).length) {
          notice = 'Gol anulado pelo VAR — confira a timeline.';
          if (App.announce) App.announce(notice);
        }
      });
      liveFirstLoadFor = m.id;
      if (celebrate && App.goalAlert) App.goalAlert('');
      else if (celebrate && App.celebrateGoal) App.celebrateGoal();
    }

    function renderLive(m, events) {
      var cur = el.querySelector('[data-next-match]');
      if (!cur) return;
      var tmp = document.createElement('div');
      tmp.innerHTML = liveCardHtml(m, events, notice);
      cur.replaceWith(tmp.firstChild);
      showingLive = true;
      var btn = el.querySelector('[data-share-live]');
      if (btn) btn.addEventListener('click', function () { shareLiveCard(m, btn); });
      var cbtn = el.querySelector('[data-celebrate-goal]');
      if (cbtn) cbtn.addEventListener('click', function () {
        if (App.celebrateGoal) App.celebrateGoal();
      });
    }

    async function tick() {
      if (token !== liveToken || !el.isConnected) return;
      if (document.hidden) { schedule(25000); return; }
      var m = null;
      try {
        var client = App.data.supa();
        var res = await client.from('live_match').select('*')
          .order('kickoff_at', { ascending: false }).limit(1);
        if (token !== liveToken || !el.isConnected) return;
        if (res.error || !res.data || !res.data.length) { restoreSeedCard(); return; }
        m = res.data[0];
      } catch (e) { restoreSeedCard(); return; }

      var kickoff = m.kickoff_at ? new Date(m.kickoff_at).getTime() : NaN;
      var isLive = m.status === 'live' || m.status === 'halftime';
      var finishedRecent = m.status === 'finished' && !isNaN(kickoff) &&
        Date.now() - kickoff < 6 * 60 * 60 * 1000;
      var postponed = m.status === 'postponed' || m.status === 'cancelled';
      /* Linha antiga/adiada de outro jogo não sequestra o card. */
      if (postponed && next) {
        var seedKick = new Date(pick(next, 'startsAt', 'starts_at') || 0).getTime();
        if (!isNaN(kickoff) && Math.abs(kickoff - seedKick) > 48 * 60 * 60 * 1000) postponed = false;
      }

      if (!isLive && !finishedRecent && !postponed) {
        restoreSeedCard();
        /* Véspera do apito: recheca leve para virar ao vivo sozinho. */
        if (m.status === 'scheduled' && !isNaN(kickoff) &&
            kickoff - Date.now() <= 30 * 60 * 1000 && kickoff - Date.now() > -3 * 60 * 60 * 1000) {
          schedule(60000);
        }
        return;
      }

      var events = [];
      try {
        var evRes = await App.data.supa().from('live_events').select('*')
          .eq('live_match_id', m.id)
          .order('minute', { ascending: true })
          .order('minute_extra', { ascending: true })
          .order('created_at', { ascending: true });
        if (!evRes.error && Array.isArray(evRes.data)) events = evRes.data;
      } catch (e) { /* timeline é opcional; placar segue */ }
      if (token !== liveToken || !el.isConnected) return;
      handleEvents(m, events);
      renderLive(m, events);
      if (isLive) schedule(25000);
    }

    tick();
  }
  App.stopLiveMatch = stopLiveMatch;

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
    stopLiveMatch();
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
      html += '<section class="home-next reveal" data-next-match aria-label="Próximo jogo">' +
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
        broadcastersHtml(seed, next) +
        '<div class="home-next-actions">' +
        '<button type="button" class="home-share-btn pressable" data-share-match>' +
        '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>' +
        'Compartilhar jogo</button></div>' +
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
      sectionHeadHtml('Últimas notícias', 'noticias', 'Ver tudo', 'noticias') + updatedLine;
    if (!topNews.length) {
      newsBlock += '<div class="empty-state"><b>Nenhuma notícia por aqui ainda</b>' +
        'Volte após o próximo jogo.</div>';
    } else {
      newsBlock += '<div class="news-feed">';
      topNews.forEach(function (item, i) { newsBlock += newsCardHtml(item, i === 0); });
      newsBlock += '</div>';
    }
    sectionBlocks.push(newsBlock + '</section>');
    // Pacote do Hábito (2026-12-12): entrada logo apos Noticias.
    sectionBlocks.push('<section class="home-section" aria-label="Hábito Tricolor">' +
      sectionHeadHtml('Hábito Tricolor', 'habito', 'Jogar', 'escalacao') +
      '<div class="reveal" style="padding:4px 2px 8px">' +
      '<p style="margin:0 0 10px;line-height:1.55">🎯 Bolão sem dinheiro · ❓ Quiz do dia · 🏅 Check-in com medalha · ⭐ Notas da torcida</p>' +
      '<a href="#/habito" data-goto="habito" style="display:inline-flex;align-items:center;min-height:46px;padding:8px 18px;border-radius:14px;background:var(--red-cta);color:#fff;font-weight:800;text-decoration:none">Entrar no Hábito ›</a>' +
      '</div></section>');

    /* 2 — YouTube (duas linhas roláveis round-robin + rail de canais) */
    var videosBlock = videosHtml(media);
    if (videosBlock) sectionBlocks.push(videosBlock);
    var igBlock = instagramHtml(media);
    if (igBlock) sectionBlocks.push(igBlock);
    var xBlock = xHtml(media);
    if (xBlock) sectionBlocks.push(xBlock);

    /* 3 — Jogos */
    var gamesBlock = '<section class="home-section" aria-label="Jogos">' +
      sectionHeadHtml('Jogos', 'jogos', 'Ver tudo', 'jogos');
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
    gamesBlock += '<p class="spp-attribution">Football data provided by the Football-Data.org API</p>';
    sectionBlocks.push(gamesBlock + '</section>');

    /* 4 — Escalação */
    var draftCount = lineupDraftCount();
    sectionBlocks.push('<section class="home-section" aria-label="Escalação">' +
      sectionHeadHtml('Escalação', 'escalacao', 'Montar', 'escalacao') +
      calloutHtml({
        gotoName: 'escalacao', variant: 'lineup', icon: 'XI',
        title: 'Monte sua escalação',
        text: 'Escolha a formação e coloque os 11 em campo.',
        meta: draftCount ? draftCount + '/11 escalados no seu rascunho' : 'Toque em um círculo para começar'
      }) +
      '<p class="home-inline-link"><a href="#/elenco" data-goto="elenco">Ver elenco completo ›</a></p></section>');

    /* 5 — Fórum */
    sectionBlocks.push('<section class="home-section" aria-label="Fórum da Torcida">' +
      sectionHeadHtml('Fórum da Torcida', 'forum', 'Ver tudo', 'forum') +
      '<div class="home-forum-card">' +
      '<p class="home-forum-intro">Resenha organizada por assunto — toque num ' +
      'assunto para entrar direto na conversa.</p>' +
      '<div class="home-forum-preview" data-home-forum-preview></div>' +
      '<p class="home-inline-link"><a href="#/forum">Abrir o fórum e criar um assunto ›</a></p>' +
      '</div></section>');

    /* 6 — Comunidade fechada */
    sectionBlocks.push('<section class="home-section" aria-label="Comunidade fechada">' +
      sectionHeadHtml('Comunidade fechada', 'mais', 'Ver tudo', 'comunidade') +
      '<div class="home-community-card">' +
      '<p class="home-community-badge"><span aria-hidden="true">●</span> Comunidade fechada no WhatsApp</p>' +
      '<p class="home-community-text">A conversa em tempo real da torcida, só para ' +
      'assinantes: comentários durante os jogos, bastidores e avisos, direto no seu WhatsApp.</p>' +
      '<a class="home-community-cta pressable" data-home-community-cta href="#/mais/comunidade">' +
      'Ir para a comunidade</a>' +
      '<p class="home-community-note" data-home-community-note>' +
      'Convite liberado dentro do app para assinantes ativos.</p>' +
      '</div></section>');

    /* 7–9 — Menor repercussão, nesta ordem */
    sectionBlocks.push(universeSectionHtml('Crias de Cotia', 'Base e Cotia', sections.cotia, 'cotia'));
    sectionBlocks.push(universeSectionHtml('São Paulo Feminino', 'Futebol feminino', sections.feminino, 'feminino'));
    sectionBlocks.push(universeSectionHtml('Política Tricolor', 'Bastidores do clube', sections.politica, 'politica'));

    /* 10–12 — Rabo da Home (rodada visual 2): Elenco, Ingressos,
       História. (Assinatura saiu da Home: quem está dentro já é
       assinante; "Minha assinatura" fica no menu hambúrguer.) */
    var players = (seed && Array.isArray(seed.players)) ? seed.players : [];
    var posLabel = { GOL: 'Goleiro', DEF: 'Defensor', MEI: 'Meio-campo', ATA: 'Atacante' };
    var posCount = {};
    players.forEach(function (p) { posCount[p.positionGroup] = (posCount[p.positionGroup] || 0) + 1; });
    var featured = players.filter(function (p) { return p.photoUrl; });
    var picks = [];
    ['ATA', 'MEI', 'DEF', 'GOL'].forEach(function (g) {
      featured.filter(function (p) { return p.positionGroup === g; }).slice(0, 2)
        .forEach(function (p) { picks.push(p); });
    });
    var elencoBody = '<a class="home-squad-preview reveal pressable" href="#/elenco" data-goto="elenco">' +
      '<span class="home-squad-faces">' + picks.slice(0, 8).map(function (p) {
        return '<span class="home-squad-player"><img src="' + esc(p.photoUrl) + '" alt="" loading="lazy" ' +
          'decoding="async" width="96" height="96" onerror="this.remove()">' +
          '<strong>' + esc(p.name) + '</strong><small>' + esc(posLabel[p.positionGroup] || '') +
          (p.jersey ? ' · ' + esc(p.jersey) : '') + '</small></span>';
      }).join('') + '</span>' +
      '<span class="home-squad-meta">' + players.length + ' jogadores · ' +
      (posCount.GOL || 0) + ' goleiros · ' + (posCount.DEF || 0) + ' defensores · ' +
      (posCount.MEI || 0) + ' meio-campistas · ' + (posCount.ATA || 0) + ' atacantes</span>' +
      '<span class="home-squad-cta">Ver elenco completo ›</span></a>';
    sectionBlocks.push('<section class="home-section" aria-label="Elenco">' +
      sectionHeadHtml('Elenco', 'elenco', 'Ver tudo', 'elenco') + elencoBody + '</section>');

    var ingBody = '<div class="home-tickets-preview reveal">' +
      (next
        ? '<p class="home-tickets-match"><small>PRÓXIMO JOGO EM CASA</small><strong>' +
          esc(pick(next, 'homeTeam', 'home_team') || '') + ' × ' +
          esc(pick(next, 'awayTeam', 'away_team') || '') + '</strong><span>' +
          esc([pick(next, 'competition', 'competition'),
               pick(next, 'startsAt', 'starts_at') ? fmtDateTimeBRT(pick(next, 'startsAt', 'starts_at')) : '',
               pick(next, 'venue', 'venue')].filter(Boolean).join(' · ')) + '</span></p>'
        : '') +
      '<p class="home-tickets-status">🎟 Venda oficial somente online, pelo canal do clube. ' +
      'Sócios-torcedores compram primeiro e o acesso ao estádio usa <strong>cadastro facial</strong> — ' +
      'faça o seu antes do jogo. A abertura de vendas de cada jogo é anunciada no canal oficial; ' +
      'confirme datas e setores por lá.</p>' +
      '<p class="home-tickets-actions"><a class="home-tickets-cta pressable" href="https://spfcticket.net" ' +
      'target="_blank" rel="noopener noreferrer">Comprar em spfcticket.net ↗</a>' +
      '<a class="home-tickets-more" href="#/ingressos" data-goto="ingressos">Como funciona ›</a></p></div>';
    sectionBlocks.push('<section class="home-section" aria-label="Ingressos">' +
      sectionHeadHtml('Ingressos', 'ingressos', 'Ver tudo', 'ingressos') + ingBody + '</section>');

    var histCards = [
      ['1930', 'Fundação', 'O São Paulo Futebol Clube nasce em 25 de janeiro de 1930.'],
      ['3×', 'Campeão mundial', '1992, 1993 e 2005: três títulos mundiais.'],
      ['3×', 'Libertadores', '1992, 1993 e 2005, a América pintada de tricolor.'],
      ['★', 'MorumBIS', 'A casa tricolor, o maior estádio particular do Brasil.'],
      ['6×', 'Brasileirão', 'Seis títulos brasileiros, incluindo o tricampeonato 2006–2008.']
    ];
    var histBody = '<div class="home-history-grid">' + histCards.map(function (c) {
      return '<a class="home-history-card reveal pressable" href="#/historia" data-goto="historia">' +
        '<b>' + esc(c[0]) + '</b><strong>' + esc(c[1]) + '</strong><span>' + esc(c[2]) + '</span></a>';
    }).join('') + '</div>' +
    '<p class="home-inline-link"><a href="#/historia" data-goto="historia">Conhecer a história completa ›</a></p>';
    sectionBlocks.push('<section class="home-section" aria-label="São Paulo — História">' +
      sectionHeadHtml('São Paulo — História', 'historia', 'Ver tudo', 'historia') + histBody + '</section>');

    html += sectionBlocks.join('');

    el.innerHTML = html;

    // YouTube: duas linhas roláveis round-robin + rail de canais.
    mountYoutubeSection(el, media);

    // Efeitos de entrada e parallax do hero.
    setupReveal(el);
    setupUpcomingAccordion(el);
    var shareBtn = el.querySelector('[data-share-match]');
    if (shareBtn && next) {
      shareBtn.addEventListener('click', function () {
        shareMatchCard(seed, next, shareBtn);
      });
    }
    loadForumPreview(el, myForumToken);
    wireCommunityCta(el);
    startLiveMatch(el, seed, next);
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

  }

  App.renderHome = renderHome;
  App.registerScreen('home', renderHome);
})();

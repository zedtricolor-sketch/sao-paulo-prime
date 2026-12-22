/* ============================================================
   São Paulo Prime — screens-setoristas.js (rodada visual 2)
   Tela YOUTUBE: carrossel único de vídeos alternando entre os
   canais (round-robin) + carrossel de ícones redondos dos
   canais abaixo (toque filtra; "Todos" ou toque de novo no
   canal ativo limpa o filtro). Abaixo, galerias X e Instagram.
   Registra por cima do stub em app.js via App.registerScreen.
   Carregar DEPOIS de app.js. A rota interna continua
   'setoristas' (nome em app.js/index.html — worker A renomeia
   o rótulo se quiser); o título visível é "YouTube".

   REUTILIZÁVEL NA HOME (screens-home.js, worker A):
   - App.renderYoutubeSection(container, media, opts)
       container: elemento onde a seção entra (substitui o
       conteúdo dele). media: seed.media (ou o seed inteiro);
       se omitido, carrega o seed via App.data.loadSeed().
       opts: { title: 'YouTube', showTitle: true, limit: 0, rows: 1 }
       rows: 2 = duas linhas roláveis (prévia da Home), as duas
       alternando os canais em round-robin; limit = teto total.
       limit > 0 corta a lista "Todos" nesse número de vídeos.
   - App.youtubeSectionHtml(media, opts) -> string HTML pura
     (para montar dentro de um template maior) e depois
     App.bindYoutubeSection(root, media) liga filtro + player
     no elemento que contém o HTML gerado.
   Estilos: screens-setoristas.css + screens-setoristas-mais.css
   (classes spp-yt-* / spp-video / spp-channel-*).

   Dados: SÓ seed.json (App.data.loadSeed()) — nada inventado.
   - YouTube: canais + vídeos do seed (media.channels /
     media.videos). Thumbnail do seed; ao tocar, embed OFICIAL
     do YouTube (youtube-nocookie.com/embed) assistível
     dentro do app. Vídeos deduplicados por videoId E por
     título normalizado.
   - X: perfis do seed; card limpo "ver no X" com link.
   - Instagram: perfis do seed, São Paulo Prime primeiro
     (@fanhub.saopaulo).
   - Exposto como App.renderSetoristas / App.renderYoutube /
     window.renderSetoristas para a tela Mais embutir.
   ============================================================ */
(function () {
  'use strict';

  function ensureStylesheet() {
    if (document.getElementById('spp-css-setoristas')) return;
    if (document.querySelector('link[href*="screens-setoristas.css"]')) return;
    var link = document.createElement('link');
    link.id = 'spp-css-setoristas';
    link.rel = 'stylesheet';
    link.href = './screens-setoristas.css';
    document.head.appendChild(link);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  }

  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2)
      .map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
  }

  function normTitle(title) {
    return String(title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  /* Correção do handle do São Paulo Prime no Instagram. */
  function fixChannel(ch) {
    if (ch && ch.key === 'instagram:saopauloprime') {
      return {
        key: ch.key,
        platform: ch.platform,
        name: 'FanHub - São Paulo FC',
        handle: '@fanhub.saopaulo',
        profileUrl: 'https://www.instagram.com/fanhub.saopaulo/',
        avatarUrl: ch.avatarUrl || null,
        blurb: ch.blurb || null
      };
    }
    return ch;
  }

  // Foto que falha vira iniciais (listener em captura, uma vez):
  // sem onerror inline, que quebrava com aspas no nome/classe.
  document.addEventListener('error', function (ev) {
    var img = ev.target;
    if (!img || img.tagName !== 'IMG' || !img.hasAttribute('data-avatar-initials')) return;
    var span = document.createElement('span');
    span.className = img.className + ' spp-avatar-fallback';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = img.getAttribute('data-avatar-initials');
    img.replaceWith(span);
  }, true);

  function avatarHtml(ch, cls) {
    if (ch.avatarUrl) {
      return '<img class="' + cls + '" src="' + esc(ch.avatarUrl) + '" alt="" ' +
        'loading="lazy" data-avatar-initials="' + esc(initials(ch.name)) + '">';
    }
    return '<span class="' + cls + ' spp-avatar-fallback" aria-hidden="true">' +
      esc(initials(ch.name)) + '</span>';
  }

  function channelCard(ch, opts) {
    opts = opts || {};
    var inner =
      avatarHtml(ch, 'spp-channel-avatar') +
      '<span class="spp-channel-info">' +
        '<strong>' + esc(ch.name) + '</strong>' +
        (ch.handle ? '<span class="spp-channel-handle">' + esc(ch.handle) + '</span>' : '') +
        (ch.blurb ? '<span class="spp-channel-blurb">' + esc(ch.blurb) + '</span>' : '') +
      '</span>';
    if (ch.profileUrl) {
      return '<a class="spp-channel-card" href="' + esc(ch.profileUrl) + '" target="_blank" ' +
        'rel="noopener noreferrer">' + inner +
        '<span class="spp-channel-open">' + esc(opts.openLabel || 'Abrir') + ' ↗</span></a>';
    }
    return '<div class="spp-channel-card spp-channel-card--nolink">' + inner + '</div>';
  }

  function videoThumb(v) {
    var thumb = v.thumbUrl || ('https://i.ytimg.com/vi/' + v.videoId + '/hqdefault.jpg');
    return '<button type="button" class="spp-video" data-video-id="' + esc(v.videoId) + '" ' +
      'data-video-title="' + esc(v.title) + '" aria-label="Assistir: ' + esc(v.title) + '">' +
      '<span class="spp-video-thumb">' +
        '<img src="' + esc(thumb) + '" alt="" loading="lazy" decoding="async" onerror="this.style.display=\'none\'">' +
        '<span class="spp-video-play" aria-hidden="true">▶</span>' +
      '</span>' +
      '<span class="spp-video-title">' + esc(v.title) + '</span>' +
      '<span class="spp-video-meta">' + esc(v.channelName || '') +
        (v.publishedAt ? ' · ' + fmtDate(v.publishedAt) : '') + '</span>' +
    '</button>';
  }

  // Deduplica por videoId e por título normalizado.
  function dedupeVideos(videos) {
    var seenIds = {};
    var seenTitles = {};
    var out = [];
    videos.forEach(function (v) {
      if (!v || !v.videoId) return;
      var titleKey = normTitle(v.title);
      if (seenIds[v.videoId]) return;
      if (titleKey && seenTitles[titleKey]) return;
      seenIds[v.videoId] = true;
      if (titleKey) seenTitles[titleKey] = true;
      out.push(v);
    });
    return out;
  }

  function byNewest(a, b) {
    return String(b.publishedAt || '').localeCompare(String(a.publishedAt || ''));
  }

  /* Round-robin: 1º vídeo de cada canal, depois o 2º de cada um…
     (na ordem dos canais do seed; cada canal do mais novo para o
     mais antigo). Vídeos de canal fora da lista entram no fim,
     também alternando entre si. */
  function roundRobin(videos, channels) {
    var groups = channels.map(function (ch) {
      return videos.filter(function (v) { return v.channelKey === ch.key; }).sort(byNewest);
    });
    var orphans = videos.filter(function (v) {
      return !channels.some(function (ch) { return ch.key === v.channelKey; });
    }).sort(byNewest);
    if (orphans.length) groups.push(orphans);
    var out = [];
    var max = groups.reduce(function (m, g) { return Math.max(m, g.length); }, 0);
    for (var i = 0; i < max; i++) {
      groups.forEach(function (g) { if (g[i]) out.push(g[i]); });
    }
    return out;
  }

  function ytData(media) {
    media = media || {};
    if (!media.channels && media.media) media = media.media; // aceita o seed inteiro
    var channels = (Array.isArray(media.channels) ? media.channels : [])
      .map(fixChannel)
      .filter(function (c) { return c.platform === 'youtube'; });
    var videos = dedupeVideos(Array.isArray(media.videos) ? media.videos : []);
    return { channels: channels, videos: videos };
  }

  function channelRailHtml(channels, activeKey) {
    var html = '<div class="balls-wrap"><button type="button" class="balls-arrow balls-arrow--prev" aria-label="Voltar canais" onclick="this.parentElement.querySelector(\'.spp-yt-channels\').scrollBy({left:-420,behavior:\'smooth\'})">‹</button><div class="spp-yt-channels" role="group" aria-label="Filtrar vídeos por canal">' +
      '<button type="button" class="spp-yt-channel' + (!activeKey ? ' is-active' : '') + '" ' +
        'data-yt-filter="" aria-pressed="' + (!activeKey ? 'true' : 'false') + '" ' +
        'aria-label="Mostrar vídeos de todos os canais">' +
        '<span class="spp-yt-channel-circle spp-yt-channel-circle--all" aria-hidden="true">▶</span>' +
        '<span class="spp-yt-channel-name">Todos</span></button>';
    channels.forEach(function (ch) {
      var active = activeKey === ch.key;
      html += '<button type="button" class="spp-yt-channel' + (active ? ' is-active' : '') + '" ' +
        'data-yt-filter="' + esc(ch.key) + '" aria-pressed="' + (active ? 'true' : 'false') + '" ' +
        'aria-label="Filtrar vídeos de ' + esc(ch.name) + '">' +
        avatarHtml(ch, 'spp-yt-channel-circle') +
        '<span class="spp-yt-channel-name">' + esc(ch.name) + '</span></button>';
    });
    return html + '</div><button type="button" class="balls-arrow balls-arrow--next" aria-label="Ver mais canais" onclick="this.parentElement.querySelector(\'.spp-yt-channels\').scrollBy({left:420,behavior:\'smooth\'})">›</button></div>';
  }

  function carouselHtml(list, emptyText) {
    if (!list.length) {
      return '<div class="empty-state spp-yt-empty"><b>Sem vídeos no momento</b>' +
        esc(emptyText || 'Nenhum vídeo disponível agora.') + '</div>';
    }
    return list.map(videoThumb).join('');
  }

  /* Linhas de vídeo (opts.rows: 2 na prévia da Home; padrão 1 na
     seção YOUTUBE completa). Com 2 linhas, as DUAS alternam os
     canais em round-robin: a 1ª leva o 1º, 3º, 5º… vídeo de cada
     canal e a 2ª o 2º, 4º, 6º… (cada canal do mais novo p/ o mais
     antigo) — assim nenhuma linha vira "só dois canais". Com um
     canal filtrado, as linhas alternam os vídeos dele. opts.limit
     é o teto TOTAL somando as linhas. */
  function videoRows(videos, channels, opts, activeKey) {
    var rows = (opts && opts.rows === 2) ? [[], []] : [[]];
    var limit = (opts && opts.limit > 0) ? opts.limit : 0;
    if (activeKey) {
      var mine = videos.filter(function (v) { return v.channelKey === activeKey; }).sort(byNewest);
      mine.forEach(function (v, i) { rows[rows.length === 2 ? i % 2 : 0].push(v); });
    } else if (rows.length === 2) {
      var groups = channels.map(function (ch) {
        return videos.filter(function (v) { return v.channelKey === ch.key; }).sort(byNewest);
      });
      var orphans = videos.filter(function (v) {
        return !channels.some(function (ch) { return ch.key === v.channelKey; });
      }).sort(byNewest);
      if (orphans.length) groups.push(orphans);
      var max = groups.reduce(function (m, g) { return Math.max(m, g.length); }, 0);
      for (var i = 0; i < max; i++) {
        groups.forEach(function (g) { if (g[i]) rows[i % 2].push(g[i]); });
      }
    } else {
      rows[0] = roundRobin(videos, channels);
    }
    if (limit > 0) {
      if (rows.length === 2) {
        var perRow = Math.ceil(limit / 2);
        rows = [rows[0].slice(0, perRow), rows[1].slice(0, perRow)];
        while (rows[0].length + rows[1].length > limit && rows[1].length) rows[1].pop();
      } else {
        rows[0] = rows[0].slice(0, limit);
      }
    }
    return rows;
  }

  function rowsHtml(videos, channels, opts, activeKey, emptyText) {
    var rows = videoRows(videos, channels, opts, activeKey);
    var total = rows.reduce(function (n, r) { return n + r.length; }, 0);
    if (!total) {
      return '<div class="spp-carousel spp-yt-carousel" data-yt-carousel role="list" ' +
        'aria-label="Vídeos do YouTube">' + carouselHtml([], emptyText) + '</div>';
    }
    return rows.filter(function (r) { return r.length; }).map(function (row, i) {
      return '<div class="spp-carousel spp-yt-carousel' +
        (rows.length === 2 ? ' spp-yt-carousel--row' + (i + 1) : '') +
        '" data-yt-carousel role="list" aria-label="Vídeos do YouTube' +
        (rows.length === 2 ? ' — linha ' + (i + 1) + ' de 2' : '') + '">' +
        carouselHtml(row) + '</div>';
    }).join('');
  }

  /* HTML puro da seção YouTube (carrossel + rail de canais).
     Quem usar isto num template maior precisa chamar
     App.bindYoutubeSection(root, media) depois de inserir. */
  function youtubeSectionHtml(media, opts) {
    opts = opts || {};
    var data = ytData(media);
    if (!data.channels.length && !data.videos.length) return '';
    var html = '<section class="spp-yt' + (opts.rows === 2 ? ' spp-yt--2rows' : '') +
      '" data-yt-section aria-label="YouTube">';
    if (opts.showTitle !== false) {
      html += '<h3 class="spp-yt-title">' + esc(opts.title || 'YouTube') + '</h3>';
    }
    html += '<div class="spp-yt-rows" data-yt-rows>' +
        rowsHtml(data.videos, data.channels, opts, null) + '</div>' +
      '<p class="spp-yt-filter-note" data-yt-note hidden></p>' +
      channelRailHtml(data.channels, null) +
      '</section>';
    return html;
  }

  /* Liga filtro de canais + player numa seção já inserida.
     Filtro: tocar num canal mostra só os vídeos dele; tocar de
     novo no mesmo canal (ou em "Todos") volta para todos,
     alternando entre canais (round-robin). */
  function bindYoutubeSection(root, media, opts) {
    if (!root) return;
    opts = opts || {};
    var section = root.querySelector ? (root.querySelector('[data-yt-section]') || root) : root;
    if (!section || section.__sppYtBound) return;
    section.__sppYtBound = true;
    var data = ytData(media);
    var activeKey = null;

    function applyFilter(key) {
      activeKey = key || null;
      var rowsBox = section.querySelector('[data-yt-rows]');
      var note = section.querySelector('[data-yt-note]');
      if (rowsBox) {
        rowsBox.innerHTML = rowsHtml(data.videos, data.channels, opts, activeKey,
          'Este canal não tem vídeos recentes por aqui. Toque em "Todos" para voltar.');
        rowsBox.querySelectorAll('[data-yt-carousel]').forEach(function (c) {
          c.scrollLeft = 0;
        });
      }
      section.querySelectorAll('[data-yt-filter]').forEach(function (btn) {
        var on = (btn.getAttribute('data-yt-filter') || null) === activeKey ||
          (!activeKey && !btn.getAttribute('data-yt-filter'));
        btn.classList.toggle('is-active', !!on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (note) {
        var ch = data.channels.filter(function (c) { return c.key === activeKey; })[0];
        if (ch) {
          note.hidden = false;
          note.innerHTML = 'Mostrando vídeos de <strong>' + esc(ch.name) + '</strong>' +
            (ch.profileUrl
              ? ' · <a href="' + esc(ch.profileUrl) + '" target="_blank" rel="noopener noreferrer">Abrir canal ↗</a>'
              : '');
        } else {
          note.hidden = true;
          note.innerHTML = '';
        }
      }
    }

    section.addEventListener('click', function (ev) {
      var filterBtn = ev.target.closest ? ev.target.closest('[data-yt-filter]') : null;
      if (filterBtn && section.contains(filterBtn)) {
        var key = filterBtn.getAttribute('data-yt-filter') || null;
        applyFilter(key === activeKey ? null : key); // toque de novo limpa
        return;
      }
      var btn = ev.target.closest ? ev.target.closest('[data-video-id]') : null;
      if (!btn || !section.contains(btn)) return;
      var id = btn.getAttribute('data-video-id');
      var title = btn.getAttribute('data-video-title') || 'Vídeo do YouTube';
      if (!id) return;
      var frame = document.createElement('div');
      frame.className = 'spp-video-player';
      frame.innerHTML =
        '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
        '?rel=0" title="' + esc(title) + '" allow="accelerometer; autoplay; ' +
        'clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
        'allowfullscreen loading="lazy"></iframe>';
      btn.replaceWith(frame);
    });
  }

  /* Renderiza a seção YouTube dentro de um container.
     media pode ser seed.media, o seed inteiro ou omitido
     (aí carrega o seed). É o ponto de ligação da Home. */
  async function renderYoutubeSection(container, media, opts) {
    ensureStylesheet();
    if (!container) return;
    if (!media) {
      var seed = await App.data.loadSeed();
      media = (seed && seed.media) || {};
    }
    container.innerHTML = youtubeSectionHtml(media, opts);
    bindYoutubeSection(container, media, opts);
  }

  /* ---------- v20: páginas SEPARADAS por rede ----------
     "Ver tudo" do YouTube abre SÓ YouTube; idem X e Instagram.
     Nada de misturar as três numa página só (pedido do Zed). */
  function backHead(title, subtitle) {
    return '<div class="social-page-head">' +
      '<button type="button" class="social-back" data-social-back aria-label="Voltar">‹</button>' +
      '<div><h2>' + esc(title) + '</h2>' +
      (subtitle ? '<p class="muted small">' + esc(subtitle) + '</p>' : '') +
      '</div></div>';
  }
  function bindBack(el) {
    var b = el.querySelector('[data-social-back]');
    if (b) b.addEventListener('click', function () {
      if (window.history.length > 1) window.history.back();
      else if (window.App && App.goTo) App.goTo('home');
    });
  }
  function bindVideoClicks(el) {
    el.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('[data-video-id]') : null;
      if (!btn || !el.contains(btn)) return;
      var id = btn.getAttribute('data-video-id');
      if (!id) return;
      var frame = document.createElement('div');
      frame.className = 'spp-video-player social-video-player';
      frame.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' +
        encodeURIComponent(id) + '?rel=0" title="' +
        esc(btn.getAttribute('data-video-title') || 'Vídeo do YouTube') +
        '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; ' +
        'gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>';
      btn.replaceWith(frame);
    });
  }
  async function loadMedia(el, title) {
    ensureStylesheet();
    el.innerHTML = backHead(title) + '<div class="loading">Carregando…</div>';
    bindBack(el);
    var seed = await App.data.loadSeed();
    return (seed && seed.media) || {};
  }
  function channelsOf(media, platform) {
    return (Array.isArray(media.channels) ? media.channels : [])
      .map(fixChannel).filter(function (c) { return c.platform === platform; });
  }

  async function renderYoutubePage(el) {
    var media;
    try { media = await loadMedia(el, 'YouTube'); }
    catch (e) { el.innerHTML = backHead('YouTube') + '<div class="notice error">Não foi possível carregar os vídeos.</div>'; bindBack(el); return; }
    var data = ytData(media);
    var html = backHead('YouTube', 'Todos os vídeos dos canais que cobrem o Tricolor.');
    if (!data.videos.length) {
      html += '<div class="empty-state"><b>Nenhum vídeo no momento</b>Volte em breve.</div>';
    } else {
      var recent = data.videos.slice().sort(byNewest);
      html += '<h3 class="spp-social-title">Mais recentes</h3>' +
        '<div class="social-video-grid">' + recent.map(videoThumb).join('') + '</div>';
      data.channels.forEach(function (ch) {
        var mine = data.videos.filter(function (v) { return v.channelKey === ch.key; }).sort(byNewest);
        if (!mine.length) return;
        html += '<h3 class="spp-social-title">' + esc(ch.name) + '</h3>' +
          '<div class="spp-carousel spp-yt-carousel" role="list" aria-label="Vídeos de ' + esc(ch.name) + '">' +
          mine.map(videoThumb).join('') + '</div>' +
          (ch.profileUrl ? '<p class="muted small"><a href="' + esc(ch.profileUrl) +
            '" target="_blank" rel="noopener noreferrer">Abrir canal no YouTube ↗</a></p>' : '');
      });
    }
    html += '<p class="muted small spp-yt-footnote">Vídeos podem estar desatualizados até a próxima atualização.</p>';
    el.innerHTML = html; bindBack(el); bindVideoClicks(el);
  }

  async function renderXPage(el) {
    var media;
    try { media = await loadMedia(el, 'X · Setoristas'); }
    catch (e) { el.innerHTML = backHead('X · Setoristas') + '<div class="notice error">Não foi possível carregar.</div>'; bindBack(el); return; }
    var posts = (Array.isArray(media.xPosts) ? media.xPosts : []).slice()
      .sort(function (a, b) { return String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')); });
    var profiles = channelsOf(media, 'x');
    var html = backHead('X · Setoristas', 'Quem cobre o Tricolor no X.');
    if (posts.length) {
      html += '<h3 class="spp-social-title">Posts recentes</h3><div class="social-post-list">' +
        posts.map(function (p) {
          return '<a class="social-card x-card social-post-card pressable" href="' + esc(p.url) +
            '" target="_blank" rel="noopener noreferrer">' +
            '<span class="social-author">' + esc(p.author) + ' <i>' + esc(p.handle) + '</i></span>' +
            '<span class="social-text social-text--full">' + esc(p.text) + '</span>' +
            '<span class="social-date">' + esc(fmtDate(p.publishedAt)) + ' · ver no X ›</span></a>';
        }).join('') + '</div>';
    }
    html += '<h3 class="spp-social-title">Perfis</h3>';
    html += profiles.length
      ? '<div class="spp-channel-list">' + profiles.map(function (ch) {
          return channelCard(ch, { openLabel: 'Ver no X' }); }).join('') + '</div>'
      : '<div class="empty-state"><b>Nenhum perfil de X disponível</b></div>';
    el.innerHTML = html; bindBack(el);
  }

  async function renderInstagramPage(el) {
    var media;
    try { media = await loadMedia(el, 'Instagram'); }
    catch (e) { el.innerHTML = backHead('Instagram') + '<div class="notice error">Não foi possível carregar.</div>'; bindBack(el); return; }
    var posts = (Array.isArray(media.instagramPosts) ? media.instagramPosts : []).slice()
      .sort(function (a, b) { return String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')); });
    var profiles = channelsOf(media, 'instagram').sort(function (a, b) {
      if (a.name === 'FanHub - São Paulo FC') return -1;
      if (b.name === 'FanHub - São Paulo FC') return 1;
      return String(a.name).localeCompare(String(b.name), 'pt-BR');
    });
    var html = backHead('Instagram', 'O Tricolor no Instagram.');
    if (posts.length) {
      html += '<h3 class="spp-social-title">Posts recentes</h3><div class="social-ig-grid">' +
        posts.map(function (p) {
          return '<a class="social-card ig-card social-post-card pressable" href="' + esc(p.url) +
            '" target="_blank" rel="noopener noreferrer">' +
            (p.imageUrl ? '<img src="' + esc(p.imageUrl) + '" alt="" loading="lazy">' : '') +
            '<span class="social-author">' + esc(p.author) + ' <i>' + esc(p.handle) + '</i></span>' +
            '<span class="social-caption">' + esc(p.caption) + '</span>' +
            '<span class="social-date">' + esc(fmtDate(p.publishedAt)) + ' · ver no Instagram ›</span></a>';
        }).join('') + '</div>';
    }
    html += '<h3 class="spp-social-title">Perfis</h3>';
    html += profiles.length
      ? '<div class="spp-channel-list">' + profiles.map(function (ch) {
          return channelCard(ch, { openLabel: 'Abrir no Instagram' }); }).join('') + '</div>'
      : '<div class="empty-state"><b>Nenhum perfil de Instagram disponível</b></div>';
    el.innerHTML = html; bindBack(el);
  }

  /* Rota legada 'setoristas' vira só YouTube (sem misturar redes). */
  var renderSetoristas = renderYoutubePage;

  App.renderSetoristas = renderSetoristas;
  App.renderYoutube = renderSetoristas;
  window.renderSetoristas = renderSetoristas;
  App.renderYoutubeSection = renderYoutubeSection;
  App.youtubeSectionHtml = youtubeSectionHtml;
  App.bindYoutubeSection = bindYoutubeSection;
  App.registerScreen('setoristas', renderSetoristas);
  App.registerScreen('youtube', renderYoutubePage);
  App.registerScreen('x', renderXPage);
  App.registerScreen('instagram', renderInstagramPage);
})();

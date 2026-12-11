/* ============================================================
   São Paulo Prime — screens-setoristas.js (frente d, rodada 2)
   Tela Setoristas: galerias YouTube, X e Instagram.
   Registra por cima do stub em app.js via App.registerScreen.
   Carregar DEPOIS de app.js.

   Dados: SÓ seed.json (App.data.loadSeed()) — nada inventado.
   - YouTube: canais + vídeos do seed (media.channels /
     media.videos). Thumbnail do seed; ao tocar, embed OFICIAL
     do YouTube (youtube-nocookie.com/embed) assistível
     dentro do app. Vídeos deduplicados por videoId E por
     título normalizado (o mesmo vídeo republicado em dois
     canais aparece uma só vez).
   - X: perfis do seed; a prévia de posts NÃO é embutida —
     card limpo "ver no X" com link para o perfil.
   - Instagram: perfis do seed, São Paulo Prime primeiro.
     O handle do São Paulo Prime é @saopauloprime.app
     (https://www.instagram.com/saopauloprime.app/).
   - Exposto como App.renderSetoristas / window.renderSetoristas
     (renderSetoristas(container, ctx)) para a tela Mais poder
     embutir a galeria.
   Estilos próprios em screens-setoristas.css, já ligado pelo
   index.html (a injeção aqui é só fallback, como em Jogos).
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

  /* Correção do handle do São Paulo Prime no Instagram:
     o seed traz @saopauloprime sem link; o perfil certo é
     @saopauloprime.app (ver patch de dados da rodada 2). */
  function fixChannel(ch) {
    if (ch && ch.key === 'instagram:saopauloprime') {
      return {
        key: ch.key,
        platform: ch.platform,
        name: ch.name || 'São Paulo Prime',
        handle: '@saopauloprime.app',
        profileUrl: 'https://www.instagram.com/saopauloprime.app/',
        avatarUrl: ch.avatarUrl || null,
        blurb: ch.blurb || null
      };
    }
    return ch;
  }

  function avatarHtml(ch, cls) {
    if (ch.avatarUrl) {
      return '<img class="' + cls + '" src="' + esc(ch.avatarUrl) + '" alt="Foto de ' +
        esc(ch.name) + '" loading="lazy" onerror="this.outerHTML=\'<span class=&quot;' + cls +
        ' spp-avatar-fallback&quot; aria-hidden=&quot;true&quot;>' + esc(initials(ch.name)) + '</span>' + '">';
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
    return '<button type="button" class="spp-video" data-video-id="' + esc(v.videoId) + '" ' +
      'data-video-title="' + esc(v.title) + '" aria-label="Assistir: ' + esc(v.title) + '">' +
      '<span class="spp-video-thumb">' +
        '<img src="' + esc(v.thumbUrl) + '" alt="" loading="lazy">' +
        '<span class="spp-video-play" aria-hidden="true">▶</span>' +
      '</span>' +
      '<span class="spp-video-title">' + esc(v.title) + '</span>' +
      '<span class="spp-video-meta">' + esc(v.channelName) +
        (v.publishedAt ? ' · ' + fmtDate(v.publishedAt) : '') + '</span>' +
    '</button>';
  }

  // Deduplica por videoId e por título normalizado (mesmo vídeo
  // republicado em canais diferentes). Mantém a primeira ocorrência.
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

  async function renderSetoristas(el, ctx) {
    ensureStylesheet();
    if (!el) return;
    el.innerHTML = '<h2>Setoristas</h2><div class="loading">Carregando setoristas…</div>';
    var seed;
    try {
      seed = await App.data.loadSeed();
    } catch (err) {
      el.innerHTML = '<h2>Setoristas</h2><div class="notice error">Não foi possível carregar os dados. Verifique a conexão e tente novamente.</div>';
      return;
    }
    var media = (seed && seed.media) || {};
    var channels = (Array.isArray(media.channels) ? media.channels : []).map(fixChannel);
    var videos = dedupeVideos(Array.isArray(media.videos) ? media.videos : []);

    var yt = channels.filter(function (c) { return c.platform === 'youtube'; });
    var x = channels.filter(function (c) { return c.platform === 'x'; });
    var ig = channels.filter(function (c) { return c.platform === 'instagram'; });
    // São Paulo Prime primeiro na galeria do Instagram.
    ig.sort(function (a, b) {
      if (a.name === 'São Paulo Prime') return -1;
      if (b.name === 'São Paulo Prime') return 1;
      return String(a.name).localeCompare(String(b.name), 'pt-BR');
    });

    var html = '<h2>Setoristas</h2>' +
      '<p class="muted small">Canais e perfis que cobrem o Tricolor. ' +
      'App de torcedores — não oficial.</p>';

    /* ---- YouTube ---- */
    html += '<h3>YouTube</h3>';
    if (!yt.length && !videos.length) {
      html += '<div class="empty-state"><b>Nenhum canal de YouTube disponível</b>' +
        'Nenhum canal disponível no momento.</div>';
    } else {
      html += '<div class="spp-channel-list">' +
        yt.map(function (ch) { return channelCard(ch, { openLabel: 'Abrir canal' }); }).join('') +
        '</div>';
      yt.forEach(function (ch) {
        var list = videos.filter(function (v) { return v.channelKey === ch.key; });
        if (!list.length) return;
        html += '<h4 class="spp-carousel-title">' + esc(ch.name) + '</h4>' +
          '<div class="spp-carousel" role="list" aria-label="Vídeos de ' + esc(ch.name) + '">' +
          list.map(videoThumb).join('') + '</div>';
      });
      var orphanVideos = videos.filter(function (v) {
        return !yt.some(function (ch) { return ch.key === v.channelKey; });
      });
      if (orphanVideos.length) {
        html += '<h4 class="spp-carousel-title">Outros vídeos</h4>' +
          '<div class="spp-carousel" role="list">' +
          orphanVideos.map(videoThumb).join('') + '</div>';
      }
      if (!videos.length) {
        html += '<div class="empty-state"><b>Sem vídeos no momento</b>' +
          'Os canais estão listados acima.</div>';
      }
    }

    /* ---- X: card limpo, sem prévia embutida ---- */
    html += '<h3>X (Twitter)</h3>' +
      '<p class="muted small">Acompanhe os setoristas no X.</p>';
    if (!x.length) {
      html += '<div class="empty-state"><b>Nenhum perfil de X disponível</b>' +
        'Nenhum perfil disponível no momento.</div>';
    } else {
      html += '<div class="spp-channel-list">' +
        x.map(function (ch) { return channelCard(ch, { openLabel: 'Ver no X' }); }).join('') +
        '</div>';
    }

    /* ---- Instagram ---- */
    html += '<h3>Instagram</h3>';
    if (!ig.length) {
      html += '<div class="empty-state"><b>Nenhum perfil de Instagram disponível</b>' +
        'Nenhum perfil disponível no momento.</div>';
    } else {
      html += '<div class="spp-channel-list">' +
        ig.map(function (ch) { return channelCard(ch, { openLabel: 'Abrir no Instagram' }); }).join('') +
        '</div>';
    }

    html += '<p class="muted small">Canais e vídeos podem estar desatualizados até a próxima atualização.</p>';

    el.innerHTML = html;

    // Toque no vídeo: troca a miniatura pelo embed oficial do YouTube,
    // assistível dentro do app (sem sair da tela).
    el.onclick = function (ev) {
      var btn = ev.target.closest ? ev.target.closest('[data-video-id]') : null;
      if (!btn || !el.contains(btn)) return;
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
    };
  }

  // Exposto para a tela Mais embutir a galeria: renderSetoristas(container, ctx).
  App.renderSetoristas = renderSetoristas;
  window.renderSetoristas = renderSetoristas;
  App.registerScreen('setoristas', renderSetoristas);
})();

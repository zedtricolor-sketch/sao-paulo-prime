/* ============================================================
   São Paulo Prime — screens-setoristas.js (frente d)
   Tela Setoristas: galerias YouTube, X e Instagram.
   Registra por cima do stub em app.js via App.registerScreen.
   Carregar DEPOIS de app.js (ver INTEGRATION.md).

   Dados: SÓ seed.json (App.data.loadSeed()) — nada inventado.
   - YouTube: canais + vídeos do seed (media.channels / media.videos).
     Thumbnail do seed; ao tocar, embed OFICIAL do YouTube
     (youtube-nocookie.com/embed) assistível dentro do app.
   - X: perfis do seed; a prévia de posts NÃO é embutida — o X
     retornou 429 nos testes — o toque abre o perfil no X.
   - Instagram: perfis do seed, São Paulo Prime primeiro; o toque
     abre o perfil fora do app. O perfil "São Paulo Prime" não tem
     profileUrl no seed: o card fica sem link e avisa isso.
   ============================================================ */
(function () {
  'use strict';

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
    return '<div class="spp-channel-card spp-channel-card--nolink">' + inner +
      '<span class="spp-channel-open muted small">Link do perfil não registrado no seed</span></div>';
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

  App.registerScreen('setoristas', async function (el) {
    el.innerHTML = '<h2>Setoristas</h2><div class="loading">Carregando setoristas…</div>';
    var seed = await App.data.loadSeed();
    var media = (seed && seed.media) || {};
    var channels = Array.isArray(media.channels) ? media.channels : [];
    var videos = Array.isArray(media.videos) ? media.videos : [];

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
      html += '<div class="empty-state"><b>Nenhum canal de YouTube no seed</b>' +
        'Nenhum canal foi registrado na extração do protótipo.</div>';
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
        html += '<div class="empty-state"><b>Sem vídeos no seed</b>' +
          'Os canais estão listados acima, mas nenhum vídeo foi registrado.</div>';
      }
    }

    /* ---- X ---- */
    html += '<h3>X (Twitter)</h3>' +
      '<div class="notice">A prévia de posts do X não é embutida no app ' +
      '(o X retornou erro 429 nos testes). Toque no perfil para abrir no X.</div>';
    if (!x.length) {
      html += '<div class="empty-state"><b>Nenhum perfil de X no seed</b>' +
        'Nenhum perfil foi registrado na extração do protótipo.</div>';
    } else {
      html += '<div class="spp-channel-list">' +
        x.map(function (ch) { return channelCard(ch, { openLabel: 'Abrir no X' }); }).join('') +
        '</div>';
    }

    /* ---- Instagram ---- */
    html += '<h3>Instagram</h3>';
    if (!ig.length) {
      html += '<div class="empty-state"><b>Nenhum perfil de Instagram no seed</b>' +
        'Nenhum perfil foi registrado na extração do protótipo.</div>';
    } else {
      html += '<div class="spp-channel-list">' +
        ig.map(function (ch) { return channelCard(ch, { openLabel: 'Abrir no Instagram' }); }).join('') +
        '</div>';
    }

    html += '<p class="muted small">Fonte: seed extraído do protótipo em ' +
      esc((seed && seed.generated_at) ? fmtDate(seed.generated_at) : '10/dez/2026') +
      '. Canais e vídeos podem estar desatualizados até o próximo refresh.</p>';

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
  });
})();

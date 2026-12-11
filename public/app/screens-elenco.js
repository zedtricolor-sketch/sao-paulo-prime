/* ============================================================
   São Paulo Prime — screens-elenco.js (rodada visual 2)
   Tela Elenco: lista do elenco do seed agrupada por posição
   (Goleiros, Defensores, Meio-campistas, Atacantes), cada linha
   com foto (headshot do seed ou iniciais), nome, posição e camisa.
   Registra via App.registerScreen (ver app.js).
   ============================================================ */
(function () {
  'use strict';

  var GROUPS = [
    { id: 'GOL', label: 'Goleiros' },
    { id: 'DEF', label: 'Defensores' },
    { id: 'MEI', label: 'Meio-campistas' },
    { id: 'ATA', label: 'Atacantes' }
  ];
  var POSITION_PT = {
    Goalkeeper: 'Goleiro',
    Defender: 'Defensor',
    Midfielder: 'Meio-campista',
    Forward: 'Atacante'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function positionPt(p) {
    if (!p) return '';
    return POSITION_PT[p.position] || p.position || '';
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  document.addEventListener('error', function (ev) {
    var img = ev.target;
    if (!img || img.tagName !== 'IMG' || !img.hasAttribute('data-player-initials')) return;
    var span = document.createElement('span');
    span.className = 'esc-avatar esc-avatar--40 esc-avatar-fallback';
    span.textContent = img.getAttribute('data-player-initials');
    img.replaceWith(span);
  }, true);

  function avatarHtml(p) {
    if (p.photoUrl) {
      return '<img class="esc-avatar esc-avatar--40" src="' + esc(p.photoUrl) +
        '" alt="" loading="lazy" data-player-initials="' + esc(initials(p.name)) + '">';
    }
    return '<span class="esc-avatar esc-avatar--40 esc-avatar-fallback">' +
      esc(initials(p.name)) + '</span>';
  }

  async function renderElenco(el) {
    el.innerHTML = '<h2>Elenco</h2><div class="loading">Carregando elenco…</div>';
    var seed = await App.data.loadSeed();
    var players = (seed && Array.isArray(seed.players)) ? seed.players : [];

    var html = '<h2 class="elenco-title">Elenco</h2>' +
      '<p class="muted small elenco-subtitle">' + players.length + ' jogadores</p>';

    GROUPS.forEach(function (g) {
      var list = players
        .filter(function (p) { return p.positionGroup === g.id; })
        .slice()
        .sort(function (a, b) {
          var ja = a.jersey == null ? 999 : a.jersey;
          var jb = b.jersey == null ? 999 : b.jersey;
          return ja - jb;
        });
      if (!list.length) return;
      html += '<h3 class="elenco-group-title">' + esc(g.label) + ' (' + list.length + ')</h3>' +
        '<div class="elenco-list">' + list.map(function (p) {
          return '<div class="elenco-row">' + avatarHtml(p) +
            '<span class="elenco-info"><strong>' + esc(p.name) + '</strong>' +
            '<span class="muted small">' + esc(positionPt(p)) +
            (p.jersey != null ? ' · #' + esc(p.jersey) : '') + '</span></span>' +
            (p.jersey != null
              ? '<span class="elenco-jersey">' + esc(p.jersey) + '</span>'
              : '') +
            '</div>';
        }).join('') + '</div>';
    });

    if (!players.length) {
      html += '<div class="empty-state"><b>Elenco indisponível</b>' +
        'Não foi possível carregar a lista de jogadores agora.</div>';
    }

    el.innerHTML = html;
  }

  App.renderElenco = renderElenco;
  App.registerScreen('elenco', renderElenco);
})();

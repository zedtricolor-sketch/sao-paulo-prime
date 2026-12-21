/* ============================================================
   COMUNIDADE (2026-12-21) — salas do chat da torcida.
   Etapa atual: tela das 4 salas em preparação (o chat em tempo
   real liga depois da ativação do Cloudflare R2 e da migração
   do banco). Nada aqui finge conversa funcionando.

   Não lidas: contador por sala em localStorage
   ('fanhub-chat-unread-v1', JSON {sala: n}). Quando o chat
   ligar, ele grava aqui (ou chama App.communityUnread.setRoom)
   e o balãozinho da barra + o badge de cada sala mostram o
   número real. Sem mensagens, o total é 0 e o balão fica
   oculto — nunca número inventado.
   ============================================================ */
(function () {
  'use strict';
  var App = window.App;
  if (!App || !App.registerScreen) return;

  var UNREAD_KEY = 'fanhub-chat-unread-v1';
  var ROOMS = [
    {
      id: 'avisos', name: 'Avisos',
      desc: 'Recados oficiais do FanHub. Só a administração posta.',
      icon: '<path d="M4 11v3l13 5V5L4 11z"/><path d="M7 14.5V19a1.5 1.5 0 0 0 3 0v-3.2"/>'
    },
    {
      id: 'arquibancada', name: 'Arquibancada',
      desc: 'A conversa geral da torcida, todo dia.',
      icon: '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/>'
    },
    {
      id: 'jogo-da-semana', name: 'Jogo da semana',
      desc: 'A sala do próximo jogo: esquenta antes, explode no gol.',
      icon: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8.2 14.6 10v3.1L12 15l-2.6-1.9V10zM12 3.5v4.7M15.9 5.6l-1.3 4.4M20.5 9.4l-4.3.9M8.1 5.6l1.3 4.4M3.5 9.4l4.3.9"/>',
      jogo: true
    },
    {
      id: 'resenha', name: 'Resenha',
      desc: 'Papo livre, figurinha e zoeira saudável.',
      icon: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2"/><circle cx="9" cy="10" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="10" r=".9" fill="currentColor" stroke="none"/>'
    }
  ];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function readUnread() {
    try {
      var raw = window.localStorage.getItem(UNREAD_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return (obj && typeof obj === 'object') ? obj : {};
    } catch (e) { return {}; }
  }
  function roomUnread(unread, id) {
    var n = parseInt(unread && unread[id], 10);
    return (isFinite(n) && n > 0) ? n : 0;
  }
  function fmtBadge(n) { return n > 99 ? '99+' : String(n); }

  // API para o chat (quando ligar) e para a barra de navegação.
  App.communityUnread = {
    get: function () {
      var unread = readUnread(), total = 0;
      ROOMS.forEach(function (r) { total += roomUnread(unread, r.id); });
      return total;
    },
    setRoom: function (roomId, count) {
      var unread = readUnread();
      unread[roomId] = Math.max(0, parseInt(count, 10) || 0);
      try { window.localStorage.setItem(UNREAD_KEY, JSON.stringify(unread)); } catch (e) {}
      App.communityUnread.refresh();
    },
    refresh: function () {
      var total = App.communityUnread.get();
      document.querySelectorAll('[data-community-badge]').forEach(function (el) {
        el.textContent = fmtBadge(total);
        el.hidden = total <= 0;
      });
      var item = document.querySelector('.nav-item--comunidade');
      if (item) {
        item.setAttribute('aria-label', total > 0
          ? 'Comunidade, ' + total + (total === 1 ? ' conversa não lida' : ' conversas não lidas')
          : 'Comunidade');
      }
    }
  };

  function nextMatchLine(seed) {
    var m = seed && seed.home && seed.home.nextMatch;
    if (!m || !m.homeTeam || !m.awayTeam) return '';
    var line = m.homeTeam + ' x ' + m.awayTeam;
    if (m.startsAt) {
      var d = new Date(m.startsAt);
      if (!isNaN(d.getTime())) {
        line += ' · ' + d.toLocaleDateString('pt-BR', {
          day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo'
        }) + ' às ' + d.toLocaleTimeString('pt-BR', {
          hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo'
        });
      }
    }
    if (m.competition) line += ' · ' + m.competition;
    return line;
  }

  function render(el) {
    var unread = readUnread();
    function roomsHtml(matchLine) {
      return ROOMS.map(function (r) {
        var n = roomUnread(unread, r.id);
        return '<button type="button" class="comunidade-room' +
          (r.jogo ? ' comunidade-room--jogo' : '') +
          '" data-room="' + r.id + '">' +
          '<span class="comunidade-room-ic" aria-hidden="true">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
          r.icon + '</svg></span>' +
          '<span class="comunidade-room-text"><strong>' + esc(r.name) + '</strong>' +
          '<small>' + esc(r.desc) + '</small>' +
          (r.jogo && matchLine
            ? '<span class="comunidade-room-meta">' + esc(matchLine) + '</span>' : '') +
          '</span>' +
          '<span class="comunidade-room-side">' +
          '<span class="comunidade-room-badge" data-room-badge="' + r.id + '"' +
          (n > 0 ? '' : ' hidden') + '>' + fmtBadge(n) + '</span>' +
          '<span class="comunidade-room-soon">Em preparação</span>' +
          '<span class="comunidade-room-chev" aria-hidden="true">›</span>' +
          '</span></button>';
      }).join('');
    }

    el.innerHTML =
      '<div class="comunidade-wrap">' +
      '<div class="comunidade-hero">' +
      '<h2>Comunidade</h2>' +
      '<p>A casa da torcida tricolor dentro do app: conversa em tempo real, ' +
      'só para assinantes, no ritmo do jogo.</p>' +
      '<span class="comunidade-hero-chip">Salas em preparação</span>' +
      '</div>' +
      '<div class="comunidade-rooms">' + roomsHtml('') + '</div>' +
      '<p class="comunidade-note"><strong>Está chegando.</strong> Estamos ' +
      'preparando as salas com o mesmo capricho do resto do FanHub — ' +
      'texto, foto, figurinha e reação, com moderação desde o primeiro dia. ' +
      'Quando abrir, o balãozinho vermelho na barra mostra quantas ' +
      'conversas você ainda não abriu.</p>' +
      '</div>';

    el.querySelectorAll('[data-room]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (App.announce) {
          App.announce('Sala em preparação. A Comunidade abre em breve.');
        }
        var note = el.querySelector('.comunidade-note');
        if (note) note.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    // Nome/data do próximo jogo na sala rotativa (seed real).
    if (App.data && App.data.loadSeed) {
      App.data.loadSeed().then(function (seed) {
        var line = nextMatchLine(seed);
        if (!line) return;
        var rooms = el.querySelector('.comunidade-rooms');
        if (rooms) rooms.innerHTML = roomsHtml(line);
      }).catch(function () {});
    }
    App.communityUnread.refresh();
  }

  App.registerScreen('comunidade', render);
  // Balão da barra correto já na abertura do app.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', App.communityUnread.refresh);
  } else {
    App.communityUnread.refresh();
  }
})();

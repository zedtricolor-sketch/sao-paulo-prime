/* ============================================================
   São Paulo Prime — screens-escalacao.js (frente c, rodada 2)
   Tela Escalação: "Monte sua escalação" — campo verde vertical
   com 11 slots, sheet de escolha por grupo, 5 formações, salvar
   em Supabase public.lineups e "Minhas escalações".
   Registra via App.registerScreen (ver app.js).

   Fontes de dados — NADA inventado:
   - Elenco: seed.json (players: id, name, position, positionGroup,
     jersey, photoUrl). Só 1 jogador tem foto no seed; os demais
     usam iniciais como fallback (nunca foto inventada).
   - Escalações: Supabase public.lineups via App.data.supa()
     (mesmas chamadas de screens-mais.js: insert com user_id,
     title, formation, players, is_public; select/delete do dono).
   - Trocar a formação LIMPA o campo (comportamento do protótipo),
     mas sempre com confirmação antes — nunca em silêncio.
   ============================================================ */
(function () {
  'use strict';

  /* 5 formações do protótipo, do ataque (topo) ao goleiro (base).
     Cada linha: grupo + quantidade de slots naquela linha. */
  var FORMATIONS = {
    '4-3-3': [
      { group: 'ATA', count: 3 },
      { group: 'MEI', count: 3 },
      { group: 'DEF', count: 4 },
      { group: 'GOL', count: 1 }
    ],
    '4-4-2': [
      { group: 'ATA', count: 2 },
      { group: 'MEI', count: 4 },
      { group: 'DEF', count: 4 },
      { group: 'GOL', count: 1 }
    ],
    '4-2-3-1': [
      { group: 'ATA', count: 1 },
      { group: 'MEI', count: 3 },
      { group: 'MEI', count: 2 },
      { group: 'DEF', count: 4 },
      { group: 'GOL', count: 1 }
    ],
    '3-5-2': [
      { group: 'ATA', count: 2 },
      { group: 'MEI', count: 5 },
      { group: 'DEF', count: 3 },
      { group: 'GOL', count: 1 }
    ],
    '5-3-2': [
      { group: 'ATA', count: 2 },
      { group: 'MEI', count: 3 },
      { group: 'DEF', count: 5 },
      { group: 'GOL', count: 1 }
    ]
  };
  var FORMATION_ORDER = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'];
  var GROUP_LABEL = { GOL: 'GOL', DEF: 'DEF', MEI: 'MEI', ATA: 'ATA' };
  var GROUP_NAME = { GOL: 'Goleiro', DEF: 'Defesa', MEI: 'Meio-campo', ATA: 'Ataque' };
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

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  }

  function positionPt(p) {
    if (!p) return '';
    return POSITION_PT[p.position] || POSITION_PT[p.positionGroup] || p.position || '';
  }

  function shortName(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length <= 2) return parts.join(' ');
    return parts[0] + ' ' + parts[1];
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function avatarHtml(p, sizeClass) {
    if (p.photoUrl) {
      return '<img class="esc-avatar ' + sizeClass + '" src="' + esc(p.photoUrl) +
        '" alt="" loading="lazy" onerror="this.outerHTML=\'<span class=&quot;esc-avatar ' +
        sizeClass + ' esc-avatar-fallback&quot;>' + esc(initials(p.name)) + '</span>\'">';
    }
    return '<span class="esc-avatar ' + sizeClass + ' esc-avatar-fallback">' +
      esc(initials(p.name)) + '</span>';
  }

  /* Slots de uma formação: chave grupo-número, linha/coluna no campo. */
  function buildSlots(formation) {
    var rows = FORMATIONS[formation] || FORMATIONS['4-3-3'];
    var counters = { GOL: 0, DEF: 0, MEI: 0, ATA: 0 };
    var slots = [];
    rows.forEach(function (row, rowIdx) {
      for (var c = 0; c < row.count; c++) {
        counters[row.group]++;
        slots.push({
          key: row.group + '-' + counters[row.group],
          group: row.group,
          label: GROUP_LABEL[row.group] || row.group,
          row: rowIdx,
          rows: rows.length,
          col: c,
          cols: row.count
        });
      }
    });
    return slots;
  }

  App.registerScreen('escalacao', async function (el) {
    el.innerHTML = '<h2>Monte sua escalação</h2><div class="loading">Carregando elenco…</div>';
    var seed = await App.data.loadSeed();
    var user = App.data.getUser();
    var players = (seed && Array.isArray(seed.players)) ? seed.players : [];
    var byId = {};
    players.forEach(function (p) { byId[String(p.id)] = p; });

    var formation = '4-3-3';
    var picks = {}; /* slotKey -> playerId (string) */
    var selectedSlot = null;

    function pickedCount() {
      return Object.keys(picks).length;
    }

    function playerInSlot(slotKey) {
      var id = picks[slotKey];
      return id != null ? byId[String(id)] || null : null;
    }

    function playerPickedElsewhere(playerId, exceptSlot) {
      var found = null;
      Object.keys(picks).forEach(function (k) {
        if (k !== exceptSlot && String(picks[k]) === String(playerId)) found = k;
      });
      return found;
    }

    /* ---- Campo ---- */
    function pitchHtml() {
      var slots = buildSlots(formation);
      var html = '<div class="esc-pitch" role="group" aria-label="Campo de escalação">' +
        '<div class="esc-pitch-lines" aria-hidden="true">' +
        '<span class="esc-line esc-line--half"></span>' +
        '<span class="esc-line esc-line--circle"></span>' +
        '<span class="esc-line esc-line--box-top"></span>' +
        '<span class="esc-line esc-line--box-bottom"></span>' +
        '</div>';
      slots.forEach(function (s) {
        var top = ((s.row + 0.5) / s.rows * 100).toFixed(1);
        var left = ((s.col + 0.5) / s.cols * 100).toFixed(1);
        var p = playerInSlot(s.key);
        var isSel = selectedSlot === s.key;
        html += '<button type="button" class="esc-slot' + (isSel ? ' esc-slot--selected' : '') +
          '" data-action="esc-pick" data-slot="' + esc(s.key) + '" data-group="' + esc(s.group) +
          '" style="top:' + top + '%;left:' + left + '%" aria-label="' +
          esc(GROUP_NAME[s.group] || s.group) + ' ' + esc(s.key.split('-')[1]) +
          (p ? ': ' + esc(p.name) : ': vazio') + '">';
        if (p) {
          html += '<span class="esc-slot-circle esc-slot-circle--filled">' +
            esc(p.jersey != null ? p.jersey : '') + '</span>' +
            '<span class="esc-slot-name">' + esc(shortName(p.name)) + '</span>';
        } else {
          html += '<span class="esc-slot-circle">+</span>' +
            '<span class="esc-slot-name">' + esc(s.label) + '</span>';
        }
        html += '</button>';
      });
      html += '</div>';
      return html;
    }

    function pillsHtml() {
      return '<div class="esc-formations" role="group" aria-label="Formação">' +
        FORMATION_ORDER.map(function (f) {
          return '<button type="button" class="esc-formation' + (f === formation ? ' esc-formation--active' : '') +
            '" data-action="esc-formation" data-formation="' + esc(f) + '"' +
            (f === formation ? ' aria-pressed="true"' : '') + '>' + esc(f) + '</button>';
        }).join('') + '</div>';
    }

    function updatePitch() {
      var pitchBox = el.querySelector('[data-pitch]');
      if (pitchBox) pitchBox.innerHTML = pitchHtml();
      var counter = el.querySelector('[data-count]');
      if (counter) counter.textContent = pickedCount() + '/11 escalados';
      var pillsBox = el.querySelector('[data-pills]');
      if (pillsBox) pillsBox.innerHTML = pillsHtml();
    }

    /* ---- Sheet de escolha ---- */
    function openSheet(slotKey) {
      selectedSlot = slotKey;
      var slot = buildSlots(formation).filter(function (s) { return s.key === slotKey; })[0];
      if (!slot) return;
      var box = el.querySelector('[data-sheet]');
      if (!box) return;
      var current = playerInSlot(slotKey);
      var pool = players
        .filter(function (p) { return p.positionGroup === slot.group; })
        .slice()
        .sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'pt-BR'); });
      var html = '<div class="esc-sheet-backdrop" data-action="esc-sheet-close"></div>' +
        '<div class="esc-sheet" role="dialog" aria-label="Escolher ' +
        esc(GROUP_NAME[slot.group] || slot.group) + '">' +
        '<div class="esc-sheet-handle" aria-hidden="true"></div>' +
        '<div class="esc-sheet-head"><strong>Escolher ' +
        esc((GROUP_NAME[slot.group] || slot.group).toLowerCase()) + '</strong>' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="esc-sheet-close">Fechar</button></div>';
      if (current) {
        html += '<button type="button" class="btn btn-ghost btn-block esc-sheet-remove" ' +
          'data-action="esc-remove">Tirar do time — ' + esc(shortName(current.name)) + '</button>';
      }
      if (!pool.length) {
        html += '<p class="muted small esc-sheet-empty">Nenhum jogador disponível para esta posição.</p>';
      } else {
        html += '<div class="esc-picker-list">' + pool.map(function (p) {
          var elsewhere = playerPickedElsewhere(p.id, slotKey);
          var isCurrent = current && String(current.id) === String(p.id);
          return '<button type="button" class="esc-picker-row' +
            (elsewhere ? ' esc-picker-row--taken' : '') +
            (isCurrent ? ' esc-picker-row--current' : '') +
            '" data-action="esc-player" data-player-id="' + esc(p.id) + '"' +
            (elsewhere ? ' disabled aria-disabled="true"' : '') + '>' +
            avatarHtml(p, 'esc-avatar--40') +
            '<span class="esc-picker-info"><strong>' + esc(p.name) + '</strong>' +
            '<span class="muted small">' + esc(positionPt(p)) +
            (p.jersey != null ? ' · #' + esc(p.jersey) : '') + '</span></span>' +
            (isCurrent ? '<span class="badge">No time</span>' :
              (elsewhere ? '<span class="badge grey">Já escalado</span>' : '')) +
            '</button>';
        }).join('') + '</div>';
      }
      html += '</div>';
      box.innerHTML = html;
      updatePitch();
    }

    function closeSheet() {
      var box = el.querySelector('[data-sheet]');
      if (box) box.innerHTML = '';
      selectedSlot = null;
      updatePitch();
    }

    /* ---- Minhas escalações (mesma tabela/chamadas de screens-mais.js) ---- */
    function lineupCard(l) {
      var ps = Array.isArray(l.players) ? l.players : [];
      return '<article class="card esc-lineup" data-lineup-card="' + esc(l.id) + '">' +
        '<div class="row"><strong>' + esc(l.title || 'Minha escalação') + '</strong>' +
        '<span class="badge grey">' + esc(l.formation || '') + '</span>' +
        '<span class="spacer"></span><span class="muted small">' + fmtDate(l.created_at) + '</span></div>' +
        '<p class="small">' + ps.map(function (p) {
          return esc((p.slot ? p.slot + ': ' : '') + (p.player_name || p.name || ''));
        }).join(' · ') + '</p>' +
        '<div class="row">' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="esc-lineup-copy" ' +
        'data-lineup-id="' + esc(l.id) + '">Copiar escalação</button>' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="esc-lineup-delete" ' +
        'data-lineup-id="' + esc(l.id) + '">Apagar</button>' +
        '</div></article>';
    }

    function loadMyLineups() {
      var box = el.querySelector('[data-my-lineups]');
      if (!box) return Promise.resolve();
      var client;
      try { client = App.data.supa(); } catch (e) {
        box.innerHTML = '<div class="notice error">Não foi possível carregar suas escalações: ' +
          esc(e.message) + '</div>';
        return Promise.resolve();
      }
      return client.from('lineups')
        .select('id,title,formation,players,created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .then(function (res) {
          if (res.error) {
            box.innerHTML = '<div class="notice error">Não foi possível carregar suas ' +
              'escalações: ' + esc(res.error.message) + '</div>';
            return;
          }
          var list = res.data || [];
          box.innerHTML = list.length
            ? '<h3>Minhas escalações (' + list.length + ')</h3>' +
              list.map(function (l) { return lineupCard(l); }).join('')
            : '<h3>Minhas escalações</h3>' +
              '<div class="empty-state"><b>Nenhuma escalação salva</b>' +
              'Monte sua escalação no campo acima e salve para vê-la aqui.</div>';
        });
    }

    function showNotice(kind, text) {
      var box = el.querySelector('[data-notice]');
      if (!box) return;
      box.innerHTML = '<div class="notice ' + kind + '">' + esc(text) + '</div>';
    }

    /* ---- Montagem da tela ---- */
    el.innerHTML =
      '<h2>Monte sua escalação</h2>' +
      '<div data-notice></div>' +
      '<div data-pills>' + pillsHtml() + '</div>' +
      '<div class="row esc-counter-row"><span class="esc-counter" data-count>0/11 escalados</span>' +
      '<span class="spacer"></span>' +
      '<button type="button" class="btn btn-ghost btn-small" data-action="esc-clear">Limpar campo</button></div>' +
      '<div data-pitch>' + pitchHtml() + '</div>' +
      '<form data-form="esc-save" class="esc-save-form">' +
      '<label class="mais-field"><span>Nome da escalação</span>' +
      '<input type="text" name="title" maxlength="80" placeholder="Ex.: Meu Tricolor ideal"></label>' +
      '<button type="submit" class="btn btn-block">Salvar</button>' +
      '</form>' +
      '<div data-my-lineups><div class="loading">Carregando suas escalações…</div></div>' +
      '<div data-sheet></div>' +
      '<p class="muted small">São Paulo Prime — app de torcedores, não oficial. ' +
      'Não afiliado ao São Paulo Futebol Clube.</p>';

    loadMyLineups();

    /* ---- Interações (delegadas; atribuição, não addEventListener,
          para não acumular listeners a cada re-render da tela) ---- */
    el.onclick = function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!t || !el.contains(t)) return;
      var action = t.getAttribute('data-action');

      if (action === 'esc-formation') {
        var next = t.getAttribute('data-formation');
        if (!next || next === formation) return;
        if (pickedCount() > 0) {
          if (!window.confirm('Trocar a formação limpa o campo. Continuar?')) return;
          picks = {};
        }
        formation = next;
        selectedSlot = null;
        var sheetBox = el.querySelector('[data-sheet]');
        if (sheetBox) sheetBox.innerHTML = '';
        updatePitch();
        return;
      }

      if (action === 'esc-clear') {
        if (pickedCount() === 0) return;
        if (!window.confirm('Limpar o campo e tirar todos os jogadores?')) return;
        picks = {};
        closeSheet();
        return;
      }

      if (action === 'esc-pick') {
        openSheet(t.getAttribute('data-slot'));
        return;
      }

      if (action === 'esc-sheet-close') {
        closeSheet();
        return;
      }

      if (action === 'esc-remove') {
        if (selectedSlot) delete picks[selectedSlot];
        closeSheet();
        return;
      }

      if (action === 'esc-player') {
        var pid = t.getAttribute('data-player-id');
        if (!selectedSlot || !pid) return;
        if (playerPickedElsewhere(pid, selectedSlot)) {
          showNotice('warn', 'Esse jogador já está em outra posição da escalação.');
          return;
        }
        picks[selectedSlot] = pid;
        closeSheet();
        return;
      }

      if (action === 'esc-lineup-copy') {
        var id = t.getAttribute('data-lineup-id');
        var card = el.querySelector('[data-lineup-card="' + id + '"]');
        var text = card ? card.innerText : '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            showNotice('ok', 'Escalação copiada.');
          }, function () { showNotice('error', 'Não foi possível copiar.'); });
        } else {
          showNotice('error', 'Copiar não é suportado neste navegador.');
        }
        return;
      }

      if (action === 'esc-lineup-delete') {
        if (!window.confirm('Apagar esta escalação?')) return;
        var lid = t.getAttribute('data-lineup-id');
        var client;
        try { client = App.data.supa(); } catch (e) {
          showNotice('error', e.message); return;
        }
        client.from('lineups').delete().eq('id', lid).eq('user_id', user.id)
          .then(function (res) {
            if (res.error) showNotice('error', 'Não foi possível apagar: ' + res.error.message);
            else { showNotice('ok', 'Escalação apagada.'); loadMyLineups(); }
          });
        return;
      }
    };

    el.onsubmit = function (ev) {
      ev.preventDefault();
      var form = ev.target;
      if (!form || form.tagName !== 'FORM') return;
      if (form.getAttribute('data-form') !== 'esc-save') return;

      var title = (form.title.value || '').trim() || 'Minha escalação';
      var slots = buildSlots(formation);
      var picksArr = [];
      var missing = false;
      slots.forEach(function (s) {
        var p = playerInSlot(s.key);
        if (!p) { missing = true; return; }
        picksArr.push({
          slot: s.key, player_id: p.id, player_name: p.name,
          position: p.position || p.positionGroup
        });
      });
      if (missing || picksArr.length !== 11) {
        showNotice('warn', 'Escolha os 11 jogadores para salvar a escalação.');
        return;
      }
      var client;
      try { client = App.data.supa(); } catch (e) {
        showNotice('error', e.message); return;
      }
      client.from('lineups').insert({
        user_id: user.id, title: title, formation: formation,
        players: picksArr, is_public: true
      }).then(function (res) {
        if (res.error) showNotice('error', 'Não foi possível salvar: ' + res.error.message);
        else {
          showNotice('ok', 'Escalação salva.');
          form.reset();
          picks = {};
          updatePitch();
          loadMyLineups();
        }
      });
    };
  });
})();

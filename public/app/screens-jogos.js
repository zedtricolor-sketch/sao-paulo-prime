/* ============================================================
   São Paulo Prime — screens-jogos.js (frente c)
   Tela Jogos: filtro por campeonato, próximos jogos, resultados
   (com painel de detalhe) e tabela do Brasileirão sempre visível.
   Tudo a partir de data/seed.json — NENHUM dado inventado.
   Registra por cima do stub App.renderJogos (app.js) via
   App.registerScreen — este arquivo deve ser carregado DEPOIS
   de app.js (ver INTEGRATION.md).
   ============================================================ */
(function () {
  'use strict';

  /* ---------- utilidades (mesmo padrão de screens-home.js) ---------- */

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

  // Dia registrado no seed (UTC), ex.: "03/dez/2026".
  function fmtDay(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' });
  }

  // Data + hora de Brasília, ex.: "domingo, 10 de janeiro de 2027 · 18h00".
  function fmtDateTimeBRT(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var date = d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
    var time = d.toLocaleTimeString('pt-BR', {
      timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit'
    });
    return date + ' · ' + time;
  }

  function fmtUpdated(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var date = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'short', year: 'numeric' });
    var time = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
    return 'Atualizado em ' + date + ' às ' + time;
  }

  function isHttpUrl(value) {
    return typeof value === 'string' && /^https?:\/\//i.test(value);
  }

  function isSpfc(name) {
    return typeof name === 'string' && name.toLowerCase().indexOf('são paulo') !== -1;
  }

  /* ---------- estado do filtro ---------- */
  // 'all' ou o nome exato do campeonato presente no seed.
  var currentFilter = 'all';

  function competitionsOf(upcoming, results) {
    var seen = {};
    var list = [];
    (upcoming.concat(results)).forEach(function (m) {
      var c = pick(m, 'competition', 'competition');
      if (c && !seen[c]) { seen[c] = true; list.push(c); }
    });
    return list;
  }

  function filtered(list) {
    if (currentFilter === 'all') return list;
    return list.filter(function (m) {
      return pick(m, 'competition', 'competition') === currentFilter;
    });
  }

  /* ---------- cartões de jogo ---------- */

  function matchTeamsHtml(m) {
    var home = pick(m, 'homeTeam', 'home_team') || '';
    var away = pick(m, 'awayTeam', 'away_team') || '';
    return '<span class="' + (isSpfc(home) ? 'team-spfc' : '') + '">' + esc(home) + '</span>' +
      ' <span class="vs">x</span> ' +
      '<span class="' + (isSpfc(away) ? 'team-spfc' : '') + '">' + esc(away) + '</span>';
  }

  function upcomingCardHtml(m) {
    var comp = pick(m, 'competition', 'competition') || '';
    var venue = pick(m, 'venue', 'venue') || '';
    var date = pick(m, 'startsAt', 'starts_at');
    return '<div class="card match-card">' +
      (comp ? '<span class="badge">' + esc(comp) + '</span>' : '') +
      '<p class="match-teams">' + matchTeamsHtml(m) + '</p>' +
      (date ? '<p class="match-date">' + esc(fmtDateTimeBRT(date)) + ' (horário de Brasília)</p>' : '') +
      (venue ? '<p class="muted small">' + esc(venue) + '</p>' : '') +
      '</div>';
  }

  // Resultado: botão que abre o painel de detalhe. O seed NÃO traz
  // estatísticas de jogo (posse de bola, chutes, etc.) nem URL de
  // súmula para nenhum jogo — o painel mostra só placar, data,
  // estádio e campeonato, e diz isso honestamente. Se um dia o seed
  // trouxer estatísticas (m.stats) ou link de súmula (m.reportUrl /
  // m.sourceUrl), o painel passa a exibi-los sem mudar o resto.
  function resultCardHtml(m, idx) {
    var comp = pick(m, 'competition', 'competition') || '';
    var venue = pick(m, 'venue', 'venue') || '';
    var date = pick(m, 'startsAt', 'starts_at');
    var hs = m.homeScore;
    var as = m.awayScore;
    var score = (hs != null && as != null) ? esc(hs) + ' × ' + esc(as) : '—';
    var panelId = 'match-detail-' + idx;
    var detail = '<div class="match-detail" id="' + panelId + '" hidden>' +
      '<p><strong>Placar:</strong> ' + esc(pick(m, 'homeTeam', 'home_team') || '') + ' ' + score + ' ' + esc(pick(m, 'awayTeam', 'away_team') || '') + '</p>' +
      (date ? '<p><strong>Data:</strong> ' + esc(fmtDay(date)) + '</p>' : '') +
      (comp ? '<p><strong>Campeonato:</strong> ' + esc(comp) + '</p>' : '') +
      (venue ? '<p><strong>Estádio:</strong> ' + esc(venue) + '</p>' : '');
    var stats = m.stats || null;
    var reportUrl = pick(m, 'reportUrl', 'report_url') || pick(m, 'sourceUrl', 'source_url') || null;
    if (stats) {
      // Só exibido se o seed trouxer estatísticas — hoje não traz.
      detail += '<p class="match-stats">' + esc(JSON.stringify(stats)) + '</p>';
    } else {
      detail += '<p class="muted small">Estatísticas da partida (posse de bola, chutes, escanteios etc.) não estão no seed — nada foi inventado aqui.</p>';
    }
    if (isHttpUrl(reportUrl)) {
      detail += '<p><a href="' + esc(reportUrl) + '" target="_blank" rel="noopener">Ver súmula na fonte ↗</a></p>';
    }
    detail += '</div>';
    return '<div class="card match-card match-result">' +
      '<button type="button" class="match-result-btn" data-detail="' + panelId + '" aria-expanded="false">' +
      (comp ? '<span class="badge grey">' + esc(comp) + '</span>' : '') +
      '<span class="score-line"><span>' + esc(pick(m, 'homeTeam', 'home_team') || '') + '</span> <strong>' + score + '</strong> <span>' + esc(pick(m, 'awayTeam', 'away_team') || '') + '</span></span>' +
      '<span class="muted small">' + (date ? esc(fmtDay(date)) : '') + (venue ? ' · ' + esc(venue) : '') + '</span>' +
      '<span class="match-detail-hint">Toque para ver detalhes ▾</span>' +
      '</button>' + detail + '</div>';
  }

  /* ---------- tabela ---------- */

  function standingsHtml(standings, meta) {
    if (!standings || standings.length === 0) {
      return '<div class="empty-state"><b>Sem tabela no seed</b>' +
        'A tabela do campeonato ainda não foi carregada.</div>';
    }
    var comp = (meta && meta.competition) || 'Brasileirão Série A';
    var rows = standings.map(function (r) {
      var spfc = isSpfc(r.team);
      return '<tr' + (spfc ? ' class="spfc-row"' : '') + '>' +
        '<td>' + esc(r.position) + '</td>' +
        '<td class="standings-team">' + esc(r.team) + (spfc ? ' ★' : '') + '</td>' +
        '<td><strong>' + esc(r.points) + '</strong></td>' +
        '<td>' + esc(r.played) + '</td>' +
        '<td>' + esc(r.won) + '</td>' +
        '<td>' + esc(r.drawn) + '</td>' +
        '<td>' + esc(r.lost) + '</td>' +
        '<td>' + esc(r.goalsFor) + '</td>' +
        '<td>' + esc(r.goalsAgainst) + '</td>' +
        '<td>' + esc(r.goalDiff) + '</td>' +
        '</tr>';
    }).join('');
    return '<div class="standings-wrap"><table class="standings-table">' +
      '<thead><tr><th>#</th><th>Time</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<p class="muted small">Tabela do ' + esc(comp) + ' — todos os times com ' +
      esc(standings[0].played) + ' jogos. Não há tabela de outros campeonatos no seed.</p>';
  }

  /* ---------- render ---------- */

  async function renderJogos(el) {
    if (!el) return;
    el.innerHTML = '<div class="loading">Carregando jogos…</div>';
    var seed;
    try {
      seed = await App.data.loadSeed();
    } catch (err) {
      el.innerHTML = '<h2>Jogos</h2><div class="notice error">Não foi possível carregar os dados. Verifique a conexão e tente novamente.</div>';
      return;
    }

    var fixtures = (seed && seed.fixtures) || {};
    var upcoming = Array.isArray(fixtures.upcoming) ? fixtures.upcoming : [];
    var results = Array.isArray(fixtures.results) ? fixtures.results : [];
    var standings = (seed && Array.isArray(seed.standings)) ? seed.standings : [];
    var standingsMeta = seed.standings_meta || null;
    var comps = competitionsOf(upcoming, results);
    // Se o filtro atual não existe mais no seed, volta para "todos".
    if (currentFilter !== 'all' && comps.indexOf(currentFilter) === -1) currentFilter = 'all';

    var fixturesUpdated = (fixtures.status && fixtures.status.asOf) || seed.generated_at || null;
    var standingsUpdated = (standingsMeta && standingsMeta.status && standingsMeta.status.asOf) || fixturesUpdated;

    var html = '<h2>Jogos</h2>';

    /* --- filtro por campeonato --- */
    html += '<div class="chips" role="group" aria-label="Filtrar por campeonato">';
    html += '<button type="button" class="chip' + (currentFilter === 'all' ? ' active' : '') + '" data-comp="all">Todos</button>';
    comps.forEach(function (c) {
      html += '<button type="button" class="chip' + (currentFilter === c ? ' active' : '') + '" data-comp="' + esc(c) + '">' + esc(c) + '</button>';
    });
    html += '</div>';
    if (currentFilter !== 'all') {
      html += '<p class="muted small">Mostrando só ' + esc(currentFilter) + '. A tabela abaixo continua sendo a do Brasileirão — não há tabela de outros campeonatos no seed.</p>';
    }

    /* --- próximos jogos --- */
    var up = filtered(upcoming);
    html += '<h3>Próximos jogos</h3>';
    html += fixturesUpdated ? '<p class="updated-line">' + esc(fmtUpdated(fixturesUpdated)) + '</p>' : '';
    if (up.length === 0) {
      html += upcoming.length === 0
        ? '<div class="empty-state"><b>Nenhum jogo agendado</b>Não há próximos jogos no seed.</div>'
        : '<div class="empty-state"><b>Nenhum jogo neste campeonato</b>Não há próximos jogos de ' + esc(currentFilter) + ' no seed.</div>';
    } else {
      up.forEach(function (m) { html += upcomingCardHtml(m); });
    }

    /* --- resultados --- */
    var res = filtered(results);
    html += '<h3>Resultados</h3>';
    if (res.length === 0) {
      html += results.length === 0
        ? '<div class="empty-state"><b>Sem resultados</b>Ainda não há resultados registrados no seed.</div>'
        : '<div class="empty-state"><b>Sem resultados neste campeonato</b>Não há resultados de ' + esc(currentFilter) + ' no seed.</div>';
    } else {
      res.forEach(function (m, i) { html += resultCardHtml(m, i); });
      html += '<p class="muted small">Toque num resultado para ver placar, data e estádio. O seed não traz estatísticas nem link de súmula dos jogos.</p>';
    }

    /* --- tabela: SEMPRE visível nesta tela --- */
    html += '<h3>Tabela — Brasileirão Série A</h3>';
    html += standingsUpdated ? '<p class="updated-line">' + esc(fmtUpdated(standingsUpdated)) + '</p>' : '';
    html += standingsHtml(standings, standingsMeta);

    html += '<p class="muted small">App de torcedores — não oficial.</p>';

    el.innerHTML = html;

    /* --- interações: chips + painéis de detalhe --- */
    el.querySelectorAll('.chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFilter = btn.getAttribute('data-comp') || 'all';
        renderJogos(el);
      });
    });
    el.querySelectorAll('.match-result-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var panel = document.getElementById(btn.getAttribute('data-detail'));
        if (!panel) return;
        var open = panel.hidden;
        panel.hidden = !open;
        btn.setAttribute('aria-expanded', String(open));
        var hint = btn.querySelector('.match-detail-hint');
        if (hint) hint.textContent = open ? 'Toque para fechar ▴' : 'Toque para ver detalhes ▾';
      });
    });
  }

  App.renderJogos = renderJogos;
  App.registerScreen('jogos', renderJogos);
})();

/* ============================================================
   São Paulo Prime — screens-jogos.js (rodada 2, retrabalho §B-09)
   Tela Jogos como centro de jogo: controle segmentado
   Jogos / Tabela / Estatísticas (role="tablist", sem recarregar).
   - Jogos: partidas agrupadas por data, selo Em casa/Fora,
     contagem regressiva, linhas ao vivo (.is-live), escudos ESPN.
   - Tabela: cabeçalho fixo, linha do SPFC em destaque com
     rolagem automática na primeira abertura, bolinhas de forma
     (só do SPFC — derivadas dos resultados do seed, único time
     com histórico disponível), linhas de zona e "Fonte: ESPN".
   - Estatísticas: barras pareadas reaproveitando o comparativo
     ESPN do sheet (posse, chutes, etc.) da partida selecionada;
     sem dados, estado vazio limpo — nunca números inventados.
   Dados: SÓ data/seed.json + API pública da ESPN em runtime.
   Registra por cima do stub App.renderJogos (app.js) via
   App.registerScreen — carregar DEPOIS de app.js.
   Estilos próprios em screens-jogos.css (já ligado no index.html;
   a injeção aqui é só fallback).
   ============================================================ */
(function () {
  'use strict';

  /* ---------- folha de estilos própria (fallback) ---------- */
  function ensureStylesheet() {
    if (document.getElementById('spp-css-jogos')) return;
    if (document.querySelector('link[href*="screens-jogos.css"]')) return;
    var link = document.createElement('link');
    link.id = 'spp-css-jogos';
    link.rel = 'stylesheet';
    link.href = './screens-jogos.css';
    document.head.appendChild(link);
  }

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

  function fmtDay(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' });
  }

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

  /* Cabeçalho de grupo de data: "SÁB 13 DEZ" (horário de Brasília). */
  function fmtDateHead(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var s = d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: 'short'
    });
    return s.replace(/\./g, '').toUpperCase();
  }

  function fmtHour(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
  }

  /* Chave de data em Brasília (AAAA-MM-DD) para agrupar as linhas. */
  function brtDayKey(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(d);
    var y = '', mo = '', da = '';
    parts.forEach(function (p) {
      if (p.type === 'year') y = p.value;
      if (p.type === 'month') mo = p.value;
      if (p.type === 'day') da = p.value;
    });
    return y + '-' + mo + '-' + da;
  }

  function isHttpUrl(value) {
    return typeof value === 'string' && /^https?:\/\//i.test(value);
  }

  function isSpfc(name) {
    return typeof name === 'string' && name.toLowerCase().indexOf('são paulo') !== -1;
  }

  /* Escudos: regra do Zed (2026-12-21) — escudo original dos
     dois times em tabelas/confrontos, via App.crests (arquivos
     locais, sem hotlink; fallback iniciais). */
  function crestHtml(name, cls) {
    return App.crests.html(name, cls || 'jogos-crest');
  }
  function teamWithCrest(name, cls) {
    return '<span class="jogos-team">' + crestHtml(name, cls || 'jogos-crest') +
      '<span class="' + (isSpfc(name) ? 'team-spfc' : '') + '">' + esc(name) + '</span></span>';
  }

  /* ---------- contagem regressiva ---------- */
  var countdownTimer = null;

  function countdownText(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var diff = d.getTime() - Date.now();
    if (diff <= 0) return 'Começando agora';
    var mins = Math.floor(diff / 60000);
    var days = Math.floor(mins / 1440);
    var hours = Math.floor((mins % 1440) / 60);
    var rem = mins % 60;
    if (days > 0) return 'Faltam ' + days + (days === 1 ? ' dia' : ' dias') + ', ' + hours + 'h e ' + rem + 'min';
    if (hours > 0) return 'Faltam ' + hours + 'h e ' + rem + 'min';
    return 'Faltam ' + rem + 'min';
  }

  function refreshCountdowns(root) {
    var scope = root || document;
    scope.querySelectorAll('[data-countdown]').forEach(function (el) {
      el.textContent = countdownText(el.getAttribute('data-countdown'));
    });
  }

  /* ---------- estado da tela ---------- */
  var currentFilter = 'all';
  var showTable = false;
  var currentList = 'upcoming'; /* 'upcoming' | 'results' (menus grandes) */             /* tabela do campeonato selecionado */
  var panelResults = [];             /* resultados ordenados (mais recente 1º) */
  var panelUpcoming = [];            /* próximos ordenados (mais perto 1º) */

  /* Selos fixos (2026-12-21, pedido do Zed): Todos entra
     selecionado; depois os quatro campeonatos do São Paulo. */
  var CHIPS = [
    ['all', 'Todos'],
    ['Campeonato Paulista', 'Campeonato Paulista'],
    ['Copa do Brasil', 'Copa do Brasil'],
    ['Copa Sul-Americana', 'Sul-Americana'],
    ['Brasileirão Série A', 'Brasileirão Série A']
  ];
  function compMatches(m, filter) {
    var c = pick(m, 'competition', 'competition') || '';
    if (c === filter) return true;
    if (filter === 'Copa Sul-Americana') return c === 'Sul-Americana' || c === 'Copa Sul-Americana';
    if (filter === 'Campeonato Paulista') return c === 'Paulista' || c === 'Paulistão';
    return false;
  }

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
    return list.filter(function (m) { return compMatches(m, currentFilter); });
  }

  function sortByDate(list, asc) {
    return list.slice().sort(function (a, b) {
      var da = new Date(pick(a, 'startsAt', 'starts_at')).getTime() || 0;
      var db = new Date(pick(b, 'startsAt', 'starts_at')).getTime() || 0;
      return asc ? da - db : db - da;
    });
  }

  /* Agrupa as partidas por data (Brasília), preservando a ordem dada. */
  function groupByDate(list) {
    var groups = [];
    var byKey = {};
    list.forEach(function (m) {
      var key = brtDayKey(pick(m, 'startsAt', 'starts_at')) || 'sem-data';
      if (!byKey[key]) { byKey[key] = { key: key, label: fmtDateHead(pick(m, 'startsAt', 'starts_at')), items: [] }; groups.push(byKey[key]); }
      byKey[key].items.push(m);
    });
    return groups;
  }

  /* Jogo ao vivo: status explícito, ou minuto informado, ou placar
     presente sem estar finalizado/agendado. (No seed atual não há
     nenhum ao vivo — o ramo existe para quando houver.) */
  function isLive(m) {
    var st = String(m.status || '').toLowerCase();
    if (st === 'live' || st === 'in_progress' || st === 'playing' || st === 'ao vivo') return true;
    if (m.minute != null || m.clock != null) return true;
    return false;
  }

  function liveMinute(m) {
    if (m.minute != null) return String(m.minute) + "'";
    if (m.clock != null) return String(m.clock);
    return 'AO VIVO';
  }

  /* Forma do São Paulo nos últimos 5 resultados do seed
     (ordem cronológica, o mais recente por último). */
  function spfcForm(results) {
    var form = [];
    sortByDate(results, false).slice(0, 5).reverse().forEach(function (m) {
      var o = spfcOutcome(m);
      if (!o) return;
      form.push(o.label === 'Vitória' ? 'V' : o.label === 'Empate' ? 'E' : 'D');
    });
    return form;
  }

  /* ---------- cartões de jogo ---------- */

  // Selo Em casa / Fora a partir do ponto de vista do São Paulo.
  function homeAwayBadge(m) {
    var spfcHome = m.spfcHome;
    if (spfcHome == null) spfcHome = isSpfc(pick(m, 'homeTeam', 'home_team'));
    return spfcHome
      ? '<span class="badge jogos-home-badge">Em casa</span>'
      : '<span class="badge grey jogos-home-badge">Fora</span>';
  }

  /* ---------- linhas de jogo (segmento Jogos) ---------- */

  // Vitória / Empate / Derrota do São Paulo no jogo.
  function spfcOutcome(m) {
    var hs = m.homeScore;
    var as = m.awayScore;
    if (hs == null || as == null) return null;
    var spfcHome = m.spfcHome;
    if (spfcHome == null) spfcHome = isSpfc(pick(m, 'homeTeam', 'home_team'));
    var spfc = spfcHome ? hs : as;
    var other = spfcHome ? as : hs;
    if (spfc > other) return { label: 'Vitória', cls: 'jogos-win' };
    if (spfc < other) return { label: 'Derrota', cls: 'jogos-loss' };
    return { label: 'Empate', cls: 'jogos-draw' };
  }

  /* Card enxuto da lista (2026-12-21): data/hora, campeonato,
     times, placar (se já foi) e estádio. Tocar abre o detalhe. */
  function infoLine(m) {
    var comp = pick(m, 'competition', 'competition') || '';
    var date = pick(m, 'startsAt', 'starts_at');
    var parts = [];
    if (m.dateLabel) {
      parts.push(m.dateLabel);
      if (m.timeTbd) parts.push('horário a confirmar');
    } else if (date) {
      var d = new Date(date);
      var wd = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short' }).replace('.', '');
      var dm = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long' });
      parts.push(wd + ', ' + dm);
      if (m.timeTbd) parts.push('horário a confirmar');
      else {
        var hm = fmtHour(date).split(':');
        parts.push(hm[1] === '00' ? hm[0].replace(/^0/, '') + 'h' : hm[0].replace(/^0/, '') + 'h' + hm[1]);
      }
    } else parts.push('Data a confirmar');
    if (m.round) parts.push(m.round + 'ª rodada');
    if (comp) parts.push(comp);
    return parts.join(' · ');
  }

  /* Card v16 (2026-12-21, pedido do Zed): 1ª linha os dois times
     com escudos originais; embaixo de cada nome o seu placar
     (número sob o seu time, x no meio); embaixo a linha de
     informações. Sem quebra feia em 360/390px. */
  function matchRowHtml(m, kind, idx) {
    var home = pick(m, 'homeTeam', 'home_team') || '';
    var away = pick(m, 'awayTeam', 'away_team') || '';
    var hs = m.homeScore, as = m.awayScore;
    var live = isLive(m);
    var hasScore = hs != null && as != null;
    var scoreHome = hasScore ? esc(hs) : (live ? '–' : '');
    var scoreAway = hasScore ? esc(as) : (live ? '–' : '');
    var mid = live ? '<span class="jogos-card-live"><span class="live-dot" aria-hidden="true"></span>' + esc(liveMinute(m)) + '</span>'
      : '<span class="jogos-card-x" aria-hidden="true">x</span>';
    return '<button type="button" class="jogos-row jogos-card jogos-card-v16' + (live ? ' is-live' : '') +
      '" data-match-kind="' + kind + '" data-match-idx="' + idx + '" aria-label="Ver detalhes de ' +
      esc(home) + ' x ' + esc(away) + '">' +
      '<span class="jogos-card-teams">' +
        '<span class="jogos-card-team">' + App.crests.html(home, 'fh-crest') + '<span class="jogos-card-name">' + esc(home) + '</span></span>' +
        '<span class="jogos-card-team">' + App.crests.html(away, 'fh-crest') + '<span class="jogos-card-name">' + esc(away) + '</span></span>' +
      '</span>' +
      '<span class="jogos-card-scores"><span class="jogos-card-score">' + scoreHome + '</span>' + mid +
        '<span class="jogos-card-score">' + scoreAway + '</span></span>' +
      '<span class="jogos-card-info">' + esc(infoLine(m)) + '</span>' +
      '<span class="jogos-card-chevron" aria-hidden="true">›</span></button>';
  }

  /* Lista simples: um card abaixo do outro. */
  function matchListHtml(list, kind) {
    return list.map(function (m) {
      var idx = kind === 'result' ? panelResults.indexOf(m) : panelUpcoming.indexOf(m);
      return matchRowHtml(m, kind, idx);
    }).join('');
  }

  /* ---------- tabela ---------- */

  /* Bolinhas de forma: só o São Paulo tem histórico no seed
     (resultados do Tricolor); os demais times ficam com "—". */
  function formDotsHtml(form) {
    if (!form || !form.length) return '<span class="muted" aria-label="Forma não disponível">—</span>';
    var label = form.join(' ');
    return '<span class="jogos-form" role="img" aria-label="Últimos resultados: ' + esc(label) + '">' +
      form.map(function (f) {
        var cls = f === 'V' ? 'jogos-form--w' : f === 'E' ? 'jogos-form--d' : 'jogos-form--l';
        return '<span class="form-dot ' + cls + '" title="' + (f === 'V' ? 'Vitória' : f === 'E' ? 'Empate' : 'Derrota') + '">' + f + '</span>';
      }).join('') + '</span>';
  }

  function standingsHtml(standings, meta, results) {
    if (!standings || standings.length === 0) {
      return '<div class="empty-state"><b>Tabela indisponível no momento</b>' +
        'A tabela do campeonato ainda não foi carregada.</div>';
    }
    var form = spfcForm(results || []);
    var rows = standings.map(function (r) {
      var spfc = isSpfc(r.team);
      var zone = r.position <= 4 ? 'jogos-zone-lib' : r.position >= 17 ? 'jogos-zone-rel' : '';
      var gd = r.goalDiff;
      var gdText = (gd != null && gd > 0) ? '+' + gd : String(gd == null ? '' : gd);
      var cls = [spfc ? 'spfc-row is-spfc' : '', zone].filter(Boolean).join(' ');
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' +
        '<td>' + esc(r.position) + '</td>' +
        '<td class="standings-team">' + crestHtml(r.team, 'jogos-crest jogos-crest--table') +
          '<span>' + esc(r.team) + '</span></td>' +
        '<td><strong>' + esc(r.points) + '</strong></td>' +
        '<td>' + esc(r.played) + '</td>' +
        '<td>' + esc(r.won) + '</td>' +
        '<td>' + esc(r.drawn) + '</td>' +
        '<td>' + esc(r.lost) + '</td>' +
        '<td>' + esc(gdText) + '</td>' +
        '<td>' + (spfc ? formDotsHtml(form) : '<span class="muted" aria-label="Forma não disponível">—</span>') + '</td>' +
        '</tr>';
    }).join('');
    return '<div class="standings-wrap jogos-standings-wrap" tabindex="0" aria-label="Tabela do Brasileirão Série A"><table class="standings-table jogos-standings">' +
      '<thead><tr><th>#</th><th>Time</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>SG</th><th>Forma</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
      '<p class="muted small jogos-zone-legend"><span class="jogos-zone-swatch jogos-zone-swatch--lib"></span> Libertadores &nbsp; <span class="jogos-zone-swatch jogos-zone-swatch--rel"></span> Rebaixamento</p>' +
      '<p class="muted small">Fonte: ESPN</p>';
  }

  /* ---------- sheet de estatísticas (ESPN em runtime) ---------- */

  var OFFICIAL_CHANNEL_URL = 'https://www.youtube.com/@saopaulofc';

  function normTeam(name) {
    return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().trim().replace(/\s+/g, ' ')
      .replace('athletico paranaense', 'athletico-pr');
  }

  // Data do jogo no fuso de Brasília, AAAAMMDD — é assim que a ESPN
  // agrupa os jogos do dia (um jogo às 00h30 UTC cai no dia anterior).
  function brtDateKey(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(d);
    var y = '', mo = '', da = '';
    parts.forEach(function (p) {
      if (p.type === 'year') y = p.value;
      if (p.type === 'month') mo = p.value;
      if (p.type === 'day') da = p.value;
    });
    return y + mo + da;
  }

  function utcDateKey(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toISOString().slice(0, 10).replace(/-/g, '');
  }

  function fetchJson(url, timeoutMs) {
    var controller = null;
    var signal = null;
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      signal = controller.signal;
      setTimeout(function () { controller.abort(); }, timeoutMs || 8000);
    }
    return fetch(url, signal ? { signal: signal } : {})
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
  }

  // Encontra o evento ESPN do jogo e traz quem marcou + comparativo.
  // Retorna null em qualquer falha — o sheet usa o fallback honesto.
  function fetchEspnMatchStats(m) {
    var home = pick(m, 'homeTeam', 'home_team') || '';
    var away = pick(m, 'awayTeam', 'away_team') || '';
    var date = pick(m, 'startsAt', 'starts_at');
    var comp = pick(m, 'competition', 'competition') || '';
    if (comp.indexOf('Brasileirão') === -1 || !date) return Promise.resolve(null);
    var keys = [brtDateKey(date), utcDateKey(date)].filter(function (k, i, a) {
      return k && a.indexOf(k) === i;
    });
    var chain = Promise.resolve(null);
    keys.forEach(function (key) {
      chain = chain.then(function (found) {
        if (found) return found;
        return fetchJson('https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard?dates=' + key)
          .then(function (sb) {
            var events = (sb && sb.events) || [];
            var ev = null;
            events.forEach(function (e) {
              var comps = (e.competitions || [])[0] || {};
              var teams = comps.competitors || [];
              if (teams.length < 2) return;
              var names = teams.map(function (t) {
                return normTeam((t.team || {}).displayName || (t.team || {}).shortDisplayName);
              });
              if (names.indexOf(normTeam(home)) !== -1 && names.indexOf(normTeam(away)) !== -1) ev = e;
            });
            if (!ev) return null;
            return fetchJson('https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/summary?event=' + encodeURIComponent(ev.id))
              .then(function (sum) { return parseEspnSummary(sum, home, away); })
              .catch(function () { return null; });
          })
          .catch(function () { return null; });
      });
    });
    return chain;
  }

  function parseEspnSummary(sum, home, away) {
    if (!sum) return null;
    var scorers = [];
    (sum.keyEvents || []).forEach(function (ev) {
      if (!ev || !ev.scoringPlay) return;
      var who = '';
      var parts = ev.participants || [];
      if (parts.length && parts[0].athlete) who = parts[0].athlete.displayName || '';
      if (!who && ev.shortText) who = String(ev.shortText).replace(/\s+Goal$/i, '');
      var clock = (ev.clock && ev.clock.displayValue) || '';
      var team = (ev.team && ev.team.displayName) || '';
      scorers.push({ who: who, clock: clock, team: team });
    });
    var stats = null;
    var teams = ((sum.boxscore || {}).teams) || [];
    if (teams.length >= 2) {
      var byName = {};
      teams.forEach(function (t) {
        var name = normTeam((t.team || {}).displayName);
        var map = {};
        (t.statistics || []).forEach(function (s) { map[s.name] = s.displayValue; });
        byName[name] = map;
      });
      var hs = byName[normTeam(home)];
      var as = byName[normTeam(away)];
      if (hs && as) stats = { home: hs, away: as };
    }
    if (!scorers.length && !stats) return null;
    return { scorers: scorers, stats: stats, home: home, away: away };
  }

  function statBarHtml(label, homeVal, awayVal, homeName, awayName, isPct) {
    var hn = parseFloat(String(homeVal).replace(',', '.'));
    var an = parseFloat(String(awayVal).replace(',', '.'));
    if (isNaN(hn) || isNaN(an)) return '';
    var total = hn + an;
    var hpct = total > 0 ? Math.round((hn / total) * 100) : 50;
    return '<div class="jogos-stat">' +
      '<div class="jogos-stat-values"><span>' + esc(homeVal) + '</span>' +
      '<span class="jogos-stat-label">' + esc(label) + '</span>' +
      '<span>' + esc(awayVal) + '</span></div>' +
      '<div class="jogos-stat-bar" role="img" aria-label="' + esc(label) + ': ' +
        esc(homeName) + ' ' + esc(homeVal) + ' — ' + esc(awayName) + ' ' + esc(awayVal) + '">' +
      '<span class="jogos-stat-fill jogos-stat-fill--home" style="width:' + hpct + '%"></span>' +
      '<span class="jogos-stat-fill jogos-stat-fill--away" style="width:' + (100 - hpct) + '%"></span>' +
      '</div></div>';
  }

  function sheetBaseHtml(m) {
    var comp = pick(m, 'competition', 'competition') || '';
    var venue = pick(m, 'venue', 'venue') || '';
    var date = pick(m, 'startsAt', 'starts_at');
    var home = pick(m, 'homeTeam', 'home_team') || '';
    var away = pick(m, 'awayTeam', 'away_team') || '';
    var hs = m.homeScore;
    var as = m.awayScore;
    var score = (hs != null && as != null) ? esc(hs) + ' × ' + esc(as) : '—';
    var outcome = spfcOutcome(m);
    return '<p class="jogos-sheet-teams">' + teamWithCrest(home) +
      ' <strong>' + score + '</strong> ' + teamWithCrest(away) + '</p>' +
      (outcome ? '<p><span class="badge ' + outcome.cls + '">' + outcome.label + ' do Tricolor</span></p>' : '') +
      (m.dateLabel ? '<p class="muted small">' + esc(m.dateLabel) + (m.timeTbd ? ' · horário a confirmar' : '') + '</p>'
        : date ? '<p class="muted small">' + esc(fmtDateTimeBRT(date)) + (m.timeTbd ? ' · horário a confirmar' : ' (horário de Brasília)') + '</p>' : '') +
      (Array.isArray(m.broadcasters) && m.broadcasters.length
        ? '<p class="muted small">Onde assistir: ' + esc(m.broadcasters.map(function (b) { return b.name; }).join(' · ')) +
          (m.broadcastNote ? ' · ' + esc(m.broadcastNote) : '') + '</p>' : '') +
      (venue ? '<p class="muted small">' + esc(venue) + '</p>' : '') +
      (comp ? '<p class="muted small">' + esc(comp) + '</p>' : '');
  }

  function openMatchSheet(m) {
    closeMatchSheet();
    var overlay = document.createElement('div');
    overlay.className = 'jogos-sheet-overlay';
    overlay.id = 'jogos-match-sheet';
    overlay.innerHTML =
      '<div class="jogos-sheet" role="dialog" aria-modal="true" aria-label="Detalhes do jogo">' +
      '<button type="button" class="jogos-sheet-close" aria-label="Fechar">✕</button>' +
      '<div class="jogos-sheet-body"><div class="loading">Carregando…</div></div>' +
      '</div>';
    document.body.appendChild(overlay);
    var body = overlay.querySelector('.jogos-sheet-body');
    var lastFocus = document.activeElement;

    function close() {
      closeMatchSheet();
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) close();
    });
    overlay.querySelector('.jogos-sheet-close').addEventListener('click', close);
    document.addEventListener('keydown', sheetEscListener);

    function renderUpcoming() {
      var date = pick(m, 'startsAt', 'starts_at');
      body.innerHTML = sheetBaseHtml(m) +
        (date && !m.timeTbd ? '<p class="countdown jogos-row-countdown" data-countdown="' + esc(date) + '">' + esc(countdownText(date)) + '</p>' : '') +
        '<p class="muted small">' + (Array.isArray(m.broadcasters) && m.broadcasters.length
          ? 'Escalação oficial aparece aqui quando for confirmada.'
          : 'Transmissão e escalação oficial aparecem aqui quando forem confirmadas.') + '</p>';
      refreshCountdowns(body);
    }
    function renderFallback() {
      body.innerHTML = sheetBaseHtml(m) +
        '<p class="muted small">Estatísticas detalhadas (posse de bola, chutes, escanteios) não disponíveis para esta partida no momento.</p>' +
        '<a class="btn btn-block" href="' + OFFICIAL_CHANNEL_URL + '" target="_blank" rel="noopener">Ver os vídeos dos gols (canal oficial) ↗</a>';
    }

    if (m.homeScore == null && !isLive(m)) { renderUpcoming(); return; }
    fetchEspnMatchStats(m).then(function (data) {
      if (!data) { renderFallback(); return; }
      var html = sheetBaseHtml(m);
      if (data.scorers && data.scorers.length) {
        html += '<h4>Quem marcou</h4><ul class="jogos-scorers">' +
          data.scorers.map(function (s) {
            return '<li><span class="jogos-scorer-clock">' + esc(s.clock ? s.clock + "'" : '') + '</span> ' +
              '<strong>' + esc(s.who || 'Gol') + '</strong>' +
              (s.team ? ' <span class="muted small">(' + esc(s.team) + ')</span>' : '') + '</li>';
          }).join('') + '</ul>';
      } else {
        html += '<p class="muted small">Nenhum gol nesta partida.</p>';
      }
      if (data.stats) {
        var h = data.stats.home;
        var a = data.stats.away;
        html += '<h4>Comparativo</h4><div class="jogos-compare">' +
          '<p class="muted small jogos-compare-teams"><span>' + App.crests.teamHtml(data.home, 'fh-crest fh-crest--sm') + '</span><span>' + App.crests.teamHtmlRight(data.away, 'fh-crest fh-crest--sm') + '</span></p>';
        html += statBarHtml('Posse de bola', h.possessionPct != null ? h.possessionPct + '%' : '—', a.possessionPct != null ? a.possessionPct + '%' : '—', data.home, data.away, true);
        html += statBarHtml('Chutes', h.totalShots, a.totalShots, data.home, data.away);
        html += statBarHtml('Chutes no alvo', h.shotsOnTarget, a.shotsOnTarget, data.home, data.away);
        html += statBarHtml('Escanteios', h.wonCorners, a.wonCorners, data.home, data.away);
        html += statBarHtml('Faltas', h.foulsCommitted, a.foulsCommitted, data.home, data.away);
        html += '</div>';
      }
      html += '<a class="btn btn-block" href="' + OFFICIAL_CHANNEL_URL + '" target="_blank" rel="noopener">Ver os vídeos dos gols (canal oficial) ↗</a>' +
        '<p class="muted small">Estatísticas: ESPN.</p>';
      body.innerHTML = html;
    }).catch(function () { renderFallback(); });
  }

  function sheetEscListener(ev) {
    if (ev.key === 'Escape') closeMatchSheet();
  }

  function closeMatchSheet() {
    var el = document.getElementById('jogos-match-sheet');
    if (el) el.remove();
    document.removeEventListener('keydown', sheetEscListener);
  }

  /* ---------- render ---------- */

  async function renderJogos(el, keepState) {
    ensureStylesheet();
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
    /* Deep-link das salas de campeonato da Comunidade: abre já no
       campeonato certo (Brasileirão com a tabela aberta). Sem
       deep-link, entra com TODOS selecionado (pedido do Zed). */
    if (App.intent && App.intent.jogosComp) {
      currentFilter = App.intent.jogosComp === 'all' ? 'all' : App.intent.jogosComp;
      showTable = App.intent.jogosTab === 'tabela' && currentFilter !== 'all';
      App.intent = {};
    } else if (!keepState) {
      currentFilter = 'all';
      showTable = false;
    }
    var chipValues = CHIPS.map(function (c) { return c[0]; });
    if (chipValues.indexOf(currentFilter) === -1) currentFilter = 'all';

    var fixturesUpdated = (fixtures.status && fixtures.status.asOf) || seed.generated_at || null;
    var standingsUpdated = (standingsMeta && standingsMeta.status && standingsMeta.status.asOf) || fixturesUpdated;

    /* Resultados ordenados (mais recente primeiro) — base do segmento
       Estatísticas e dos índices dos botões de cada linha. */
    panelResults = sortByDate(results, false);
    panelUpcoming = sortByDate(upcoming, true);

    var html = '<h2>Jogos</h2>';

    /* Selos de campeonato em grade (sem carrossel lateral) */
    html += '<div class="chips jogos-comp-filter" role="group" aria-label="Filtrar por campeonato">';
    CHIPS.forEach(function (c) {
      html += '<button type="button" class="chip' + (currentFilter === c[0] ? ' active' : '') +
        '" data-comp="' + esc(c[0]) + '" aria-pressed="' + (currentFilter === c[0]) + '">' + esc(c[1]) + '</button>';
    });
    html += '</div><hr class="jogos-separator">';

    /* Dois menus grandes vermelhos (pedido do Zed) */
    html += '<div class="jogos-big-menus" role="group" aria-label="Jogos realizados ou próximos jogos">' +
      '<button type="button" class="jogos-big-menu' + (currentList === 'results' ? ' active' : '') +
        '" data-list="results" aria-pressed="' + (currentList === 'results') + '">Jogos realizados</button>' +
      '<button type="button" class="jogos-big-menu' + (currentList === 'upcoming' ? ' active' : '') +
        '" data-list="upcoming" aria-pressed="' + (currentList === 'upcoming') + '">Próximos jogos</button></div>';

    /* Tabela discreta, só com um campeonato selecionado */
    if (currentFilter !== 'all') {
      html += '<button type="button" class="btn btn-ghost btn-small jogos-table-btn" data-toggle-table aria-expanded="' +
        showTable + '">' + (showTable ? 'Ocultar tabela' : '🏆 Tabela') + '</button>';
      if (showTable) {
        html += '<div class="jogos-table-block">';
        if (currentFilter === 'Brasileirão Série A') {
          html += '<h3>Tabela — Brasileirão Série A</h3>';
          html += standingsUpdated ? '<p class="updated-line">' + esc(fmtUpdated(standingsUpdated)) + '</p>' : '';
          html += standingsHtml(standings, standingsMeta, results);
        } else {
          var label = currentFilter === 'Copa Sul-Americana' ? 'Sul-Americana' : currentFilter;
          html += '<h3>Tabela — ' + esc(label) + '</h3>';
          html += '<div class="empty-state"><b>Tabela em breve</b>A tabela entra aqui quando o campeonato começar.</div>';
        }
        html += '<p class="spp-attribution">Football data provided by the Football-Data.org API</p></div>';
      }
    }

    var up = sortByDate(filtered(upcoming), true);
    var res = sortByDate(filtered(results), false);
    var compLabel = currentFilter === 'all' ? '' :
      (currentFilter === 'Copa Sul-Americana' ? 'Sul-Americana' : currentFilter);

    if (currentList === 'upcoming') {
      html += fixturesUpdated ? '<p class="updated-line">' + esc(fmtUpdated(fixturesUpdated)) + '</p>' : '';
      if (up.length === 0) {
        var honest = currentFilter === 'Copa do Brasil'
          ? 'O São Paulo entra na Copa do Brasil na 5ª fase, na semana de 24 de fevereiro de 2027. O adversário ainda não foi definido — quando sair a tabela, os jogos aparecem aqui.'
          : currentFilter === 'Copa Sul-Americana'
          ? 'O São Paulo entra na Sul-Americana na fase de grupos, em abril de 2027. Os adversários ainda não foram definidos — quando sair a tabela, os jogos aparecem aqui.'
          : (compLabel ? 'Os jogos do São Paulo no ' + compLabel + ' serão confirmados e aparecem aqui.'
                       : 'Não há próximos jogos confirmados no momento.');
        html += '<div class="empty-state"><b>Nenhum jogo confirmado ainda</b>' + esc(honest) + '</div>';
      } else {
        html += matchListHtml(up, 'upcoming');
      }
    } else {
      if (res.length === 0) {
        html += '<div class="empty-state"><b>Nenhum jogo realizado ainda</b>' +
          (compLabel ? 'Quando o São Paulo jogar no ' + esc(compLabel) + ', o resultado aparece aqui.'
                     : 'Ainda não há resultados registrados.') + '</div>';
      } else {
        html += matchListHtml(res, 'result');
      }
    }
    if (!(currentFilter !== 'all' && showTable)) {
      html += '<p class="spp-attribution">Football data provided by the Football-Data.org API</p>';
    }

    el.innerHTML = html;

    /* --- interações --- */
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
    el.querySelectorAll('.chip[data-comp]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFilter = btn.getAttribute('data-comp') || 'all';
        showTable = false;
        renderJogos(el, true);
      });
    });
    el.querySelectorAll('.jogos-big-menu[data-list]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentList = btn.getAttribute('data-list') || 'upcoming';
        renderJogos(el, true);
      });
    });
    var tableBtn = el.querySelector('[data-toggle-table]');
    if (tableBtn) tableBtn.addEventListener('click', function () {
      showTable = !showTable;
      renderJogos(el, true);
    });
    el.querySelectorAll('.jogos-card').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-match-idx'), 10);
        var m = btn.getAttribute('data-match-kind') === 'result' ? panelResults[idx] : panelUpcoming[idx];
        if (m) openMatchSheet(m);
      });
    });
  }

  App.renderJogos = renderJogos;
  App.registerScreen('jogos', renderJogos);
})();

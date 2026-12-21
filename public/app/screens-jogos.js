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

  /* ---------- escudos (ESPN CDN, todos verificados HTTP 200) ----------
     a.espncdn.com/i/teamlogos/soccer/500/<id>.png — IDs conferidos na
     API pública da ESPN (site.api.espn.com/.../bra.1/teams) em
     2026-12-10. Fallback: iniciais do time. */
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

  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2)
      .map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
  }

  // Escudo com fallback para iniciais se a imagem falhar.
  function crestHtml(name, cls) {
    var url = CRESTS[name];
    var ini = esc(initials(name));
    if (!url) {
      return '<span class="' + cls + ' spp-crest-fallback" aria-hidden="true">' + ini + '</span>';
    }
    return '<img class="' + cls + '" src="' + url + '" alt="Escudo do ' + esc(name) +
      '" loading="lazy" onerror="this.outerHTML=\'<span class=&quot;' + cls +
      ' spp-crest-fallback&quot; aria-hidden=&quot;true&quot;>' + ini + '</span>' + '">';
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
  var currentTab = 'jogos';          /* jogos | tabela | estatisticas */
  var selectedMatchId = null;        /* partida do segmento Estatísticas */
  var statsCache = {};               /* id da partida -> dados ESPN (ou null) */
  var tableAutoScrolled = false;     /* rolagem ao SPFC só na 1ª abertura */
  var panelResults = [];             /* resultados ordenados (mais recente 1º) */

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

  function matchRowHtml(m, kind, resultIdx) {
    var comp = pick(m, 'competition', 'competition') || '';
    var venue = pick(m, 'venue', 'venue') || '';
    var date = pick(m, 'startsAt', 'starts_at');
    var home = pick(m, 'homeTeam', 'home_team') || '';
    var away = pick(m, 'awayTeam', 'away_team') || '';
    var hs = m.homeScore;
    var as = m.awayScore;
    var live = isLive(m);
    var outcome = kind === 'result' ? spfcOutcome(m) : null;
    var score = (hs != null && as != null) ? esc(hs) + ' × ' + esc(as) : null;

    var statusHtml;
    if (live) {
      statusHtml = '<span class="jogos-row-minute" aria-label="Jogo ao vivo"><span class="live-dot" aria-hidden="true"></span>' + esc(liveMinute(m)) + '</span>';
    } else if (kind === 'result' && score) {
      statusHtml = '<strong class="jogos-row-score">' + score + '</strong>';
    } else {
      statusHtml = '<span class="jogos-row-hour">' + esc(fmtHour(date)) + '</span>';
    }

    var html = '<article class="jogos-row' + (live ? ' is-live' : '') + '">' +
      '<div class="jogos-row-status">' + statusHtml + '</div>' +
      '<div class="jogos-row-main">' +
        '<p class="jogos-row-teams">' + teamWithCrest(home) +
        ' <span class="vs" aria-hidden="true">x</span> ' + teamWithCrest(away) + '</p>' +
        '<p class="jogos-row-meta">' +
          (comp ? '<span>' + esc(comp) + '</span>' : '') +
          (venue ? '<span class="jogos-row-venue">' + esc(venue) + '</span>' : '') +
        '</p>' +
        '<p class="jogos-row-badges">' + homeAwayBadge(m) +
          (outcome ? '<span class="badge ' + outcome.cls + '">' + outcome.label + '</span>' : '') +
        '</p>' +
        (kind === 'upcoming' && date
          ? '<p class="countdown jogos-row-countdown" data-countdown="' + esc(date) + '">' + esc(countdownText(date)) + '</p>'
          : '') +
        (kind === 'result'
          ? '<button type="button" class="btn btn-ghost btn-small jogos-stats-btn" data-match-idx="' + resultIdx + '">' +
            'Estatísticas e gols da partida</button>'
          : '') +
      '</div></article>';
    return html;
  }

  /* Lista agrupada por data, com cabeçalho "SÁB 13 DEZ". */
  function groupedMatchesHtml(list, kind) {
    if (!list.length) return '';
    var out = '';
    groupByDate(list).forEach(function (g) {
      out += '<h4 class="jogos-date-head">' + esc(g.label || 'Data a confirmar') + '</h4>';
      g.items.forEach(function (m) {
        var idx = kind === 'result' ? panelResults.indexOf(m) : -1;
        out += matchRowHtml(m, kind, idx);
      });
    });
    return out;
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
      (date ? '<p class="muted small">' + esc(fmtDateTimeBRT(date)) + ' (horário de Brasília)</p>' : '') +
      (venue ? '<p class="muted small">' + esc(venue) + '</p>' : '') +
      (comp ? '<p class="muted small">' + esc(comp) + '</p>' : '');
  }

  function openMatchSheet(m) {
    closeMatchSheet();
    var overlay = document.createElement('div');
    overlay.className = 'jogos-sheet-overlay';
    overlay.id = 'jogos-match-sheet';
    overlay.innerHTML =
      '<div class="jogos-sheet" role="dialog" aria-modal="true" aria-label="Estatísticas da partida">' +
      '<button type="button" class="jogos-sheet-close" aria-label="Fechar">✕</button>' +
      '<div class="jogos-sheet-body"><div class="loading">Carregando estatísticas…</div></div>' +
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

    function renderFallback() {
      body.innerHTML = sheetBaseHtml(m) +
        '<p class="muted small">Estatísticas detalhadas (posse de bola, chutes, escanteios) não disponíveis para esta partida no momento.</p>' +
        '<a class="btn btn-block" href="' + OFFICIAL_CHANNEL_URL + '" target="_blank" rel="noopener">Ver os vídeos dos gols (canal oficial) ↗</a>';
    }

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
          '<p class="muted small jogos-compare-teams"><span>' + esc(data.home) + '</span><span>' + esc(data.away) + '</span></p>';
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

  /* ---------- segmento Estatísticas ---------- */

  function statsPanelHtml(results) {
    if (!results.length) {
      return '<div class="empty-state"><b>Sem partidas para comparar</b>' +
        'Ainda não há resultados registrados para mostrar estatísticas.</div>';
    }
    var options = results.map(function (m) {
      var home = pick(m, 'homeTeam', 'home_team') || '';
      var away = pick(m, 'awayTeam', 'away_team') || '';
      var label = home + ' ' + (m.homeScore != null ? m.homeScore : '–') + ' × ' +
        (m.awayScore != null ? m.awayScore : '–') + ' ' + away + ' — ' + fmtDay(pick(m, 'startsAt', 'starts_at'));
      return '<option value="' + esc(m.id) + '">' + esc(label) + '</option>';
    }).join('');
    return '<label class="jogos-stats-label" for="jogos-stats-select">Partida</label>' +
      '<select id="jogos-stats-select" class="jogos-stats-select">' + options + '</select>' +
      '<div id="jogos-stats-body" class="jogos-stats-body">' +
        '<div class="loading">Carregando estatísticas…</div></div>';
  }

  function statsPanelContentHtml(m, data) {
    var html = sheetBaseHtml(m);
    if (!data) {
      html += '<div class="empty-state"><b>Estatísticas detalhadas não disponíveis para esta partida no momento.</b>' +
        'Posse de bola, chutes e escanteios não foram encontrados para este jogo.</div>' +
        '<a class="btn btn-block" href="' + OFFICIAL_CHANNEL_URL + '" target="_blank" rel="noopener">Ver os vídeos dos gols (canal oficial) ↗</a>';
      return html;
    }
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
        '<p class="muted small jogos-compare-teams"><span>' + esc(data.home) + '</span><span>' + esc(data.away) + '</span></p>';
      html += statBarHtml('Posse de bola', h.possessionPct != null ? h.possessionPct + '%' : '—', a.possessionPct != null ? a.possessionPct + '%' : '—', data.home, data.away, true);
      html += statBarHtml('Chutes', h.totalShots, a.totalShots, data.home, data.away);
      html += statBarHtml('Chutes no alvo', h.shotsOnTarget, a.shotsOnTarget, data.home, data.away);
      html += statBarHtml('Escanteios', h.wonCorners, a.wonCorners, data.home, data.away);
      html += statBarHtml('Faltas', h.foulsCommitted, a.foulsCommitted, data.home, data.away);
      html += '</div>';
    }
    html += '<a class="btn btn-block" href="' + OFFICIAL_CHANNEL_URL + '" target="_blank" rel="noopener">Ver os vídeos dos gols (canal oficial) ↗</a>' +
      '<p class="muted small">Estatísticas: ESPN.</p>';
    return html;
  }

  /* Carrega (com cache por partida) as estatísticas ESPN da partida
     selecionada dentro do segmento Estatísticas. */
  function loadPanelStats(m) {
    var body = document.getElementById('jogos-stats-body');
    if (!body || !m) return;
    selectedMatchId = m.id;
    if (Object.prototype.hasOwnProperty.call(statsCache, m.id)) {
      body.innerHTML = statsPanelContentHtml(m, statsCache[m.id]);
      return;
    }
    body.innerHTML = '<div class="loading">Carregando estatísticas…</div>';
    fetchEspnMatchStats(m).then(function (data) {
      statsCache[m.id] = data;
      var now = document.getElementById('jogos-stats-body');
      if (now) now.innerHTML = statsPanelContentHtml(m, data);
    }).catch(function () {
      statsCache[m.id] = null;
      var now = document.getElementById('jogos-stats-body');
      if (now) now.innerHTML = statsPanelContentHtml(m, null);
    });
  }

  function findMatchById(id) {
    for (var i = 0; i < panelResults.length; i++) {
      if (String(panelResults[i].id) === String(id)) return panelResults[i];
    }
    return null;
  }

  /* ---------- render ---------- */

  function segTabHtml(id, label, active) {
    return '<button type="button" role="tab" id="jogos-tab-' + id + '" aria-selected="' +
      (active ? 'true' : 'false') + '" aria-controls="jogos-panel-' + id + '" data-tab="' + id + '"' +
      (active ? '' : ' tabindex="-1"') + '>' + label + '</button>';
  }

  /* Troca de segmento sem recarregar a página. */
  function switchTab(el, tab) {
    currentTab = tab;
    el.querySelectorAll('[role="tab"]').forEach(function (btn) {
      var active = btn.getAttribute('data-tab') === tab;
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      if (active) btn.removeAttribute('tabindex'); else btn.setAttribute('tabindex', '-1');
    });
    el.querySelectorAll('[role="tabpanel"]').forEach(function (panel) {
      var active = panel.id === 'jogos-panel-' + tab;
      panel.hidden = !active;
      if (active) panel.classList.add('jogos-panel-in');
    });
    if (tab === 'tabela' && !tableAutoScrolled) {
      tableAutoScrolled = true;
      var row = el.querySelector('tr.is-spfc');
      if (row) row.scrollIntoView({ block: 'center' });
    }
    if (tab === 'estatisticas') {
      var sel = document.getElementById('jogos-stats-select');
      var body = document.getElementById('jogos-stats-body');
      if (sel && body && !body.getAttribute('data-loaded')) {
        body.setAttribute('data-loaded', '1');
        var m = selectedMatchId ? findMatchById(selectedMatchId) : null;
        if (m) sel.value = String(m.id);
        loadPanelStats(m || findMatchById(sel.value) || panelResults[0]);
      }
    }
  }

  async function renderJogos(el) {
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
    var comps = competitionsOf(upcoming, results);
    /* Deep-link das salas de campeonato da Comunidade (v9): abre já
       no campeonato certo (tabela do Brasileirão / jogos do resto). */
    if (App.intent && App.intent.jogosComp) {
      currentFilter = App.intent.jogosComp;
      currentTab = App.intent.jogosTab || 'jogos';
      App.intent = {};
    }
    if (currentFilter !== 'all' && comps.indexOf(currentFilter) === -1 &&
        ['Campeonato Paulista','Copa do Brasil','Copa Sul-Americana','Brasileirão Série A'].indexOf(currentFilter) === -1)
      currentFilter = 'all';

    var fixturesUpdated = (fixtures.status && fixtures.status.asOf) || seed.generated_at || null;
    var standingsUpdated = (standingsMeta && standingsMeta.status && standingsMeta.status.asOf) || fixturesUpdated;

    /* Resultados ordenados (mais recente primeiro) — base do segmento
       Estatísticas e dos índices dos botões de cada linha. */
    panelResults = sortByDate(results, false);

    var html = '<h2>Jogos</h2>';

    /* --- controle segmentado (§B-09) --- */
    html += '<div class="seg-control jogos-seg" role="tablist" aria-label="Jogos">' +
      segTabHtml('jogos', 'Jogos', currentTab === 'jogos') +
      segTabHtml('tabela', 'Tabela', currentTab === 'tabela') +
      segTabHtml('estatisticas', 'Estatísticas', currentTab === 'estatisticas') +
      '</div>';

    /* ============ painel Jogos ============ */
    html += '<div role="tabpanel" id="jogos-panel-jogos" aria-labelledby="jogos-tab-jogos"' +
      (currentTab === 'jogos' ? '' : ' hidden') + '>';

    /* Filtro por campeonato — secundário, dentro do segmento Jogos. */
    html += '<div class="chips jogos-comp-filter" role="group" aria-label="Filtrar por campeonato">';
    html += '<button type="button" class="chip' + (currentFilter === 'all' ? ' active' : '') + '" data-comp="all">Todas</button>';
    if (currentFilter !== 'all' && comps.indexOf(currentFilter) === -1) comps = comps.concat([currentFilter]);
    comps.forEach(function (c) {
      html += '<button type="button" class="chip' + (currentFilter === c ? ' active' : '') + '" data-comp="' + esc(c) + '">' + esc(c) + '</button>';
    });
    html += '</div>';
    if (currentFilter !== 'all') {
      html += '<p class="muted small">Mostrando só ' + esc(currentFilter) + '.</p>';
    }

    var up = sortByDate(filtered(upcoming), true);
    var res = sortByDate(filtered(results), false);
    html += '<h3>Próximos jogos</h3>';
    html += fixturesUpdated ? '<p class="updated-line">' + esc(fmtUpdated(fixturesUpdated)) + '</p>' : '';
    if (up.length === 0) {
      html += upcoming.length === 0
        ? '<div class="empty-state"><b>Nenhum jogo agendado</b>Não há próximos jogos no momento.</div>'
        : '<div class="empty-state"><b>Nenhum jogo neste campeonato</b>Não há próximos jogos de ' + esc(currentFilter) + ' no momento.</div>';
    } else {
      html += groupedMatchesHtml(up, 'upcoming');
    }

    html += '<h3>Resultados recentes</h3>';
    if (res.length === 0) {
      html += results.length === 0
        ? '<div class="empty-state"><b>Sem resultados</b>Ainda não há resultados registrados.</div>'
        : '<div class="empty-state"><b>Sem resultados neste campeonato</b>Não há resultados de ' + esc(currentFilter) + ' no momento.</div>';
    } else {
      html += groupedMatchesHtml(res, 'result');
    }
    html += '<p class="spp-attribution">Football data provided by the Football-Data.org API</p>';
    html += '</div>'; /* /painel Jogos */

    /* ============ painel Tabela ============ */
    html += '<div role="tabpanel" id="jogos-panel-tabela" aria-labelledby="jogos-tab-tabela"' +
      (currentTab === 'tabela' ? '' : ' hidden') + '>';
    if (currentFilter !== 'all' && currentFilter !== 'Brasileirão Série A') {
      html += '<h3>Tabela — ' + esc(currentFilter) + '</h3>';
      html += '<div class="empty-state"><b>Tabela em breve</b>A tabela do ' +
        esc(currentFilter) + ' entra aqui quando o campeonato começar. ' +
        'Por enquanto, veja os jogos do São Paulo na aba Jogos.</div>';
    } else {
      html += '<h3>Tabela — Brasileirão Série A</h3>';
      html += standingsUpdated ? '<p class="updated-line">' + esc(fmtUpdated(standingsUpdated)) + '</p>' : '';
      html += standingsHtml(standings, standingsMeta, results);
    }
    html += '<p class="spp-attribution">Football data provided by the Football-Data.org API</p>';
    html += '</div>'; /* /painel Tabela */

    /* ============ painel Estatísticas ============ */
    html += '<div role="tabpanel" id="jogos-panel-estatisticas" aria-labelledby="jogos-tab-estatisticas"' +
      (currentTab === 'estatisticas' ? '' : ' hidden') + '>';
    html += '<h3>Estatísticas da partida</h3>';
    html += '<p class="muted small">Comparativo da última partida, com os números da ESPN.</p>';
    html += statsPanelHtml(panelResults);
    html += '</div>'; /* /painel Estatísticas */

    el.innerHTML = html;

    /* --- interações --- */
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
    if (el.querySelector('[data-countdown]')) {
      countdownTimer = setInterval(function () { refreshCountdowns(el); }, 60000);
    }
    el.querySelectorAll('[role="tab"]').forEach(function (btn) {
      btn.addEventListener('click', function () { switchTab(el, btn.getAttribute('data-tab')); });
      btn.addEventListener('keydown', function (ev) {
        var tabs = ['jogos', 'tabela', 'estatisticas'];
        var i = tabs.indexOf(currentTab);
        if (ev.key === 'ArrowRight') { ev.preventDefault(); switchTab(el, tabs[(i + 1) % tabs.length]); el.querySelector('[data-tab="' + currentTab + '"]').focus(); }
        if (ev.key === 'ArrowLeft') { ev.preventDefault(); switchTab(el, tabs[(i + tabs.length - 1) % tabs.length]); el.querySelector('[data-tab="' + currentTab + '"]').focus(); }
      });
    });
    el.querySelectorAll('.chip[data-comp]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFilter = btn.getAttribute('data-comp') || 'all';
        renderJogos(el);
      });
    });
    el.querySelectorAll('.jogos-stats-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-match-idx'), 10);
        var m = panelResults[idx];
        if (!m) return;
        selectedMatchId = m.id;
        openMatchSheet(m);
      });
    });
    var sel = el.querySelector('#jogos-stats-select');
    if (sel) {
      if (selectedMatchId) sel.value = String(selectedMatchId);
      sel.addEventListener('change', function () {
        var m = findMatchById(sel.value);
        if (m) loadPanelStats(m);
      });
    }
    /* Se o render reabriu direto num segmento, aplica o comportamento
       de primeira abertura dele (rolagem da tabela / carga das stats). */
    if (currentTab === 'tabela' && !tableAutoScrolled) {
      tableAutoScrolled = true;
      var row = el.querySelector('tr.is-spfc');
      if (row) row.scrollIntoView({ block: 'center' });
    }
    if (currentTab === 'estatisticas') {
      var body = document.getElementById('jogos-stats-body');
      if (body && !body.getAttribute('data-loaded')) {
        body.setAttribute('data-loaded', '1');
        var m0 = selectedMatchId ? findMatchById(selectedMatchId) : panelResults[0];
        if (m0) loadPanelStats(m0);
      }
    }
  }

  App.renderJogos = renderJogos;
  App.registerScreen('jogos', renderJogos);
})();

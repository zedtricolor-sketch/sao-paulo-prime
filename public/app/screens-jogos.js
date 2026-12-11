/* ============================================================
   São Paulo Prime — screens-jogos.js (frente d, rodada 2)
   Tela Jogos: filtro por campeonato, Agenda do Tricolor
   (Em casa/Fora + contagem regressiva), Resultados recentes
   (placar grande, Vitória/Empate/Derrota, sheet de
   estatísticas) e tabela do Brasileirão com escudos.
   Dados: SÓ data/seed.json — NENHUM dado inventado.
   Estatísticas da partida: tentativa em runtime na API
   pública da ESPN (scoreboard por data + summary do jogo);
   se não houver, o sheet mostra placar, data e estádio e
   avisa com elegância — nunca erro cru, nunca dado inventado.
   Registra por cima do stub App.renderJogos (app.js) via
   App.registerScreen — carregar DEPOIS de app.js.
   Estilos próprios em screens-jogos.css, carregado por aqui
   (o index.html do app não foi tocado).
   ============================================================ */
(function () {
  'use strict';

  /* ---------- folha de estilos própria ---------- */
  function ensureStylesheet() {
    if (document.getElementById('spp-css-jogos')) return;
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

  /* ---------- estado do filtro ---------- */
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

  // Selo Em casa / Fora a partir do ponto de vista do São Paulo.
  function homeAwayBadge(m) {
    var spfcHome = m.spfcHome;
    if (spfcHome == null) spfcHome = isSpfc(pick(m, 'homeTeam', 'home_team'));
    return spfcHome
      ? '<span class="badge jogos-home-badge">Em casa</span>'
      : '<span class="badge grey jogos-home-badge">Fora</span>';
  }

  function upcomingCardHtml(m) {
    var comp = pick(m, 'competition', 'competition') || '';
    var venue = pick(m, 'venue', 'venue') || '';
    var date = pick(m, 'startsAt', 'starts_at');
    var home = pick(m, 'homeTeam', 'home_team') || '';
    var away = pick(m, 'awayTeam', 'away_team') || '';
    return '<div class="card match-card jogos-upcoming">' +
      '<div class="jogos-card-top">' +
        (comp ? '<span class="badge">' + esc(comp) + '</span>' : '') + homeAwayBadge(m) +
      '</div>' +
      '<p class="match-teams jogos-teams">' + teamWithCrest(home) +
      ' <span class="vs">x</span> ' + teamWithCrest(away) + '</p>' +
      (date ? '<p class="match-date">' + esc(fmtDateTimeBRT(date)) + ' (horário de Brasília)</p>' : '') +
      (date ? '<p class="countdown" data-countdown="' + esc(date) + '">' + esc(countdownText(date)) + '</p>' : '') +
      (venue ? '<p class="muted small jogos-venue">' + esc(venue) + '</p>' : '') +
      '</div>';
  }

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

  function resultCardHtml(m, idx) {
    var comp = pick(m, 'competition', 'competition') || '';
    var venue = pick(m, 'venue', 'venue') || '';
    var date = pick(m, 'startsAt', 'starts_at');
    var home = pick(m, 'homeTeam', 'home_team') || '';
    var away = pick(m, 'awayTeam', 'away_team') || '';
    var hs = m.homeScore;
    var as = m.awayScore;
    var score = (hs != null && as != null) ? esc(hs) + ' × ' + esc(as) : '—';
    var outcome = spfcOutcome(m);
    return '<div class="card match-card match-result">' +
      '<div class="jogos-card-top">' +
        (comp ? '<span class="badge grey">' + esc(comp) + '</span>' : '') + homeAwayBadge(m) +
        (outcome ? '<span class="badge ' + outcome.cls + '">' + outcome.label + '</span>' : '') +
      '</div>' +
      '<p class="score-line jogos-score">' + teamWithCrest(home) +
        ' <strong>' + score + '</strong> ' + teamWithCrest(away) + '</p>' +
      '<p class="muted small">' + (date ? esc(fmtDay(date)) : '') + (venue ? ' · ' + esc(venue) : '') + '</p>' +
      '<button type="button" class="btn btn-ghost btn-small jogos-stats-btn" data-match-idx="' + idx + '">' +
      'Estatísticas e gols da partida</button>' +
      '</div>';
  }

  /* ---------- tabela ---------- */

  function standingsHtml(standings, meta) {
    if (!standings || standings.length === 0) {
      return '<div class="empty-state"><b>Tabela indisponível no momento</b>' +
        'A tabela do campeonato ainda não foi carregada.</div>';
    }
    var rows = standings.map(function (r) {
      var spfc = isSpfc(r.team);
      return '<tr' + (spfc ? ' class="spfc-row"' : '') + '>' +
        '<td>' + esc(r.position) + '</td>' +
        '<td class="standings-team">' + crestHtml(r.team, 'jogos-crest jogos-crest--table') +
          '<span>' + esc(r.team) + '</span></td>' +
        '<td><strong>' + esc(r.points) + '</strong></td>' +
        '<td>' + esc(r.played) + '</td>' +
        '<td>' + esc(r.won) + '</td>' +
        '<td>' + esc(r.drawn) + '</td>' +
        '<td>' + esc(r.lost) + '</td>' +
        '<td>' + esc(r.goalDiff) + '</td>' +
        '</tr>';
    }).join('');
    return '<div class="standings-wrap"><table class="standings-table jogos-standings">' +
      '<thead><tr><th>#</th><th>Time</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>SG</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div>' +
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

  /* ---------- render ---------- */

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
    if (currentFilter !== 'all' && comps.indexOf(currentFilter) === -1) currentFilter = 'all';

    var fixturesUpdated = (fixtures.status && fixtures.status.asOf) || seed.generated_at || null;
    var standingsUpdated = (standingsMeta && standingsMeta.status && standingsMeta.status.asOf) || fixturesUpdated;

    var html = '<h2>Jogos</h2>';

    /* --- filtro por campeonato --- */
    html += '<div class="chips" role="group" aria-label="Filtrar por campeonato">';
    html += '<button type="button" class="chip' + (currentFilter === 'all' ? ' active' : '') + '" data-comp="all">Todas</button>';
    comps.forEach(function (c) {
      html += '<button type="button" class="chip' + (currentFilter === c ? ' active' : '') + '" data-comp="' + esc(c) + '">' + esc(c) + '</button>';
    });
    html += '</div>';
    if (currentFilter !== 'all') {
      html += '<p class="muted small">Mostrando só ' + esc(currentFilter) + '. A tabela abaixo continua sendo a do Brasileirão.</p>';
    }

    /* --- próximos jogos --- */
    var up = filtered(upcoming);
    html += '<h3>Agenda do Tricolor</h3>';
    html += fixturesUpdated ? '<p class="updated-line">' + esc(fmtUpdated(fixturesUpdated)) + '</p>' : '';
    if (up.length === 0) {
      html += upcoming.length === 0
        ? '<div class="empty-state"><b>Nenhum jogo agendado</b>Não há próximos jogos no momento.</div>'
        : '<div class="empty-state"><b>Nenhum jogo neste campeonato</b>Não há próximos jogos de ' + esc(currentFilter) + ' no momento.</div>';
    } else {
      up.forEach(function (m) { html += upcomingCardHtml(m); });
    }

    /* --- resultados --- */
    var res = filtered(results);
    html += '<h3>Resultados recentes</h3>';
    if (res.length === 0) {
      html += results.length === 0
        ? '<div class="empty-state"><b>Sem resultados</b>Ainda não há resultados registrados.</div>'
        : '<div class="empty-state"><b>Sem resultados neste campeonato</b>Não há resultados de ' + esc(currentFilter) + ' no momento.</div>';
    } else {
      res.forEach(function (m, i) { html += resultCardHtml(m, i); });
    }

    /* --- tabela: SEMPRE visível nesta tela --- */
    html += '<h3>Tabela — Brasileirão Série A</h3>';
    html += standingsUpdated ? '<p class="updated-line">' + esc(fmtUpdated(standingsUpdated)) + '</p>' : '';
    html += standingsHtml(standings, standingsMeta);

    html += '<p class="muted small">App de torcedores — não oficial.</p>';

    el.innerHTML = html;

    /* --- interações --- */
    if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
    if (el.querySelector('[data-countdown]')) {
      countdownTimer = setInterval(function () { refreshCountdowns(el); }, 60000);
    }
    el.querySelectorAll('.chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFilter = btn.getAttribute('data-comp') || 'all';
        renderJogos(el);
      });
    });
    el.querySelectorAll('.jogos-stats-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-match-idx'), 10);
        var list = filtered(results);
        if (list[idx]) openMatchSheet(list[idx]);
      });
    });
  }

  App.renderJogos = renderJogos;
  App.registerScreen('jogos', renderJogos);
})();

/* ============================================================
   São Paulo Prime — screens-home.js (frente c)
   Tela Início: próximo jogo + contagem regressiva, último
   resultado e feed de notícias — tudo a partir de data/seed.json.
   NENHUM dado inventado: só o que está no seed.
   Registra por cima do stub App.renderHome (app.js) via
   App.registerScreen — este arquivo deve ser carregado DEPOIS
   de app.js (ver INTEGRATION.md).
   ============================================================ */
(function () {
  'use strict';

  /* ---------- utilidades ---------- */

  // Escapa texto do seed antes de injetar via innerHTML.
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Lê um campo aceitando o nome camelCase do seed (imageUrl,
  // sourceName, ...) e a variante snake_case, por segurança.
  function pick(obj, camel, snake) {
    if (!obj) return null;
    if (obj[camel] != null && obj[camel] !== '') return obj[camel];
    if (snake && obj[snake] != null && obj[snake] !== '') return obj[snake];
    return null;
  }

  // Data curta pt-BR a partir do dia registrado no seed (UTC), ex.:
  // "03/dez/2026". Usa UTC para o dia porque o seed grava startsAt em
  // UTC e é assim que o protótipo apresenta a data do jogo.
  function fmtDay(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' });
  }

  function fmtDayShort(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: 'short' });
  }

  // Data + hora de Brasília (o fuso do torcedor), ex.:
  // "domingo, 10 de janeiro de 2027 · 18h00".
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

  // "Atualizado em 10/dez/2026 às 10h14" (horário de Brasília),
  // a partir de um status.asOf do seed.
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

  /* ---------- contagem regressiva ---------- */
  var countdownTimer = null;

  function stopCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  // Preenche o elemento [data-countdown] com "Xd Xh Xm para o jogo".
  // Se a data já passou, mostra "a definir" (nunca contagem negativa).
  function startCountdown(targetIso, el) {
    stopCountdown();
    var target = new Date(targetIso).getTime();
    function tick() {
      var diff = target - Date.now();
      if (isNaN(target) || diff <= 0) {
        el.textContent = 'Data a definir';
        stopCountdown();
        return;
      }
      var days = Math.floor(diff / 86400000);
      var hours = Math.floor((diff % 86400000) / 3600000);
      var mins = Math.floor((diff % 3600000) / 60000);
      var parts = [];
      if (days > 0) parts.push(days + (days === 1 ? ' dia' : ' dias'));
      parts.push(hours + 'h');
      parts.push(String(mins).padStart(2, '0') + 'min');
      el.textContent = 'Faltam ' + parts.join(' ');
    }
    tick();
    countdownTimer = setInterval(tick, 30000);
  }

  /* ---------- cards de notícia ---------- */

  // NOTA SOBRE AS IMAGENS (ver port/seed/REPORT.md): só 6 das 30
  // notícias do seed têm imageUrl, e as 6 apontam para a MESMA URL
  // genérica do proxy do Google News (lh3.googleusercontent.com …=s0-w300,
  // 300 px) — não são 6 fotos distintas nem a og:image da fonte.
  // Exibimos a imagem quando ela existe, mas com onerror que remove
  // o <img> e deixa o card só-texto se ela não carregar; nunca
  // inventamos foto quando imageUrl é null (a maioria dos casos).
  function newsImageHtml(item, large) {
    var img = pick(item, 'imageUrl', 'image_url');
    if (!isHttpUrl(img)) return '';
    var cls = large ? 'news-hero-img' : 'news-thumb-img';
    return '<img class="' + cls + '" src="' + esc(img) + '" alt="Foto da notícia" loading="lazy"' +
      ' onerror="this.remove()">';
  }

  function newsMetaHtml(item) {
    var source = pick(item, 'sourceName', 'source_name') || 'Fonte não informada';
    var published = pick(item, 'publishedAt', 'published_at');
    var url = pick(item, 'sourceUrl', 'source_url');
    var meta = esc(source);
    if (published) meta += ' · ' + esc(fmtDayShort(published));
    if (isHttpUrl(url)) {
      meta += ' · <a href="' + esc(url) + '" target="_blank" rel="noopener">Ler na fonte ↗</a>';
    }
    return '<p class="news-meta">' + meta + '</p>';
  }

  function newsCardHtml(item, featured) {
    var headline = pick(item, 'headline', 'title') || 'Sem título';
    var summary = pick(item, 'summary', 'summary') || '';
    var img = newsImageHtml(item, featured);
    if (featured) {
      // Primeiro card: grande, 16:9 quando há foto; só-texto quando não há.
      return '<article class="news-card news-featured">' + img +
        '<h3>' + esc(headline) + '</h3>' +
        (summary ? '<p>' + esc(summary) + '</p>' : '') +
        newsMetaHtml(item) + '</article>';
    }
    // Demais cards: miniatura à esquerda quando há foto, senão tipográfico.
    return '<article class="news-card news-row">' + img +
      '<div class="news-row-body"><h3>' + esc(headline) + '</h3>' +
      (summary ? '<p>' + esc(summary) + '</p>' : '') +
      newsMetaHtml(item) + '</div></article>';
  }

  /* ---------- render ---------- */

  async function renderHome(el) {
    if (!el) return;
    el.innerHTML = '<div class="loading">Carregando notícias…</div>';
    var seed;
    try {
      seed = await App.data.loadSeed();
    } catch (err) {
      el.innerHTML = '<h2>Início</h2><div class="notice error">Não foi possível carregar os dados. Verifique a conexão e tente novamente.</div>';
      return;
    }
    stopCountdown();

    var home = (seed && seed.home) || {};
    var news = (seed && Array.isArray(seed.news)) ? seed.news : [];
    var next = home.nextMatch || null;
    var last = home.lastResult || null;
    var profile = home.profile || null;
    // Última atualização: status do refresh de notícias do protótipo
    // (home.status.asOf); cai para generated_at se não existir.
    var updatedIso = (home.status && home.status.asOf) || seed.generated_at || null;
    var updatedLine = updatedIso
      ? '<p class="updated-line">' + esc(fmtUpdated(updatedIso)) + ' · dados do seed inicial</p>'
      : '';

    var html = '<h2>Início</h2>';

    if (profile && profile.displayName) {
      html += '<p class="home-greeting">Olá, <strong>' + esc(profile.displayName) + '</strong> 👋</p>';
    }

    /* --- próximo jogo --- */
    html += '<h3>Próximo jogo</h3>';
    if (next) {
      var nextDate = pick(next, 'startsAt', 'starts_at');
      var nextDateMs = nextDate ? new Date(nextDate).getTime() : NaN;
      var passed = isNaN(nextDateMs) || nextDateMs <= Date.now();
      var homeTeam = pick(next, 'homeTeam', 'home_team') || '';
      var awayTeam = pick(next, 'awayTeam', 'away_team') || '';
      var competition = pick(next, 'competition', 'competition') || '';
      var venue = pick(next, 'venue', 'venue') || '';
      html += '<div class="card next-match-card">' +
        (competition ? '<span class="badge">' + esc(competition) + '</span>' : '') +
        '<p class="next-match-teams">' + esc(homeTeam) + ' <span class="vs">x</span> ' + esc(awayTeam) + '</p>' +
        (nextDate ? '<p class="next-match-date">' + esc(fmtDateTimeBRT(nextDate)) + ' (horário de Brasília)</p>' : '') +
        (venue ? '<p class="muted small">' + esc(venue) + '</p>' : '') +
        '<p class="countdown" data-countdown>' + (passed ? 'Data a definir' : 'Calculando…') + '</p>' +
        '</div>';
      // A contagem só é ligada depois do innerHTML, abaixo.
      var countdownTarget = passed ? null : nextDate;
    } else {
      html += '<div class="empty-state"><b>Próximo jogo a definir</b>' +
        'Ainda não há um próximo jogo agendado no seed.</div>';
    }

    /* --- último resultado --- */
    html += '<h3>Último resultado</h3>';
    if (last) {
      var lHome = pick(last, 'homeTeam', 'home_team') || '';
      var lAway = pick(last, 'awayTeam', 'away_team') || '';
      var lHomeScore = last.homeScore;
      var lAwayScore = last.awayScore;
      var lComp = pick(last, 'competition', 'competition') || '';
      var lVenue = pick(last, 'venue', 'venue') || '';
      var lDate = pick(last, 'startsAt', 'starts_at');
      var score = (lHomeScore != null && lAwayScore != null)
        ? esc(lHomeScore) + ' × ' + esc(lAwayScore)
        : '—';
      html += '<div class="card last-result-card">' +
        (lComp ? '<span class="badge grey">' + esc(lComp) + '</span>' : '') +
        '<p class="score-line"><span>' + esc(lHome) + '</span> <strong>' + score + '</strong> <span>' + esc(lAway) + '</span></p>' +
        '<p class="muted small">' + (lDate ? esc(fmtDay(lDate)) : '') + (lVenue ? ' · ' + esc(lVenue) : '') + '</p>' +
        '</div>';
    } else {
      html += '<div class="empty-state"><b>Sem resultado recente</b>' +
        'Ainda não há resultado registrado no seed.</div>';
    }

    /* --- feed de notícias --- */
    html += '<h3>Últimas notícias</h3>';
    html += updatedLine;
    if (news.length === 0) {
      html += '<div class="empty-state"><b>Sem notícias por enquanto</b>' +
        'Nenhuma notícia no seed. Volte mais tarde — o feed é atualizado a cada refresh.</div>';
    } else {
      html += '<div class="news-feed">';
      news.forEach(function (item, i) {
        html += newsCardHtml(item, i === 0);
      });
      html += '</div>';
    }

    html += '<p class="muted small home-disclaimer">App de torcedores — não oficial. Notícias com manchete, resumo e link para a fonte original; imagens só quando a fonte as fornece.</p>';

    el.innerHTML = html;

    // Liga a contagem regressiva (só se houver jogo futuro).
    if (typeof countdownTarget !== 'undefined' && countdownTarget) {
      var cdEl = el.querySelector('[data-countdown]');
      if (cdEl) startCountdown(countdownTarget, cdEl);
    }
  }

  App.renderHome = renderHome;
  App.registerScreen('home', renderHome);
})();

/* ============================================================
   São Paulo Prime — screens-mais.js (rodada 2: hierarquia)
   Tela Mais com hub + subseções navegáveis (botão "Voltar").
   Registra por cima do stub em app.js via App.registerScreen.
   Carregar DEPOIS de app.js.

   ESTRUTURA
   - Hub: Central do torcedor (Fórum, Setoristas & Vídeos,
     Montar escalação, Área do Admin só p/ admin), Universo
     Tricolor (Cotia / Feminino / Política), Comemoração de gol,
     O Clube, Ingressos, Assinatura, Comunidade, Seu perfil.
   - Subvisões (com "Voltar" para o hub): fórum, setoristas,
     escalação, admin e cada seção do Universo Tricolor.
   - O conteúdo longo (listas de notícias, fórum, formulário de
     escalação) vive nas subvisões; o hub só tem menu e blocos
     curtos.

   REAPROVEITADO (não reconstruído)
   - Fórum: tabelas forum_topics / forum_posts / forum_reports
     (migração 001_forum.sql, já aplicada em produção).
   - Setoristas: tenta embutir o renderizador exposto por
     screens-setoristas.js (window.SPPSetoristas.render ou
     App.renderSetoristasView); se não existir, o botão abre a
     aba Setoristas (App.showScreen('setoristas')).
   - Comunidade: slot do WhatsApp fechado, só para assinantes
     ativos (public.subscriptions); sem link inventado.
   - Admin: gating por App.data.isAdmin() (profiles.is_admin).
   - Comemoração: fanfarra SINTETIZADA via WebAudio + confetes
     em CSS. Nenhuma gravação oficial é usada.

   Fontes de dados — nada inventado: seções e elenco vêm do
   arquivo de dados do app; escalações e fórum vêm do Supabase
   via App.data.supa(); assinatura em "em breve" (checkout real
   ainda não ligado — sem botão e sem status interno na tela).
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Estilo e fonte próprios da tela Mais ---------- */
  // screens-mais.css não está ligado no index.html do app (só o
  // screens-setoristas-mais.css compartilhado está); o link é
  // injetado aqui para não tocar em arquivos de outras frentes.
  (function ensureMaisAssets() {
    if (!document.querySelector('link[data-spp-mais-css]')) {
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = './screens-mais.css';
      l.setAttribute('data-spp-mais-css', '1');
      document.head.appendChild(l);
    }
    if (!document.querySelector('link[data-spp-archivo]')) {
      var f = document.createElement('link');
      f.rel = 'stylesheet';
      f.href = 'https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800;900&display=swap';
      f.setAttribute('data-spp-archivo', '1');
      document.head.appendChild(f);
    }
  })();

  var FORMATIONS = {
    '4-3-3': { GOL: 1, DEF: 4, MEI: 3, ATA: 3 },
    '4-4-2': { GOL: 1, DEF: 4, MEI: 4, ATA: 2 },
    '3-5-2': { GOL: 1, DEF: 3, MEI: 5, ATA: 2 },
    '4-2-3-1': { GOL: 1, DEF: 4, MEI: 5, ATA: 1 },
    '3-4-3': { GOL: 1, DEF: 3, MEI: 4, ATA: 3 },
    '5-3-2': { GOL: 1, DEF: 5, MEI: 3, ATA: 2 }
  };
  var GROUP_LABEL = { GOL: 'Goleiro', DEF: 'Defesa', MEI: 'Meio-campo', ATA: 'Ataque' };
  var SECTION_INITIAL = 8; // notícias mostradas antes de "ver mais"

  var FORUM_CATEGORIES = [
    { id: 'jogos', label: 'Jogos' },
    { id: 'escalações', label: 'Escalações' },
    { id: 'mercado', label: 'Mercado' },
    { id: 'política-tricolor', label: 'Política Tricolor' },
    { id: 'geral', label: 'Geral' }
  ];
  function forumCategoryLabel(id) {
    var found = null;
    FORUM_CATEGORIES.forEach(function (c) { if (c.id === id) found = c.label; });
    return found || id;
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

  function fmtDateTime(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  }

  function money(v) {
    return 'R$ ' + Number(v).toFixed(2).replace('.', ',');
  }

  // Erro de tabela inexistente (migração ainda não aplicada):
  // PostgREST devolve PGRST205; SQL direto devolveria 42P01.
  function isMissingTableError(err) {
    if (!err) return false;
    if (err.code === '42P01' || err.code === 'PGRST205') return true;
    return /could not find the table|does not exist/i.test(err.message || '');
  }

  /* ---------- Comemoração de gol (fanfarra sintetizada) ---------- */
  var goalPlaying = false;

  function playFanfare() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      // Fanfarra curta em dó maior, voz de "metais" (triângulo +
      // quadrada suave) + grave de impacto. Nada de gravação.
      var seq = [
        { f: 523.25, t: 0.00, d: 0.16 },
        { f: 659.25, t: 0.14, d: 0.16 },
        { f: 783.99, t: 0.28, d: 0.16 },
        { f: 1046.50, t: 0.42, d: 0.34 },
        { f: 783.99, t: 0.80, d: 0.14 },
        { f: 1046.50, t: 0.94, d: 0.55 },
        { f: 1318.51, t: 0.94, d: 0.55 }
      ];
      seq.forEach(function (n) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = (n.f >= 1318.51) ? 'triangle' : 'square';
        o.frequency.value = n.f;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + n.t);
        g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + n.t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + n.t + n.d);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + n.t);
        o.stop(ctx.currentTime + n.t + n.d + 0.05);
      });
      // Grave de impacto no início.
      var boom = ctx.createOscillator();
      var bg = ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(150, ctx.currentTime);
      boom.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.35);
      bg.gain.setValueAtTime(0.22, ctx.currentTime);
      bg.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
      boom.connect(bg).connect(ctx.destination);
      boom.start(ctx.currentTime);
      boom.stop(ctx.currentTime + 0.45);
      setTimeout(function () { ctx.close(); }, 2200);
    } catch (e) { /* sem som: só o visual */ }
  }

  function playGoalCelebration() {
    if (goalPlaying) return;
    goalPlaying = true;
    var reduced = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var overlay = document.createElement('div');
    overlay.className = 'mais-goal-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-label', 'Gol do São Paulo!');
    var html = '<div class="mais-goal-inner">' +
      '<div class="mais-goal-word">GOOOL!</div>' +
      '<div class="mais-goal-sub">DO SÃO PAULO!</div>' +
      '<p class="mais-goal-hint">Toque para fechar</p></div>';
    if (!reduced) {
      var colors = ['#d5001c', '#ffffff', '#ffd21f', '#111111'];
      var confetti = '';
      for (var i = 0; i < 56; i++) {
        var left = (Math.random() * 100).toFixed(1);
        var delay = (Math.random() * 0.9).toFixed(2);
        var dur = (2.2 + Math.random() * 1.6).toFixed(2);
        var size = (6 + Math.floor(Math.random() * 8));
        var color = colors[i % colors.length];
        var round = (i % 3 === 0) ? '50%' : '2px';
        confetti += '<span class="mais-confetti" style="left:' + left + '%;' +
          'animation-delay:' + delay + 's;animation-duration:' + dur + 's;' +
          'width:' + size + 'px;height:' + (size * 0.6).toFixed(0) + 'px;' +
          'background:' + color + ';border-radius:' + round + '"></span>';
      }
      html += '<div class="mais-confetti-layer" aria-hidden="true">' + confetti + '</div>';
    }
    overlay.innerHTML = html;
    overlay.addEventListener('click', function () {
      overlay.remove();
      goalPlaying = false;
    });
    document.body.appendChild(overlay);
    playFanfare();
    setTimeout(function () {
      if (overlay.parentNode) overlay.remove();
      goalPlaying = false;
    }, reduced ? 2200 : 3600);
  }

  /* ---------- Cartões de notícia / seção ---------- */
  function newsCard(item) {
    var img = item.imageUrl
      ? '<img src="' + esc(item.imageUrl) + '" alt="" loading="lazy">'
      : '';
    return '<article class="news-card">' + img +
      '<h3>' + esc(item.headline) + '</h3>' +
      (item.summary ? '<p>' + esc(item.summary) + '</p>' : '') +
      '<p class="news-meta">' + esc(item.sourceName || 'Fonte não informada') +
      (item.publishedAt ? ' · ' + fmtDate(item.publishedAt) : '') +
      (item.sourceUrl ? ' · <a href="' + esc(item.sourceUrl) + '" target="_blank" ' +
        'rel="noopener noreferrer">Ler na fonte ↗</a>' : '') + '</p></article>';
  }

  function sectionHtml(key, title, desc, sec) {
    var items = (sec && Array.isArray(sec.items)) ? sec.items : [];
    var html = '<p class="muted small">' + esc(desc) + '</p>';
    if (items.length) {
      var newest = items.reduce(function (acc, it) {
        return (!acc || (it.publishedAt && it.publishedAt > acc)) ? it.publishedAt : acc;
      }, null);
      if (newest) {
        html += '<p class="small muted">Última notícia: ' + fmtDate(newest) + '.</p>';
      }
    }
    // Jogos/resultados (só o Feminino tem no arquivo de dados:
    // 1 resultado, 0 próximos).
    var results = (sec && Array.isArray(sec.results)) ? sec.results : [];
    var upcoming = (sec && Array.isArray(sec.upcoming)) ? sec.upcoming : [];
    if (results.length || upcoming.length) {
      html += '<div class="mais-fixtures">';
      upcoming.forEach(function (f) {
        html += '<div class="card mais-fixture"><strong>' + esc(f.homeTeam) + ' x ' +
          esc(f.awayTeam) + '</strong><span class="muted small">' +
          esc(f.competition || '') + (f.startsAt ? ' · ' + fmtDateTime(f.startsAt) : '') +
          (f.venue ? ' · ' + esc(f.venue) : '') + '</span></div>';
      });
      results.forEach(function (f) {
        html += '<div class="card mais-fixture"><strong>' + esc(f.homeTeam) + ' ' +
          (f.homeScore == null ? '–' : f.homeScore) + ' x ' +
          (f.awayScore == null ? '–' : f.awayScore) + ' ' + esc(f.awayTeam) + '</strong>' +
          '<span class="muted small">' + esc(f.competition || '') +
          (f.startsAt ? ' · ' + fmtDate(f.startsAt) : '') + ' · encerrado</span></div>';
      });
      html += '</div>';
    }
    if (!items.length) {
      html += '<div class="empty-state"><b>Sem notícias nesta seção</b>' +
        'Nenhuma notícia por aqui no momento.</div>';
    } else {
      html += '<div class="mais-news" data-section="' + esc(key) + '">' +
        items.map(function (it, i) {
          return '<div class="mais-news-item' + (i >= SECTION_INITIAL ? ' mais-news-item--extra" hidden' : '"') +
            '>' + newsCard(it) + '</div>';
        }).join('') + '</div>';
      if (items.length > SECTION_INITIAL) {
        html += '<button type="button" class="btn btn-ghost btn-small btn-block" ' +
          'data-action="mais-show-all" data-section="' + esc(key) + '">Ver todas (' +
          items.length + ' notícias)</button>';
      }
    }
    return html;
  }

  function sectionMeta(sec) {
    var items = (sec && Array.isArray(sec.items)) ? sec.items : [];
    var newest = items.reduce(function (acc, it) {
      return (!acc || (it.publishedAt && it.publishedAt > acc)) ? it.publishedAt : acc;
    }, null);
    return {
      count: items.length,
      newest: newest ? fmtDate(newest) : ''
    };
  }

  /* ---------- Montador de escalação (formulário) ---------- */
  function slotSelectsHtml(formation, players) {
    var spec = FORMATIONS[formation] || FORMATIONS['4-3-3'];
    var html = '';
    Object.keys(spec).forEach(function (group) {
      var n = spec[group];
      var pool = players.filter(function (p) { return p.positionGroup === group; });
      for (var i = 1; i <= n; i++) {
        var slot = group + ' ' + i;
        html += '<label class="mais-slot"><span>' + esc(GROUP_LABEL[group] || group) +
          ' ' + i + '</span><select data-slot="' + esc(slot) + '" data-group="' +
          esc(group) + '"><option value="">Escolher jogador…</option>' +
          pool.map(function (p) {
            return '<option value="' + esc(p.id) + '">' +
              esc((p.jersey ? '#' + p.jersey + ' ' : '') + p.name) + '</option>';
          }).join('') + '</select></label>';
      }
    });
    return html;
  }

  function lineupCard(l, isMine) {
    var players = Array.isArray(l.players) ? l.players : [];
    return '<article class="card mais-lineup" data-lineup-card="' + esc(l.id) + '"><div class="row"><strong>' +
      esc(l.title || 'Minha escalação') + '</strong>' +
      '<span class="badge grey">' + esc(l.formation || '') + '</span>' +
      '<span class="spacer"></span><span class="muted small">' +
      fmtDate(l.created_at) + '</span></div>' +
      '<p class="small">' + players.map(function (p) {
        return esc((p.slot ? p.slot + ': ' : '') + (p.player_name || p.name || ''));
      }).join(' · ') + '</p>' +
      '<div class="row">' +
      '<button type="button" class="btn btn-ghost btn-small" data-action="lineup-copy" ' +
        'data-lineup-id="' + esc(l.id) + '">Copiar escalação</button>' +
      (isMine ? '<button type="button" class="btn btn-ghost btn-small" ' +
        'data-action="lineup-delete" data-lineup-id="' + esc(l.id) + '">Apagar</button>' : '') +
      '</div></article>';
  }

  /* ---------- Fórum: peças ---------- */
  function reportFormHtml(target, id) {
    return '<div class="mais-report-form" hidden>' +
      '<label class="small">Motivo da denúncia ' +
      '<select data-report-reason><option>Conteúdo ofensivo</option><option>Spam</option>' +
      '<option>Informação falsa</option><option>Outro</option></select></label> ' +
      '<button type="button" class="btn btn-small" data-action="forum-report-send" ' +
      'data-report-target="' + esc(target) + '" data-report-id="' + esc(id) + '">Enviar denúncia</button>' +
      '</div>';
  }

  function forumTopicCard(t, replyCount) {
    return '<article class="card forum-topic" data-topic-id="' + esc(t.id) + '">' +
      '<div class="row"><span class="badge grey">' + esc(forumCategoryLabel(t.category)) + '</span>' +
      (t.is_pinned ? '<span class="badge">Fixado</span>' : '') +
      (t.is_closed ? '<span class="badge grey">Fechado</span>' : '') +
      '<span class="spacer"></span><span class="muted small">' + fmtDate(t.created_at) + '</span></div>' +
      '<h4><button type="button" class="forum-topic-title" data-action="forum-open" ' +
      'data-topic-id="' + esc(t.id) + '">' + esc(t.title) + '</button></h4>' +
      '<p class="small muted">' + esc(t.body.length > 140 ? t.body.slice(0, 140) + '…' : t.body) + '</p>' +
      '<p class="muted small">' + (replyCount === 1 ? '1 resposta' : replyCount + ' respostas') + '</p>' +
      '</article>';
  }

  function forumPostHtml(p, user, isAdmin) {
    var mine = user && p.author_id === user.id;
    return '<article class="card forum-post" data-post-id="' + esc(p.id) + '">' +
      '<p>' + esc(p.body) + '</p>' +
      '<p class="muted small">' + fmtDateTime(p.created_at) +
      (mine ? ' · sua resposta' : '') + '</p>' +
      '<div class="row">' +
      (mine
        ? '<button type="button" class="btn btn-ghost btn-small" data-action="forum-post-edit" ' +
          'data-post-id="' + esc(p.id) + '">Editar</button>' +
          '<button type="button" class="btn btn-ghost btn-small" data-action="forum-post-delete" ' +
            'data-post-id="' + esc(p.id) + '">Apagar</button>'
        : (isAdmin
          ? '<button type="button" class="btn btn-ghost btn-small" data-action="forum-post-delete" ' +
            'data-post-id="' + esc(p.id) + '">Excluir (admin)</button>'
          : '')) +
      '<button type="button" class="btn btn-ghost btn-small" data-action="forum-report" ' +
        'data-report-target="post" data-report-id="' + esc(p.id) + '">Denunciar</button>' +
      '</div>' +
      '<div class="forum-post-edit" hidden>' +
        '<label class="mais-field"><span>Editar resposta (até 2000 caracteres)</span>' +
        '<textarea rows="3" maxlength="2000" data-edit-body>' + esc(p.body) + '</textarea></label>' +
        '<div class="row"><button type="button" class="btn btn-small" ' +
        'data-action="forum-post-edit-save" data-post-id="' + esc(p.id) + '">Salvar</button> ' +
        '<button type="button" class="btn btn-ghost btn-small" ' +
        'data-action="forum-post-edit-cancel" data-post-id="' + esc(p.id) + '">Cancelar</button></div>' +
      '</div>' +
      reportFormHtml('post', p.id) +
      '</article>';
  }

  function showNotice(el, kind, text) {
    var box = el.querySelector('[data-notice]');
    if (!box) return;
    box.innerHTML = '<div class="notice ' + kind + '">' + esc(text) + '</div>';
  }

  /* ---------- Hub + subvisões ---------- */
  function backButton() {
    return '<button type="button" class="btn btn-ghost btn-small mais-back" ' +
      'data-action="mais-back">← Voltar</button>';
  }

  function hubHtml(ctx) {
    var cotia = sectionMeta(ctx.sections.cotia);
    var fem = sectionMeta(ctx.sections.feminino);
    var pol = sectionMeta(ctx.sections.politica);
    var h = '<h2>Mais</h2><div data-notice></div>';

    /* ---- Central do torcedor ---- */
    h += '<section class="mais-hub-group" aria-label="Central do torcedor">' +
      '<h3>Central do torcedor</h3>' +
      '<div class="mais-menu">' +
      '<button type="button" class="mais-menu-btn mais-menu-btn--red" ' +
        'data-action="mais-nav" data-view="forum"><span>FÓRUM</span>' +
        '<small>Conversa da torcida por assunto</small></button>' +
      '<button type="button" class="mais-menu-btn mais-menu-btn--black" ' +
        'data-action="mais-nav" data-view="setoristas"><span>SETORISTAS &amp; VÍDEOS</span>' +
        '<small>YouTube, X e Instagram do Tricolor</small></button>' +
      '<button type="button" class="mais-menu-btn mais-menu-btn--light" ' +
        'data-action="mais-nav" data-view="lineup"><span>MONTAR ESCALAÇÃO</span>' +
        '<small>Monte seu time ideal com o elenco</small></button>';
    if (ctx.isAdmin) {
      h += '<button type="button" class="mais-menu-btn mais-menu-btn--light" ' +
        'data-action="mais-nav" data-view="admin"><span>ÁREA DO ADMIN</span>' +
        '<small>Moderação do fórum e números do app</small></button>';
    }
    h += '</div></section>';

    /* ---- Universo Tricolor ---- */
    h += '<section class="mais-hub-group" aria-label="Universo Tricolor">' +
      '<h3>Universo Tricolor</h3><div class="mais-menu">' +
      '<button type="button" class="mais-tricolor-card" data-action="mais-nav" ' +
        'data-view="section" data-arg="cotia"><strong>Crias de Cotia</strong>' +
        '<span>Notícias da base e de Cotia</span>' +
        '<small>' + cotia.count + ' notícias' +
        (cotia.newest ? ' · última ' + esc(cotia.newest) : '') + '</small></button>' +
      '<button type="button" class="mais-tricolor-card" data-action="mais-nav" ' +
        'data-view="section" data-arg="feminino"><strong>São Paulo Feminino</strong>' +
        '<span>Notícias do time feminino</span>' +
        '<small>' + fem.count + ' notícias' +
        (fem.newest ? ' · última ' + esc(fem.newest) : '') + '</small></button>' +
      '<button type="button" class="mais-tricolor-card" data-action="mais-nav" ' +
        'data-view="section" data-arg="politica"><strong>Política Tricolor</strong>' +
        '<span>Política interna, finanças e decisões do clube</span>' +
        '<small>' + pol.count + ' notícias' +
        (pol.newest ? ' · última ' + esc(pol.newest) : '') + '</small></button>' +
      '</div></section>';

    /* ---- Comemoração de gol ---- */
    h += '<section class="mais-hub-group" aria-label="Comemoração de gol">' +
      '<h3>Comemoração de gol</h3>' +
      '<div class="card mais-goal-card"><p><strong>É gol do Tricolor!</strong></p>' +
      '<p class="small muted">Teste a comemoração: confetes na tela e a fanfarra do gol.</p>' +
      '<button type="button" class="btn btn-block" data-action="mais-goal">' +
      'Testar comemoração</button></div></section>';

    /* ---- O Clube ---- */
    h += '<section class="mais-hub-group" aria-label="O Clube">' +
      '<h3>O Clube</h3>' +
      '<div class="card mais-club">' +
      '<img class="mais-club-crest" src="/icons/icon-512.jpg" alt="Escudo do São Paulo" ' +
        'width="64" height="64">' +
      '<div class="mais-club-info"><strong>São Paulo Futebol Clube</strong>' +
      '<span>Fundado em 25/01/1930</span>' +
      '<span>Estádio: MorumBIS</span></div></div>' +
      '<div class="mais-titles" aria-label="Títulos">' +
      '<span><strong>3×</strong> Mundial</span>' +
      '<span><strong>3×</strong> Libertadores</span>' +
      '<span><strong>6×</strong> Brasileirão</span>' +
      '<span><strong>1×</strong> Copa do Brasil</span>' +
      '<span><strong>1×</strong> Sul-Americana</span>' +
      '<span><strong>22×</strong> Paulistão</span>' +
      '</div></section>';

    /* ---- Ingressos ---- */
    h += '<section class="mais-hub-group" aria-label="Ingressos">' +
      '<h3>Ingressos</h3>' +
      '<div class="card"><p><strong>Venda exclusivamente online.</strong></p>' +
      '<p class="small">Sócios-torcedores compram primeiro. O acesso ao estádio ' +
      'usa cadastro facial — faça o seu antes do jogo.</p>' +
      '<a class="btn btn-block" href="https://spfcticket.net" target="_blank" ' +
        'rel="noopener noreferrer">spfcticket.net ↗</a></div></section>';

    /* ---- Assinatura ---- */
    h += '<section class="mais-hub-group" aria-label="Assinatura">' +
      '<h3>Assinatura</h3>' +
      '<div class="mais-sub-card">' +
      '<span class="mais-sub-soon">Em breve</span>' +
      '<p class="mais-sub-name">TRICOLOR PREMIUM</p>' +
      '<p class="mais-sub-price">' + money(ctx.prices.monthly) + '<span>/mês</span></p>' +
      '<p class="mais-sub-year">ou <strong>' + money(ctx.prices.yearly) + '</strong> à vista por 1 ano ' +
      '<span class="mais-sub-save">Economize 27%</span></p>' +
      '<p class="mais-sub-note">Assinaturas em breve — os planos aparecem aqui ' +
      'assim que estiverem abertos.</p>' +
      '</div></section>';

    /* ---- Comunidade (WhatsApp fechado, só assinantes) ---- */
    h += '<section class="mais-hub-group" aria-label="Comunidade">' +
      '<h3>Comunidade</h3>' +
      '<div data-community><div class="loading">Verificando sua assinatura…</div></div>' +
      '</section>';

    /* ---- Seu perfil ---- */
    var displayName = (ctx.user && ctx.user.user_metadata && ctx.user.user_metadata.display_name) ||
      (ctx.user && ctx.user.user_metadata && ctx.user.user_metadata.name) ||
      (ctx.seed && ctx.seed.home && ctx.seed.home.profile && ctx.seed.home.profile.displayName) || '';
    h += '<section class="mais-hub-group" aria-label="Seu perfil">' +
      '<h3>Seu perfil</h3><div class="card">' +
      (displayName ? '<p><strong>' + esc(displayName) + '</strong></p>' : '') +
      '<p class="small">' + esc(ctx.user ? ctx.user.email : '') + '</p>' +
      (ctx.isAdmin ? '<p><span class="badge">Administrador</span></p>' : '') +
      '<button type="button" class="btn btn-ghost btn-block" data-action="logout">Sair da conta</button>' +
      '</div></section>';

    h += '<p class="muted small mais-footer">São Paulo Prime — app feito por torcedores, ' +
      'para torcedores. Não é oficial.</p>';

    return h;
  }

  var SECTION_TITLES = {
    cotia: ['Crias de Cotia', 'Notícias da base e de Cotia, com manchete, resumo, fonte e link.'],
    feminino: ['São Paulo Feminino', 'Notícias do time feminino, com jogos e resultados quando houver.'],
    politica: ['Política Tricolor', 'Política interna, finanças, cargos, decisões administrativas e crises.']
  };

  function sectionViewHtml(key, sec) {
    var meta = SECTION_TITLES[key] || [key, ''];
    return backButton() + '<h2>' + esc(meta[0]) + '</h2><div data-notice></div>' +
      sectionHtml(key, meta[0], meta[1], sec);
  }

  function forumViewHtml() {
    return backButton() + '<h2>Fórum da Torcida</h2><div data-notice></div>' +
      '<p class="muted small">Conversa por assunto: abra um tópico ou responda aos ' +
      'que já existem. Seja respeitoso: tópicos e respostas podem ser denunciados ' +
      'e moderados.</p>' +
      '<div data-forum-list><div class="loading">Carregando fórum…</div></div>' +
      '<div data-forum-detail hidden></div>';
  }

  function setoristasViewHtml() {
    return backButton() + '<h2>Setoristas &amp; Vídeos</h2><div data-notice></div>' +
      '<div data-setoristas-embed></div>';
  }

  function lineupViewHtml(formation, players) {
    return backButton() + '<h2>Montar escalação</h2><div data-notice></div>' +
      '<p class="muted small">Escolha a formação e 11 jogadores do elenco. ' +
      'A escalação salva fica na sua conta.</p>' +
      '<div class="card"><form data-form="lineup">' +
      '<label class="mais-field"><span>Nome da escalação</span>' +
      '<input type="text" name="title" maxlength="80" placeholder="Ex.: Meu time ideal" required></label>' +
      '<label class="mais-field"><span>Formação</span>' +
      '<select name="formation">' +
      Object.keys(FORMATIONS).map(function (f) {
        return '<option value="' + f + '"' + (f === formation ? ' selected' : '') + '>' + f + '</option>';
      }).join('') + '</select></label>' +
      '<div class="mais-slots" data-slots>' + slotSelectsHtml(formation, players) + '</div>' +
      '<p class="muted small">Trocar a formação limpa os jogadores escolhidos.</p>' +
      '<button type="submit" class="btn btn-block">Salvar escalação</button>' +
      '</form></div>' +
      '<div data-my-lineups><div class="loading">Carregando suas escalações…</div></div>';
  }

  function adminViewHtml(admin) {
    return backButton() + '<h2>Área do admin</h2><div data-notice></div>' +
      '<div class="card">' +
      '<p class="small muted">Conteúdo do app:</p>' +
      '<p>Notícias: <strong>' + esc(admin.newsCount != null ? admin.newsCount : '—') + '</strong> · ' +
      'Jogos: <strong>' + esc(admin.fixtureCount != null ? admin.fixtureCount : '—') + '</strong> · ' +
      'Jogadores: <strong>' + esc(admin.playerCount != null ? admin.playerCount : '—') + '</strong> · ' +
      'Escalações salvas: <strong>' + esc(admin.lineupCount != null ? admin.lineupCount : '—') + '</strong></p>' +
      '<p class="small">Tópicos: <strong data-admin-forum-topics>…</strong> · ' +
      'Respostas: <strong data-admin-forum-posts>…</strong> · ' +
      'Denúncias abertas: <strong data-admin-forum-reports>…</strong></p>' +
      '<div data-admin-forum-reports-list><div class="loading">Carregando denúncias do fórum…</div></div>' +
      '</div>';
  }

  /* Hook do renderizador de Setoristas: usa o renderizador exposto
     por screens-setoristas.js quando existir; senão, devolve false
     e a subvisão mostra o atalho para a aba Setoristas. */
  function tryEmbedSetoristas(container) {
    if (window.SPPSetoristas && typeof window.SPPSetoristas.render === 'function') {
      window.SPPSetoristas.render(container);
      return true;
    }
    if (window.App && typeof window.App.renderSetoristasView === 'function') {
      window.App.renderSetoristasView(container);
      return true;
    }
    return false;
  }

  function setoristasFallbackHtml() {
    return '<div class="card"><p><strong>Setoristas &amp; vídeos</strong></p>' +
      '<p class="small">Canais de YouTube, perfis de X e Instagram que cobrem o ' +
      'Tricolor, com os vídeos mais recentes para assistir dentro do app.</p>' +
      '<button type="button" class="btn btn-block" data-action="mais-open-setoristas-tab">' +
      'Abrir Setoristas</button></div>';
  }

  App.registerScreen('mais', async function (el) {
    el.innerHTML = '<h2>Mais</h2><div class="loading">Carregando…</div>';
    var seed = await App.data.loadSeed();
    var user = App.data.getUser();
    var sections = (seed && seed.sections) || {};
    var players = (seed && Array.isArray(seed.players)) ? seed.players : [];
    var prices = (App.config && App.config.prices) || { monthly: 9.90, yearly: 87 };
    var isAdmin = App.data.isAdmin();
    var formation = '4-3-3';

    // Navegação interna: o router recria a tela a cada abertura da
    // aba, então o estado volta ao hub ao sair e voltar — esperado.
    var view = { name: 'hub', arg: null };

    // Estado do fórum (só nesta renderização).
    var forum = { filter: 'todas', topics: [], replyCounts: {}, notReady: false, openTopic: null };

    var ctx = {
      seed: seed, user: user, sections: sections, prices: prices, isAdmin: isAdmin
    };

    function renderView() {
      if (view.name === 'section') {
        el.innerHTML = sectionViewHtml(view.arg, sections[view.arg]);
        return;
      }
      if (view.name === 'forum') {
        el.innerHTML = forumViewHtml();
        loadForum();
        return;
      }
      if (view.name === 'setoristas') {
        el.innerHTML = setoristasViewHtml();
        var box = el.querySelector('[data-setoristas-embed]');
        if (box && !tryEmbedSetoristas(box)) {
          box.innerHTML = setoristasFallbackHtml();
        }
        return;
      }
      if (view.name === 'lineup') {
        el.innerHTML = lineupViewHtml(formation, players);
        loadMyLineups();
        return;
      }
      if (view.name === 'admin') {
        el.innerHTML = adminViewHtml((seed && seed.admin_status) || {});
        loadAdmin();
        return;
      }
      el.innerHTML = hubHtml(ctx);
      loadCommunity();
    }

    function go(name, arg) {
      view.name = name;
      view.arg = arg || null;
      renderView();
      window.scrollTo({ top: 0 });
    }

    /* ---- Carregar escalações do usuário ---- */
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
            ? '<h4>Suas escalações (' + list.length + ')</h4>' +
              list.map(function (l) { return lineupCard(l, true); }).join('')
            : '<div class="empty-state"><b>Nenhuma escalação salva</b>' +
              'Monte sua escalação acima e salve para vê-la aqui.</div>';
        });
    }

    /* ---- Fórum: lista de tópicos ---- */
    function renderForumList() {
      var box = el.querySelector('[data-forum-list]');
      var detail = el.querySelector('[data-forum-detail]');
      if (!box) return;
      if (detail) detail.hidden = true;
      box.hidden = false;
      if (forum.notReady) {
        box.innerHTML = '<div class="empty-state"><b>O fórum está indisponível no momento</b>' +
          'Tente novamente em breve.</div>';
        return;
      }
      var chips = '<div class="forum-filters" role="group" aria-label="Filtrar por categoria">' +
        ['todas'].concat(FORUM_CATEGORIES.map(function (c) { return c.id; })).map(function (cat) {
          var label = cat === 'todas' ? 'Todas' : forumCategoryLabel(cat);
          return '<button type="button" class="btn btn-ghost btn-small forum-chip' +
            (forum.filter === cat ? ' forum-chip--active' : '') + '" data-action="forum-filter" ' +
            'data-category="' + esc(cat) + '">' + esc(label) + '</button>';
        }).join('') + '</div>';
      var form = '<div class="card"><form data-form="forum-topic">' +
        '<label class="mais-field"><span>Título do tópico (até 200 caracteres)</span>' +
        '<input type="text" name="title" maxlength="200" required ' +
        'placeholder="Ex.: O que acharam da escalação de hoje?"></label>' +
        '<label class="mais-field"><span>Categoria</span><select name="category">' +
        FORUM_CATEGORIES.map(function (c) {
          return '<option value="' + esc(c.id) + '">' + esc(c.label) + '</option>';
        }).join('') + '</select></label>' +
        '<label class="mais-field"><span>Texto do tópico (até 5000 caracteres)</span>' +
        '<textarea name="body" rows="4" maxlength="5000" required ' +
        'placeholder="Escreva o assunto para a torcida debater…"></textarea></label>' +
        '<button type="submit" class="btn btn-block">Criar tópico</button>' +
        '</form></div>';
      var list = forum.topics.filter(function (t) {
        return forum.filter === 'todas' || t.category === forum.filter;
      });
      box.innerHTML = chips + form + (list.length
        ? list.map(function (t) {
            return forumTopicCard(t, forum.replyCounts[t.id] || 0);
          }).join('')
        : '<div class="empty-state"><b>Nenhum tópico nesta categoria</b>' +
          'Seja a primeira pessoa a abrir um assunto por aqui.</div>');
    }

    function loadForum() {
      var box = el.querySelector('[data-forum-list]');
      if (!box) return Promise.resolve();
      var client;
      try { client = App.data.supa(); } catch (e) {
        box.innerHTML = '<div class="notice error">Não foi possível carregar o fórum: ' +
          esc(e.message) + '</div>';
        return Promise.resolve();
      }
      return client.from('forum_topics')
        .select('id,author_id,title,category,body,is_pinned,is_closed,is_deleted,created_at,updated_at')
        .eq('is_deleted', false)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100)
        .then(function (res) {
          if (res.error) {
            if (isMissingTableError(res.error)) {
              forum.notReady = true;
              renderForumList();
              return;
            }
            box.innerHTML = '<div class="notice error">Não foi possível carregar o fórum: ' +
              esc(res.error.message) + '</div>';
            return;
          }
          forum.topics = res.data || [];
          // Contagem de respostas por tópico (posts não-apagados).
          return client.from('forum_posts')
            .select('topic_id')
            .eq('is_deleted', false)
            .limit(1000)
            .then(function (res2) {
              forum.replyCounts = {};
              if (!res2.error) {
                (res2.data || []).forEach(function (p) {
                  forum.replyCounts[p.topic_id] = (forum.replyCounts[p.topic_id] || 0) + 1;
                });
              }
              renderForumList();
            });
        });
    }

    /* ---- Fórum: dentro do tópico ---- */
    function renderTopicDetail(topic, posts) {
      var box = el.querySelector('[data-forum-detail]');
      var list = el.querySelector('[data-forum-list]');
      if (!box) return;
      if (list) list.hidden = true;
      box.hidden = false;
      var mine = user && topic.author_id === user.id;
      var h = '<button type="button" class="btn btn-ghost btn-small" data-action="forum-back">' +
        '← Voltar ao fórum</button>' +
        '<article class="card forum-topic-detail"><div class="row">' +
        '<span class="badge grey">' + esc(forumCategoryLabel(topic.category)) + '</span>' +
        (topic.is_pinned ? '<span class="badge">Fixado</span>' : '') +
        (topic.is_closed ? '<span class="badge grey">Fechado</span>' : '') +
        '<span class="spacer"></span><span class="muted small">' + fmtDateTime(topic.created_at) + '</span></div>' +
        '<h4>' + esc(topic.title) + '</h4><p>' + esc(topic.body) + '</p>' +
        '<div class="row">' +
        (mine
          ? '<button type="button" class="btn btn-ghost btn-small" data-action="forum-topic-edit" ' +
            'data-topic-id="' + esc(topic.id) + '">Editar tópico</button>' +
            '<button type="button" class="btn btn-ghost btn-small" data-action="forum-topic-delete" ' +
            'data-topic-id="' + esc(topic.id) + '">Apagar tópico</button>'
          : '') +
        (isAdmin ? '<button type="button" class="btn btn-ghost btn-small" data-action="forum-topic-pin" ' +
          'data-topic-id="' + esc(topic.id) + '" data-pinned="' + (topic.is_pinned ? '1' : '0') + '">' +
          (topic.is_pinned ? 'Desafixar' : 'Fixar') + ' (admin)</button>' +
          '<button type="button" class="btn btn-ghost btn-small" data-action="forum-topic-close" ' +
          'data-topic-id="' + esc(topic.id) + '" data-closed="' + (topic.is_closed ? '1' : '0') + '">' +
          (topic.is_closed ? 'Reabrir' : 'Fechar') + ' (admin)</button>' +
          (!mine ? '<button type="button" class="btn btn-ghost btn-small" data-action="forum-topic-delete" ' +
            'data-topic-id="' + esc(topic.id) + '">Excluir (admin)</button>' : '') : '') +
        '<button type="button" class="btn btn-ghost btn-small" data-action="forum-report" ' +
          'data-report-target="topic" data-report-id="' + esc(topic.id) + '">Denunciar tópico</button>' +
        '</div>' +
        '<div class="forum-topic-edit" hidden>' +
        '<label class="mais-field"><span>Título</span>' +
        '<input type="text" maxlength="200" data-edit-title value="' + esc(topic.title) + '"></label>' +
        '<label class="mais-field"><span>Texto</span>' +
        '<textarea rows="4" maxlength="5000" data-edit-body>' + esc(topic.body) + '</textarea></label>' +
        '<div class="row"><button type="button" class="btn btn-small" ' +
        'data-action="forum-topic-edit-save" data-topic-id="' + esc(topic.id) + '">Salvar</button> ' +
        '<button type="button" class="btn btn-ghost btn-small" ' +
        'data-action="forum-topic-edit-cancel">Cancelar</button></div></div>' +
        reportFormHtml('topic', topic.id) +
        '</article>';
      if (topic.is_closed) {
        h += '<div class="notice warn">Tópico fechado pela moderação — novas respostas estão bloqueadas.</div>';
      }
      h += '<h4>Respostas (' + posts.length + ')</h4>';
      h += posts.length
        ? posts.map(function (p) { return forumPostHtml(p, user, isAdmin); }).join('')
        : '<div class="empty-state"><b>Nenhuma resposta ainda</b>Seja a primeira pessoa a responder este tópico.</div>';
      if (!topic.is_closed) {
        h += '<div class="card"><form data-form="forum-reply" data-topic-id="' + esc(topic.id) + '">' +
          '<label class="mais-field"><span>Sua resposta (até 2000 caracteres)</span>' +
          '<textarea name="body" rows="3" maxlength="2000" required ' +
          'placeholder="Escreva sua resposta…"></textarea></label>' +
          '<button type="submit" class="btn btn-block">Responder</button>' +
          '</form></div>';
      }
      box.innerHTML = h;
    }

    function openTopic(topicId) {
      var box = el.querySelector('[data-forum-detail]');
      var client;
      try { client = App.data.supa(); } catch (e) {
        showNotice(el, 'error', e.message); return Promise.resolve();
      }
      if (box) box.innerHTML = '<div class="loading">Carregando tópico…</div>';
      return client.from('forum_topics')
        .select('id,author_id,title,category,body,is_pinned,is_closed,is_deleted,created_at,updated_at')
        .eq('id', topicId)
        .eq('is_deleted', false)
        .single()
        .then(function (res) {
          if (res.error || !res.data) {
            showNotice(el, 'error', 'Não foi possível abrir o tópico: ' +
              (res.error ? res.error.message : 'tópico não encontrado.'));
            renderForumList();
            return;
          }
          var topic = res.data;
          forum.openTopic = topic;
          return client.from('forum_posts')
            .select('id,topic_id,author_id,body,is_deleted,created_at,updated_at')
            .eq('topic_id', topicId)
            .eq('is_deleted', false)
            .order('created_at', { ascending: true })
            .limit(200)
            .then(function (res2) {
              if (res2.error) {
                if (isMissingTableError(res2.error)) {
                  forum.notReady = true;
                  renderForumList();
                  return;
                }
                showNotice(el, 'error', 'Não foi possível carregar as respostas: ' + res2.error.message);
                return;
              }
              renderTopicDetail(topic, res2.data || []);
            });
        });
    }

    /* ---- Comunidade: convite do WhatsApp só para assinantes ativos ---- */
    function loadCommunity() {
      var box = el.querySelector('[data-community]');
      if (!box) return Promise.resolve();
      var client;
      try { client = App.data.supa(); } catch (e) {
        box.innerHTML = communityLockedHtml('Não foi possível verificar sua assinatura agora.');
        return Promise.resolve();
      }
      return client.from('subscriptions')
        .select('status')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .then(function (res) {
          if (res.error) {
            box.innerHTML = communityLockedHtml('Não foi possível verificar sua assinatura: ' + res.error.message);
            return;
          }
          var row = (res.data && res.data[0]) || null;
          // Ativo = status 'active' na tabela subscriptions (espelho do
          // Mercado Pago via webhook). 'authorized'/'pending' ainda não
          // é assinatura ativa; 'paused'/'cancelled'/'expired' não é.
          if (row && row.status === 'active') {
            box.innerHTML = '<div class="card"><p><strong>Comunidade fechada no WhatsApp</strong> ' +
              '<span class="badge green">assinante ativo</span></p>' +
              '<p class="small">A conversa em tempo real da torcida acontece fora do app, ' +
              'na comunidade fechada do WhatsApp para assinantes — é lá que rolam os ' +
              'comentários durante os jogos, os bastidores e os avisos.</p>' +
              '<p class="small"><strong>Link de convite em breve.</strong> O grupo fechado ' +
              'ainda está sendo criado — o link vai aparecer aqui assim que estiver pronto.</p>' +
              '<p class="muted small">O grupo gratuito São Paulo Prime continua existindo ' +
              'como porta de entrada; este aqui é o espaço fechado de quem assina.</p></div>';
          } else {
            box.innerHTML = communityLockedHtml(null);
          }
        });
    }

    function communityLockedHtml(note) {
      return '<div class="card"><p><strong>Comunidade fechada no WhatsApp</strong> ' +
        '<span class="badge grey">só para assinantes</span></p>' +
        '<p class="small">A conversa em tempo real da torcida acontece fora do app, ' +
        'na comunidade fechada do WhatsApp para assinantes. O convite só aparece ' +
        'aqui para quem tem assinatura ativa.</p>' +
        '<p class="small">Planos: <strong>' + money(prices.monthly) + '/mês</strong> ou ' +
        '<strong>' + money(prices.yearly) + '</strong> à vista por 1 ano.</p>' +
        '<p class="muted small">As assinaturas ainda não estão abertas. Quando ' +
        'estiverem, assinar libera o convite aqui.</p>' +
        (note ? '<p class="muted small">' + esc(note) + '</p>' : '') +
        '</div>';
    }

    /* ---- Painel admin: números do fórum + denúncias abertas ---- */
    function loadAdmin() {
      if (!isAdmin) return Promise.resolve();
      var client;
      try { client = App.data.supa(); } catch (e) {
        ['[data-admin-forum-topics]', '[data-admin-forum-posts]', '[data-admin-forum-reports]']
          .forEach(function (sel) {
            var n = el.querySelector(sel);
            if (n) n.textContent = 'indisponível';
          });
        return Promise.resolve();
      }
      function setCount(sel, table, filters) {
        var q = client.from(table).select('id', { count: 'exact', head: true });
        (filters || []).forEach(function (f) { q = q.eq(f[0], f[1]); });
        q.then(function (res) {
          var n = el.querySelector(sel);
          if (n) n.textContent = res.error ? 'indisponível' : String(res.count || 0);
        });
      }
      setCount('[data-admin-forum-topics]', 'forum_topics', [['is_deleted', false]]);
      setCount('[data-admin-forum-posts]', 'forum_posts', [['is_deleted', false]]);
      setCount('[data-admin-forum-reports]', 'forum_reports', [['status', 'open']]);
      var repBox = el.querySelector('[data-admin-forum-reports-list]');
      if (repBox) {
        client.from('forum_reports')
          .select('id,topic_id,post_id,reason,status,created_at')
          .eq('status', 'open')
          .order('created_at', { ascending: false })
          .limit(20)
          .then(function (res) {
            if (res.error) {
              if (isMissingTableError(res.error)) {
                repBox.innerHTML = '<p class="small muted">Denúncias indisponíveis no momento.</p>';
                return;
              }
              repBox.innerHTML = '<p class="small muted">Denúncias indisponíveis: ' +
                esc(res.error.message) + '</p>';
              return;
            }
            var list = res.data || [];
            repBox.innerHTML = '<h4>Denúncias abertas do fórum (' + list.length + ')</h4>' +
              (list.length ? list.map(function (r) {
                var target = r.topic_id ? 'tópico ' + String(r.topic_id).slice(0, 8) + '…'
                  : 'post ' + String(r.post_id).slice(0, 8) + '…';
                return '<p class="small">• ' + esc(r.reason) + ' — ' + esc(target) +
                  ' · ' + fmtDate(r.created_at) + '</p>';
              }).join('') : '<p class="small muted">Nenhuma denúncia aberta.</p>');
          });
      }
      return Promise.resolve();
    }

    renderView();

    /* ---- Interações (delegadas; atribuição, não addEventListener,
          para não acumular listeners a cada re-render da tela) ---- */
    el.onclick = function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!t || !el.contains(t)) return;
      var action = t.getAttribute('data-action');

      if (action === 'mais-back') {
        go('hub');
        return;
      }

      if (action === 'mais-nav') {
        go(t.getAttribute('data-view'), t.getAttribute('data-arg'));
        return;
      }

      if (action === 'mais-goal') {
        playGoalCelebration();
        return;
      }

      if (action === 'mais-open-setoristas-tab') {
        App.showScreen('setoristas');
        return;
      }

      if (action === 'mais-show-all') {
        var sec = t.getAttribute('data-section');
        el.querySelectorAll('.mais-news[data-section="' + sec + '"] .mais-news-item--extra')
          .forEach(function (n) { n.hidden = false; });
        t.remove();
        return;
      }

      if (action === 'logout') {
        App.logout();
        return;
      }

      if (action === 'lineup-copy') {
        var id = t.getAttribute('data-lineup-id');
        var card = el.querySelector('[data-lineup-card="' + id + '"]');
        var text = card ? card.innerText : '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            showNotice(el, 'ok', 'Escalação copiada.');
          }, function () { showNotice(el, 'error', 'Não foi possível copiar.'); });
        } else {
          showNotice(el, 'error', 'Copiar não é suportado neste navegador.');
        }
        return;
      }

      if (action === 'lineup-delete') {
        if (!window.confirm('Apagar esta escalação?')) return;
        var lid = t.getAttribute('data-lineup-id');
        var client;
        try { client = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        client.from('lineups').delete().eq('id', lid).eq('user_id', user.id)
          .then(function (res) {
            if (res.error) showNotice(el, 'error', 'Não foi possível apagar: ' + res.error.message);
            else { showNotice(el, 'ok', 'Escalação apagada.'); loadMyLineups(); }
          });
        return;
      }

      /* ---- Fórum: lista ---- */
      if (action === 'forum-filter') {
        forum.filter = t.getAttribute('data-category') || 'todas';
        renderForumList();
        return;
      }

      if (action === 'forum-open') {
        openTopic(t.getAttribute('data-topic-id'));
        return;
      }

      if (action === 'forum-back') {
        forum.openTopic = null;
        renderForumList();
        return;
      }

      /* ---- Fórum: moderação do tópico ---- */
      if (action === 'forum-topic-pin' || action === 'forum-topic-close') {
        var topicId = t.getAttribute('data-topic-id');
        var isPin = action === 'forum-topic-pin';
        var currently = t.getAttribute(isPin ? 'data-pinned' : 'data-closed') === '1';
        var patch = {};
        patch[isPin ? 'is_pinned' : 'is_closed'] = !currently;
        var c;
        try { c = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        c.from('forum_topics').update(patch).eq('id', topicId)
          .then(function (res) {
            if (res.error) {
              showNotice(el, 'error', 'Não foi possível ' +
                (isPin ? (currently ? 'desafixar' : 'fixar') : (currently ? 'reabrir' : 'fechar')) +
                ': ' + res.error.message);
            } else {
              showNotice(el, 'ok', isPin
                ? (currently ? 'Tópico desafixado.' : 'Tópico fixado.')
                : (currently ? 'Tópico reaberto.' : 'Tópico fechado.'));
              loadForum();
              openTopic(topicId);
              loadAdmin();
            }
          });
        return;
      }

      if (action === 'forum-topic-edit') {
        var editBox = el.querySelector('.forum-topic-edit');
        if (editBox) editBox.hidden = !editBox.hidden;
        return;
      }

      if (action === 'forum-topic-edit-cancel') {
        var editBox2 = el.querySelector('.forum-topic-edit');
        if (editBox2) editBox2.hidden = true;
        return;
      }

      if (action === 'forum-topic-edit-save') {
        var tid = t.getAttribute('data-topic-id');
        var detail = el.querySelector('.forum-topic-detail');
        var titleInput = detail ? detail.querySelector('[data-edit-title]') : null;
        var bodyInput = detail ? detail.querySelector('[data-edit-body]') : null;
        var newTitle = titleInput ? titleInput.value.trim() : '';
        var newBody = bodyInput ? bodyInput.value.trim() : '';
        if (!newTitle || !newBody) {
          showNotice(el, 'warn', 'Título e texto do tópico não podem ficar vazios.');
          return;
        }
        var c2;
        try { c2 = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        c2.from('forum_topics').update({ title: newTitle, body: newBody }).eq('id', tid)
          .then(function (res) {
            if (res.error) showNotice(el, 'error', 'Não foi possível editar: ' + res.error.message);
            else {
              showNotice(el, 'ok', 'Tópico editado.');
              loadForum();
              openTopic(tid);
            }
          });
        return;
      }

      if (action === 'forum-topic-delete') {
        if (!window.confirm('Excluir este tópico? Todas as respostas dele somem junto.')) return;
        var delTid = t.getAttribute('data-topic-id');
        var c3;
        try { c3 = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        c3.from('forum_topics').delete().eq('id', delTid)
          .then(function (res) {
            if (res.error) {
              showNotice(el, 'error', 'Não foi possível excluir: ' + res.error.message);
            } else {
              showNotice(el, 'ok', 'Tópico excluído.');
              forum.openTopic = null;
              loadForum();
              loadAdmin();
            }
          });
        return;
      }

      /* ---- Fórum: posts ---- */
      if (action === 'forum-post-edit') {
        var postCard = t.closest ? t.closest('.forum-post') : null;
        var editForm = postCard ? postCard.querySelector('.forum-post-edit') : null;
        if (editForm) editForm.hidden = !editForm.hidden;
        return;
      }

      if (action === 'forum-post-edit-cancel') {
        var postCard2 = t.closest ? t.closest('.forum-post') : null;
        var editForm2 = postCard2 ? postCard2.querySelector('.forum-post-edit') : null;
        if (editForm2) editForm2.hidden = true;
        return;
      }

      if (action === 'forum-post-edit-save') {
        var postId = t.getAttribute('data-post-id');
        var postCard3 = t.closest ? t.closest('.forum-post') : null;
        var bodyArea = postCard3 ? postCard3.querySelector('[data-edit-body]') : null;
        var newPostBody = bodyArea ? bodyArea.value.trim() : '';
        if (!newPostBody) {
          showNotice(el, 'warn', 'A resposta não pode ficar vazia.');
          return;
        }
        var c4;
        try { c4 = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        c4.from('forum_posts').update({ body: newPostBody }).eq('id', postId)
          .then(function (res) {
            if (res.error) showNotice(el, 'error', 'Não foi possível editar: ' + res.error.message);
            else {
              showNotice(el, 'ok', 'Resposta editada.');
              if (forum.openTopic) openTopic(forum.openTopic.id);
            }
          });
        return;
      }

      if (action === 'forum-post-delete') {
        if (!window.confirm('Excluir esta resposta?')) return;
        var delPid = t.getAttribute('data-post-id');
        var c5;
        try { c5 = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        c5.from('forum_posts').delete().eq('id', delPid)
          .then(function (res) {
            if (res.error) {
              showNotice(el, 'error', 'Não foi possível excluir: ' + res.error.message);
            } else {
              showNotice(el, 'ok', 'Resposta excluída.');
              loadForum();
              if (forum.openTopic) openTopic(forum.openTopic.id);
              loadAdmin();
            }
          });
        return;
      }

      /* ---- Fórum: denúncias (tópico ou post) ---- */
      if (action === 'forum-report') {
        var scope = t.closest ? t.closest('.forum-topic-detail, .forum-post') : null;
        var formEl = scope ? scope.querySelector('.mais-report-form') : null;
        if (formEl) formEl.hidden = !formEl.hidden;
        return;
      }

      if (action === 'forum-report-send') {
        var target = t.getAttribute('data-report-target');
        var targetId = t.getAttribute('data-report-id');
        var scope2 = t.closest ? t.closest('.forum-topic-detail, .forum-post') : null;
        var sel = scope2 ? scope2.querySelector('[data-report-reason]') : null;
        var reason = sel ? sel.value : 'Outro';
        var payload = { reporter_id: user.id, reason: reason };
        if (target === 'topic') payload.topic_id = targetId;
        else payload.post_id = targetId;
        var c6;
        try { c6 = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        c6.from('forum_reports').insert(payload)
          .then(function (res) {
            if (res.error) {
              if (isMissingTableError(res.error)) {
                showNotice(el, 'error', 'Denúncias indisponíveis no momento.');
              } else {
                showNotice(el, 'error', 'Não foi possível registrar a denúncia: ' + res.error.message);
              }
            } else {
              showNotice(el, 'ok', 'Denúncia registrada. Obrigado — a moderação vai avaliar.');
              if (scope2) { var f = scope2.querySelector('.mais-report-form'); if (f) f.hidden = true; }
              loadAdmin();
            }
          });
        return;
      }
    };

    el.onchange = function (ev) {
      var sel = ev.target;
      if (!sel || sel.tagName !== 'SELECT') return;
      // Troca de formação: reconstrói os slots (limpa os escolhidos).
      if (sel.name === 'formation') {
        formation = sel.value;
        var slotsBox = el.querySelector('[data-slots]');
        if (slotsBox) slotsBox.innerHTML = slotSelectsHtml(formation, players);
        return;
      }
      // Evita o mesmo jogador em dois lugares da escalação.
      if (sel.hasAttribute('data-slot') && sel.value) {
        var dup = null;
        el.querySelectorAll('[data-slots] select[data-slot]').forEach(function (other) {
          if (other !== sel && other.value === sel.value) dup = other;
        });
        if (dup) {
          showNotice(el, 'warn', 'Esse jogador já está em outra posição da escalação.');
          sel.value = '';
        }
      }
    };

    el.onsubmit = function (ev) {
      ev.preventDefault();
      var form = ev.target;
      if (!form || form.tagName !== 'FORM') return;

      if (form.getAttribute('data-form') === 'lineup') {
        var title = (form.title.value || '').trim() || 'Minha escalação';
        var formFormation = form.formation.value;
        var picks = [];
        var missing = false;
        el.querySelectorAll('[data-slots] select[data-slot]').forEach(function (s) {
          if (!s.value) { missing = true; return; }
          var p = players.find(function (pl) { return String(pl.id) === s.value; });
          if (p) picks.push({ slot: s.getAttribute('data-slot'), player_id: p.id, player_name: p.name, position: p.position || p.positionGroup });
        });
        if (missing || picks.length !== 11) {
          showNotice(el, 'warn', 'Escolha os 11 jogadores para salvar a escalação.');
          return;
        }
        var client;
        try { client = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        client.from('lineups').insert({
          user_id: user.id, title: title, formation: formFormation,
          players: picks, is_public: true
        }).then(function (res) {
          if (res.error) showNotice(el, 'error', 'Não foi possível salvar: ' + res.error.message);
          else {
            showNotice(el, 'ok', 'Escalação salva.');
            form.reset();
            var slotsBox = el.querySelector('[data-slots]');
            if (slotsBox) slotsBox.innerHTML = slotSelectsHtml('4-3-3', players);
            loadMyLineups();
          }
        });
        return;
      }

      if (form.getAttribute('data-form') === 'forum-topic') {
        var topicTitle = (form.title.value || '').trim();
        var topicCategory = form.category.value;
        var topicBody = (form.body.value || '').trim();
        if (!topicTitle || !topicBody) {
          showNotice(el, 'warn', 'Preencha o título e o texto do tópico.');
          return;
        }
        var c7;
        try { c7 = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        c7.from('forum_topics').insert({
          author_id: user.id, title: topicTitle, category: topicCategory, body: topicBody
        }).then(function (res) {
          if (res.error) {
            if (isMissingTableError(res.error)) {
              showNotice(el, 'error', 'O fórum está indisponível no momento — volte em breve para criar tópicos.');
            } else {
              showNotice(el, 'error', 'Não foi possível criar o tópico: ' + res.error.message);
            }
          } else {
            showNotice(el, 'ok', 'Tópico criado.');
            form.reset();
            loadForum();
            loadAdmin();
          }
        });
        return;
      }

      if (form.getAttribute('data-form') === 'forum-reply') {
        var replyBody = (form.body.value || '').trim();
        var replyTopicId = form.getAttribute('data-topic-id');
        if (!replyBody) {
          showNotice(el, 'warn', 'Escreva uma resposta antes de enviar.');
          return;
        }
        if (replyBody.length > 2000) {
          showNotice(el, 'warn', 'A resposta tem no máximo 2000 caracteres.');
          return;
        }
        var c8;
        try { c8 = App.data.supa(); } catch (e) {
          showNotice(el, 'error', e.message); return;
        }
        c8.from('forum_posts').insert({
          topic_id: replyTopicId, author_id: user.id, body: replyBody
        }).then(function (res) {
          if (res.error) {
            if (isMissingTableError(res.error)) {
              showNotice(el, 'error', 'O fórum está indisponível no momento — volte em breve para responder.');
            } else {
              // Inclui o caso de tópico fechado (policy do banco barra
              // resposta em tópico fechado): erro honesto do banco.
              showNotice(el, 'error', 'Não foi possível responder: ' + res.error.message);
            }
          } else {
            showNotice(el, 'ok', 'Resposta publicada.');
            form.reset();
            loadForum();
            if (forum.openTopic) openTopic(forum.openTopic.id);
            loadAdmin();
          }
        });
        return;
      }
    };
  });
})();

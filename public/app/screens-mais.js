/* ============================================================
   São Paulo Prime — screens-mais.js (frente d, rev. fórum)
   Tela Mais: seções Cotia / Feminino / Política, montador de
   escalação, FÓRUM da torcida, Comunidade (WhatsApp fechado),
   assinatura, conta e painel admin.
   Registra por cima do stub em app.js via App.registerScreen.
   Carregar DEPOIS de app.js (ver INTEGRATION.md).

   MUDANÇA DE ESCOPO (2026-12-10): o Mural da Torcida chat-style
   SAIU do app. Não há mais leitura/escrita da tabela do mural nem
   denúncia com message_id neste arquivo. No lugar entra o FÓRUM
   (tópicos/threads por assunto) e o slot Comunidade. A comunidade
   em tempo real fica FORA do app, no WhatsApp fechado para
   assinantes — o app só mostra o convite para quem é assinante.

   Fontes de dados — NADA inventado:
   - Seções e elenco: seed.json (sections.cotia/feminino/politica,
     players). Política parada em 25/nov/2026 no seed: avisado na tela.
   - Escalações: Supabase public.lineups via App.data.supa()
     (user_id = usuário logado; ler públicas ou próprias, só o dono
     edita/apaga — RLS).
   - Fórum: Supabase public.forum_topics / public.forum_posts /
     public.forum_reports (migração port/migrations/001_forum.sql).
     O fórum começa VAZIO — nenhum tópico de seed.
     Se as tabelas ainda não existirem no banco, a tela mostra o
     estado honesto "O fórum está sendo ativado — volte em breve"
     em vez de erro cru.
   - Comunidade: Supabase public.subscriptions — só mostra o
     convite do WhatsApp para assinatura com status 'active'. O
     link de convite AINDA NÃO EXISTE (o Zed vai criar e passar
     depois): o slot mostra o placeholder "Link de convite em
     breve" e NENHUMA URL é inventada.
   - Denúncia do fórum: public.forum_reports (topic_id OU post_id,
     reporter_id, reason). Não usa public.reports (aquela é do
     mural extinto: message_id NOT NULL para a tabela do mural).
   - Assinatura: MODO PROTÓTIPO (R$ 9,90/mês, R$ 87/ano), sem
     checkout real — Mercado Pago TEST pendente.
   - Painel admin: SÓ quando App.data.isAdmin() for true.

   MODERAÇÃO (banco, ver 001_forum.sql): admin (profiles.is_admin)
   pode fixar/desafixar, fechar/reabrir e excluir tópico/post de
   qualquer usuário. A trava real é uma trigger BEFORE INSERT OR
   UPDATE que bloqueia mudança de is_pinned/is_closed/is_deleted
   por quem não é admin; o GRANT por coluna inclui as flags no
   UPDATE justamente para o admin usar o app. Se o banco negar,
   o app mostra o erro honestamente, sem inventar contorno.
   ============================================================ */
(function () {
  'use strict';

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
  var DAY_MS = 24 * 60 * 60 * 1000;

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
  // PostgREST devolve PGRST205 ("Could not find the table ... in the
  // schema cache"); SQL direto devolveria 42P01. Nos dois casos o
  // fórum ainda está sendo ativado — estado honesto, não erro cru.
  function isMissingTableError(err) {
    if (!err) return false;
    if (err.code === '42P01' || err.code === 'PGRST205') return true;
    return /could not find the table|does not exist/i.test(err.message || '');
  }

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

  function sectionHtml(key, title, desc, sec, seedDate) {
    var items = (sec && Array.isArray(sec.items)) ? sec.items : [];
    var html = '<section class="mais-section"><h3>' + esc(title) + '</h3>' +
      '<p class="muted small">' + esc(desc) + '</p>';
    if (items.length) {
      var newest = items.reduce(function (acc, it) {
        return (!acc || (it.publishedAt && it.publishedAt > acc)) ? it.publishedAt : acc;
      }, null);
      if (newest) {
        var ageDays = seedDate && !isNaN(new Date(newest).getTime())
          ? Math.round((new Date(seedDate) - new Date(newest)) / DAY_MS) : null;
        if (ageDays !== null && ageDays > 7) {
          html += '<div class="notice warn">Seção desatualizada: última notícia de ' +
            fmtDate(newest) + ' (' + ageDays + ' dias antes da extração do seed). ' +
            'O refresh de seções não concluiu depois disso.</div>';
        } else {
          html += '<p class="small muted">Última notícia: ' + fmtDate(newest) + '.</p>';
        }
      }
    }
    // Jogos/resultados (só o Feminino tem no seed: 1 resultado, 0 futuros).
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
        'Nenhum item registrado no seed.</div>';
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
    return html + '</section>';
  }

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

  App.registerScreen('mais', async function (el) {
    el.innerHTML = '<h2>Mais</h2><div class="loading">Carregando…</div>';
    var seed = await App.data.loadSeed();
    var user = App.data.getUser();
    var sections = (seed && seed.sections) || {};
    var players = (seed && Array.isArray(seed.players)) ? seed.players : [];
    var seedDate = seed && seed.generated_at;
    var prices = (App.config && App.config.prices) || { monthly: 9.90, yearly: 87 };
    var sub = App.data.getSubscription() || { status: 'prototype' };
    var isAdmin = App.data.isAdmin();
    var formation = '4-3-3';

    // Estado do fórum (só nesta renderização; o router recria a tela
    // a cada abertura da aba, então não há estado velho acumulado).
    var forum = { filter: 'todas', topics: [], replyCounts: {}, notReady: false, openTopic: null };

    var html = '<h2>Mais</h2><div data-notice></div>';

    /* ---- Seções ---- */
    html += sectionHtml('cotia', 'Crias de Cotia',
      'Notícias da base e de Cotia, com manchete, resumo, fonte e link.',
      sections.cotia, seedDate);
    html += sectionHtml('feminino', 'São Paulo Feminino',
      'Notícias do time feminino, com jogos e resultados quando houver.',
      sections.feminino, seedDate);
    html += sectionHtml('politica', 'Política Tricolor',
      'Política interna, finanças, cargos, decisões administrativas e crises.',
      sections.politica, seedDate);

    /* ---- Montador de escalação ---- */
    html += '<section class="mais-section"><h3>Montar escalação</h3>' +
      '<p class="muted small">Escolha a formação e 11 jogadores do elenco do seed. ' +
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
      '<div data-my-lineups><div class="loading">Carregando suas escalações…</div></div>' +
      '</section>';

    /* ---- Fórum ---- */
    html += '<section class="mais-section"><h3>Fórum da Torcida</h3>' +
      '<p class="muted small">Conversa por assunto: abra um tópico ou responda aos ' +
      'que já existem. Seja respeitoso: tópicos e respostas podem ser denunciados ' +
      'e moderados.</p>' +
      '<div data-forum-list><div class="loading">Carregando fórum…</div></div>' +
      '<div data-forum-detail hidden></div>' +
      '</section>';

    /* ---- Comunidade (WhatsApp fechado, só assinantes) ---- */
    html += '<section class="mais-section"><h3>Comunidade</h3>' +
      '<div data-community><div class="loading">Verificando sua assinatura…</div></div>' +
      '</section>';

    /* ---- Assinatura ---- */
    html += '<section class="mais-section"><h3>Assinatura</h3><div class="card">' +
      '<p><strong>Plano atual:</strong> ' +
      (sub.plan ? esc(sub.plan) : 'nenhum plano ativo') +
      ' <span class="badge grey">modo protótipo</span></p>' +
      '<p>Mensal: <strong>' + money(prices.monthly) + '/mês</strong><br>' +
      'Anual: <strong>' + money(prices.yearly) + '</strong> à vista (' +
      money(prices.yearly / 12) + '/mês)</p>' +
      '<p class="muted small">A assinatura real ainda não está ligada: o checkout ' +
      '(Mercado Pago, modo teste) está pendente. Nenhuma cobrança é feita por aqui.</p>' +
      '<button type="button" class="btn btn-block" disabled>Assinar (em breve)</button>' +
      '</div></section>';

    /* ---- Conta ---- */
    var displayName = (user && user.user_metadata && user.user_metadata.display_name) ||
      (user && user.user_metadata && user.user_metadata.name) ||
      (seed && seed.home && seed.home.profile && seed.home.profile.displayName) || '';
    html += '<section class="mais-section"><h3>Sua conta</h3><div class="card">' +
      (displayName ? '<p><strong>' + esc(displayName) + '</strong></p>' : '') +
      '<p class="small">' + esc(user ? user.email : '') + '</p>' +
      '<p class="small muted">Admin: ' + (isAdmin ? 'sim' : 'não') + '</p>' +
      '<button type="button" class="btn btn-ghost btn-block" data-action="logout">Sair da conta</button>' +
      '</div></section>';

    /* ---- Painel admin ---- */
    if (isAdmin) {
      var admin = (seed && seed.admin_status) || {};
      html += '<section class="mais-section"><h3>Painel do admin</h3><div class="card">' +
        '<p class="small muted">Contagens do seed (extração do protótipo, ' +
        fmtDate(seedDate) + '):</p>' +
        '<p>Notícias: <strong>' + esc(admin.newsCount != null ? admin.newsCount : '—') + '</strong> · ' +
        'Jogos: <strong>' + esc(admin.fixtureCount != null ? admin.fixtureCount : '—') + '</strong> · ' +
        'Jogadores: <strong>' + esc(admin.playerCount != null ? admin.playerCount : '—') + '</strong> · ' +
        'Escalações: <strong>' + esc(admin.lineupCount != null ? admin.lineupCount : '—') + '</strong></p>' +
        '<p class="small">Tópicos no fórum: <strong data-admin-forum-topics>…</strong> · ' +
        'Respostas: <strong data-admin-forum-posts>…</strong> · ' +
        'Denúncias abertas: <strong data-admin-forum-reports>…</strong></p>' +
        '<div data-admin-forum-reports-list><div class="loading">Carregando denúncias do fórum…</div></div>' +
        '</div></section>';
    }

    html += '<p class="muted small">São Paulo Prime — app de torcedores, não oficial. ' +
      'Não afiliado ao São Paulo Futebol Clube.</p>';

    el.innerHTML = html;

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
        box.innerHTML = '<div class="empty-state"><b>O fórum está sendo ativado</b>' +
          'As tabelas do fórum ainda não foram ligadas no banco. Volte em breve.</div>';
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
        '<p class="muted small">A assinatura real ainda não está ligada (checkout Mercado Pago, ' +
        'modo teste, pendente). Quando estiver, assinar libera o convite aqui.</p>' +
        (note ? '<p class="muted small">' + esc(note) + '</p>' : '') +
        '</div>';
    }

    /* ---- Painel admin: contagens do fórum + denúncias abertas ---- */
    function loadAdmin() {
      if (!isAdmin) return Promise.resolve();
      var client;
      try { client = App.data.supa(); } catch (e) {
        var t = el.querySelector('[data-admin-forum-topics]');
        if (t) t.textContent = 'indisponível';
        var p = el.querySelector('[data-admin-forum-posts]');
        if (p) p.textContent = 'indisponível';
        var r = el.querySelector('[data-admin-forum-reports]');
        if (r) r.textContent = 'indisponível';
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
                repBox.innerHTML = '<p class="small muted">O fórum está sendo ativado — ' +
                  'sem denúncias por enquanto.</p>';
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

    loadMyLineups();
    loadForum();
    loadCommunity();
    loadAdmin();

    /* ---- Interações (delegadas; atribuição, não addEventListener,
          para não acumular listeners a cada re-render da tela) ---- */
    el.onclick = function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!t || !el.contains(t)) return;
      var action = t.getAttribute('data-action');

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
              // Trigger do banco trava flag para não-admin; erro honesto.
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
                showNotice(el, 'error', 'O fórum está sendo ativado — denúncias ainda não disponíveis.');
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
              showNotice(el, 'error', 'O fórum está sendo ativado — volte em breve para criar tópicos.');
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
              showNotice(el, 'error', 'O fórum está sendo ativado — volte em breve para responder.');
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

/* ============================================================
   São Paulo Prime — screens-mais.js (rodada visual 2)
   Hub "Mais" (sai da navegação; continua acessível em #/mais)
   + subvisões navegáveis (botão "Voltar") e páginas próprias.
   Registra por cima do stub em app.js via App.registerScreen.
   Carregar DEPOIS de app.js.

   DESTINOS (rodada visual 2 — nenhum conteúdo órfão)
   - Fórum: subvisão aqui + App.renderForum(el) p/ a aba nova
     (worker A); rotas #/mais/forum e #/forum (fallback).
   - YouTube (ex-Setoristas): subvisão aqui embutindo
     App.renderYoutube; tela própria na rota interna
     'setoristas'; rotas #/mais/youtube e #/youtube.
   - Elenco: página própria #/elenco. Montar escalação: aba.
   - Cotia/Feminino/Política: subvisões aqui, rotas
     #/mais/cotia|feminino|politica (e #/cotia etc. fallback),
     além das seções na Home.
   - História (ex-O Clube): página própria #/historia
     (App.renderHistoria). Ingressos: página #/ingressos
     (App.renderIngressos).
   - Comemoração de gol: card no hub #/mais chama
     App.celebrateGoal() (app.js); App.playGoalCelebration()
     continua exposto como apelido p/ compatibilidade.
   - Comunidade: seção no hub, #/mais/comunidade rola até ela
     (âncora [data-anchor="comunidade"] mantida p/ o drawer).
   - Perfil: seção no hub (#/mais/perfil) + menu hambúrguer.
   - Admin: SAIU do hub (vai p/ o hambúrguer, worker A); a
     função continua aqui — App.renderMaisAdmin(el) ou rota
     #/mais/admin (só admin, gating isAdmin como antes).
   - Assinatura: propaganda REMOVIDA daqui (gestão fica no
     hambúrguer, worker A). A âncora antiga
     [data-anchor="assinatura"] NÃO existe mais.
   - O conteúdo longo (listas de notícias, fórum) vive nas
     subvisões; o hub só tem menu e blocos curtos.

   REAPROVEITADO (não reconstruído)
   - Fórum: tabelas forum_topics / forum_posts / forum_reports
     (migração 001_forum.sql, já aplicada em produção).
   - YouTube: embute App.renderYoutube (screens-setoristas.js);
     se não existir, abre a tela 'setoristas'.
   - Comunidade: slot do WhatsApp fechado, só para assinantes
     ativos (public.subscriptions); sem link inventado.
   - Admin: gating por App.data.isAdmin() (profiles.is_admin).
   - Comemoração: delega p/ App.celebrateGoal() (app.js —
     Santo Paulo animado + confetes + som de estádio
     sintetizado). A comemoração antiga foi removida (integrador).

   Fontes de dados — nada inventado: seções e elenco vêm do
   arquivo de dados do app; escalações e fórum vêm do Supabase
   via App.data.supa().
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Fonte própria da tela Mais ---------- */
  // screens-mais.css JÁ é ligado pelo index.html (rodada 2,
  // integrador) — sem injeção em runtime, para o CSS carregar
  // exatamente uma vez. Só a fonte Archivo (pesos 500/900)
  // continua sendo injetada aqui.
  (function ensureMaisAssets() {
    if (!document.querySelector('link[data-spp-archivo]')) {
      var f = document.createElement('link');
      f.rel = 'stylesheet';
      f.href = 'https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800;900&display=swap';
      f.setAttribute('data-spp-archivo', '1');
      document.head.appendChild(f);
    }
  })();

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

  // Erro de tabela inexistente (migração ainda não aplicada):
  // PostgREST devolve PGRST205; SQL direto devolveria 42P01.
  function isMissingTableError(err) {
    if (!err) return false;
    if (err.code === '42P01' || err.code === 'PGRST205') return true;
    return /could not find the table|does not exist/i.test(err.message || '');
  }

  /* ---------- Comemoração de gol ----------
     Integrador rodada visual 2: a comemoração antiga deste
     arquivo (som triste, reprovado pelo Zed) foi REMOVIDA.
     Todo caminho chama App.celebrateGoal() (app.js: Santo Paulo
     animado + confetes + solo de guitarra sintetizado + grito
     de torcida, ~3,8s). App.playGoalCelebration segue exposto
     como apelido para compatibilidade. */
  function playGoalCelebration() {
    if (window.App && typeof App.celebrateGoal === 'function') {
      App.celebrateGoal();
    }
  }

  /* ---------- Cartões de notícia / seção ---------- */
  /* Fallback determinístico de imagem (B-04, mesmo padrão de
     Home/Notícias): gradiente por hash do título (4 gradientes
     da família vermelho/preto/branco) + "SPFC". A caixa 16:9
     nunca colapsa; onerror remove o <img> e o fallback aparece
     — sem glifo quebrado até o upload das fotos. */
  var FALLBACK_GRADIENTS = [
    'linear-gradient(135deg,#7a0d08,#e63329 55%,#1a1a1c)',
    'linear-gradient(135deg,#1a1a1c,#3d0a08 60%,#8f1d1d)',
    'linear-gradient(135deg,#8f1d1d,#141416 55%,#b91c1c)',
    'linear-gradient(135deg,#b91c1c,#450a0a 60%,#1a1a1c)'
  ];
  function fallbackGradient(title) {
    var h = 5381; var str = String(title || '');
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return FALLBACK_GRADIENTS[h % FALLBACK_GRADIENTS.length];
  }

  // Crédito de ilustração (2026-12-14): arte gerada nunca passa por foto.
  function illustrationCreditHtml(item) {
    if (!item || item.imageKind !== 'illustration') return '';
    return '<span class="spp-illus-credit">' +
      esc(String(item.imageCredit || 'Ilustração: FanHub - São Paulo FC')
        .replace(/São Paulo Prime/g, 'FanHub - São Paulo FC')) + '</span>';
  }

  function newsCard(item) {
    var media = '<div class="mais-news-media" style="--fb:' + fallbackGradient(item.headline) + '">' +
      (item.imageUrl
        ? '<img src="' + esc(item.imageUrl) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">'
        : '') +
      illustrationCreditHtml(item) +
      '<span class="mais-news-fallback" aria-hidden="true">SPFC</span></div>';
    return '<article class="news-card">' + media +
      '<h3>' + esc(item.headline) + '</h3>' +
      (item.summary ? '<p>' + esc(item.summary) + '</p>' : '') +
      '<p class="news-meta">' + esc(item.sourceName || 'Fonte não informada') +
      (item.publishedAt ? ' · ' + fmtDate(item.publishedAt) : '') +
      (item.sourceUrl ? ' · <a href="' + esc(item.sourceUrl) + '" target="_blank" ' +
        'rel="noopener noreferrer">Ler na fonte&nbsp;↗</a>' : '') + '</p></article>';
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
        html += '<div class="card mais-fixture"><strong class="fh-match">' + App.crests.matchHtml(f.homeTeam, f.awayTeam, 'x') + '</strong><span class="muted small">' +
          esc(f.competition || '') + (f.startsAt ? ' · ' + fmtDateTime(f.startsAt) : '') +
          (f.venue ? ' · ' + esc(f.venue) : '') + '</span></div>';
      });
      results.forEach(function (f) {
        html += '<div class="card mais-fixture"><strong class="fh-match">' + App.crests.teamHtml(f.homeTeam) + ' ' +
          (f.homeScore == null ? '–' : f.homeScore) + ' x ' +
          (f.awayScore == null ? '–' : f.awayScore) + ' ' + App.crests.teamHtml(f.awayTeam) + '</strong>' +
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
        'data-action="mais-nav" data-view="youtube"><span>YOUTUBE</span>' +
        '<small>Vídeos dos canais do Tricolor, X e Instagram</small></button>' +
      '<button type="button" class="mais-menu-btn mais-menu-btn--black" ' +
        'data-action="mais-goto" data-goto="elenco"><span>ELENCO</span>' +
        '<small>Jogadores do Tricolor por posição</small></button>' +
      '<button type="button" class="mais-menu-btn mais-menu-btn--light" ' +
        'data-action="mais-goto" data-goto="escalacao"><span>MONTAR ESCALAÇÃO</span>' +
        '<small>Monte seu time ideal no campo</small></button>';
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
      '<p class="small muted">Teste a comemoração: Santo Paulo, confetes e som de estádio.</p>' +
      '<button type="button" class="btn btn-block" data-action="mais-goal">' +
      'Testar comemoração</button></div></section>';

    /* ---- O Tricolor: páginas próprias ---- */
    h += '<section class="mais-hub-group" aria-label="O Tricolor">' +
      '<h3>O Tricolor</h3><div class="mais-menu">' +
      '<button type="button" class="mais-menu-btn mais-menu-btn--light" ' +
        'data-action="mais-route" data-route="historia"><span>SÃO PAULO – HISTÓRIA</span>' +
        '<small>Fundação, estádio e títulos do clube</small></button>' +
      '<button type="button" class="mais-menu-btn mais-menu-btn--light" ' +
        'data-action="mais-route" data-route="ingressos"><span>INGRESSOS</span>' +
        '<small>Venda online no site oficial</small></button>' +
      '</div></section>';

    /* ---- Comunidade (WhatsApp fechado, só assinantes) ---- */
    h += '<section class="mais-hub-group" aria-label="Comunidade" data-anchor="comunidade">' +
      '<h3>Comunidade</h3>' +
      '<div data-community><div class="loading">Verificando sua assinatura…</div></div>' +
      '</section>';

    /* ---- Seu perfil ---- */
    var displayName = (App.data.getDisplayName && App.data.getDisplayName()) ||
      (ctx.user && ctx.user.user_metadata && ctx.user.user_metadata.display_name) ||
      (ctx.user && ctx.user.user_metadata && ctx.user.user_metadata.name) ||
      (ctx.seed && ctx.seed.home && ctx.seed.home.profile && ctx.seed.home.profile.displayName) || '';
    h += '<section class="mais-hub-group" aria-label="Seu perfil" data-anchor="perfil">' +
      '<h3>Seu perfil</h3><div class="card">' +
      (displayName ? '<p><strong>' + esc(displayName) + '</strong></p>' : '') +
      '<p class="small">' + esc(ctx.user ? ctx.user.email : '') + '</p>' +
      (ctx.isAdmin ? '<p><span class="badge">Administrador</span></p>' : '') +
      '<button type="button" class="btn btn-ghost btn-block" data-action="logout">Sair da conta</button>' +
      '</div></section>';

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

  /* Página SÃO PAULO – HISTÓRIA (#/historia): mesmo conteúdo do
     antigo bloco "O Clube" do hub, sem dado novo. */
  function historiaHtml() {
    var timeline = [
      ['1930', 'Fundação', 'Em 25 de janeiro de 1930 nasce o São Paulo Futebol Clube, da união de dissidentes do Paulistano e da Associação Atlética das Palmeiras.'],
      ['1931', 'Primeiro título', 'Logo no ano seguinte, o Tricolor conquista o Campeonato Paulista de 1931.'],
      ['1960', 'Inauguração do Morumbi', 'O estádio é inaugurado em 1960 e vira a casa definitiva da torcida são-paulina.'],
      ['1977', 'Primeiro Brasileirão', 'O São Paulo conquista seu primeiro Campeonato Brasileiro em 1977.'],
      ['1992', 'América e o mundo', 'Campeão da Libertadores e, em Tóquio, campeão mundial sobre o Barcelona.'],
      ['1993', 'Bi da América e do mundo', 'Repete a dose: Libertadores e Mundial, desta vez sobre o Milan.'],
      ['2005', 'O tri mundial', 'Terceira Libertadores e terceiro título mundial, sobre o Liverpool, no Japão.'],
      ['2006–2008', 'Tricampeonato brasileiro', 'Três Brasileirões seguidos, feito inédito na era dos pontos corridos até então.'],
      ['2012', 'Sul-Americana', 'Título da Copa Sul-Americana no Morumbi lotado.'],
      ['2023', 'Copa do Brasil', 'O título que faltava: campeão da Copa do Brasil de 2023.']
    ];
    var idols = ['Rogério Ceni', 'Raí', 'Telê Santana', 'Careca', 'Müller', 'Zetti',
      'Cafu', 'Kaká', 'Luís Fabiano', 'Muricy Ramalho'];
    return '<h2>São Paulo – História</h2><div data-notice></div>' +
      '<div class="card mais-club">' +
      '<img class="mais-club-crest" src="/icons/icon-512.jpg" alt="Escudo do São Paulo" width="64" height="64">' +
      '<div class="mais-club-info"><strong>São Paulo Futebol Clube</strong>' +
      '<span>Fundado em 25/01/1930</span><span>Estádio: MorumBIS</span>' +
      '<span>Apelidos: Tricolor, Soberano, Mais Querido</span></div></div>' +
      '<h3 class="mais-page-title">Títulos</h3>' +
      '<div class="mais-titles" aria-label="Títulos">' +
      '<span><strong>3×</strong> Mundial</span><span><strong>3×</strong> Libertadores</span>' +
      '<span><strong>6×</strong> Brasileirão</span><span><strong>1×</strong> Copa do Brasil</span>' +
      '<span><strong>1×</strong> Sul-Americana</span><span><strong>22×</strong> Paulistão</span></div>' +
      '<h3 class="mais-page-title">Linha do tempo</h3>' +
      '<div class="hist-timeline">' + timeline.map(function (t) {
        return '<div class="hist-item"><b>' + esc(t[0]) + '</b><div><strong>' + esc(t[1]) +
          '</strong><p>' + esc(t[2]) + '</p></div></div>';
      }).join('') + '</div>' +
      '<h3 class="mais-page-title">A casa: MorumBIS</h3>' +
      '<div class="card"><p>O Morumbi, hoje MorumBIS, é a casa do Tricolor desde 1960 e um dos ' +
      'maiores estádios do Brasil. Foi palco das grandes noites de Libertadores e dos títulos ' +
      'que fizeram do São Paulo o clube brasileiro mais vitorioso internacionalmente.</p></div>' +
      '<h3 class="mais-page-title">Ídolos eternos</h3>' +
      '<div class="hist-idols">' + idols.map(function (n) {
        return '<span>' + esc(n) + '</span>';
      }).join('') + '</div>' +
      '<h3 class="mais-page-title">Crias de Cotia</h3>' +
      '<div class="card"><p>O centro de formação de Cotia é uma das bases mais respeitadas do ' +
      'país: de lá saíram nomes que vestiram a camisa do Brasil e dos maiores clubes da Europa. ' +
      'Acompanhe a base na seção Crias de Cotia do app.</p>' +
      '<p><a href="#/cotia">Ver notícias de Cotia ›</a></p></div>' +
      '<p class="muted small mais-page-note">App de torcedores, não oficial do clube. ' +
      'Fatos históricos resumidos para a torcida.</p>';
  }

  /* Página INGRESSOS (#/ingressos): próximo jogo real do seed
     (card vindo do stub do worker A, fundido aqui pelo
     integrador) + informações que já estavam no hub + link
     oficial. Sem próximo jogo no seed, o card some. */
  function ingressosNextMatchHtml(seed) {
    var next = seed && seed.home && seed.home.nextMatch;
    if (!next || !next.homeTeam || !next.awayTeam) return '';
    var when = next.startsAt
      ? new Date(next.startsAt).toLocaleString('pt-BR', {
          timeZone: 'America/Sao_Paulo', weekday: 'long',
          day: 'numeric', month: 'long',
          hour: '2-digit', minute: '2-digit' })
      : '';
    var meta = [next.competition, when, next.venue].filter(Boolean).join(' · ');
    return '<div class="card"><h3>Próximo jogo</h3><p class="fh-match"><strong>' +
      App.crests.matchHtml(next.homeTeam, next.awayTeam) + '</strong></p>' +
      (meta ? '<p class="small">' + esc(meta) + '</p>' : '') + '</div>';
  }
  function ingressosHtml(seed) {
    var steps = [
      ['1', 'Cadastro facial', 'O acesso ao MorumBIS usa reconhecimento facial. Faça seu cadastro no canal oficial antes do dia do jogo — sem ele, não entra.'],
      ['2', 'Prioridade do sócio-torcedor', 'Sócios-torcedores compram primeiro, por ordem de plano. Depois, a venda abre para o público geral, conforme disponibilidade.'],
      ['3', 'Compra só online', 'A venda é exclusivamente online pelo canal oficial do clube. Não compre de terceiros: ingresso fora do canal oficial pode ser cancelado.'],
      ['4', 'Confira setor e horário', 'Antes de fechar, confira data, horário, setor e portão. Chegue cedo: em jogo grande, o entorno do MorumBIS lota.']
    ];
    return '<h2>Ingressos</h2><div data-notice></div>' +
      ingressosNextMatchHtml(seed) +
      '<div class="card mais-tickets">' +
      '<p><strong>Canal oficial de vendas: spfcticket.net</strong></p>' +
      '<p class="small">É o canal oficial do São Paulo para ingressos dos jogos no MorumBIS. ' +
      'A abertura de vendas de cada jogo (datas, setores e preços) é anunciada lá — ' +
      'confirme sempre no canal oficial antes de comprar.</p>' +
      '<a class="btn btn-block" href="https://spfcticket.net" target="_blank" ' +
        'rel="noopener noreferrer">Comprar em spfcticket.net ↗</a></div>' +
      '<h3 class="mais-page-title">Como funciona</h3>' +
      '<div class="hist-timeline">' + steps.map(function (s) {
        return '<div class="hist-item"><b>' + esc(s[0]) + '</b><div><strong>' + esc(s[1]) +
          '</strong><p>' + esc(s[2]) + '</p></div></div>';
      }).join('') + '</div>' +
      '<div class="card"><p><strong>Dica da torcida:</strong> jogo grande esgota rápido. ' +
      'Deixe cadastro facial e conta do canal oficial prontos antes da abertura, ' +
      'e acompanhe as notícias do app para não perder o anúncio de venda.</p></div>' +
      '<p class="muted small mais-page-note">O FanHub é um app de torcedores, não oficial, ' +
      'e não vende ingressos: apenas aponta para o canal oficial do clube.</p>';
  }

  function forumViewHtml() {
    return backButton() + '<h2>Fórum da Torcida</h2><div data-notice></div>' +
      '<p class="muted small">Conversa por assunto: abra um tópico ou responda aos ' +
      'que já existem. Seja respeitoso: tópicos e respostas podem ser denunciados ' +
      'e moderados.</p>' +
      '<div data-forum-list><div class="loading">Carregando fórum…</div></div>' +
      '<div data-forum-detail hidden></div>';
  }

  function youtubeViewHtml() {
    return backButton() + '<div data-notice></div>' +
      '<div data-youtube-embed></div>';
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

  /* Hook do renderizador do YouTube (screens-setoristas.js).
     Senão, devolve false e a subvisão mostra o atalho para a
     tela própria do YouTube. */
  function tryEmbedYoutube(container) {
    if (window.App && typeof window.App.renderYoutube === 'function') {
      window.App.renderYoutube(container);
      return true;
    }
    if (window.App && typeof window.App.renderSetoristas === 'function') {
      window.App.renderSetoristas(container);
      return true;
    }
    if (typeof window.renderSetoristas === 'function') {
      window.renderSetoristas(container);
      return true;
    }
    return false;
  }

  function youtubeFallbackHtml() {
    return '<h2>YouTube</h2><div class="card"><p><strong>Vídeos do Tricolor</strong></p>' +
      '<p class="small">Canais de YouTube, perfis de X e Instagram que cobrem o ' +
      'Tricolor, com os vídeos mais recentes para assistir dentro do app.</p>' +
      '<button type="button" class="btn btn-block" data-action="mais-open-youtube-tab">' +
      'Abrir YouTube</button></div>';
  }

  /* Visão inicial a partir da rota: #/mais/forum, #/mais/cotia,
     #/mais/youtube, #/mais/historia, #/mais/ingressos,
     #/mais/admin, #/mais/comunidade e #/mais/perfil (hub
     rolando até a seção). forcedView vem dos renderizadores
     expostos (App.renderForum etc.) e das rotas fallback. */
  function initialView(forcedView) {
    var name = forcedView || null;
    if (!name) {
      var parts = (window.location.hash || '').replace(/^#\/?/, '').split('/');
      if (parts[0] === 'mais' && parts[1]) name = parts[1];
    }
    if (name === 'cotia' || name === 'feminino' || name === 'politica') {
      return { name: 'section', arg: name, anchor: null };
    }
    if (name === 'setoristas') name = 'youtube';
    if (name === 'comunidade' || name === 'perfil') {
      return { name: 'hub', arg: null, anchor: name };
    }
    if (['forum', 'youtube', 'admin', 'historia', 'ingressos'].indexOf(name) !== -1) {
      return { name: name, arg: null, anchor: null };
    }
    return { name: 'hub', arg: null, anchor: null };
  }

  async function renderMais(el, forcedView) {
    el.innerHTML = '<h2>Mais</h2><div class="loading">Carregando…</div>';
    var seed = await App.data.loadSeed();
    var user = App.data.getUser();
    var sections = (seed && seed.sections) || {};
    var isAdmin = App.data.isAdmin();

    var view = initialView(forcedView);

    // Estado do fórum (só nesta renderização).
    var forum = { filter: 'todas', topics: [], replyCounts: {}, notReady: false, openTopic: null };

    var ctx = {
      seed: seed, user: user, sections: sections, isAdmin: isAdmin
    };

    function renderView() {
      if (view.name === 'section') {
        el.innerHTML = sectionViewHtml(view.arg, sections[view.arg]);
        return;
      }
      if (view.name === 'forum') {
        el.innerHTML = forumViewHtml();
        var parts = (window.location.hash || '').replace(/^#\/?/, '').split('/');
        var topicId = (parts[0] === 'forum' && parts[1]) ? decodeURIComponent(parts[1]) : null;
        if (topicId) { loadForum(); openTopic(topicId); }
        else loadForum();
        return;
      }
      if (view.name === 'youtube') {
        el.innerHTML = youtubeViewHtml();
        var box = el.querySelector('[data-youtube-embed]');
        if (box && !tryEmbedYoutube(box)) {
          box.innerHTML = youtubeFallbackHtml();
        }
        return;
      }
      if (view.name === 'historia') {
        el.innerHTML = backButton() + historiaHtml();
        return;
      }
      if (view.name === 'ingressos') {
        el.innerHTML = backButton() + ingressosHtml(ctx.seed);
        return;
      }
      if (view.name === 'admin') {
        if (!isAdmin) {
          el.innerHTML = backButton() + '<h2>Área do admin</h2>' +
            '<div class="empty-state"><b>Acesso restrito</b>' +
            'Esta área é só para administradores.</div>';
          return;
        }
        el.innerHTML = adminViewHtml((seed && seed.admin_status) || {});
        loadAdmin();
        return;
      }
      el.innerHTML = hubHtml(ctx);
      loadCommunity();
      if (view.anchor) {
        var anchor = view.anchor;
        view.anchor = null;
        requestAnimationFrame(function () {
          var target = el.querySelector('[data-anchor="' + anchor + '"]');
          if (target) target.scrollIntoView({ block: 'start' });
        });
      }
    }

    function go(name, arg) {
      if (name === 'setoristas') name = 'youtube';
      view.name = name;
      view.arg = arg || null;
      view.anchor = null;
      // Mantém a rota sincronizada sem disparar o router, para
      // deep-link/compartilhar apontarem para a subvisão certa.
      if (el.id === 'screen-mais' && window.history && history.replaceState) {
        var hash = '#/mais';
        if (name === 'section' && arg) hash += '/' + arg;
        else if (name !== 'hub') hash += '/' + name;
        try { history.replaceState(null, '', hash); } catch (e) { /* segue sem */ }
      }
      renderView();
      window.scrollTo({ top: 0 });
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
        '<p><a class="btn btn-ghost btn-small" href="#/perfil/' + esc(topic.author_id) + '">👤 Ver perfil do autor</a></p>' +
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
            box.innerHTML = '<div class="card"><p><strong style="color:#128c4a">Comunidade fechada no WhatsApp</strong> ' +
              '<span class="badge green">assinante ativo</span></p>' +
              '<p class="small">A conversa em tempo real da torcida acontece fora do app, ' +
              'na comunidade fechada do WhatsApp para assinantes — é lá que rolam os ' +
              'comentários durante os jogos, os bastidores e os avisos.</p>' +
              '<p><a class="btn" style="background:#128c4a;color:#fff" target="_blank" rel="noopener" href=https://chat.whatsapp.com/DOL3XSIVjU7Kks6Dd0w30u?s=cl&p=a&iam=2">Ir para a comunidade</a></p>' +
              '<p class="muted small">O grupo gratuito FanHub - São Paulo FC continua existindo ' +
              'como porta de entrada; este aqui é o espaço fechado de quem assina.</p></div>';
          } else {
            box.innerHTML = communityLockedHtml(null);
          }
        });
    }

    function communityLockedHtml(note) {
      return '<div class="card"><p><strong style="color:#128c4a">Comunidade fechada no WhatsApp</strong> ' +
        '<span class="badge grey">só para assinantes</span></p>' +
        '<p class="small">A conversa em tempo real da torcida acontece fora do app, ' +
        'na comunidade fechada do WhatsApp para assinantes. O convite só aparece ' +
        'aqui para quem tem assinatura ativa.</p>' +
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

      if (action === 'mais-goto') {
        App.goTo(t.getAttribute('data-goto'));
        return;
      }

      if (action === 'mais-goal') {
        playGoalCelebration();
        return;
      }

      if (action === 'mais-route') {
        window.location.hash = '#/' + t.getAttribute('data-route');
        return;
      }

      if (action === 'mais-open-youtube-tab') {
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

    el.onsubmit = function (ev) {
      ev.preventDefault();
      var form = ev.target;
      if (!form || form.tagName !== 'FORM') return;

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
  }

  /* ---------- Renderizadores expostos (integrador / worker A) ----------
     App.renderForum(el)      -> fórum completo dentro de el
                                 (aba Fórum nova pode usar direto)
     App.renderIngressos(el)  -> página Ingressos
     App.renderHistoria(el)   -> página São Paulo – História
     App.renderMaisAdmin(el)  -> área do admin (hambúrguer);
                                 gating isAdmin dentro, como antes
     App.playGoalCelebration()-> apelido de App.celebrateGoal() */
  App.renderMais = renderMais;
  App.renderForum = function (el) { return renderMais(el, 'forum'); };
  App.renderIngressos = function (el) {
    if (!el) return;
    el.innerHTML = '<h2>Ingressos</h2><div class="loading">Carregando…</div>';
    return App.data.loadSeed().then(function (seed) {
      el.innerHTML = ingressosHtml(seed);
    }).catch(function () {
      el.innerHTML = ingressosHtml(null);
    });
  };
  App.renderHistoria = function (el) {
    if (el) el.innerHTML = historiaHtml();
  };
  App.renderMaisAdmin = function (el) { return renderMais(el, 'admin'); };
  App.playGoalCelebration = playGoalCelebration;

  App.registerScreen('mais', function (el) { return renderMais(el); });
  // Se o integrador criar as seções no index.html + SCREENS em
  // app.js, estas telas registram sozinhas; sem a seção, as
  // rotas fallback abaixo cuidam de #/ingressos e #/historia.
  if (document.getElementById('screen-ingressos')) {
    App.registerScreen('ingressos', App.renderIngressos);
  }
  if (document.getElementById('screen-historia')) {
    App.registerScreen('historia', App.renderHistoria);
  }
  if (document.getElementById('screen-forum')) {
    App.registerScreen('forum', App.renderForum);
  }

  /* Rotas próprias sem seção no index.html (app.js só conhece
     as telas dele e cairia na Home): #/ingressos, #/historia,
     #/forum, #/cotia, #/feminino, #/politica, #/comunidade e
     #/youtube renderizam aqui. Se a seção passar a existir
     (worker A), o router do app assume e isto não interfere. */
  var EXTRA_ROUTES = ['ingressos', 'historia', 'forum', 'cotia',
    'feminino', 'politica', 'comunidade', 'youtube'];
  function handleExtraRoute() {
    var name = (window.location.hash || '').replace(/^#\/?/, '').split('/')[0];
    if (EXTRA_ROUTES.indexOf(name) === -1) return;
    if (document.getElementById('screen-' + name)) return;
    if (name === 'youtube') {
      if (App.showScreen) App.showScreen('setoristas');
      return;
    }
    var maisEl = document.getElementById('screen-mais');
    if (!maisEl) return;
    document.querySelectorAll('.screen').forEach(function (sec) {
      sec.hidden = sec !== maisEl;
    });
    document.querySelectorAll('.nav-item').forEach(function (a) {
      a.classList.remove('active');
      a.removeAttribute('aria-current');
    });
    renderMais(maisEl, name);
    window.scrollTo({ top: 0 });
  }
  window.addEventListener('hashchange', function () {
    // Depois do routeFromHash do app.js (listener síncrono).
    setTimeout(handleExtraRoute, 0);
  });
  // Abertura direta numa rota extra: o boot do app espera a
  // sessão antes de rotear, então confere algumas vezes — só
  // assume se o hash continua sendo a rota extra.
  [0, 400, 1200, 2500].forEach(function (delay) {
    setTimeout(handleExtraRoute, delay);
  });
})();

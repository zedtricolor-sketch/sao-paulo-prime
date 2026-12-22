/* ============================================================
   São Paulo Prime — screens-mais.js (rodada visual 2)
   Hub "Mais" (sai da navegação; continua acessível em #/mais)
   + subvisões navegáveis (botão "Voltar") e páginas próprias.
   Registra por cima do stub em app.js via App.registerScreen.
   Carregar DEPOIS de app.js.

   DESTINOS (rodada visual 2 — nenhum conteúdo órfão)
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
     subvisões; o hub só tem menu e blocos curtos.

   REAPROVEITADO (não reconstruído)
   - YouTube: embute App.renderYoutube (screens-setoristas.js);
     se não existir, abre a tela 'setoristas'.
     ativos (public.subscriptions); sem link inventado.
   - Admin: gating por App.data.isAdmin() (profiles.is_admin).
   - Comemoração: delega p/ App.celebrateGoal() (app.js —
     Santo Paulo animado + confetes + som de estádio
     sintetizado). A comemoração antiga foi removida (integrador).

   Fontes de dados — nada inventado: seções e elenco vêm do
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
          (f.awayScore == null ? '–' : f.awayScore) + ' ' + App.crests.teamHtmlRight(f.awayTeam) + '</strong>' +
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
        'data-action="mais-goto" data-goto="comunidade"><span>COMUNIDADE</span>' +
        '<small>A conversa da torcida dentro do app</small></button>' +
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

    /* ---- Comunidade: a conversa dentro do app ---- */
    h += '<section class="mais-hub-group" aria-label="Comunidade" data-anchor="comunidade">' +
      '<h3>Comunidade</h3>' +
      '<div class="card"><p><strong>Comunidade FanHub</strong></p>' +
      '<p class="small">A conversa da torcida acontece aqui dentro do app: ' +
      'salas por campeonato, sala do jogo, bolão, check-in e escalação.</p>' +
      '<p><button type="button" class="btn btn-block" data-action="mais-goto" ' +
      'data-goto="comunidade">Entrar na Comunidade</button></p></div>' +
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


  function youtubeViewHtml() {
    return backButton() + '<div data-notice></div>' +
      '<div data-youtube-embed></div>';
  }

  /* Painel do administrador (v96): dados reais do seed + atalhos
     funcionais. Antes lia seed.admin_status, que o refresh nunca
     gerou — a tela abria só com travessões (relato do Zed). */
  function adminCount(v) { return Array.isArray(v) ? v.length : 0; }
  function adminSectionItems(seed, key) {
    var s = seed && seed.sections && seed.sections[key];
    return s && Array.isArray(s.items) ? s.items.length : 0;
  }
  function adminStat(label, value) {
    return '<div class="admin-stat"><strong>' + esc(value) + '</strong>' +
      '<span>' + esc(label) + '</span></div>';
  }
  function adminShortcut(route, title, desc) {
    return '<button type="button" class="admin-shortcut" data-action="mais-route" ' +
      'data-route="' + esc(route) + '"><strong>' + esc(title) + '</strong>' +
      '<span>' + esc(desc) + '</span></button>';
  }
  function adminViewHtml(seed) {
    seed = seed || {};
    var news = Array.isArray(seed.news) ? seed.news : [];
    var fixtures = seed.fixtures || {};
    var media = seed.media || {};
    var next = (seed.home && seed.home.nextMatch) || null;
    var newest = '';
    news.forEach(function (n) {
      if (n && n.publishedAt && n.publishedAt > newest) newest = n.publishedAt;
    });
    var nextHtml = next
      ? '<p><strong>' + esc(next.homeTeam || '') + ' × ' + esc(next.awayTeam || '') +
        '</strong></p><p class="small muted">' +
        esc([next.competition, next.dateLabel, next.venue].filter(Boolean).join(' · ')) +
        (next.timeTbd ? ' · horário a confirmar' : '') + '</p>' +
        '<p class="small">Centro ao vivo: pronto, estreia neste jogo ' +
        '(placar e lances entram sozinhos quando a bola rolar).</p>'
      : '<p class="small muted">Nenhum próximo jogo no conteúdo atual.</p>';
    return backButton() +
      '<div class="admin-head"><h2>Área do administrador</h2>' +
      '<span class="admin-filete" aria-hidden="true"></span></div>' +
      '<div data-notice></div>' +

      '<section class="mais-hub-group" aria-label="Comunidade">' +
      '<h3>Comunidade</h3><div class="admin-grid">' +
      adminShortcut('comunidade/admin', 'Painel da Comunidade',
        'Denúncias, relatos de erro e punições') +
      adminShortcut('comunidade/avisos', 'Avisos',
        'Recados oficiais — só você posta') +
      adminShortcut('comunidade/resenha', 'Resenha',
        'A conversa geral da torcida') +
      adminShortcut('comunidade/sala-do-jogo', 'Sala do jogo',
        'Abre 12h antes, fecha 24h depois') +
      '</div></section>' +

      '<section class="mais-hub-group" aria-label="Conteúdo do app">' +
      '<h3>Conteúdo do app</h3><div class="card">' +
      '<p class="small muted">Última atualização do conteúdo: <strong>' +
      esc(fmtDateTime(seed.generated_at) || '—') + '</strong>' +
      (newest ? ' · notícia mais recente: ' + esc(fmtDateTime(newest)) : '') + '</p>' +
      '<div class="admin-stats">' +
      adminStat('notícias', news.length) +
      adminStat('Crias de Cotia', adminSectionItems(seed, 'cotia')) +
      adminStat('São Paulo Feminino', adminSectionItems(seed, 'feminino')) +
      adminStat('Política Tricolor', adminSectionItems(seed, 'politica')) +
      adminStat('jogos futuros', adminCount(fixtures.upcoming)) +
      adminStat('resultados', adminCount(fixtures.results)) +
      adminStat('jogadores no elenco', adminCount(seed.players)) +
      adminStat('vídeos no app', adminCount(media.videos)) +
      adminStat('posts do Instagram', adminCount(media.instagramPosts)) +
      adminStat('posts do X', adminCount(media.xPosts)) +
      '</div></div></section>' +

      '<section class="mais-hub-group" aria-label="Próximo jogo">' +
      '<h3>Próximo jogo</h3><div class="card">' + nextHtml + '</div></section>' +

      '<section class="mais-hub-group" aria-label="Atalhos">' +
      '<h3>Atalhos</h3><div class="admin-grid">' +
      adminShortcut('noticias', 'Notícias', 'Como o torcedor vê') +
      adminShortcut('jogos', 'Jogos e tabela', 'Calendário e classificação') +
      adminShortcut('escalacao', 'Escalação', 'Monte seu time') +
      adminShortcut('comunidade/regras', 'Regras e pontuação',
        'Bolão, check-in e escalação') +
      '</div></section>' +

      '<section class="mais-hub-group" aria-label="Aguardando etapa servidor">' +
      '<h3>Aguardando etapa servidor</h3><div class="card">' +
      '<p class="small muted">Assinantes e usuários reais, moderação entre ' +
      'aparelhos e pagamentos entram quando ligarmos o servidor ' +
      '(sessão guiada: SQL + imagens). Até lá, nada aqui é inventado.</p>' +
      '</div></section>';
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

  /* Visão inicial a partir da rota: #/mais/cotia,
     #/mais/youtube, #/mais/historia, #/mais/ingressos,
     #/mais/admin, #/mais/comunidade e #/mais/perfil (hub
     rolando até a seção). forcedView vem dos renderizadores expostos. */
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
    if (['youtube', 'admin', 'historia', 'ingressos'].indexOf(name) !== -1) {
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

    var ctx = {
      seed: seed, user: user, sections: sections, isAdmin: isAdmin
    };

    function renderView() {
      if (view.name === 'section') {
        el.innerHTML = sectionViewHtml(view.arg, sections[view.arg]);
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
        el.innerHTML = adminViewHtml(seed);
        return;
      }
      el.innerHTML = hubHtml(ctx);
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

    };

    el.onsubmit = function (ev) { ev.preventDefault(); };
  }

  /* ---------- Renderizadores expostos (integrador / worker A) ----------
     App.renderIngressos(el)  -> página Ingressos
     App.renderHistoria(el)   -> página São Paulo – História
     App.renderMaisAdmin(el)  -> área do admin (hambúrguer);
                                 gating isAdmin dentro, como antes
     App.playGoalCelebration()-> apelido de App.celebrateGoal() */
  App.renderMais = renderMais;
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

  /* Rotas próprias sem seção no index.html (app.js só conhece
     as telas dele e cairia na Home): #/ingressos, #/historia,
     #/youtube renderizam aqui. Se a seção passar a existir
     (worker A), o router do app assume e isto não interfere. */
  var EXTRA_ROUTES = ['ingressos', 'historia', 'cotia',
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

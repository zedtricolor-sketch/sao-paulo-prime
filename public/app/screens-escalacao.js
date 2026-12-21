/* ============================================================
   São Paulo Prime — screens-escalacao.js (retrabalho c2, rodada 2)
   Tela Escalação: "Monte sua escalação" — campo verde vertical
   com 11 slots, sheet de escolha por grupo, 5 formações, salvar
   em Supabase public.lineups e "Minhas escalações".
   Registra via App.registerScreen (ver app.js).

   Comportamento (pesquisa UI/UX §B-05, §B-06, §B-14 — substitui
   o briefing anterior da frente (c)):
   - Trocar a formação PRESERVA os escolhidos: o goleiro fica
     goleiro; os demais são reagrupados por papel (DEF/MEI/ATA)
     e realocados nos novos slots por ordem. Excedente de um
     papel vai para o "Banco" sob o campo — nunca é apagado.
     NÃO há mais confirmação para limpar ao trocar de formação.
   - "Pré-escalar" preenche os slots vazios a partir do elenco
     por posição, sem sobrescrever picks existentes.
   - Tap-to-place: tocar num slot vazio abre o sheet filtrado
     por posição; tocar num slot preenchido abre o sheet com
     "Tirar do time" + alternativas; tocar num jogador já
     escalado em outro slot TROCA os dois de lugar.
   - "Compartilhar imagem" fica DESATIVADO até 11/11, com dica
     "Faltam N jogadores"; completo, gera PNG 1080×1350 em
     canvas próprio (motor SPPShareImage, reutilizável pelo
     card do próximo jogo) e compartilha o arquivo via Web
     Share API; fallback: download + copiar texto com o link.
   - Rascunho em localStorage ('spfc-xi') a cada mudança,
     restaurado ao abrir; "Limpar campo" apaga o rascunho.
     O salvar/listar/apagar no Supabase (public.lineups)
     continua como já existia.
   - "Ver elenco completo" abre a rota oculta 'elenco'
     (App.goTo) — o Elenco não tem aba própria.

   Fontes de dados — NADA inventado:
   - Elenco: seed.json (players: id, name, position, positionGroup,
     jersey, photoUrl). 40 jogadores têm foto oficial no seed; os demais
     usam iniciais como fallback (nunca foto inventada).
   - Escalações: Supabase public.lineups via App.data.supa()
     (mesmas chamadas de screens-mais.js: insert com user_id,
     title, formation, players, is_public; select/delete do dono).
   ============================================================ */
(function () {
  'use strict';

  /* 5 formações — coordenadas [x%, y%] por papel, do relatório
     §B-06 (ataque no topo, goleiro na base). '5-3-2' não estava
     no relatório: coordenadas derivadas por analogia às demais. */
  var FORMATIONS = {
    '4-3-3': { GOL: [[50, 88]], DEF: [[15, 66], [38, 70], [62, 70], [85, 66]], MEI: [[25, 44], [50, 48], [75, 44]], ATA: [[18, 18], [50, 12], [82, 18]] },
    '4-4-2': { GOL: [[50, 88]], DEF: [[15, 66], [38, 70], [62, 70], [85, 66]], MEI: [[15, 42], [38, 46], [62, 46], [85, 42]], ATA: [[35, 16], [65, 16]] },
    '4-2-3-1': { GOL: [[50, 88]], DEF: [[15, 66], [38, 70], [62, 70], [85, 66]], MEI: [[35, 50], [65, 50]], ATA: [[18, 28], [50, 32], [82, 28], [50, 12]] },
    '3-5-2': { GOL: [[50, 88]], DEF: [[25, 68], [50, 71], [75, 68]], MEI: [[12, 42], [32, 48], [50, 44], [68, 48], [88, 42]], ATA: [[35, 16], [65, 16]] },
    '5-3-2': { GOL: [[50, 88]], DEF: [[12, 64], [31, 68], [50, 71], [69, 68], [88, 64]], MEI: [[25, 44], [50, 48], [75, 44]], ATA: [[35, 16], [65, 16]] }
  };
  var FORMATION_ORDER = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'];
  var ROLE_ORDER = ['GOL', 'DEF', 'MEI', 'ATA'];
  var GROUP_LABEL = { GOL: 'GOL', DEF: 'DEF', MEI: 'MEI', ATA: 'ATA' };
  var GROUP_NAME = { GOL: 'Goleiro', DEF: 'Defesa', MEI: 'Meio-campo', ATA: 'Ataque' };
  var POSITION_PT = {
    Goalkeeper: 'Goleiro',
    Defender: 'Defensor',
    Midfielder: 'Meio-campista',
    Forward: 'Atacante'
  };
  var DRAFT_KEY = 'spfc-xi';
  /* Técnico fixo (Zed, 2026-12-21): Guanaes sempre no campinho,
     na imagem compartilhada e nas escalações salvas. Foto real de
     divulgação (Flashscore), creditada no card. */
  var COACH = { name: 'Guanaes', fullName: 'Rafael Guanaes',
    photoUrl: '/app/images/players/guanaes.jpg' };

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

  /* Slots de uma formação, na ordem GOL → DEF → MEI → ATA, com as
     coordenadas exatas do §B-06. Chave: grupo-número (ex.: DEF-2). */
  function buildSlots(formation) {
    var map = FORMATIONS[formation] || FORMATIONS['4-3-3'];
    var slots = [];
    ROLE_ORDER.forEach(function (group) {
      (map[group] || []).forEach(function (xy, i) {
        slots.push({
          key: group + '-' + (i + 1),
          group: group,
          label: GROUP_LABEL[group] || group,
          x: xy[0],
          y: xy[1]
        });
      });
    });
    return slots;
  }

  /* ============================================================
     MOTOR DE IMAGEM COMPARTILHÁVEL (rodada visual 2, worker C)
     Canvas próprio, sem biblioteca: 1080×1350 (4:5 — feed e
     story sem corte). Reutilizável pela Escalação e pelo card
     do próximo jogo da Home:
       window.SPPShareImage.buildLineupCanvas(formation, entries)
         entries: [{x, y, name, jersey, group}]  (x/y em %)
       window.SPPShareImage.buildMatchCanvas(match)
         match: {homeName, awayName, homeShort, awayShort,
                 competition, dateLabel, timeLabel, stadium,
                 broadcast, homeColors, awayColors,
                 homeCrestImg, awayCrestImg}
         homeCrestImg/awayCrestImg: HTMLImageElement já carregada
         (opcional; sem ela desenha escudo com iniciais — nunca
         inventa escudo oficial). Cuidado: imagem de outra origem
         sem CORS "suja" o canvas e bloqueia o toBlob; nesse caso
         o integrador deve passar só as cores/iniciais.
       window.SPPShareImage.shareCanvas(canvas, filename, title, text)
         → Promise<'shared'|'downloaded'>: Web Share com arquivo
           quando suportado; senão baixa a imagem e copia o texto
           (com o link) para a área de transferência.
       window.SPPShareImage.downloadCanvas(canvas, filename)
     QR code: a URL do app é fixa, então a matriz QR (29×29,
     nível M, gerada e conferida por decodificação na VM) vai
     embutida como texto — zero biblioteca, ~0,9 KB. Se a URL
     mudar, regenerar a matriz.
     ============================================================ */
  var SHARE_W = 1080;
  var SHARE_H = 1350;
  var SHARE_URL = 'https://fanhubsaopaulo.pages.dev';
  var SHARE_HOST = 'fanhubsaopaulo.pages.dev';
  var SHARE_FONT = '-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  var QR_MATRIX = [
    '11111110000011000111001111111',
    '10000010110001010010001000001',
    '10111010101000010010001011101',
    '10111010010000110100001011101',
    '10111010000100111011001011101',
    '10000010010010100111101000001',
    '11111110101010101010101111111',
    '00000000010110010100100000000',
    '01110110011101100111100000110',
    '11010001011100111011101110001',
    '10100111101111010100001110010',
    '11011101101000111001100110001',
    '00011010101010111100010100111',
    '11010001011110111101001101111',
    '10000011111011010011101111011',
    '11011001111011101011010011010',
    '10001010010111010010110111000',
    '01010101000000001000100001100',
    '10111111001100110010101111000',
    '00000100100111000111011001111',
    '01101010110100001111111111110',
    '00000000111110001001100011001',
    '11111110010011000111101010110',
    '10000010100001000010100010010',
    '10111010000101000100111111101',
    '10111010110010100111000011010',
    '10111010110000101010100100001',
    '10000010110110001000110011010',
    '11111110011111000011110100010'
  ];

  function shareCanvasEl() {
    var c = document.createElement('canvas');
    c.width = SHARE_W;
    c.height = SHARE_H;
    return c;
  }

  function rrPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* Reduz a fonte até o texto caber em maxW; devolve o tamanho usado. */
  function fitFont(ctx, text, maxW, weight, size) {
    var s = size;
    ctx.font = weight + ' ' + s + 'px ' + SHARE_FONT;
    while (s > 16 && ctx.measureText(text).width > maxW) {
      s -= 2;
      ctx.font = weight + ' ' + s + 'px ' + SHARE_FONT;
    }
    return s;
  }

  function drawQr(ctx, x, y, size) {
    var n = QR_MATRIX.length;
    var quiet = 2;
    var cell = size / (n + quiet * 2);
    ctx.save();
    ctx.fillStyle = '#ffffff';
    rrPath(ctx, x, y, size, size, 18);
    ctx.fill();
    ctx.fillStyle = '#111111';
    for (var r = 0; r < n; r++) {
      for (var col = 0; col < n; col++) {
        if (QR_MATRIX[r].charAt(col) === '1') {
          ctx.fillRect(x + (col + quiet) * cell, y + (r + quiet) * cell,
            Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    ctx.restore();
  }

  /* Fundo + marca no topo. opts: {kicker, pill} */
  function drawShareFrame(ctx, opts) {
    opts = opts || {};
    var bg = ctx.createLinearGradient(0, 0, 0, SHARE_H);
    bg.addColorStop(0, '#17171b');
    bg.addColorStop(0.55, '#0d0d10');
    bg.addColorStop(1, '#08080a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, SHARE_W, SHARE_H);
    var glow = ctx.createRadialGradient(SHARE_W / 2, 90, 40, SHARE_W / 2, 90, 620);
    glow.addColorStop(0, 'rgba(213,0,28,.30)');
    glow.addColorStop(1, 'rgba(213,0,28,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, SHARE_W, 560);
    /* Faixa tricolor no topo */
    ctx.fillStyle = '#d5001c'; ctx.fillRect(0, 0, SHARE_W / 3, 14);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(SHARE_W / 3, 0, SHARE_W / 3, 14);
    ctx.fillStyle = '#111111'; ctx.fillRect(2 * SHARE_W / 3, 0, SHARE_W / 3, 14);

    /* Selo SPP */
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    var seal = ctx.createLinearGradient(48, 52, 48, 164);
    seal.addColorStop(0, '#e63329');
    seal.addColorStop(1, '#a81a10');
    ctx.fillStyle = seal;
    rrPath(ctx, 48, 52, 112, 112, 28);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 2;
    rrPath(ctx, 48, 52, 112, 112, 28);
    ctx.stroke();
    var logoImg = document.querySelector('.app-logo');
    if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
      ctx.save();
      rrPath(ctx, 48, 52, 112, 112, 28);
      ctx.clip();
      ctx.drawImage(logoImg, 48, 52, 112, 112);
      ctx.restore();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 40px ' + SHARE_FONT;
      ctx.fillText('FH', 104, 110);
    }

    /* Marca + kicker */
    ctx.textAlign = 'left';
    ctx.font = '800 56px ' + SHARE_FONT;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('FanHub ', 184, 96);
    var w1 = ctx.measureText('FanHub ').width;
    ctx.fillStyle = '#ff4d42';
    ctx.fillText('- São Paulo FC', 184 + w1, 96);
    ctx.font = '600 31px ' + SHARE_FONT;
    ctx.fillStyle = '#c9c9cf';
    ctx.fillText(opts.kicker || '', 186, 146);

    /* Pílula à direita (formação / competição curta) */
    if (opts.pill) {
      ctx.font = '800 34px ' + SHARE_FONT;
      var pw = ctx.measureText(opts.pill).width + 48;
      var px = SHARE_W - 48 - pw;
      ctx.fillStyle = 'rgba(255,255,255,.10)';
      rrPath(ctx, px, 66, pw, 62, 31);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.28)';
      ctx.lineWidth = 2;
      rrPath(ctx, px, 66, pw, 62, 31);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(opts.pill, px + pw / 2, 98);
    }
  }

  /* Rodapé com link bem visível + QR. opts: {cta} */
  function drawShareFooter(ctx, opts) {
    opts = opts || {};
    var y = 1108;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '600 30px ' + SHARE_FONT;
    ctx.fillStyle = '#c9c9cf';
    ctx.fillText(opts.cta || 'Acompanhe o Tricolor no app:', 48, y + 34);
    fitFont(ctx, SHARE_HOST, 756, '800', 54);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(SHARE_HOST, 48, y + 96);
    ctx.font = '500 24px ' + SHARE_FONT;
    ctx.fillStyle = '#8e8e96';
    ctx.fillText('App de torcedores, não oficial · aponte a câmera para o QR', 48, y + 152);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.5)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    drawQr(ctx, SHARE_W - 48 - 196, y, 196);
    ctx.restore();
  }

  function buildLineupCanvas(formation, entries) {
    var canvas = shareCanvasEl();
    var ctx = canvas.getContext('2d');
    drawShareFrame(ctx, { kicker: 'Minha escalação do Tricolor', pill: formation });

    var px = 48, py = 212, pw = SHARE_W - 96, ph = 862;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 16;
    ctx.fillStyle = '#1e7a2e';
    rrPath(ctx, px, py, pw, ph, 36);
    ctx.fill();
    ctx.restore();

    ctx.save();
    rrPath(ctx, px, py, pw, ph, 36);
    ctx.clip();
    var bands = 8;
    for (var i = 0; i < bands; i++) {
      ctx.fillStyle = i % 2 ? '#278a3a' : '#2f9e44';
      ctx.fillRect(px, py + ph * i / bands, pw, ph / bands + 1);
    }
    var shade = ctx.createLinearGradient(0, py, 0, py + ph);
    shade.addColorStop(0, 'rgba(255,255,255,.08)');
    shade.addColorStop(1, 'rgba(0,0,0,.18)');
    ctx.fillStyle = shade;
    ctx.fillRect(px, py, pw, ph);
    /* Linhas do campo */
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(px + 26, py + 26, pw - 52, ph - 52);
    ctx.beginPath();
    ctx.moveTo(px + 26, py + ph / 2);
    ctx.lineTo(px + pw - 26, py + ph / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px + pw / 2, py + ph / 2, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeRect(px + pw / 2 - 252, py + 26, 504, 128);
    ctx.strokeRect(px + pw / 2 - 252, py + ph - 154, 504, 128);
    ctx.strokeRect(px + pw / 2 - 116, py + 26, 232, 56);
    ctx.strokeRect(px + pw / 2 - 116, py + ph - 82, 232, 56);

    (entries || []).filter(function (e) { return !e.coach; }).forEach(function (e) {
      var cx = Math.max(px + 104, Math.min(px + pw - 104, px + pw * e.x / 100));
      var cy = py + ph * e.y / 100;
      var r = 50;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.5)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 7;
      var grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
      grad.addColorStop(0, '#e63329');
      grad.addColorStop(1, '#a81a10');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      if (e.photoImg) {
        /* Rosto real do jogador (foto same-origin pré-carregada),
           recortado no círculo; sem foto, número/iniciais. */
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(e.photoImg, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var label = e.jersey != null ? String(e.jersey) : initials(e.name);
        ctx.font = '800 ' + (label.length > 2 ? 34 : 44) + 'px ' + SHARE_FONT;
        ctx.fillText(label, cx, cy + 2);
      }
      /* Nome curto em pílula escura, sempre dentro do campo */
      var name = shortName(e.name);
      fitFont(ctx, name, 196, '700', 29);
      var tw = ctx.measureText(name).width;
      var pillW = tw + 28;
      var pillX = Math.max(px + 10, Math.min(px + pw - pillW - 10, cx - pillW / 2));
      var pillY = Math.min(cy + r + 8, py + ph - 50);
      ctx.fillStyle = 'rgba(0,0,0,.68)';
      rrPath(ctx, pillX, pillY, pillW, 40, 20);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(name, pillX + pillW / 2, pillY + 21);
    });
    /* Técnico fixo no canto do campo (banco), foto + nome. */
    var coachEntry = (entries || []).filter(function (e) { return e.coach; })[0];
    if (coachEntry) {
      var ccx = px + 86, ccy = py + ph - 86, cr = 52;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#111111';
      ctx.beginPath(); ctx.arc(ccx, ccy, cr, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(ccx, ccy, cr, 0, Math.PI * 2); ctx.stroke();
      if (coachEntry.photoImg) {
        ctx.save();
        ctx.beginPath(); ctx.arc(ccx, ccy, cr - 2, 0, Math.PI * 2); ctx.clip();
        ctx.drawImage(coachEntry.photoImg, ccx - cr, ccy - cr, cr * 2, cr * 2);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(0,0,0,.72)';
      rrPath(ctx, ccx + cr + 14, ccy - 34, 252, 68, 20); ctx.fill();
      ctx.fillStyle = '#ffd94d'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = '700 24px ' + SHARE_FONT;
      ctx.fillText('TÉCNICO', ccx + cr + 36, ccy - 14);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 34px ' + SHARE_FONT;
      ctx.fillText(COACH.name, ccx + cr + 36, ccy + 18);
    }
    ctx.restore();

    drawShareFooter(ctx, { cta: 'Monte a sua no FanHub:' });
    return canvas;
  }

  function shieldPath(ctx, cx, cy, w, h) {
    var x = cx - w / 2, y = cy - h / 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.quadraticCurveTo(x + w, y + h * 0.62, cx, y + h);
    ctx.quadraticCurveTo(x, y + h * 0.62, x, y);
    ctx.closePath();
  }

  function drawShield(ctx, cx, cy, w, h, short, colors, crestImg) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    if (crestImg) {
      ctx.fillStyle = '#ffffff';
      rrPath(ctx, cx - w / 2, cy - h / 2, w, h, 32);
      ctx.fill();
      ctx.restore();
      ctx.save();
      rrPath(ctx, cx - w / 2 + 14, cy - h / 2 + 14, w - 28, h - 28, 24);
      ctx.clip();
      var scale = Math.min((w - 28) / crestImg.width, (h - 28) / crestImg.height);
      var iw = crestImg.width * scale, ih = crestImg.height * scale;
      ctx.drawImage(crestImg, cx - iw / 2, cy - ih / 2, iw, ih);
      ctx.restore();
      return;
    }
    var cols = (colors && colors.length) ? colors : ['#d5001c', '#ffffff', '#111111'];
    shieldPath(ctx, cx, cy, w, h);
    ctx.fillStyle = cols[0];
    ctx.fill();
    ctx.restore();
    ctx.save();
    shieldPath(ctx, cx, cy, w, h);
    ctx.clip();
    var stripeW = w / cols.length;
    cols.forEach(function (c, i) {
      ctx.fillStyle = c;
      ctx.fillRect(cx - w / 2 + i * stripeW, cy - h / 2, stripeW + 1, h);
    });
    var sheen = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2);
    sheen.addColorStop(0, 'rgba(255,255,255,.22)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.lineWidth = 5;
    shieldPath(ctx, cx, cy, w, h);
    ctx.stroke();
    /* Iniciais sobre faixa escura central */
    ctx.font = '800 54px ' + SHARE_FONT;
    var tw = ctx.measureText(short || '').width;
    ctx.fillStyle = 'rgba(0,0,0,.72)';
    rrPath(ctx, cx - tw / 2 - 24, cy - 38, tw + 48, 76, 20);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(short || '', cx, cy + 2);
  }

  function buildMatchCanvas(m) {
    m = m || {};
    var canvas = shareCanvasEl();
    var ctx = canvas.getContext('2d');
    drawShareFrame(ctx, { kicker: 'Próximo jogo do Tricolor', pill: m.pill || '' });

    var px = 48, py = 212, pw = SHARE_W - 96, ph = 862;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 16;
    var panel = ctx.createLinearGradient(0, py, 0, py + ph);
    panel.addColorStop(0, '#1f1f24');
    panel.addColorStop(1, '#121215');
    ctx.fillStyle = panel;
    rrPath(ctx, px, py, pw, ph, 36);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,.14)';
    ctx.lineWidth = 2;
    rrPath(ctx, px, py, pw, ph, 36);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (m.competition) {
      fitFont(ctx, String(m.competition).toUpperCase(), pw - 120, '800', 36);
      ctx.fillStyle = '#ff6b61';
      ctx.fillText(String(m.competition).toUpperCase(), SHARE_W / 2, py + 66);
    }

    drawShield(ctx, 292, py + 282, 272, 312, m.homeShort || initials(m.homeName),
      m.homeColors, m.homeCrestImg || null);
    drawShield(ctx, SHARE_W - 292, py + 282, 272, 312, m.awayShort || initials(m.awayName),
      m.awayColors, m.awayCrestImg || null);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.5)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#d5001c';
    ctx.beginPath();
    ctx.arc(SHARE_W / 2, py + 282, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(SHARE_W / 2, py + 282, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px ' + SHARE_FONT;
    ctx.fillText('×', SHARE_W / 2, py + 284);

    fitFont(ctx, m.homeName || '', 400, '800', 42);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(m.homeName || '', 292, py + 492);
    fitFont(ctx, m.awayName || '', 400, '800', 42);
    ctx.fillText(m.awayName || '', SHARE_W - 292, py + 492);

    var when = [m.dateLabel, m.timeLabel].filter(Boolean).join(' · ');
    if (when) {
      fitFont(ctx, when, pw - 120, '800', 52);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(when, SHARE_W / 2, py + 580);
    }
    ctx.strokeStyle = 'rgba(255,255,255,.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 72, py + 640);
    ctx.lineTo(px + pw - 72, py + 640);
    ctx.stroke();

    var rows = [];
    if (m.stadium) rows.push(['ESTÁDIO', m.stadium]);
    if (m.broadcast) rows.push(['ONDE ASSISTIR', m.broadcast]);
    rows.forEach(function (row, i) {
      var ry = py + 692 + i * 86;
      ctx.font = '700 25px ' + SHARE_FONT;
      ctx.fillStyle = '#8e8e96';
      ctx.fillText(row[0], SHARE_W / 2, ry);
      fitFont(ctx, row[1], pw - 140, '700', 38);
      ctx.fillStyle = '#f5f5f4';
      ctx.fillText(row[1], SHARE_W / 2, ry + 42);
    });

    drawShareFooter(ctx, { cta: 'Acompanhe o Tricolor no app:' });
    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (b) {
          if (b) resolve(b); else reject(new Error('Não foi possível gerar a imagem.'));
        }, 'image/png');
      } else {
        try {
          var data = canvas.toDataURL('image/png').split(',')[1];
          var bin = atob(data);
          var arr = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          resolve(new Blob([arr], { type: 'image/png' }));
        } catch (e) { reject(e); }
      }
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function downloadCanvas(canvas, filename) {
    return canvasToBlob(canvas).then(function (blob) {
      downloadBlob(blob, filename || 'sao-paulo-prime.png');
      return 'downloaded';
    });
  }

  /* Compartilha o arquivo (WhatsApp/redes) quando o navegador
     suporta; senão baixa a imagem e copia o texto com o link. */
  function shareCanvas(canvas, filename, title, text) {
    return canvasToBlob(canvas).then(function (blob) {
      var file = null;
      try { file = new File([blob], filename || 'sao-paulo-prime.png', { type: 'image/png' }); } catch (e) { file = null; }
      var payload = { title: title || 'FanHub - São Paulo FC', text: text || SHARE_URL };
      if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        payload.files = [file];
        return navigator.share(payload).then(function () { return 'shared'; });
      }
      downloadBlob(blob, filename || 'sao-paulo-prime.png');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(payload.text)
          .then(function () { return 'downloaded'; }, function () { return 'downloaded'; });
      }
      return 'downloaded';
    });
  }

  if (typeof window !== 'undefined') {
    window.SPPShareImage = {
      WIDTH: SHARE_W, HEIGHT: SHARE_H, URL: SHARE_URL, HOST: SHARE_HOST,
      buildLineupCanvas: buildLineupCanvas,
      buildMatchCanvas: buildMatchCanvas,
      shareCanvas: shareCanvas,
      downloadCanvas: downloadCanvas
    };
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
    var bench = []; /* playerIds excedentes na troca de formação */
    var selectedSlot = null;
    var lastPlacedSlot = null;
    var sheetSearch = '';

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

    function isOnBench(playerId) {
      return bench.some(function (id) { return String(id) === String(playerId); });
    }

    function removeFromBench(playerId) {
      bench = bench.filter(function (id) { return String(id) !== String(playerId); });
    }

    /* ---- Rascunho local (§B-14) ---- */
    function saveDraft() {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({
          formation: formation, picks: picks, bench: bench
        }));
      } catch (e) { /* armazenamento indisponível: segue sem rascunho */ }
    }

    function clearDraft() {
      try { window.localStorage.removeItem(DRAFT_KEY); } catch (e) { /* sem rascunho */ }
    }

    function restoreDraft() {
      var raw = null;
      try { raw = window.localStorage.getItem(DRAFT_KEY); } catch (e) { return; }
      if (!raw) return;
      var draft = null;
      try { draft = JSON.parse(raw); } catch (e) { return; }
      if (!draft || typeof draft !== 'object') return;
      if (draft.formation && FORMATIONS[draft.formation]) formation = draft.formation;
      var validSlots = {};
      buildSlots(formation).forEach(function (s) { validSlots[s.key] = s.group; });
      picks = {};
      bench = [];
      if (draft.picks && typeof draft.picks === 'object') {
        Object.keys(draft.picks).forEach(function (k) {
          var p = byId[String(draft.picks[k])];
          if (!p || !validSlots[k]) return;
          if (p.positionGroup && p.positionGroup !== validSlots[k]) { bench.push(String(p.id)); return; }
          if (!playerPickedElsewhere(p.id, k)) picks[k] = String(p.id);
        });
      }
      if (Array.isArray(draft.bench)) {
        draft.bench.forEach(function (id) {
          var p = byId[String(id)];
          if (p && !playerPickedElsewhere(p.id, null) && !isOnBench(p.id)) bench.push(String(p.id));
        });
      }
    }

    restoreDraft();

    /* ---- Troca de formação (§B-06): preserva os escolhidos ----
       Goleiro fica goleiro; demais picks são reagrupados por papel
       e realocados nos novos slots por ordem; quem já estava no
       banco entra na fila do seu papel depois dos que estavam em
       campo; o excedente volta para o banco — ninguém é apagado. */
    function changeFormation(next) {
      if (!FORMATIONS[next] || next === formation) return;
      var queue = { GOL: [], DEF: [], MEI: [], ATA: [] };
      Object.keys(picks).forEach(function (k) {
        var p = playerInSlot(k);
        if (p && queue[p.positionGroup]) queue[p.positionGroup].push(String(p.id));
      });
      bench.forEach(function (id) {
        var p = byId[String(id)];
        if (p && queue[p.positionGroup] && queue[p.positionGroup].indexOf(String(p.id)) === -1) {
          queue[p.positionGroup].push(String(p.id));
        }
      });
      var newPicks = {};
      var newBench = [];
      buildSlots(next).forEach(function (s) {
        var id = queue[s.group].shift();
        if (id) newPicks[s.key] = id;
      });
      ROLE_ORDER.forEach(function (g) {
        queue[g].forEach(function (id) { newBench.push(id); });
      });
      formation = next;
      picks = newPicks;
      bench = newBench;
      selectedSlot = null;
      lastPlacedSlot = null;
      saveDraft();
      var sheetBox = el.querySelector('[data-sheet]');
      if (sheetBox) sheetBox.innerHTML = '';
      updatePitch();
    }

    /* ---- Pré-escalar (§B-06): preenche os vazios por posição,
       sem sobrescrever picks existentes. Ordem: camisa, depois nome. */
    function prefill() {
      var slots = buildSlots(formation);
      var filled = 0;
      slots.forEach(function (s) {
        if (picks[s.key]) return;
        var pool = players
          .filter(function (p) { return p.positionGroup === s.group; })
          .filter(function (p) { return !playerPickedElsewhere(p.id, null) && !isOnBench(p.id); })
          .sort(function (a, b) {
            var ja = a.jersey == null ? 999 : a.jersey;
            var jb = b.jersey == null ? 999 : b.jersey;
            if (ja !== jb) return ja - jb;
            return String(a.name).localeCompare(String(b.name), 'pt-BR');
          });
        if (pool.length) { picks[s.key] = String(pool[0].id); filled++; }
      });
      if (filled) {
        lastPlacedSlot = null;
        saveDraft();
        updatePitch();
        showNotice('ok', filled === 1
          ? '1 jogador pré-escalado.'
          : filled + ' jogadores pré-escalados.');
      } else {
        showNotice('warn', pickedCount() === 11
          ? 'A escalação já está completa.'
          : 'Não há jogadores disponíveis para os slots vazios.');
      }
    }

    /* ---- Campo ---- */
    function pitchHtml() {
      var slots = buildSlots(formation);
      var html = '<div class="esc-pitch" role="group" aria-label="Campo de escalação, formação ' + esc(formation) + '">' +
        '<div class="esc-pitch-lines" aria-hidden="true">' +
        '<span class="esc-line esc-line--half"></span>' +
        '<span class="esc-line esc-line--circle"></span>' +
        '<span class="esc-line esc-line--box-top"></span>' +
        '<span class="esc-line esc-line--box-bottom"></span>' +
        '</div>';
      slots.forEach(function (s) {
        var p = playerInSlot(s.key);
        var isSel = selectedSlot === s.key;
        var isPop = lastPlacedSlot === s.key;
        html += '<button type="button" class="esc-slot' + (isSel ? ' esc-slot--selected' : '') +
          (isPop ? ' esc-slot--pop' : '') +
          '" data-action="esc-pick" data-slot="' + esc(s.key) + '" data-group="' + esc(s.group) +
          '" style="left:' + s.x + '%;top:' + s.y + '%" aria-label="' +
          esc(GROUP_NAME[s.group] || s.group) + ' ' + esc(s.key.split('-')[1]) +
          (p ? ': ' + esc(p.name) : ': vazio') + '">';
        if (p) {
          html += '<span class="esc-slot-photo">' + avatarHtml(p, 'esc-avatar--48') + '</span>' +
            '<span class="esc-slot-name">' + esc(shortName(p.name)) + '</span>';
        } else {
          html += '<span class="esc-slot-circle">+</span>' +
            '<span class="esc-slot-name">' + esc(s.label) + '</span>';
        }
        html += '</button>';
      });
      html += '<div class="esc-coach" title="Técnico: ' + esc(COACH.fullName) +
        ' · Foto: divulgação"><span class="esc-coach-photo"><img src="' +
        esc(COACH.photoUrl) + '" alt="' + esc(COACH.fullName) + '"></span>' +
        '<span class="esc-coach-label"><small>Técnico</small>' +
        esc(COACH.name) + '</span></div>';
      html += '</div>';
      return html;
    }

    function benchHtml() {
      if (!bench.length) return '';
      var rows = bench.map(function (id) {
        var p = byId[String(id)];
        if (!p) return '';
        var hasEmpty = buildSlots(formation).some(function (s) {
          return s.group === p.positionGroup && !picks[s.key];
        });
        return '<li class="esc-bench-row">' + avatarHtml(p, 'esc-avatar--40') +
          '<span class="esc-picker-info"><strong>' + esc(p.name) + '</strong>' +
          '<span class="muted small">' + esc(positionPt(p)) +
          (p.jersey != null ? ' · #' + esc(p.jersey) : '') + '</span></span>' +
          '<button type="button" class="btn btn-ghost btn-small" data-action="esc-bench-place" ' +
          'data-player-id="' + esc(p.id) + '"' + (hasEmpty ? '' : ' disabled') + '>Escalar</button>' +
          '<button type="button" class="btn btn-ghost btn-small" data-action="esc-bench-drop" ' +
          'data-player-id="' + esc(p.id) + '" aria-label="Remover ' + esc(p.name) + ' do banco">×</button></li>';
      }).join('');
      return '<div class="esc-bench"><h3>Banco (' + bench.length + ')</h3>' +
        '<p class="muted small">Fora da formação atual — toque em “Escalar” para recolocar no campo.</p>' +
        '<ul class="esc-bench-list">' + rows + '</ul></div>';
    }

    function pillsHtml() {
      return '<div class="esc-formations" role="group" aria-label="Formação">' +
        FORMATION_ORDER.map(function (f) {
          return '<button type="button" class="esc-formation' + (f === formation ? ' esc-formation--active' : '') +
            '" data-action="esc-formation" data-formation="' + esc(f) + '"' +
            (f === formation ? ' aria-pressed="true"' : '') + '>' + esc(f) + '</button>';
        }).join('') + '</div>';
    }

    function shareState() {
      var n = pickedCount();
      var btn = el.querySelector('[data-share]');
      var dl = el.querySelector('[data-download]');
      var hint = el.querySelector('[data-share-hint]');
      if (btn) btn.disabled = n !== 11;
      if (dl) dl.disabled = n !== 11;
      var comm = el.querySelector('[data-community]');
      if (comm) comm.disabled = n !== 11;
      if (hint) {
        hint.textContent = n === 11
          ? 'Imagem pronta — campo, técnico e link da página de venda embaixo.'
          : 'Complete os 11 para gerar a imagem. ' +
            (n === 10 ? 'Falta 1 jogador.' : 'Faltam ' + (11 - n) + ' jogadores.');
      }
      var counter = el.querySelector('[data-count]');
      if (counter) counter.textContent = n + '/11 escalados';
      if (typeof pregenerateShare === 'function') pregenerateShare();
    }

    function updatePitch() {
      var pitchBox = el.querySelector('[data-pitch]');
      if (pitchBox) pitchBox.innerHTML = pitchHtml();
      var pillsBox = el.querySelector('[data-pills]');
      if (pillsBox) pillsBox.innerHTML = pillsHtml();
      var benchBox = el.querySelector('[data-bench]');
      if (benchBox) benchBox.innerHTML = benchHtml();
      shareState();
    }

    /* ---- Sheet de escolha (§B-05) ---- */
    function pickerListHtml(slot) {
      var q = sheetSearch.trim().toLowerCase();
      var pool = players
        .filter(function (p) { return p.positionGroup === slot.group; })
        .filter(function (p) {
          return !q || String(p.name).toLowerCase().indexOf(q) !== -1;
        })
        .slice()
        .sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'pt-BR'); });
      if (!pool.length) {
        return '<p class="muted small esc-sheet-empty">Nenhum jogador encontrado para esta posição.</p>';
      }
      return '<div class="esc-picker-list">' + pool.map(function (p) {
        var elsewhere = playerPickedElsewhere(p.id, slot.key);
        var current = playerInSlot(slot.key);
        var isCurrent = current && String(current.id) === String(p.id);
        return '<button type="button" class="esc-picker-row' +
          (elsewhere ? ' esc-picker-row--taken' : '') +
          (isCurrent ? ' esc-picker-row--current' : '') +
          '" data-action="esc-player" data-player-id="' + esc(p.id) + '">' +
          avatarHtml(p, 'esc-avatar--40') +
          '<span class="esc-picker-info"><strong>' + esc(p.name) + '</strong>' +
          '<span class="muted small">' + esc(positionPt(p)) +
          (p.jersey != null ? ' · #' + esc(p.jersey) : '') + '</span></span>' +
          (isCurrent ? '<span class="badge">No time</span>' :
            (elsewhere ? '<span class="badge grey">Já escalado</span>' : '')) +
          '</button>';
      }).join('') + '</div>';
    }

    function openSheet(slotKey) {
      selectedSlot = slotKey;
      sheetSearch = '';
      var slot = buildSlots(formation).filter(function (s) { return s.key === slotKey; })[0];
      if (!slot) return;
      var box = el.querySelector('[data-sheet]');
      if (!box) return;
      var current = playerInSlot(slotKey);
      var html = '<div class="esc-sheet-backdrop" data-action="esc-sheet-close"></div>' +
        '<div class="esc-sheet" role="dialog" aria-modal="true" aria-label="Escolher ' +
        esc(GROUP_NAME[slot.group] || slot.group) + '">' +
        '<div class="esc-sheet-handle" aria-hidden="true"></div>' +
        '<div class="esc-sheet-head"><strong>Escolher ' +
        esc((GROUP_NAME[slot.group] || slot.group).toLowerCase()) + '</strong>' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="esc-sheet-close">Fechar</button></div>' +
        '<input type="search" class="esc-sheet-search" data-sheet-search placeholder="Buscar jogador…" aria-label="Buscar jogador">' +
        (current
          ? '<button type="button" class="btn btn-ghost btn-block esc-sheet-remove" ' +
            'data-action="esc-remove">Tirar do time — ' + esc(shortName(current.name)) + '</button>'
          : '') +
        '<p class="muted small esc-sheet-hint">Toque em um jogador já escalado para trocar de posição com ele.</p>' +
        '<div data-picker-list>' + pickerListHtml(slot) + '</div>' +
        '</div>';
      box.innerHTML = html;
      /* Sem autofocus na busca: abrir a folha NÃO pode acionar o
         teclado do celular (bug reportado pelo Zed). O teclado só
         aparece se o usuário tocar no campo de busca. */
      updatePitch();
    }

    function refreshPickerList() {
      var list = el.querySelector('[data-picker-list]');
      if (!list || !selectedSlot) return;
      var slot = buildSlots(formation).filter(function (s) { return s.key === selectedSlot; })[0];
      if (slot) list.innerHTML = pickerListHtml(slot);
    }

    function closeSheet() {
      var box = el.querySelector('[data-sheet]');
      if (box) box.innerHTML = '';
      selectedSlot = null;
      sheetSearch = '';
      updatePitch();
    }

    /* ---- Compartilhar como imagem (rodada visual 2) ---- */
    function shareText() {
      var lines = ['Minha escalação — FanHub - São Paulo FC (' + formation + ')'];
      buildSlots(formation).forEach(function (s) {
        var p = playerInSlot(s.key);
        if (p) lines.push(GROUP_LABEL[s.group] + ' — ' + p.name);
      });
      lines.push('Técnico — ' + COACH.fullName);
      lines.push('Monte a sua no FanHub: ' + SHARE_URL + '/');
      return lines.join('\n');
    }

    function lineupEntries() {
      var entries = buildSlots(formation).map(function (s) {
        var p = playerInSlot(s.key);
        return { x: s.x, y: s.y, group: s.group,
          name: p ? p.name : '', jersey: p ? p.jersey : null,
          photoUrl: p ? (p.photoUrl || null) : null };
      });
      entries.push({ coach: true, name: COACH.name, photoUrl: COACH.photoUrl });
      return entries;
    }

    /* Entradas a partir de uma escalação salva (players com slot). */
    function savedEntries(l) {
      var bySlot = {};
      (Array.isArray(l.players) ? l.players : []).forEach(function (p) {
        if (p && p.slot) bySlot[p.slot] = p;
      });
      var entries = buildSlots(l.formation || '4-3-3').map(function (s, i) {
        var saved = bySlot[s.key] ||
          (Array.isArray(l.players) ? l.players[i] : null) || {};
        var p = byId[String(saved.player_id)] || null;
        return { x: s.x, y: s.y, group: s.group,
          name: saved.player_name || saved.name || (p ? p.name : ''),
          jersey: p ? p.jersey : null,
          photoUrl: p ? (p.photoUrl || null) : null };
      });
      entries.push({ coach: true, name: COACH.name, photoUrl: COACH.photoUrl });
      return entries;
    }
    function savedText(l) {
      var lines = [(l.title || 'Minha escalação') +
        ' — FanHub - São Paulo FC (' + (l.formation || '') + ')'];
      savedEntries(l).forEach(function (e) {
        if (!e.coach && e.name) lines.push(e.group + ' — ' + e.name);
      });
      lines.push('Técnico — ' + COACH.fullName);
      lines.push('Monte a sua no FanHub: ' + SHARE_URL + '/');
      return lines.join('\n');
    }

    /* Pré-carrega os rostos (same-origin) antes de desenhar o canvas;
       foto que falhar vira número/iniciais, nunca imagem quebrada. */
    function preloadFaces(entries) {
      return Promise.all(entries.map(function (e) {
        if (!e.photoUrl) return Promise.resolve(e);
        return new Promise(function (resolve) {
          var img = new Image();
          img.onload = function () { e.photoImg = img; resolve(e); };
          img.onerror = function () { resolve(e); };
          img.src = e.photoUrl;
        });
      }));
    }

    /* Pré-geração da imagem (bug 2026-12-11): gerar o PNG depois do
       toque (preload + canvas + toBlob assíncronos) expirava o gesto
       do usuário que o Web Share exige — o card do jogo, mais leve,
       costumava caber no gesto; a escalação, não. Agora a imagem é
       pré-gerada ao completar 11/11 e a cada mudança, e o toque
       chama navigator.share de forma síncrona com o arquivo pronto.
       É só compartilhar, nunca baixar (direção do Zed). */
    var readyFile = null;
    var readyKey = '';
    var generatingKey = '';
    function lineupKey() {
      return formation + '|' + buildSlots(formation).map(function (s) {
        return picks[s.key] || '';
      }).join(',');
    }
    function pregenerateShare() {
      if (pickedCount() !== 11) { readyFile = null; readyKey = ''; return; }
      var key = lineupKey();
      if (key === readyKey || key === generatingKey) return;
      generatingKey = key;
      preloadFaces(lineupEntries()).then(function (entries) {
        var canvas = buildLineupCanvas(formation, entries);
        return canvasToBlob(canvas);
      }).then(function (blob) {
        if (generatingKey !== key) return;
        generatingKey = '';
        try {
          readyFile = new File([blob], 'minha-escalacao-fanhub.png',
            { type: 'image/png' });
          readyKey = key;
        } catch (e) { readyFile = null; readyKey = ''; }
      }).catch(function () {
        if (generatingKey === key) generatingKey = '';
      });
    }

    function shareLineup() {
      if (pickedCount() !== 11) return;
      var text = shareText();
      var title = 'Minha escalação — FanHub - São Paulo FC';
      /* Caminho principal: arquivo já pronto, share síncrono no toque. */
      if (readyFile && readyKey === lineupKey() && navigator.share &&
          navigator.canShare && navigator.canShare({ files: [readyFile] })) {
        navigator.share({ title: title, text: text, files: [readyFile] })
          .catch(function (err) {
            if (err && err.name === 'AbortError') return;
            shareTextOnly(title, text);
          });
        return;
      }
      /* Sem Web Share de arquivo: baixa a imagem e copia o texto
         com o link da página de venda (colar na rede escolhida). */
      if (readyFile && readyKey === lineupKey()) {
        downloadBlob(readyFile, 'minha-escalacao-fanhub.png');
        copyShareText(text);
        return;
      }
      preloadFaces(lineupEntries()).then(function (entries) {
        return shareCanvas(buildLineupCanvas(formation, entries),
          'minha-escalacao-fanhub.png', title, text);
      }).then(function (how) {
        if (how === 'downloaded') {
          showNotice('ok', 'Imagem baixada e texto com o link copiado — é só postar.');
        }
      }).catch(function () { shareTextOnly(title, text); });
    }
    function copyShareText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          showNotice('ok', 'Imagem baixada e texto com o link copiado — é só postar.');
        }, function () {
          showNotice('ok', 'Imagem baixada. Link: ' + SHARE_URL + '/');
        });
      } else {
        showNotice('ok', 'Imagem baixada. Link: ' + SHARE_URL + '/');
      }
    }
    function shareSavedLineup(l) {
      var title = (l.title || 'Minha escalação') + ' — FanHub - São Paulo FC';
      var text = savedText(l);
      preloadFaces(savedEntries(l)).then(function (entries) {
        return shareCanvas(buildLineupCanvas(l.formation || '4-3-3', entries),
          'minha-escalacao-fanhub.png', title, text);
      }).then(function (how) {
        if (how === 'downloaded') {
          showNotice('ok', 'Imagem baixada e texto com o link copiado — é só postar.');
        }
      }).catch(function () { shareTextOnly(title, text); });
    }
    function postToCommunity(l) {
      var names = (l ? savedEntries(l) : lineupEntries())
        .filter(function (e) { return !e.coach && e.name; })
        .map(function (e) { return e.name; });
      if (names.length !== 11) {
        showNotice('warn', 'Complete os 11 para compartilhar na Comunidade.');
        return;
      }
      var payload = {
        title: l ? (l.title || 'Minha escalação') : 'Minha escalação',
        formation: l ? (l.formation || formation) : formation,
        names: names, coach: COACH.fullName
      };
      /* v25 (Zed): imagem do campinho junto + escolher o chat
         (estilo WhatsApp), em vez de cair direto na Resenha. */
      var entries = l ? savedEntries(l) : lineupEntries();
      preloadFaces(entries).then(function (list) {
        try {
          var src = buildLineupCanvas(payload.formation, list);
          var c = document.createElement('canvas');
          c.width = 720; c.height = 900;
          c.getContext('2d').drawImage(src, 0, 0, 720, 900);
          payload.image = c.toDataURL('image/jpeg', 0.8);
        } catch (e) { /* sem imagem, vai o texto */ }
        if (window.App && App.communityShareLineup) {
          App.communityShareLineup(payload);
        } else if (window.App && App.communityPostLineup) {
          App.communityPostLineup(payload);
          window.location.hash = '#/comunidade/resenha';
          if (App.showScreen) App.showScreen('comunidade');
        }
      });
    }
    function shareTextOnly(title, text) {
      if (navigator.share) {
        navigator.share({ title: title, text: text }).catch(function () {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          showNotice('ok', 'Texto com o link copiado — é só colar e postar.');
        }, function () {});
      }
    }

    /* ---- Minhas escalações: prévia pequenininha do campinho
       (Zed, 2026-12-21) — tocar abre grande no campo principal
       para ver/editar; cada uma compartilha e posta na Comunidade. */
    var savedLineups = [];
    function miniPitchHtml(l) {
      var dots = savedEntries(l).filter(function (e) { return !e.coach; })
        .map(function (e) {
          var inner = e.photoUrl
            ? '<img src="' + esc(e.photoUrl) + '" alt="" loading="lazy">'
            : esc(initials(e.name));
          return '<span class="esc-mini-dot" style="left:' + e.x + '%;top:' + e.y +
            '%" title="' + esc(e.name) + '">' + inner + '</span>';
        }).join('');
      return '<span class="esc-mini-pitch" aria-hidden="true">' + dots +
        '<span class="esc-mini-coach" title="Técnico: ' + esc(COACH.fullName) +
        '"><img src="' + esc(COACH.photoUrl) + '" alt=""></span></span>';
    }
    function lineupCard(l) {
      return '<article class="card esc-lineup" data-lineup-card="' + esc(l.id) + '">' +
        '<button type="button" class="esc-lineup-preview" data-action="esc-lineup-open" ' +
        'data-lineup-id="' + esc(l.id) + '" aria-label="Abrir ' +
        esc(l.title || 'Minha escalação') + '">' + miniPitchHtml(l) +
        '<span class="esc-lineup-meta"><strong>' + esc(l.title || 'Minha escalação') +
        '</strong><span class="muted small">' + esc(l.formation || '') +
        ' · Técnico: ' + esc(COACH.name) +
        (l.created_at ? ' · ' + fmtDate(l.created_at) : '') +
        '</span><span class="esc-lineup-open-hint">Toque para abrir e editar</span></span></button>' +
        '<div class="row esc-lineup-actions">' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="esc-lineup-share" ' +
        'data-lineup-id="' + esc(l.id) + '">Compartilhar</button>' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="esc-lineup-community" ' +
        'data-lineup-id="' + esc(l.id) + '">Comunidade FanHub</button>' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="esc-lineup-copy" ' +
        'data-lineup-id="' + esc(l.id) + '">Copiar</button>' +
        '<button type="button" class="btn btn-ghost btn-small" data-action="esc-lineup-delete" ' +
        'data-lineup-id="' + esc(l.id) + '">Apagar</button>' +
        '</div></article>';
    }
    function findSaved(id) {
      return savedLineups.filter(function (l) {
        return String(l.id) === String(id);
      })[0] || null;
    }
    function openSavedLineup(l) {
      if (!l) return;
      formation = FORMATIONS[l.formation] ? l.formation : '4-3-3';
      picks = {};
      bench = [];
      (Array.isArray(l.players) ? l.players : []).forEach(function (p) {
        if (p && p.slot && byId[String(p.player_id)]) {
          picks[p.slot] = String(p.player_id);
        }
      });
      lastPlacedSlot = null;
      saveDraft();
      updatePitch();
      var titleInput = el.querySelector('[data-form="esc-save"] input[name="title"]');
      if (titleInput) titleInput.value = l.title || '';
      showNotice('ok', 'Escalação "' + (l.title || 'Minha escalação') +
        '" aberta no campo — é só ajustar e salvar de novo.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
          savedLineups = list;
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
      '<button type="button" class="btn btn-ghost btn-small" data-action="esc-prefill">Pré-escalar</button>' +
      '<button type="button" class="btn btn-ghost btn-small" data-action="esc-clear">Limpar campo</button></div>' +
      '<div data-pitch>' + pitchHtml() + '</div>' +
      '<div data-bench>' + benchHtml() + '</div>' +
      '<div class="esc-share-card">' +
      '<div class="esc-share-head"><strong>Compartilhar como imagem</strong>' +
      '<span class="muted small" data-share-hint>Complete os 11 para gerar a imagem.</span></div>' +
      '<button type="button" class="btn btn-block esc-share-main" data-action="esc-share" data-share disabled>Compartilhar imagem</button>' +
      '<button type="button" class="btn btn-block esc-community-main" data-action="esc-community" data-community disabled>Compartilhar na Comunidade FanHub</button>' +
      '</div>' +
      '<button type="button" class="btn btn-ghost btn-block esc-elenco-link" data-action="esc-elenco">Ver elenco completo</button>' +
      '<form data-form="esc-save" class="esc-save-form">' +
      '<label class="mais-field"><span>Nome da escalação</span>' +
      '<input type="text" name="title" maxlength="80" placeholder="Ex.: Meu Tricolor ideal"></label>' +
      '<button type="submit" class="btn btn-block">Salvar</button>' +
      '</form>' +
      '<div data-my-lineups><div class="loading">Carregando suas escalações…</div></div>' +
      '<div data-sheet></div>';

    shareState();
    loadMyLineups();

    /* ---- Busca do sheet ---- */
    el.oninput = function (ev) {
      var t = ev.target;
      if (t && t.matches && t.matches('[data-sheet-search]')) {
        sheetSearch = t.value || '';
        refreshPickerList();
      }
    };

    /* ---- Interações (delegadas; atribuição, não addEventListener,
          para não acumular listeners a cada re-render da tela) ---- */
    el.onclick = function (ev) {
      var t = ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!t || !el.contains(t)) return;
      var action = t.getAttribute('data-action');

      if (action === 'esc-formation') {
        changeFormation(t.getAttribute('data-formation'));
        return;
      }

      if (action === 'esc-prefill') {
        prefill();
        return;
      }

      if (action === 'esc-clear') {
        if (pickedCount() === 0 && bench.length === 0) return;
        if (!window.confirm('Limpar o campo e tirar todos os jogadores?')) return;
        picks = {};
        bench = [];
        lastPlacedSlot = null;
        clearDraft();
        closeSheet();
        return;
      }

      if (action === 'esc-elenco') {
        App.goTo('elenco');
        return;
      }

      if (action === 'esc-share') {
        shareLineup();
        return;
      }

      if (action === 'esc-community') {
        postToCommunity(null);
        return;
      }

      if (action === 'esc-lineup-open') {
        openSavedLineup(findSaved(t.getAttribute('data-lineup-id')));
        return;
      }

      if (action === 'esc-lineup-share') {
        var sl = findSaved(t.getAttribute('data-lineup-id'));
        if (sl) shareSavedLineup(sl);
        return;
      }

      if (action === 'esc-lineup-community') {
        var cl = findSaved(t.getAttribute('data-lineup-id'));
        if (cl) postToCommunity(cl);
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
        lastPlacedSlot = null;
        saveDraft();
        closeSheet();
        return;
      }

      if (action === 'esc-player') {
        var pid = t.getAttribute('data-player-id');
        if (!selectedSlot || !pid) return;
        var otherSlot = playerPickedElsewhere(pid, selectedSlot);
        if (otherSlot) {
          /* Troca: o jogador do outro slot vem para o slot
             selecionado; quem estava aqui vai para o outro slot
             (ou o outro slot fica vazio, se aqui estava vazio). */
          var cur = picks[selectedSlot];
          picks[selectedSlot] = pid;
          if (cur) picks[otherSlot] = cur;
          else delete picks[otherSlot];
          lastPlacedSlot = selectedSlot;
          saveDraft();
          closeSheet();
          return;
        }
        picks[selectedSlot] = pid;
        removeFromBench(pid);
        lastPlacedSlot = selectedSlot;
        saveDraft();
        closeSheet();
        return;
      }

      if (action === 'esc-bench-place') {
        var bpid = t.getAttribute('data-player-id');
        var bp = byId[String(bpid)];
        if (!bp) return;
        var empty = buildSlots(formation).filter(function (s) {
          return s.group === bp.positionGroup && !picks[s.key];
        })[0];
        if (!empty) return;
        picks[empty.key] = String(bp.id);
        removeFromBench(bp.id);
        lastPlacedSlot = empty.key;
        saveDraft();
        updatePitch();
        return;
      }

      if (action === 'esc-bench-drop') {
        removeFromBench(t.getAttribute('data-player-id'));
        saveDraft();
        updatePitch();
        return;
      }

      if (action === 'esc-lineup-copy') {
        var id = t.getAttribute('data-lineup-id');
        var saved = findSaved(id);
        var text = saved ? savedText(saved) : '';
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
      picksArr.push({ slot: 'TECNICO', player_name: COACH.fullName,
        position: 'Técnico' });
      client.from('lineups').insert({
        user_id: user.id, title: title, formation: formation,
        players: picksArr, is_public: true
      }).then(function (res) {
        if (res.error) showNotice('error', 'Não foi possível salvar: ' + res.error.message);
        else {
          showNotice('ok', 'Escalação salva.');
          form.reset();
          picks = {};
          bench = [];
          lastPlacedSlot = null;
          clearDraft();
          updatePitch();
          loadMyLineups();
        }
      });
    };
  });
})();

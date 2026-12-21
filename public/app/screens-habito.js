/* São Paulo Prime — Pacote do Hábito (2026-12-12)
   Bolão sem dinheiro, escalação que pontua, quiz diário + Memória
   Tricolor, check-in com medalhas, avaliação pós-jogo e card de gol.
   Dados: localStorage de imediato; sincroniza com Supabase quando as
   tabelas da migration existirem (estados honestos na UI). */
(function () {
  'use strict';
  var KEY = 'spp-habito-v1';
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function seedRand(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  }
  function fmtDate(iso) {
    try {
      return new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
    } catch (e) { return iso; }
  }
  function matchKey(m) { return m ? (m.homeTeam + ' x ' + m.awayTeam + ' ' + String(m.startsAt).slice(0, 10)) : ''; }

  var quizData = null;
  function loadQuiz() {
    if (quizData) return Promise.resolve(quizData);
    return fetch('data/quiz.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('quiz ' + r.status);
      return r.json();
    }).then(function (j) { quizData = j; return j; });
  }

  /* ---------- sincronização Supabase (best-effort) ---------- */
  var syncState = 'local'; // local | synced
  function sb() {
    try { return window.App && App.data && App.data.supa ? App.data.supa() : null; } catch (e) { return null; }
  }
  function trySync(table, row, conflict) {
    var client = sb(); var user = window.App && App.data.getUser && App.data.getUser();
    if (!client || !user) return Promise.resolve(false);
    row.user_id = user.id;
    return client.from(table).upsert(row, conflict ? { onConflict: conflict } : undefined)
      .then(function (r) { if (!r.error) { syncState = 'synced'; } return !r.error; })
      .catch(function () { return false; });
  }

  /* ---------- card compartilhável (canvas próprio) ---------- */
  function shareCard(title, lines, filename, text) {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    var x = c.getContext('2d');
    x.fillStyle = '#0a0a0c'; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = '#d5001c'; x.fillRect(0, 0, 1080, 18);
    x.fillStyle = '#ffffff'; x.fillRect(0, 18, 1080, 10);
    x.fillStyle = '#111111'; x.fillRect(0, 28, 1080, 10);
    x.textAlign = 'center';
    x.fillStyle = '#ffffff'; x.font = '800 54px Archivo, sans-serif';
    x.fillText('FanHub - São Paulo FC', 540, 150);
    x.fillStyle = '#ff6b61'; x.font = '700 34px Archivo, sans-serif';
    x.fillText(title.toUpperCase(), 540, 215);
    x.fillStyle = '#ffffff';
    var y = 380;
    lines.forEach(function (ln) {
      x.font = (ln.big ? '800 92px' : '600 44px') + ' Archivo, sans-serif';
      x.fillStyle = ln.red ? '#ff6b61' : '#ffffff';
      x.fillText(ln.t, 540, y); y += ln.big ? 130 : 72;
    });
    x.fillStyle = '#a8a8b3'; x.font = '600 36px Archivo, sans-serif';
    x.fillText('fanhubsaopaulo.pages.dev', 540, 1240);
    x.font = '500 28px Archivo, sans-serif';
    x.fillText('App de torcedores, não oficial', 540, 1295);
    return new Promise(function (resolve) {
      c.toBlob(function (blob) {
        var file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: title, text: text }).then(resolve, resolve);
        } else {
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = filename; a.click();
          resolve();
        }
      }, 'image/png');
    });
  }

  /* ---------- render principal ---------- */
  function render(el) {
    el.innerHTML = '<div class="loading">Carregando o Hábito…</div>';
    return App.data.loadSeed().then(function (seed) {
      var st = load();
      var next = seed.home && seed.home.nextMatch;
      var last = seed.home && seed.home.lastResult;
      var players = (seed.players || []).filter(function (p) { return p.positionGroup !== 'GOL'; });
      var allPlayers = seed.players || [];
      var now = Date.now();
      var kickoff = next ? new Date(next.startsAt).getTime() : 0;
      var locked = next && now >= kickoff;
      var mk = matchKey(next);
      var pred = (st.bolao && st.bolao[mk]) || {};
      var leagues = st.leagues || [];
      var quizToday = (st.quiz && st.quiz[todayKey()]) || null;
      var streak = st.streak || 0;
      var checkin = (st.checkins && st.checkins[mk]) || null;
      var medals = st.medals || [];
      var ratings = (st.ratings && st.ratings[matchKey(last)]) || {};
      var official = seed.officialLineup || (next && next.officialLineup) || null;

      function playerOptions(sel) {
        return '<option value="">Escolher jogador…</option>' + players.map(function (p) {
          return '<option value="' + esc(p.name) + '"' + (sel === p.name ? ' selected' : '') + '>' + esc(p.name) + '</option>';
        }).join('');
      }

      var html = '';
      html += '<div class="hab-wrap">';
      html += '<header class="hab-head"><h2>Hábito Tricolor</h2>' +
        '<p>Palpite, escale, responda e coleccione — todo dia um motivo para voltar.</p>' +
        '<span class="hab-sync" data-hab-sync>Seus dados ficam neste aparelho por enquanto; o ranking entre torcedores liga quando a sincronização for ativada.</span></header>';

      /* ---- Bolão ---- */
      html += '<section class="hab-card" id="hab-bolao"><h3>🎯 Bolão FanHub</h3>';
      if (next) {
        html += '<p class="hab-match"><b class="fh-match">' + App.crests.matchHtml(next.homeTeam, next.awayTeam, 'x') + '</b><br>' +
          esc(next.competition || '') + ' · ' + esc(fmtDate(next.startsAt)) + (next.venue ? ' · ' + esc(next.venue) : '') + '</p>';
        if (locked) {
          html += '<p class="hab-note">Palpites travados — a bola já rolou. Boa sorte!</p>';
        }
        html += '<div class="hab-score">' +
          '<label><span class="fh-team">' + App.crests.html(next.homeTeam, 'fh-crest fh-crest--sm') + esc(next.homeTeam) + '</span><input type="number" min="0" max="15" inputmode="numeric" data-hab-home value="' + (pred.home != null ? pred.home : '') + '"' + (locked ? ' disabled' : '') + '></label>' +
          '<span class="hab-x">×</span>' +
          '<label><span class="fh-team">' + App.crests.html(next.awayTeam, 'fh-crest fh-crest--sm') + esc(next.awayTeam) + '</span><input type="number" min="0" max="15" inputmode="numeric" data-hab-away value="' + (pred.away != null ? pred.away : '') + '"' + (locked ? ' disabled' : '') + '></label></div>';
        html += '<label class="hab-field">Primeiro gol do São Paulo<select data-hab-scorer' + (locked ? ' disabled' : '') + '>' + playerOptions(pred.scorer) + '</select></label>';
        html += '<label class="hab-field">Craque do jogo<select data-hab-craque' + (locked ? ' disabled' : '') + '>' + playerOptions(pred.craque) + '</select></label>';
        html += '<div class="hab-actions">' +
          (locked ? '' : '<button class="hab-btn primary" data-hab-save-bolao>Salvar palpite</button>') +
          '<button class="hab-btn" data-hab-share-bolao>Compartilhar palpite</button></div>';
        html += '<p class="hab-note">Jogo social entre torcedores, sem dinheiro e sem prêmio. Pontos: placar exato 10 · vencedor/empate 5 · primeiro gol 5 · craque 5.</p>';
      } else {
        html += '<p class="hab-note">Sem próximo jogo no calendário agora. Quando o Tricolor voltar a campo, o bolão abre aqui.</p>';
      }
      html += '<div class="hab-leagues"><h4>Ligas privadas</h4>';
      if (leagues.length) {
        html += leagues.map(function (l) {
          return '<div class="hab-league"><b>' + esc(l.name) + '</b><span>código <code>' + esc(l.code) + '</code></span></div>';
        }).join('');
      } else {
        html += '<p class="hab-note">Crie uma liga para a família, a firma ou o grupo do WhatsApp e compartilhe o código.</p>';
      }
      html += '<div class="hab-inline"><input type="text" placeholder="Nome da liga" data-hab-league-name maxlength="40">' +
        '<button class="hab-btn" data-hab-create-league>Criar</button></div>';
      html += '<div class="hab-inline"><input type="text" placeholder="Código de convite" data-hab-league-code maxlength="12" style="text-transform:uppercase">' +
        '<button class="hab-btn" data-hab-join-league>Entrar</button></div>';
      html += '<p class="hab-note">Ranking da liga e geral mensal aparecem aqui quando a sincronização entre torcedores for ativada — por enquanto, seus palpites e pontos ficam salvos neste aparelho.</p></div>';
      html += '</section>';

      /* ---- Escalação que pontua ---- */
      html += '<section class="hab-card" id="hab-escalacao"><h3>🧠 Escalação que pontua</h3><div data-hab-lineup></div></section>';

      /* ---- Quiz + Memória ---- */
      html += '<section class="hab-card" id="hab-quiz"><h3>❓ Quiz do dia</h3>' +
        '<p class="hab-note">5 perguntas sobre o Tricolor. Sequência atual: <b>' + streak + ' dia' + (streak === 1 ? '' : 's') + '</b>.</p>' +
        '<div data-hab-quiz>' + (quizToday
          ? '<p class="hab-big">Você fez <b>' + quizToday.score + '/5</b> hoje.</p><div class="hab-actions"><button class="hab-btn" data-hab-share-quiz>Compartilhar resultado</button></div>'
          : '<button class="hab-btn primary" data-hab-start-quiz>Começar o quiz de hoje</button>') +
        '</div><div data-hab-memoria></div></section>';

      /* ---- Check-in ---- */
      html += '<section class="hab-card" id="hab-checkin"><h3>🏅 Check-in do jogo</h3>';
      if (next) {
        html += '<p class="hab-note fh-match">Onde você vai viver ' + App.crests.matchHtml(next.homeTeam, next.awayTeam, 'x') + '?</p>' +
          '<div class="hab-places">' + [['morumbi', '🏟️ Morumbi'], ['casa', '🛋️ Sofá de casa'], ['bar', '🍻 Bar'], ['outro', '📍 Outro lugar']].map(function (p) {
            return '<button class="hab-place' + (checkin === p[0] ? ' active' : '') + '" data-hab-place="' + p[0] + '">' + p[1] + '</button>';
          }).join('') + '</div>';
      } else {
        html += '<p class="hab-note">O check-in abre quando houver próximo jogo no calendário.</p>';
      }
      if (medals.length) {
        html += '<h4>Suas medalhas da temporada (' + medals.length + ')</h4><div class="hab-medals">' +
          medals.slice().reverse().map(function (m) {
            return '<div class="hab-medal"><span>🏅</span><b>' + esc(m.match) + '</b><small>' + esc(m.placeLabel) + ' · ' + esc(m.date) + '</small></div>';
          }).join('') + '</div>';
      }
      html += '<p class="hab-note">Cada check-in fica registrado no seu histórico e vira medalha no seu perfil.</p><div class="hab-actions"><a class="hab-btn" href="#/perfil">Ver meu perfil e medalhas</a></div></section>';

      /* ---- Avaliação pós-jogo ---- */
      html += '<section class="hab-card" id="hab-notas"><h3>⭐ Notas da torcida</h3>';
      if (last) {
        html += '<p class="hab-match"><b class="fh-match">' + App.crests.teamHtml(last.homeTeam) + ' ' + last.homeScore + ' × ' + last.awayScore + ' ' + App.crests.teamHtml(last.awayTeam) + '</b><br>' +
          esc(last.competition || '') + ' · ' + esc(fmtDate(last.startsAt)) + '</p>' +
          '<p class="hab-note">Nota de 0 a 10 por jogador, em 30 segundos. É a nota da torcida — não é estatística oficial.</p>' +
          '<div class="hab-ratings">' + allPlayers.slice(0, 18).map(function (p) {
            var v = ratings[p.name];
            return '<div class="hab-rating"><span class="hab-rname">' + (p.photoUrl ? '<img src="' + esc(p.photoUrl) + '" alt="" loading="lazy">' : '') + esc(p.name) + '</span>' +
              '<input type="range" min="0" max="10" step="0.5" value="' + (v != null ? v : 7) + '" data-hab-rate="' + esc(p.name) + '">' +
              '<b data-hab-rate-val="' + esc(p.name) + '">' + (v != null ? Number(v).toFixed(1) : '—') + '</b></div>';
          }).join('') + '</div>' +
          '<div class="hab-actions"><button class="hab-btn primary" data-hab-save-ratings>Salvar notas</button>' +
          '<button class="hab-btn" data-hab-share-ratings>Compartilhar meu Time da Torcida</button></div>' +
          '<p class="hab-note">A média de toda a torcida aparece quando a sincronização for ativada.</p>';
      } else {
        html += '<p class="hab-note">As notas abrem depois do próximo jogo do Tricolor.</p>';
      }
      html += '</section>';

      /* ---- Card de gol ---- */
      html += '<section class="hab-card" id="hab-gol"><h3>⚽ Card de gol</h3>' +
        '<p class="hab-note">Quando o São Paulo marcar, gere o card do gol para zoar no WhatsApp e no Instagram. O aviso segue o ritmo do nosso placar ao vivo — pode levar um ou dois minutos depois do gol.</p>' +
        '<div data-hab-goal><p class="hab-note">Nenhum gol ao vivo agora.</p></div></section>';

      html += '</div>';
      el.innerHTML = html;

      /* ---- escalação pontuada ---- */
      var luBox = el.querySelector('[data-hab-lineup]');
      var draft = null;
      try { draft = JSON.parse(localStorage.getItem('spfc-xi') || 'null'); } catch (e) {}
      var myIds = draft && draft.picks ? Object.values(draft.picks).map(String) : [];
      var byId = {};
      allPlayers.forEach(function (p) { byId[String(p.id)] = p; });
      if (myIds.length < 11) {
        luBox.innerHTML = '<p class="hab-note">Monte seu time na aba <a href="#/escalacao">Escalação</a> (' + myIds.length + '/11). Depois do jogo, comparamos com a escalação oficial e você pontua por cada acerto.</p>';
      } else if (!official || !official.length) {
        luBox.innerHTML = '<p class="hab-note">Seu time está pronto (11/11). <b>Aguardando a escalação oficial</b> do próximo jogo para pontuar seus acertos.</p>' +
          '<div class="hab-actions"><a class="hab-btn" href="#/escalacao">Ver meu time</a></div>';
      } else {
        var offNames = official.map(function (n) { return String(n).toLowerCase(); });
        var hits = myIds.filter(function (id) { return byId[id] && offNames.indexOf(byId[id].name.toLowerCase()) !== -1; }).length;
        luBox.innerHTML = '<p class="hab-big">Você acertou <b>' + hits + '/11</b> da escalação oficial.</p>' +
          '<div class="hab-actions"><button class="hab-btn" data-hab-share-lineup>Compartilhar acertos</button></div>';
        var b = luBox.querySelector('[data-hab-share-lineup]');
        if (b) b.addEventListener('click', function () {
          shareCard('Escalação que pontua', [
            { t: 'Acertei', red: true }, { t: hits + '/11', big: true },
            { t: 'da escalação oficial do Tricolor' }
          ], 'fanhub-escalacao.png', 'Acertei ' + hits + '/11 da escalação oficial no FanHub - São Paulo FC!' );
        });
      }

      /* ---- memória tricolor ---- */
      loadQuiz().then(function (q) {
        var box = el.querySelector('[data-hab-memoria]');
        if (!box) return;
        var d = new Date();
        var todays = (q.efemerides || []).filter(function (e) { return e.month === d.getMonth() + 1 && e.day === d.getDate(); });
        var pick = todays.length ? todays[0] : null;
        if (!pick && q.efemerides && q.efemerides.length) {
          var rnd = seedRand('memoria-' + todayKey());
          pick = q.efemerides[Math.floor(rnd() * q.efemerides.length)];
        }
        if (pick) {
          box.innerHTML = '<div class="hab-memoria"><h4>📜 Memória Tricolor' + (todays.length ? ' — neste dia' : '') + '</h4>' +
            '<p><b>' + esc(pick.day) + '/' + esc(pick.month) + '/' + esc(pick.year) + ' — ' + esc(pick.title) + '</b></p>' +
            '<p>' + esc(pick.text) + '</p></div>';
        }
      }).catch(function () {});

      /* ---- card de gol ao vivo ---- */
      (function goalCard() {
        var box = el.querySelector('[data-hab-goal]');
        var client = sb();
        if (!client || !box) return;
        client.from('live_match').select('*').order('updated_at', { ascending: false }).limit(1)
          .then(function (r) {
            if (r.error || !r.data || !r.data.length) return;
            var m = r.data[0];
            var live = ['1H', '2H', 'HT', 'ET', 'P'].indexOf(m.status_short) !== -1;
            if (!live) return;
            var spfcScore = m.home_team && /são paulo|sao paulo/i.test(m.home_team) ? m.home_score : m.away_score;
            box.innerHTML = '<p class="hab-big">' + esc(m.home_team) + ' ' + m.home_score + ' × ' + m.away_score + ' ' + esc(m.away_team) + '</p>' +
              (spfcScore > 0
                ? '<div class="hab-actions"><button class="hab-btn primary" data-hab-goal-card>Gerar card do gol</button></div>'
                : '<p class="hab-note">Jogo rolando — o card libera no gol do Tricolor.</p>');
            var btn = box.querySelector('[data-hab-goal-card]');
            if (btn) btn.addEventListener('click', function () {
              shareCard('Gol do São Paulo!', [
                { t: 'GOOOL!', big: true, red: true },
                { t: m.home_team + ' ' + m.home_score + ' × ' + m.away_score + ' ' + m.away_team }
              ], 'gol-prime.png', 'GOOOL do São Paulo! ' + m.home_team + ' ' + m.home_score + 'x' + m.away_score + ' ' + m.away_team);
            });
          }).catch(function () {});
      })();

      /* ---- ações ---- */
      function toast(msg) { if (window.App && App.announce) App.announce(msg); alert(msg); }
      var saveBolao = el.querySelector('[data-hab-save-bolao]');
      if (saveBolao) saveBolao.addEventListener('click', function () {
        var home = el.querySelector('[data-hab-home]').value;
        var away = el.querySelector('[data-hab-away]').value;
        if (home === '' || away === '') { toast('Preencha o placar do seu palpite.'); return; }
        var s = load(); s.bolao = s.bolao || {};
        s.bolao[mk] = {
          home: Number(home), away: Number(away),
          scorer: el.querySelector('[data-hab-scorer]').value,
          craque: el.querySelector('[data-hab-craque]').value,
          at: new Date().toISOString()
        };
        save(s);
        trySync('bolao_predictions', {
          match_key: mk, home_score: Number(home), away_score: Number(away),
          first_scorer: s.bolao[mk].scorer || null, craque: s.bolao[mk].craque || null
        }, 'user_id,match_key');
        toast('Palpite salvo! Boa sorte, tricolor.');
      });
      var shareBolao = el.querySelector('[data-hab-share-bolao]');
      if (shareBolao) shareBolao.addEventListener('click', function () {
        var s = load(); var p = (s.bolao && s.bolao[mk]) || {};
        if (p.home == null) { toast('Salve seu palpite antes de compartilhar.'); return; }
        shareCard('Bolão FanHub', [
          { t: next.homeTeam + ' x ' + next.awayTeam },
          { t: p.home + ' × ' + p.away, big: true, red: true },
          p.scorer ? { t: 'Primeiro gol: ' + p.scorer } : { t: 'Meu palpite no Bolão FanHub' }
        ], 'fanhub-bolao.png', 'Meu palpite: ' + next.homeTeam + ' ' + p.home + 'x' + p.away + ' ' + next.awayTeam + ' no Bolão FanHub!');
      });
      var createLeague = el.querySelector('[data-hab-create-league]');
      if (createLeague) createLeague.addEventListener('click', function () {
        var name = el.querySelector('[data-hab-league-name]').value.trim();
        if (!name) { toast('Dê um nome para a liga.'); return; }
        var code = Math.random().toString(36).slice(2, 8).toUpperCase();
        var s = load(); s.leagues = s.leagues || [];
        s.leagues.push({ name: name, code: code, mine: true });
        save(s); render(el);
        toast('Liga "' + name + '" criada! Código de convite: ' + code);
      });
      var joinLeague = el.querySelector('[data-hab-join-league]');
      if (joinLeague) joinLeague.addEventListener('click', function () {
        var code = el.querySelector('[data-hab-league-code]').value.trim().toUpperCase();
        if (code.length < 4) { toast('Digite o código de convite da liga.'); return; }
        var s = load(); s.leagues = s.leagues || [];
        if (!s.leagues.some(function (l) { return l.code === code; })) {
          s.leagues.push({ name: 'Liga ' + code, code: code });
          save(s);
        }
        render(el);
        toast('Você entrou na liga ' + code + '!');
      });

      el.querySelectorAll('[data-hab-place]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var place = btn.getAttribute('data-hab-place');
          var labels = { morumbi: 'Morumbi', casa: 'Sofá de casa', bar: 'Bar', outro: 'Outro lugar' };
          var s = load(); s.checkins = s.checkins || {}; s.medals = s.medals || [];
          var first = !s.checkins[mk];
          s.checkins[mk] = place;
          if (first) {
            s.medals.push({ match: next.homeTeam + ' x ' + next.awayTeam, placeLabel: labels[place], date: todayKey() });
          } else {
            s.medals = s.medals.map(function (m) {
              if (m.match === next.homeTeam + ' x ' + next.awayTeam) m.placeLabel = labels[place];
              return m;
            });
          }
          save(s);
          trySync('checkins', { match_key: mk, place: place }, 'user_id,match_key');
          render(el);
          toast(first ? 'Check-in feito! Medalha da partida garantida 🏅' : 'Check-in atualizado!');
        });
      });

      el.querySelectorAll('[data-hab-rate]').forEach(function (input) {
        input.addEventListener('input', function () {
          var val = el.querySelector('[data-hab-rate-val="' + CSS.escape(input.getAttribute('data-hab-rate')) + '"]');
          if (val) val.textContent = Number(input.value).toFixed(1);
        });
      });
      var saveRatings = el.querySelector('[data-hab-save-ratings]');
      if (saveRatings) saveRatings.addEventListener('click', function () {
        var s = load(); s.ratings = s.ratings || {};
        var mine = {};
        el.querySelectorAll('[data-hab-rate]').forEach(function (input) {
          var name = input.getAttribute('data-hab-rate');
          var valEl = el.querySelector('[data-hab-rate-val="' + CSS.escape(name) + '"]');
          if (valEl && valEl.textContent !== '—') mine[name] = Number(input.value);
        });
        if (!Object.keys(mine).length) { toast('Mexa nos controles para dar suas notas.'); return; }
        s.ratings[matchKey(last)] = mine; save(s);
        Object.keys(mine).forEach(function (name) {
          trySync('player_ratings', { match_key: matchKey(last), player_name: name, rating: mine[name] }, 'user_id,match_key,player_name');
        });
        toast('Notas salvas! Obrigado por avaliar o Tricolor.');
      });
      var shareRatings = el.querySelector('[data-hab-share-ratings]');
      if (shareRatings) shareRatings.addEventListener('click', function () {
        var s = load(); var mine = (s.ratings && s.ratings[matchKey(last)]) || {};
        var top = Object.keys(mine).sort(function (a, b) { return mine[b] - mine[a]; }).slice(0, 3);
        if (!top.length) { toast('Salve suas notas antes de compartilhar.'); return; }
        shareCard('Time da Torcida', [{ t: last.homeTeam + ' ' + last.homeScore + ' × ' + last.awayScore + ' ' + last.awayTeam }]
          .concat(top.map(function (n) { return { t: n + ' — ' + Number(mine[n]).toFixed(1) }; })),
          'fanhub-notas.png', 'Minhas notas da torcida no FanHub - São Paulo FC!');
      });

      var startQuiz = el.querySelector('[data-hab-start-quiz]');
      if (startQuiz) startQuiz.addEventListener('click', function () { runQuiz(el); });
      var shareQuiz = el.querySelector('[data-hab-share-quiz]');
      if (shareQuiz) shareQuiz.addEventListener('click', function () { shareQuizResult(); });
    });
  }

  function shareQuizResult() {
    var s = load(); var q = s.quiz && s.quiz[todayKey()];
    if (!q) return;
    shareCard('Quiz do dia', [
      { t: 'Fiz', red: true }, { t: q.score + '/5', big: true },
      { t: 'no Quiz Tricolor de hoje' },
      { t: 'Sequência: ' + (s.streak || 0) + ' dias' }
    ], 'fanhub-quiz.png', 'Fiz ' + q.score + '/5 no Quiz Tricolor do FanHub - São Paulo FC! Consegue mais?');
  }

  function runQuiz(el) {
    var box = el.querySelector('[data-hab-quiz]');
    box.innerHTML = '<div class="loading">Preparando perguntas…</div>';
    loadQuiz().then(function (data) {
      var rnd = seedRand('quiz-' + todayKey());
      var pool = data.questions.slice();
      for (var i = pool.length - 1; i > 0; i--) {
        var j = Math.floor(rnd() * (i + 1)); var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
      }
      var qs = pool.slice(0, 5);
      var idx = 0, score = 0, answers = [];
      function step() {
        if (idx >= qs.length) {
          var s = load(); s.quiz = s.quiz || {};
          var yesterday = todayKey(new Date(Date.now() - 86400000));
          s.streak = (s.quiz[yesterday] ? (s.streak || 0) + 1 : 1);
          s.quiz[todayKey()] = { score: score, answers: answers };
          save(s);
          trySync('quiz_results', { quiz_date: todayKey(), score: score, answers: answers }, 'user_id,quiz_date');
          box.innerHTML = '<p class="hab-big">Você fez <b>' + score + '/5</b> hoje. Sequência: ' + s.streak + ' dia(s).</p>' +
            '<div class="hab-actions"><button class="hab-btn" data-hab-share-quiz2>Compartilhar resultado</button></div>';
          box.querySelector('[data-hab-share-quiz2]').addEventListener('click', shareQuizResult);
          return;
        }
        var q = qs[idx];
        box.innerHTML = '<p class="hab-note">Pergunta ' + (idx + 1) + ' de 5 · ' + esc(q.category || '') + '</p>' +
          '<p class="hab-question">' + esc(q.question) + '</p>' +
          '<div class="hab-options">' + q.options.map(function (o, i) {
            return '<button class="hab-option" data-i="' + i + '">' + esc(o) + '</button>';
          }).join('') + '</div><div data-hab-feedback></div>';
        box.querySelectorAll('.hab-option').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var i = Number(btn.getAttribute('data-i'));
            var right = i === q.answer;
            if (right) score++;
            answers.push(i);
            box.querySelectorAll('.hab-option').forEach(function (b, bi) {
              b.disabled = true;
              if (bi === q.answer) b.classList.add('right');
              else if (bi === i) b.classList.add('wrong');
            });
            var fb = box.querySelector('[data-hab-feedback]');
            fb.innerHTML = '<p class="hab-feedback">' + (right ? '✅ Acertou!' : '❌ Não foi dessa vez.') +
              (q.explanation ? ' ' + esc(q.explanation) : '') + '</p>' +
              '<button class="hab-btn primary" data-hab-next>' + (idx === qs.length - 1 ? 'Ver resultado' : 'Próxima') + '</button>';
            fb.querySelector('[data-hab-next]').addEventListener('click', function () { idx++; step(); });
          });
        });
      }
      step();
    }).catch(function () {
      box.innerHTML = '<p class="hab-note">O quiz não carregou agora. Tente de novo em instantes.</p>';
    });
  }

  if (window.App && App.registerScreen) App.registerScreen('habito', render);
})();

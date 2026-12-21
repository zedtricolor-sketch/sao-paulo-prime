/* FanHub — Página de perfil do torcedor (2026-12-14)
   Própria (#/perfil): medalhas, check-ins, progresso, ranking de
   palpites semanal/mensal + histórico, notificações.
   Pública (#/perfil/<id>): só o público (nome, foto, atividade no
   fórum; medalhas/check-ins contados quando a view pública existir).
   Dados: localStorage (spp-habito-v1, mesmo do Ritual da Comunidade) +
   Supabase habit (checkins, bolao_predictions, quiz_results). */
(function () {
  'use strict';
  var KEY = 'spp-habito-v1', PREF = 'fanhub-notif-prefs-v1';
  var PLACES = { morumbi: '🏟️ Morumbi', casa: '🛋️ Sofá de casa', bar: '🍻 Bar', outro: '📍 Outro lugar' };
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sb() { try { return App.data.supa(); } catch (e) { return null; } }
  function me() { return App.data.getUser && App.data.getUser(); }
  function initials(n) { return (n || 'T').trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }
  function medalTiers(counts) {
    var t = [];
    function add(icon, name, got, hint) { t.push({ icon: icon, name: name, got: got, hint: hint }); }
    add('🏟️', 'Presença no Morumbi', counts.morumbi >= 1, counts.morumbi + ' check-in(s) no estádio');
    add('🔥', 'Torcida fiel · 5 jogos', counts.total >= 5, counts.total + '/5 jogos com check-in');
    add('⭐', 'Torcida de ouro · 10 jogos', counts.total >= 10, counts.total + '/10 jogos com check-in');
    add('🛋️', 'Sofá tricolor', counts.casa >= 3, counts.casa + '/3 check-ins de sofá');
    add('🍻', 'Resenha tricolor', counts.bar >= 3, counts.bar + '/3 check-ins em bar');
    add('🎯', 'Palpiteiro', counts.preds >= 5, counts.preds + '/5 palpites no bolão');
    add('🧠', 'Quiz em dia', counts.quizDays >= 7, counts.quizDays + '/7 dias de quiz');
    return t;
  }
  function countsFrom(st, remote) {
    var c = { total: 0, morumbi: 0, casa: 0, bar: 0, outro: 0, preds: 0, quizDays: 0 };
    var seen = {};
    Object.keys(st.checkins || {}).forEach(function (k) { seen[k] = st.checkins[k]; });
    (remote.checkins || []).forEach(function (r) { seen[r.match_key] = r.place; });
    Object.keys(seen).forEach(function (k) { c.total++; if (c[seen[k]] != null) c[seen[k]]++; });
    c.preds = Math.max(Object.keys(st.bolao || {}).length, (remote.preds || []).filter(function (p) { return me() && p.user_id === me().id; }).length);
    c.quizDays = Math.max(Object.keys(st.quiz || {}).length, (remote.quiz || []).length);
    c.history = Object.keys(seen).sort().reverse().map(function (k) { return { match: k.replace(/ \d{4}-\d{2}-\d{2}$/, ''), date: (k.match(/\d{4}-\d{2}-\d{2}$/) || [''])[0], place: seen[k] }; });
    return c;
  }
  function rankBlock(preds) {
    var mine = me() ? me().id : null;
    var scored = (preds || []).filter(function (p) { return p.points != null; });
    function period(days) {
      var cut = Date.now() - days * 864e5, tot = {};
      scored.forEach(function (p) {
        var d = (p.match_key.match(/\d{4}-\d{2}-\d{2}$/) || [])[0];
        if (d && new Date(d + 'T12:00:00').getTime() >= cut) tot[p.user_id] = (tot[p.user_id] || 0) + p.points;
      });
      var arr = Object.keys(tot).map(function (u) { return { u: u, pts: tot[u] }; }).sort(function (a, b) { return b.pts - a.pts; });
      var i = arr.findIndex(function (r) { return r.u === mine; });
      return i < 0 ? null : { pos: i + 1, of: arr.length, pts: arr[i].pts };
    }
    var months = {};
    scored.filter(function (p) { return p.user_id === mine; }).forEach(function (p) {
      var m = (p.match_key.match(/(\d{4}-\d{2})-\d{2}$/) || [])[1]; if (m) months[m] = (months[m] || 0) + p.points;
    });
    return { week: period(7), month: period(30), months: months, scored: scored.length };
  }
  function prefs() { try { return JSON.parse(localStorage.getItem(PREF)) || { jogos: true, gols: true, noticias: false }; } catch (e) { return { jogos: true, gols: true, noticias: false }; } }

  function renderOwn(el) {
    var st = load(), user = me();
    var name = (App.data.getDisplayName && App.data.getDisplayName()) || 'Torcedor tricolor';
    var avatar = App.data.getAvatarUrl && App.data.getAvatarUrl();
    el.innerHTML = '<div class="pf-wrap"><p class="loading">Carregando seu perfil…</p></div>';
    var remote = { checkins: [], preds: [], quiz: [] };
    var client = sb();
    var jobs = [];
    if (client && user) {
      jobs.push(client.from('checkins').select('match_key,place,created_at').eq('user_id', user.id).then(function (r) { if (!r.error) remote.checkins = r.data || []; }, function () {}));
      jobs.push(client.from('bolao_predictions').select('user_id,match_key,points').then(function (r) { if (!r.error) remote.preds = r.data || []; }, function () {}));
      jobs.push(client.from('quiz_results').select('quiz_date,score').eq('user_id', user.id).then(function (r) { if (!r.error) remote.quiz = r.data || []; }, function () {}));
    }
    Promise.all(jobs).then(function () {
      var c = countsFrom(st, remote), tiers = medalTiers(c), rk = rankBlock(remote.preds), pf = prefs();
      var got = tiers.filter(function (t) { return t.got; }).length;
      function rankLine(label, r) { return '<div class="pf-stat"><b>' + (r ? r.pos + 'º' : '—') + '</b><span>' + label + (r ? ' · ' + r.pts + ' pts entre ' + r.of : ' · aguardando apuração') + '</span></div>'; }
      var monthRows = Object.keys(rk.months).sort().reverse().map(function (m) {
        return '<li><span>' + esc(m.split('-').reverse().join('/')) + '</span><b>' + rk.months[m] + ' pts</b></li>';
      }).join('');
      el.innerHTML = '<div class="pf-wrap">' +
        '<header class="pf-head">' + (avatar ? '<img class="pf-avatar" src="' + esc(avatar) + '" alt="">' : '<span class="pf-avatar pf-initials">' + esc(initials(name)) + '</span>') +
        '<div><h2>' + esc(name) + '</h2><p>Sua página de torcedor · medalhas, check-ins e progresso</p></div></header>' +
        '<section class="pf-card"><h3>🏅 Medalhas (' + got + '/' + tiers.length + ')</h3><div class="pf-medals">' +
        tiers.map(function (t) { return '<div class="pf-medal' + (t.got ? ' got' : '') + '"><span>' + t.icon + '</span><b>' + esc(t.name) + '</b><small>' + esc(t.hint) + '</small></div>'; }).join('') + '</div></section>' +
        '<section class="pf-card"><h3>📍 Check-ins · ' + c.total + ' jogo(s)</h3>' +
        '<div class="pf-stats"><div class="pf-stat"><b>' + c.morumbi + '</b><span>🏟️ Morumbi</span></div><div class="pf-stat"><b>' + c.casa + '</b><span>🛋️ Sofá</span></div><div class="pf-stat"><b>' + c.bar + '</b><span>🍻 Bar</span></div><div class="pf-stat"><b>' + (st.streak || 0) + '</b><span>🔥 dias de quiz seguidos</span></div></div>' +
        (c.history.length ? '<ul class="pf-history">' + c.history.slice(0, 20).map(function (h) { return '<li><span>' + esc(h.match) + '<small>' + esc(h.date.split('-').reverse().join('/')) + '</small></span><b>' + esc(PLACES[h.place] || h.place) + '</b></li>'; }).join('') + '</ul>'
          : '<p class="pf-note">Nenhum check-in ainda. No próximo jogo, marque onde você vai viver a partida — estádio, sofá ou bar — e comece sua coleção.</p>') +
        '<a class="pf-btn" href="#/comunidade">Fazer check-in do próximo jogo</a></section>' +
        '<section class="pf-card"><h3>🎯 Palpites · sua posição</h3><div class="pf-stats">' + rankLine('Ranking semanal', rk.week) + rankLine('Ranking mensal', rk.month) + '</div>' +
        (monthRows ? '<h4>Pontos por mês</h4><ul class="pf-history">' + monthRows + '</ul>' : '<p class="pf-note">As posições aparecem quando os palpites forem apurados depois dos jogos. Continue palpitando no Bolão FanHub.</p>') +
        '<a class="pf-btn" href="#/comunidade">Ir para o bolão</a></section>' +
        '<section class="pf-card"><h3>🔔 Notificações</h3>' +
        [['jogos', '⚽ Jogos', 'Aviso antes de cada jogo do Tricolor'], ['gols', '🥅 Gols', 'Comemoração quando o São Paulo balançar a rede'], ['noticias', '📰 Notícias quentes', 'Só o que realmente importa, sem spam']].map(function (o) {
          return '<label class="pf-toggle"><span><b>' + o[1] + '</b><small>' + o[2] + '</small></span><input type="checkbox" data-pf-notif="' + o[0] + '"' + (pf[o[0]] ? ' checked' : '') + '></label>';
        }).join('') +
        '<p class="pf-note">Sua preferência fica salva na conta. O envio das notificações liga na ativação final do serviço — até lá, nada de promessa vazia: a gente avisa aqui quando estiver valendo.</p></section>' +
        '</div>';
      el.querySelectorAll('[data-pf-notif]').forEach(function (input) {
        input.addEventListener('change', function () {
          var p = prefs(); p[input.getAttribute('data-pf-notif')] = input.checked;
          try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (e) {}
          var cl = sb(), u = me();
          if (cl && u) cl.from('push_subscriptions').update({ notify_match_start: !!p.jogos, notify_goals: !!p.gols, notify_news: !!p.noticias }).eq('user_id', u.id).then(function () {}, function () {});
        });
      });
    });
  }

  function renderPublic(el, uid) {
    el.innerHTML = '<div class="pf-wrap"><p class="loading">Carregando perfil…</p></div>';
    var client = sb();
    if (!client) { el.innerHTML = '<div class="pf-wrap"><p class="pf-note">Perfil indisponível agora.</p></div>'; return; }
    Promise.all([
      client.from('profiles').select('display_name,avatar_url').eq('id', uid).maybeSingle(),
      client.from('forum_topics').select('id,title,created_at').eq('author_id', uid).eq('is_deleted', false).order('created_at', { ascending: false }).limit(5),
      client.from('public_fan_stats').select('*').eq('user_id', uid).maybeSingle()
    ]).then(function (res) {
      var prof = res[0].data || {}, topics = res[1].data || [], stats = res[2].error ? null : res[2].data;
      var name = prof.display_name || 'Torcedor tricolor';
      el.innerHTML = '<div class="pf-wrap"><header class="pf-head">' +
        (prof.avatar_url ? '<img class="pf-avatar" src="' + esc(prof.avatar_url) + '" alt="">' : '<span class="pf-avatar pf-initials">' + esc(initials(name)) + '</span>') +
        '<div><h2>' + esc(name) + '</h2><p>Torcedor na casa tricolor</p></div></header>' +
        '<section class="pf-card"><h3>🏅 Conquistas públicas</h3>' +
        (stats ? '<div class="pf-stats"><div class="pf-stat"><b>' + (stats.checkins_total || 0) + '</b><span>check-ins</span></div><div class="pf-stat"><b>' + (stats.checkins_morumbi || 0) + '</b><span>🏟️ no Morumbi</span></div><div class="pf-stat"><b>' + (stats.bolao_points || 0) + '</b><span>pts no bolão</span></div></div>'
               : '<p class="pf-note">Medalhas e check-ins deste torcedor ficam visíveis aqui assim que o placar público for ativado.</p>') + '</section>' +
        '<section class="pf-card"><h3>💬 No fórum</h3>' +
        (topics.length ? '<ul class="pf-history">' + topics.map(function (t) { return '<li><a href="#/forum/' + esc(t.id) + '">' + esc(t.title) + '</a></li>'; }).join('') + '</ul>'
                       : '<p class="pf-note">Ainda sem assuntos abertos no fórum.</p>') + '</section></div>';
    }).catch(function () { el.innerHTML = '<div class="pf-wrap"><p class="pf-note">Não consegui carregar este perfil agora.</p></div>'; });
  }

  function render(el) {
    var parts = (window.location.hash || '').replace(/^#\/?/, '').split('/');
    var uid = parts[1] ? decodeURIComponent(parts[1]) : null;
    if (uid && (!me() || uid !== me().id)) renderPublic(el, uid); else renderOwn(el);
  }
  if (window.App && App.registerScreen) App.registerScreen('perfil', render);
})();

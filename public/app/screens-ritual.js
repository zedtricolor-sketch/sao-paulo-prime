/* RITUAL DO DIA na Comunidade (2026-12-21, aprovado pelo Zed)
   Bolão, Check-in e Escalação na Comunidade (Quiz e Notas
   retirados por decisão do Zed em 2026-12-21; dados históricos
   preservados). Card do gol extinto.
   Pontuação: livro idempotente em spp-habito-v1 (points[]),
   cada evento tem ref única — nunca pontua duas vezes.
   Regras completas: botão "Regras e pontuação" na Comunidade. */
(function(){
'use strict';
var App=window.App; if(!App) return;
var KEY='spp-habito-v1';
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{};}catch(e){return{};}}
function save(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function todayKey(d){d=d||new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function matchKey(m){return m?(m.homeTeam+' x '+m.awayTeam+' '+String(m.startsAt).slice(0,10)):'';}
function fmtDate(iso){try{return new Intl.DateTimeFormat('pt-BR',{weekday:'short',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}).format(new Date(iso));}catch(e){return iso;}}
function toast(m){if(App.announce)App.announce(m);alert(m);}
/* JANELAS (Zed, 2026-12-21): Bolão, Check-in e Escalação do
   bolão ABREM 12h antes do jogo. Bolão fecha 30min antes,
   Check-in fecha no apito inicial, Escalação fecha 2h antes
   (a oficial sai ~1h antes). Antes de abrir: cinza + contagem
   regressiva, sem preencher. Depois de fechar: só leitura. */
var WINDOWS={bolao:{openH:12,closeMin:30,label:'Bolão',closeTxt:'fecha 30 minutos antes do jogo'},
 checkin:{openH:12,closeMin:0,label:'Check-in',closeTxt:'fecha quando o jogo começa'},
 escalacao:{openH:12,closeMin:120,label:'Escalação do bolão',closeTxt:'fecha 2 horas antes do jogo'}};
function gameWindow(next,kind){
 var w=WINDOWS[kind]; if(!next||!next.startsAt)return{state:'none',w:w};
 var kick=new Date(next.startsAt).getTime(),now=Date.now();
 var open=kick-w.openH*3600*1000,close=kick-w.closeMin*60*1000;
 return{state:now<open?'before':now>=close?'closed':'open',kick:kick,open:open,close:close,w:w};
}
/* ADMIN (Zed, 2026-12-21): tudo que está trancado está LIBERADO
   para o administrador entrar e analisar a qualquer hora, com
   selo discreto "prévia do admin". Usuário comum segue com as
   travas/contagens. Ação do admin em prévia é marcada
   (adminPreview) e NÃO pontua nem sincroniza — não polui
   ranking/dados do torcedor. */
function isAdmin(){return !!(App.data&&App.data.isAdmin&&App.data.isAdmin());}
function adminPreview(next,kind){return isAdmin()&&gameWindow(next,kind).state!=='open';}
function canUse(next,kind){return gameWindow(next,kind).state==='open'||isAdmin();}
function adminSealHtml(next,kind){
 if(!adminPreview(next,kind))return '';
 var g=gameWindow(next,kind);
 return '<p class="rit-admin-seal">👑 Prévia do admin — para o torcedor está '
  +(g.state==='before'?'fechado, abre em <b data-rit-cd="'+g.open+'">'+fmtCountdown(g.open)+'</b>':'fechado')
  +'. O que você salvar aqui não pontua.</p>';}
function fmtCountdown(target){
 var ms=Math.max(0,target-Date.now()),sec=Math.floor(ms/1000);
 var d=Math.floor(sec/86400),h=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60),ss=sec%60;
 var pad=function(n){return String(n).padStart(2,'0');};
 return (d>0?d+'d ':'')+pad(h)+':'+pad(m)+':'+pad(ss);
}
function windowNote(next,kind){
 var g=gameWindow(next,kind);
 return 'Abre 12 horas antes do jogo e '+g.w.closeTxt+'.';
}
function lockedHtml(next,kind,savedHtml){
 var g=gameWindow(next,kind);
 if(g.state==='before')return '<section class="hab-card rit-locked"><p class="rit-locked-ico">🔒</p>'
  +'<h3>'+esc(g.w.label)+' ainda não abriu</h3>'
  +'<p class="hab-match"><b class="fh-match">'+App.crests.matchHtml(next.homeTeam,next.awayTeam,'x')+'</b><br><small>'+esc(next.competition||'')+' · '+fmtDate(next.startsAt)+'</small></p>'
  +'<p class="rit-countdown">Abre em <b data-rit-cd="'+g.open+'">'+fmtCountdown(g.open)+'</b></p>'
  +'<p class="hab-note">'+windowNote(next,kind)+' Antes disso não dá para preencher.</p></section>';
 if(g.state==='closed')return '<section class="hab-card rit-locked"><p class="rit-locked-ico">🔒</p>'
  +'<h3>'+esc(g.w.label)+' fechado</h3>'
  +'<p class="hab-match"><b class="fh-match">'+App.crests.matchHtml(next.homeTeam,next.awayTeam,'x')+'</b></p>'
  +(savedHtml||'<p class="hab-note">Você não marcou nada neste jogo.</p>')
  +'<p class="hab-note">'+windowNote(next,kind)+' Depois de fechar, não dá para mudar.</p></section>';
 return '';
}
function tickCountdowns(el){
 if(el._ritCd)clearInterval(el._ritCd);
 el._ritCd=setInterval(function(){
  if(!document.body.contains(el)){clearInterval(el._ritCd);return;}
  el.querySelectorAll('[data-rit-cd]').forEach(function(x){
   var t=parseInt(x.getAttribute('data-rit-cd'),10);
   if(Date.now()>=t){clearInterval(el._ritCd);if(App.showScreen)App.showScreen('comunidade');return;}
   x.textContent=fmtCountdown(t);});
 },1000);
}
function sb(){try{return App.data&&App.data.supa?App.data.supa():null;}catch(e){return null;}}
function trySync(table,row,conflict){var c=sb(),u=App.data.getUser&&App.data.getUser();if(!c||!u)return Promise.resolve(false);row.user_id=u.id;return c.from(table).upsert(row,conflict?{onConflict:conflict}:undefined).then(function(r){return !r.error;}).catch(function(){return false;});}

/* ---------- pontuação (regras v2, Zed 2026-12-21) ----------
   Bolão (máx 60/jogo, perguntas independentes — somam):
   placar exato 10 · fim da partida (vitória/empate/derrota) 5 ·
   primeiro gol (São Paulo/adversário/ninguém) 5 · hat-trick 20 ·
   craque do jogo 10 · gol contra do São Paulo (sim/não) 7 ·
   baliza zero — São Paulo toma gol? (sim/não) 3.
   Check-in 5/jogo (janela do dia do jogo).
   Escalação que pontua: 2 por titular acertado (máx 22).
   Chat: 0 ponto (sem farm de spam). */
var RULES_VERSION=2;
function award(ref,action,pts,label){
 if(!pts||pts<=0)return false;
 var s=load();s.points=s.points||[];
 if(s.points.some(function(p){return p.ref===ref;}))return false;
 s.points.push({ref:ref,action:action,pts:pts,label:label||'',ts:Date.now(),v:RULES_VERSION});
 save(s);return true;
}
function periodStart(kind,now){
 var d=new Date(now||Date.now());
 if(kind==='semana'){var day=(d.getDay()+6)%7;d.setHours(0,0,0,0);d.setDate(d.getDate()-day);return d.getTime();}
 if(kind==='mes')return new Date(d.getFullYear(),d.getMonth(),1).getTime();
 return new Date(d.getFullYear(),0,1).getTime();
}
function totals(kind){
 var s=load(),from=periodStart(kind),out={total:0,bolao:0,quiz:0,checkin:0,notas:0,escalacao:0};
 (s.points||[]).forEach(function(p){if(p.ts>=from){out.total+=p.pts;if(out[p.action]!=null)out[p.action]+=p.pts;}});
 return out;
}
function rankingHtml(kind){
 var t=totals(kind),s=load();
 var has=(s.points||[]).some(function(p){return p.ts>=periodStart(kind);});
 var tabs=['semana','mes','ano'].map(function(k){
  return '<button type="button" class="rit-tab'+(k===kind?' active':'')+'" data-rit-rank="'+k+'">'+(k==='mes'?'Mês':k==='ano'?'Ano':'Semana')+'</button>';}).join('');
 var body=has
  ?'<div class="rit-rank-row me"><span class="rit-pos">1º</span><span class="rit-rname">Você</span><b>'+t.total+' pts</b></div>'
   +'<p class="hab-note">Por enquanto só você pontuou neste aparelho. O ranking entre assinantes liga com a sincronização — aí o Top 10 aparece aqui, com a sua posição destacada mesmo fora dele.</p>'
  :'<p class="hab-note">O ranking começa com os primeiros pontos. Faça seu palpite no bolão para entrar.</p>';
 return '<section class="hab-card"><h3>🏆 Ranking Top 10</h3><div class="rit-tabs">'+tabs+'</div><div data-rit-rank-body>'+body+'</div></section>';
}
function bindRanking(el){
 el.querySelectorAll('[data-rit-rank]').forEach(function(b){
  b.addEventListener('click',function(){
   var card=b.closest('section');var tmp=document.createElement('div');tmp.innerHTML=rankingHtml(b.getAttribute('data-rit-rank'));
   card.replaceWith(tmp.firstChild);bindRanking(el);});});
}
function backHead(title,sub){
 return '<div class="rit-head"><button type="button" class="rit-back" data-rit-back aria-label="Voltar">←</button>'
  +'<div><h2>'+esc(title)+'</h2>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'
  +'<button type="button" class="rit-rules-btn" data-rit-regras>Regras e pontuação</button></div>';
}
function bindHead(el){
 var b=el.querySelector('[data-rit-back]');if(b)b.addEventListener('click',function(){history.back();});
 var r=el.querySelector('[data-rit-regras]');if(r)r.addEventListener('click',function(){location.hash='#/comunidade/regras';});
}

/* apuração do bolão/escalação quando o resultado é conhecido */
function settle(seed){
 var s=load(),last=seed.home&&seed.home.lastResult;if(!last||last.homeScore==null)return;
 var mk=matchKey(last),pred=s.bolao&&s.bolao[mk];
 if(pred&&pred.home!=null&&!pred.adminPreview){
  var exact=Number(pred.home)===last.homeScore&&Number(pred.away)===last.awayScore;
  var sign=function(a,b){return a>b?1:a<b?-1:0;};
  var spfcHomeR=/s[ãa]o paulo/i.test(last.homeTeam||'');
  var realRes=sign(spfcHomeR?last.homeScore:last.awayScore,spfcHomeR?last.awayScore:last.homeScore);
  var predRes=pred.result==='win'?1:pred.result==='loss'?-1:pred.result==='draw'?0:sign(Number(pred.home),Number(pred.away))*(spfcHomeR?1:-1);
  var outcome=predRes===realRes;
  /* perguntas independentes: placar exato E fim da partida somam */
  if(exact)award('bolao:'+mk+':exato','bolao',10,'Placar exato '+mk);
  if(outcome)award('bolao:'+mk+':resultado','bolao',5,'Fim da partida '+mk);
  /* itens que dependem de dado oficial verificado no seed
     (firstGoalTeam/hatTrick/craque/ownGoalSpfc) — nunca por
     chute do app. Baliza zero deriva do placar oficial. */
  if(last.firstGoalTeam&&pred.firstGoal&&pred.firstGoal===last.firstGoalTeam)award('bolao:'+mk+':primeiro-gol','bolao',5,'Primeiro gol '+mk);
  if(last.hatTrick&&pred.hatTrick&&pred.hatTrick===last.hatTrick)award('bolao:'+mk+':hat-trick','bolao',20,'Hat-trick '+mk);
  if(last.craque&&pred.craque&&pred.craque===last.craque)award('bolao:'+mk+':craque','bolao',10,'Craque '+mk);
  if(last.ownGoalSpfc!=null&&pred.ownGoal!=null&&pred.ownGoal!==''&&String(pred.ownGoal)===String(last.ownGoalSpfc))award('bolao:'+mk+':gol-contra','bolao',7,'Gol contra '+mk);
  var spfcHome=/s[ãa]o paulo/i.test(last.homeTeam||'');
  var conceded=spfcHome?last.awayScore>0:last.homeScore>0;
  if(pred.concede!=null&&pred.concede!==''&&String(pred.concede)===String(conceded))award('bolao:'+mk+':baliza-zero','bolao',3,'Baliza zero '+mk);
 }
 var official=seed.officialLineup||(seed.home&&seed.home.nextMatch&&seed.home.nextMatch.officialLineup);
 if(official&&official.length){
  try{
   /* só vale a escalação SALVA do bolão (campinho da aposta),
      nunca o campinho livre da aba Escalação */
   var bet=s.betLineup&&s.betLineup[matchKey(seed.home.nextMatch)];
   if(bet&&bet.adminPreview)bet=null;
   var ids=(bet&&bet.ids)||[];
   var byId={};(seed.players||[]).forEach(function(p){byId[String(p.id)]=p;});
   var off=official.map(function(n){return String(n).toLowerCase();});
   var hits=ids.filter(function(id){return byId[id]&&off.indexOf(byId[id].name.toLowerCase())>=0;}).length;
   var mk2=matchKey(seed.home.nextMatch);
   if(hits>0&&ids.length===11)award('escalacao:'+mk2,'escalacao',hits*2,hits+'/11 titulares '+mk2);
  }catch(e){}
 }
}

/* ---------- BOLÃO ---------- */
function renderBolao(el){
 el.innerHTML='<div class="loading">Carregando o bolão…</div>';
 App.data.loadSeed().then(function(seed){
  settle(seed);
  var s=load(),next=seed.home&&seed.home.nextMatch;
  var players=(seed.players||[]).slice();
  var kickoff=next?new Date(next.startsAt).getTime():0,gwin=gameWindow(next,'bolao'),locked=!canUse(next,'bolao');
  var mk=matchKey(next),pred=(s.bolao&&s.bolao[mk])||{},leagues=s.leagues||[];
  function opts(sel,extra){return '<option value="">Escolher jogador…</option>'+(extra||'')+players.map(function(p){return '<option value="'+esc(p.name)+'"'+(sel===p.name?' selected':'')+'>'+esc(p.name)+'</option>';}).join('');}
  function seg(name,choices,sel){return '<div class="rit-seg" data-rit-seg="'+name+'">'+choices.map(function(c){return '<button type="button" class="rit-seg-btn'+(String(sel)===String(c[0])?' active':'')+'" data-val="'+esc(c[0])+'" aria-pressed="'+(String(sel)===String(c[0])?'true':'false')+'"'+(locked?' disabled':'')+'><span class="rit-check" aria-hidden="true">✓</span><span>'+esc(c[1])+'</span></button>';}).join('')+'</div>';}
  function pergunta(emoji,texto,pts,corpo){return '<div class="rit-pergunta"><p class="rit-pergunta-titulo"><span>'+emoji+' '+texto+'</span><b class="rit-pts-badge">+'+pts+'</b></p>'+corpo+'</div>';}
  function playerBtn(field,sel,extraLabel){
   var label=sel==='none'?extraLabel:(sel||'Tocar para escolher o jogador…');
   return '<button type="button" class="rit-player-btn'+(sel?' filled':'')+'" data-rit-player="'+field+'" data-val="'+esc(sel||'')+'"'+(locked?' disabled':'')+'>'
    +'<span>'+esc(label)+'</span><span aria-hidden="true">›</span></button>';}
  var html='<div class="hab-wrap rit-wrap">'+backHead('🎯 Bolão FanHub','Sem dinheiro, sem prêmio — só orgulho e ranking.');
  if(next&&gwin.state!=='open'&&!isAdmin()){
   var resLbl={win:'Vitória do São Paulo',draw:'Empate',loss:'Derrota do São Paulo'};
   var saved=(pred.home!=null)?'<div class="rit-resumo"><h4>Seu palpite salvo</h4><ul>'
     +'<li>🎯 Placar: <b>'+esc(next.homeTeam)+' '+pred.home+' × '+pred.away+' '+esc(next.awayTeam)+'</b></li>'
     +(pred.result?'<li>✅ Fim da partida: <b>'+esc(resLbl[pred.result]||'')+'</b></li>':'')
     +'<li>⚽ Primeiro gol: <b>'+esc({spfc:'São Paulo',adv:'Adversário',none:'Ninguém (0 a 0)'}[pred.firstGoal]||'—')+'</b></li>'
     + '<li>🎩 Hat-trick do São Paulo: <b>'+esc(pred.hatTrick&&pred.hatTrick!=='none'?pred.hatTrick:'—')+'</b></li>'
     +'<li>⭐ Craque: <b>'+esc(pred.craque||'—')+'</b></li>'
     +'<li>😱 Gol contra do São Paulo: <b>'+(pred.ownGoal==='true'?'Sim':pred.ownGoal==='false'?'Não':'—')+'</b></li>'
     +'<li>🧱 São Paulo toma gol: <b>'+(pred.concede==='true'?'Sim':pred.concede==='false'?'Não — baliza zero!':'—')+'</b></li></ul></div>':'';
   html+=lockedHtml(next,'bolao',saved);
  }else{
  html+='<section class="hab-card"><h3>Palpite do próximo jogo</h3>'+adminSealHtml(next,'bolao');
  if(next){
   html+='<p class="hab-match"><b class="fh-match">'+App.crests.matchHtml(next.homeTeam,next.awayTeam,'x')+'</b><br><small>'+esc(next.competition||'')+' · '+fmtDate(next.startsAt)+(next.venue?' · '+esc(next.venue):'')+'</small></p>'
    +(adminPreview(next,'bolao')?'':'<p class="hab-note rit-window-note">⏰ Abriu! O bolão <b>fecha 30 minutos antes do jogo</b> (em <b data-rit-cd="'+gwin.close+'">'+fmtCountdown(gwin.close)+'</b>). Pode mudar até lá.</p>');
   html+=pergunta('🎯','Qual vai ser o placar?',10,
     '<div class="hab-score">'
    +'<label><span class="fh-team">'+App.crests.html(next.homeTeam,'fh-crest fh-crest--sm')+esc(next.homeTeam)+'</span><input type="number" min="0" max="15" inputmode="numeric" data-rit-home value="'+(pred.home!=null?pred.home:'')+'"></label>'
    +'<span class="hab-x">×</span>'
    +'<label><span class="fh-team">'+App.crests.html(next.awayTeam,'fh-crest fh-crest--sm')+esc(next.awayTeam)+'</span><input type="number" min="0" max="15" inputmode="numeric" data-rit-away value="'+(pred.away!=null?pred.away:'')+'"></label></div>')
    +pergunta('✅','Como termina a partida? Marque um X',5,seg('result',[['win','Vitória'],['draw','Empate'],['loss','Derrota']],pred.result)
      +'<p class="hab-note">Vale o fim da partida para o São Paulo.</p>')
    +pergunta('⚽','Quem faz o primeiro gol?',5,seg('firstGoal',[['spfc','São Paulo'],['adv','Adversário'],['none','Ninguém (0 a 0)']],pred.firstGoal))
    +pergunta('🎩','Qual jogador do São Paulo vai fazer hat-trick hoje? (3 gols)',20,playerBtn('hatTrick',pred.hatTrick==='none'?'':pred.hatTrick,''))
    +pergunta('⭐','Quem vai ser o craque do jogo?',10,playerBtn('craque',pred.craque,''))
    +pergunta('😱','Vai ter gol contra do São Paulo?',7,seg('ownGoal',[['true','Sim'],['false','Não']],pred.ownGoal))
    +pergunta('🧱','Baliza zero: o São Paulo vai tomar gol hoje?',3,seg('concede',[['true','Sim, vai tomar'],['false','Não, baliza zero!']],pred.concede))
    +'<div class="hab-actions"><button class="hab-btn primary" data-rit-save-bolao>Salvar palpite</button></div>'
    +(pred.home!=null?'<p class="hab-note">✅ Palpite salvo. Dá para mudar e salvar de novo até fechar.</p>':'')
    +'<p class="hab-note">Cada pergunta vale sozinha e soma: dá para fazer até <b>60 pontos</b> num jogo só!</p>';
  }else html+='<p class="hab-note">Sem próximo jogo no calendário agora.</p>';
  html+='</section>';
  }
  html+='<section class="hab-card"><div class="hab-leagues"><h4>Ligas privadas</h4>'
   +(leagues.length?leagues.map(function(l){return '<div class="hab-league"><b>'+esc(l.name)+'</b><span>código <code>'+esc(l.code)+'</code></span></div>';}).join('')
     :'<p class="hab-note">Crie uma liga para a família ou o grupo e compartilhe o código.</p>')
   +'<div class="hab-inline"><input type="text" placeholder="Nome da liga" data-rit-league-name maxlength="40"><button class="hab-btn" data-rit-create-league>Criar</button></div>'
   +'<div class="hab-inline"><input type="text" placeholder="Código de convite" data-rit-league-code maxlength="12" style="text-transform:uppercase"><button class="hab-btn" data-rit-join-league>Entrar</button></div>'
   +'</div>'+rankingHtml('semana')+'</div>';
  el.innerHTML=html;bindHead(el);bindRanking(el);
  el.querySelectorAll('[data-rit-seg]').forEach(function(group){
   group.querySelectorAll('.rit-seg-btn').forEach(function(btn){
    btn.addEventListener('click',function(){
     group.querySelectorAll('.rit-seg-btn').forEach(function(b){b.classList.remove('active');b.setAttribute('aria-pressed','false');});
     btn.classList.add('active');btn.setAttribute('aria-pressed','true');});});});
  function segVal(name){var b=el.querySelector('[data-rit-seg="'+name+'"] .rit-seg-btn.active');return b?b.getAttribute('data-val'):'';}
  tickCountdowns(el);
  /* lista completa de jogadores (hat-trick/craque): tocar abre,
     escolher fecha — nada de escrever nome */
  el.querySelectorAll('[data-rit-player]').forEach(function(btn){
   btn.addEventListener('click',function(){
    var field=btn.getAttribute('data-rit-player');
    var w=sheet(field==='hatTrick'?'🎩 Qual jogador do São Paulo vai fazer hat-trick hoje?':'⭐ Quem é o craque do jogo?',
     '<div class="rit-player-list">'+players.map(function(p){
      return '<button type="button" class="rit-player-row" data-pick="'+esc(p.name)+'">'
       +(p.photoUrl?'<img src="'+esc(p.photoUrl)+'" alt="" loading="lazy">':'<span class="rit-player-ini">'+esc(p.name.slice(0,1))+'</span>')
       +'<span><b>'+esc(p.name)+'</b><small>'+esc(p.positionGroup||'')+(p.jersey?' · camisa '+p.jersey:'')+'</small></span></button>';}).join('')+'</div>');
    w.querySelectorAll('[data-pick]').forEach(function(row){
     row.addEventListener('click',function(){
      var v=row.getAttribute('data-pick');
      btn.setAttribute('data-val',v);btn.classList.add('filled');
      btn.querySelector('span').textContent=v;
      closeSheet();});});
   });});
  function playerVal(field){var b=el.querySelector('[data-rit-player="'+field+'"]');return b?b.getAttribute('data-val'):'';}
  var saveBtn=el.querySelector('[data-rit-save-bolao]');
  if(saveBtn)saveBtn.addEventListener('click',function(){
   if(!canUse(next,'bolao')){toast('O bolão fechou 30 minutos antes do jogo.');renderBolao(el);return;}
   var home=el.querySelector('[data-rit-home]').value,away=el.querySelector('[data-rit-away]').value;
   if(home===''||away===''){toast('Preencha o placar do palpite.');return;}
   var answers={result:segVal('result'),firstGoal:segVal('firstGoal'),hatTrick:playerVal('hatTrick'),
    craque:playerVal('craque'),ownGoal:segVal('ownGoal'),concede:segVal('concede')};
   var faltando=[['result','o fim da partida'],['firstGoal','quem faz o primeiro gol'],['hatTrick','o hat-trick'],['craque','o craque do jogo'],['ownGoal','o gol contra'],['concede','a baliza zero']]
    .filter(function(f){return !answers[f[0]];});
   if(faltando.length){toast('Falta responder: '+faltando.map(function(f){return f[1];}).join(', ')+'.');return;}
   var st=load();st.bolao=st.bolao||{};
   var prev=adminPreview(next,'bolao');
   st.bolao[mk]={home:Number(home),away:Number(away),result:answers.result,firstGoal:answers.firstGoal,hatTrick:answers.hatTrick,
    craque:answers.craque,ownGoal:answers.ownGoal,concede:answers.concede,ts:Date.now(),adminPreview:prev||undefined};
   save(st);
   if(!prev)trySync('bolao_predictions',{match_key:mk,home_score:Number(home),away_score:Number(away),craque:answers.craque||null},'user_id,match_key');
   toast(prev?'Palpite de prévia salvo (admin, sem pontuar) 👑':'Palpite salvo! Boa sorte, Tricolor 🇾🇪');renderBolao(el);});
  var cl=el.querySelector('[data-rit-create-league]');
  if(cl)cl.addEventListener('click',function(){
   var name=el.querySelector('[data-rit-league-name]').value.trim();if(!name){toast('Dê um nome para a liga.');return;}
   var code=('FH'+Math.random().toString(36).slice(2,7)).toUpperCase();
   var st=load();st.leagues=st.leagues||[];st.leagues.push({name:name,code:code});save(st);
   toast('Liga "'+name+'" criada! Código: '+code);renderBolao(el);});
  var jl=el.querySelector('[data-rit-join-league]');
  if(jl)jl.addEventListener('click',function(){
   var code=el.querySelector('[data-rit-league-code]').value.trim().toUpperCase();
   if(code.length<4){toast('Digite o código de convite.');return;}
   var st=load();st.leagues=st.leagues||[];
   if(!st.leagues.some(function(l){return l.code===code;})){st.leagues.push({name:'Liga '+code,code:code});save(st);}
   toast('Você entrou na liga '+code+'!');renderBolao(el);});
 }).catch(function(){el.innerHTML='<div class="hab-wrap rit-wrap">'+backHead('🎯 Bolão FanHub','')+'<p class="hab-note">Não carregou agora. Tente de novo.</p></div>';bindHead(el);});
}

/* ---------- QUIZ ---------- */
var quizData=null;
function loadQuiz(){if(quizData)return Promise.resolve(quizData);return fetch('data/quiz.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(j){quizData=j;return j;});}
function seedRand(str){var h=2166136261;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return function(){h=Math.imul(h^(h>>>15),2246822519);h^=h>>>13;return(h>>>0)/4294967296;};}
function renderQuiz(el){
 var s=load(),today=s.quiz&&s.quiz[todayKey()],streak=s.streak||0;
 el.innerHTML='<div class="hab-wrap rit-wrap">'+backHead('❓ Quiz do dia','5 perguntas sobre o Tricolor, uma vez por dia.')
  +'<section class="hab-card"><p class="hab-note">Sequência atual: <b>'+streak+' dia'+(streak===1?'':'s')+'</b> · acerto vale 2 pts, dia perfeito +5.</p>'
  +'<div data-rit-quiz>'+(today?'<p class="hab-big">Você fez <b>'+today.score+'/5</b> hoje. Volte amanhã para manter a sequência 🔥</p>'
    :'<button class="hab-btn primary" data-rit-start-quiz>Começar o quiz de hoje</button>')+'</div>'
  +'<div data-rit-memoria></div></section>'+rankingHtml('semana')+'</div>';
 bindHead(el);bindRanking(el);
 var start=el.querySelector('[data-rit-start-quiz]');
 if(start)start.addEventListener('click',function(){runQuiz(el);});
 loadQuiz().then(function(q){
  var box=el.querySelector('[data-rit-memoria]');if(!box)return;
  var d=new Date(),todays=(q.efemerides||[]).filter(function(e){return e.month===d.getMonth()+1&&e.day===d.getDate();});
  var pick=todays.length?todays:[(q.efemerides||[])[Math.floor(seedRand('mem-'+todayKey())()*(q.efemerides||[]).length)]].filter(Boolean);
  if(pick.length)box.innerHTML='<div class="hab-memoria"><h4>📜 Memória Tricolor'+(todays.length?' — neste dia':'')+'</h4>'+pick.map(function(e){return '<p>'+esc(e.text||e.title||'')+'</p>';}).join('')+'</div>';
 }).catch(function(){});
}
function runQuiz(el){
 var box=el.querySelector('[data-rit-quiz]');if(!box)return;
 if(load().quiz&&load().quiz[todayKey()]){renderQuiz(el);return;}
 box.innerHTML='<div class="loading">Preparando perguntas…</div>';
 loadQuiz().then(function(data){
  var rnd=seedRand('quiz-'+todayKey()),pool=data.questions.slice();
  for(var i=pool.length-1;i>0;i--){var j=Math.floor(rnd()*(i+1)),t=pool[i];pool[i]=pool[j];pool[j]=t;}
  var qs=pool.slice(0,5),idx=0,score=0,answers=[];
  function step(){
   if(idx>=qs.length){
    var s=load();s.quiz=s.quiz||{};
    if(!s.quiz[todayKey()]){
     var yesterday=todayKey(new Date(Date.now()-86400000));
     s.streak=(s.quiz[yesterday]?(s.streak||0)+1:1);
     s.quiz[todayKey()]={score:score,answers:answers,ts:Date.now()};save(s);
     award('quiz:'+todayKey(),'quiz',score*2+(score===5?5:0),'Quiz '+todayKey()+' '+score+'/5');
     if(s.streak%7===0)award('quiz-streak:'+todayKey(),'quiz',5,'Marco de sequência '+s.streak+' dias');
     trySync('quiz_results',{quiz_date:todayKey(),score:score,answers:answers},'user_id,quiz_date');
    }
    renderQuiz(el);return;
   }
   var q=qs[idx];
   box.innerHTML='<p class="hab-note">Pergunta '+(idx+1)+' de 5 · '+esc(q.category||'')+'</p>'
    +'<p class="hab-question">'+esc(q.question)+'</p><div class="hab-options">'
    +q.options.map(function(o,i){return '<button class="hab-option" data-i="'+i+'">'+esc(o)+'</button>';}).join('')
    +'</div><div data-rit-feedback></div>';
   box.querySelectorAll('.hab-option').forEach(function(btn){
    btn.addEventListener('click',function(){
     var i=Number(btn.getAttribute('data-i')),right=i===q.answer;
     if(right)score++;answers.push(i);
     box.querySelectorAll('.hab-option').forEach(function(b,bi){b.disabled=true;if(bi===q.answer)b.classList.add('right');else if(bi===i)b.classList.add('wrong');});
     var fb=box.querySelector('[data-rit-feedback]');
     fb.innerHTML='<p class="hab-feedback">'+(right?'✅ Acertou! +2 pts':'❌ Não foi dessa vez.')+(q.explanation?' '+esc(q.explanation):'')+'</p>'
      +'<button class="hab-btn primary" data-rit-next>'+(idx===qs.length-1?'Ver resultado':'Próxima')+'</button>';
     fb.querySelector('[data-rit-next]').addEventListener('click',function(){idx++;step();});
    });});
  }
  step();
 }).catch(function(){box.innerHTML='<p class="hab-note">O quiz não carregou agora. Tente de novo em instantes.</p>';});
}

/* ---------- folhas: check-in e notas ---------- */
function sheet(title,bodyHtml){
 closeSheet();
 var wrap=document.createElement('div');wrap.className='rit-sheet-wrap';wrap.setAttribute('data-rit-sheet','');
 wrap.innerHTML='<div class="rit-sheet-bg" data-rit-close></div><div class="rit-sheet" role="dialog" aria-label="'+esc(title)+'">'
  +'<div class="rit-sheet-grab"></div><h3>'+esc(title)+'</h3>'+bodyHtml+'</div>';
 document.body.appendChild(wrap);
 wrap.querySelector('[data-rit-close]').addEventListener('click',closeSheet);
 return wrap;
}
function closeSheet(){var w=document.querySelector('[data-rit-sheet]');if(w)w.remove();}
function checkinWindow(next){
 var g=gameWindow(next,'checkin');
 if(isAdmin()&&g.state!=='none')return{open:true,preview:g.state!=='open',closeAt:g.close,openAt:g.open};
 if(g.state==='none')return{open:false,msg:'Sem próximo jogo no calendário.'};
 if(g.state==='before')return{open:false,before:true,openAt:g.open,msg:'🔒 O check-in abre 12 horas antes do jogo, em '+fmtCountdown(g.open)+'.'};
 if(g.state==='closed')return{open:false,msg:'🔒 Check-in fechado — ele fecha quando o jogo começa.'};
 return{open:true,closeAt:g.close};
}
function openCheckin(){
 App.data.loadSeed().then(function(seed){
  var next=seed.home&&seed.home.nextMatch,s=load(),mk=matchKey(next);
  var cur=s.checkins&&s.checkins[mk],win=checkinWindow(next);
  var body=next?'<p class="hab-note fh-match">Onde você vai viver '+App.crests.matchHtml(next.homeTeam,next.awayTeam,'x')+'?</p>':'';
  body+='<p class="hab-note">⏰ Abre 12 horas antes do jogo e <b>fecha quando o jogo começa</b>.</p>'+adminSealHtml(next,'checkin');
  if(!win.open)body+='<p class="hab-note rit-locked-note">'+esc(win.msg)+'</p>'+(cur?'<p class="hab-note">Seu check-in: <b>'+esc({morumbi:'Morumbi',casa:'Sofá de casa',bar:'Bar',outro:'Outro lugar'}[cur]||cur)+'</b></p>':'');
  else body+='<div class="hab-places">'+[['morumbi','🏟️ Morumbi'],['casa','🛋️ Sofá de casa'],['bar','🍻 Bar'],['outro','📍 Outro lugar']].map(function(p){
    return '<button class="hab-place'+(cur===p[0]?' active':'')+'" data-rit-place="'+p[0]+'">'+p[1]+'</button>';}).join('')+'</div>'
   +'<p class="hab-note">Vale 5 pts, um check-in por jogo.'+(win.preview?'':' Fecha em <b data-rit-cd="'+win.closeAt+'">'+fmtCountdown(win.closeAt)+'</b>.')+' Dá para trocar o lugar até fechar, sem ponto extra.</p>';
  var medals=(s.medals||[]).length;
  body+='<p class="hab-note">Suas medalhas da temporada: <b>'+medals+'</b> · <a href="#/perfil">ver no perfil</a></p>';
  var w=sheet('🏅 Check-in do jogo',body);tickCountdowns(w);
  w.querySelectorAll('[data-rit-place]').forEach(function(btn){
   btn.addEventListener('click',function(){
    if(!checkinWindow(next).open){toast('Fora da janela do check-in.');return;}
    var place=btn.getAttribute('data-rit-place');
    var labels={morumbi:'Morumbi',casa:'Sofá de casa',bar:'Bar',outro:'Outro lugar'};
    var st=load();st.checkins=st.checkins||{};st.medals=st.medals||[];
    var prev=adminPreview(next,'checkin');
    var first=!st.checkins[mk];st.checkins[mk]=place;
    if(prev){st.checkinAdmin=st.checkinAdmin||{};st.checkinAdmin[mk]=true;}
    if(first&&!prev)st.medals.push({match:next.homeTeam+' x '+next.awayTeam,placeLabel:labels[place],date:todayKey()});
    else if(!prev)st.medals=st.medals.map(function(m){if(m.match===next.homeTeam+' x '+next.awayTeam)m.placeLabel=labels[place];return m;});
    save(st);
    if(!prev){award('checkin:'+mk,'checkin',5,'Check-in '+mk);
     trySync('checkins',{match_key:mk,place:place},'user_id,match_key');}
    closeSheet();toast(prev?'Check-in de prévia (admin, sem pontuar) 👑':first?'Check-in feito! +5 pts e medalha garantida 🏅':'Check-in atualizado!');
   });});
 }).catch(function(){toast('Não carregou agora.');});
}
function openNotas(){
 App.data.loadSeed().then(function(seed){
  settle(seed);
  var last=seed.home&&seed.home.lastResult,next=seed.home&&seed.home.nextMatch,s=load();
  var all=seed.players||[],ratings=(s.ratings&&s.ratings[matchKey(last)])||{};
  var body='';
  if(!last||last.homeScore==null)body='<p class="hab-note">As notas abrem depois do próximo jogo do Tricolor.</p>';
  else{
   body='<p class="hab-match"><b class="fh-match">'+App.crests.teamHtml(last.homeTeam)+' '+last.homeScore+' × '+last.awayScore+' '+App.crests.teamHtml(last.awayTeam)+'</b></p>'
    +'<p class="hab-note">Nota de 0 a 10 por jogador. Vale 5 pts avaliando pelo menos 5 jogadores, uma vez por jogo, até o apito do próximo jogo.</p>'
    +'<div class="hab-ratings rit-ratings">'+all.slice(0,18).map(function(p){
      var v=ratings[p.name];
      return '<div class="hab-rating"><span class="hab-rname">'+(p.photoUrl?'<img src="'+esc(p.photoUrl)+'" alt="" loading="lazy">':'')+esc(p.name)+'</span>'
       +'<input type="range" min="0" max="10" step="0.5" value="'+(v!=null?v:7)+'" data-rit-rate="'+esc(p.name)+'">'
       +'<b data-rit-rate-val="'+esc(p.name)+'">'+(v!=null?Number(v).toFixed(1):'—')+'</b></div>';}).join('')+'</div>'
    +'<div class="hab-actions"><button class="hab-btn primary" data-rit-save-ratings>Salvar notas</button></div>';
  }
  var w=sheet('⭐ Notas da torcida',body);
  w.querySelectorAll('[data-rit-rate]').forEach(function(input){
   input.addEventListener('input',function(){
    var v=w.querySelector('[data-rit-rate-val="'+CSS.escape(input.getAttribute('data-rit-rate'))+'"]');
    if(v)v.textContent=Number(input.value).toFixed(1);});});
  var saveBtn=w.querySelector('[data-rit-save-ratings]');
  if(saveBtn)saveBtn.addEventListener('click',function(){
   if(next&&Date.now()>=new Date(next.startsAt).getTime()){toast('Notas encerradas — o próximo jogo já começou.');return;}
   var mine={};
   w.querySelectorAll('[data-rit-rate]').forEach(function(input){
    var name=input.getAttribute('data-rit-rate');
    var v=w.querySelector('[data-rit-rate-val="'+CSS.escape(name)+'"]');
    if(v&&v.textContent!=='—')mine[name]=Number(input.value);});
   if(Object.keys(mine).length<5){toast('Avalie pelo menos 5 jogadores para valer os 5 pts.');return;}
   var st=load();st.ratings=st.ratings||{};st.ratings[matchKey(last)]=mine;save(st);
   award('notas:'+matchKey(last),'notas',5,'Notas '+matchKey(last));
   Object.keys(mine).forEach(function(n){trySync('player_ratings',{match_key:matchKey(last),player_name:n,rating:mine[n]},'user_id,match_key,player_name');});
   closeSheet();toast('Notas salvas! +5 pts ⭐');});
 }).catch(function(){toast('Não carregou agora.');});
}


/* ---------- ESCALAÇÃO DO BOLÃO (campinho da aposta) ----------
   Separada do campinho livre da aba Escalação: aqui a pessoa
   monta a escalação que PONTUA, salva dentro da janela
   (abre 12h antes, fecha 2h antes) e só vale se salvar. */
var BET_FORMATIONS={
 '4-3-3':{GOL:[[50,88]],DEF:[[15,66],[38,70],[62,70],[85,66]],MEI:[[25,44],[50,48],[75,44]],ATA:[[18,18],[50,12],[82,18]]},
 '4-4-2':{GOL:[[50,88]],DEF:[[15,66],[38,70],[62,70],[85,66]],MEI:[[15,42],[38,46],[62,46],[85,42]],ATA:[[35,16],[65,16]]},
 '4-2-3-1':{GOL:[[50,88]],DEF:[[15,66],[38,70],[62,70],[85,66]],MEI:[[35,50],[65,50]],ATA:[[18,28],[50,32],[82,28],[50,12]]},
 '3-5-2':{GOL:[[50,88]],DEF:[[25,68],[50,71],[75,68]],MEI:[[12,42],[32,48],[50,44],[68,48],[88,42]],ATA:[[35,16],[65,16]]}};
function betSlots(f){var map=BET_FORMATIONS[f]||BET_FORMATIONS['4-3-3'],out=[];
 ['GOL','DEF','MEI','ATA'].forEach(function(g){(map[g]||[]).forEach(function(xy,i){
  out.push({key:g+'-'+(i+1),group:g,x:xy[0],y:xy[1]});});});return out;}
function renderEscalacaoBolao(el){
 el.innerHTML='<div class="loading">Carregando a escalação do bolão…</div>';
 App.data.loadSeed().then(function(seed){
  settle(seed);
  var next=seed.home&&seed.home.nextMatch,s=load(),mk=matchKey(next);
  var players=seed.players||[],byId={};
  players.forEach(function(p){byId[String(p.id)]=p;});
  var saved=s.betLineup&&s.betLineup[mk];
  var formation=(saved&&saved.formation)||'4-3-3';
  var picks={};if(saved&&saved.picks)picks=JSON.parse(JSON.stringify(saved.picks));
  var gwin=gameWindow(next,'escalacao'),open=canUse(next,'escalacao');
  function pitchHtml(){
   return '<div class="rit-pitch" role="group" aria-label="Campinho da aposta">'
    +betSlots(formation).map(function(slot){
      var p=picks[slot.key]?byId[String(picks[slot.key])]:null;
      return '<button type="button" class="rit-slot'+(p?' filled':'')+'" data-bet-slot="'+slot.key+'" data-group="'+slot.group+'" '
       +'style="left:'+slot.x+'%;top:'+slot.y+'%"'+(open?'':' disabled')+'>'
       +(p?(p.photoUrl?'<img src="'+esc(p.photoUrl)+'" alt="">':'<span class="rit-slot-ini">'+esc(p.name.slice(0,1))+'</span>')
          +'<small>'+esc(p.name.split(' ').slice(0,2).join(' '))+'</small>'
         :'<span class="rit-slot-plus">+</span><small>'+slot.group+'</small>')
       +'</button>';}).join('')
    +'<div class="rit-coach"><img src="/app/images/players/guanaes.jpg" alt=""><small>Guanaes · técnico</small></div></div>';
  }
  function count(){return Object.keys(picks).length;}
  function paint(){
   var html='<div class="hab-wrap rit-wrap">'+backHead('🧠 Escalação do bolão','A que pontua: +2 por titular acertado.');
   if(!next)html+='<section class="hab-card"><p class="hab-note">Sem próximo jogo no calendário agora.</p></section>';
   else if(!open){
    var savedHtml=saved&&saved.names?'<div class="rit-resumo"><h4>Sua escalação salva ('+esc(saved.formation)+')</h4><p>'+saved.names.map(esc).join(' · ')+'</p></div>'+pitchHtml():'';
    html+=lockedHtml(next,'escalacao',savedHtml);
   }else{
    html+='<section class="hab-card">'+adminSealHtml(next,'escalacao')+'<p class="hab-match"><b class="fh-match">'+App.crests.matchHtml(next.homeTeam,next.awayTeam,'x')+'</b><br><small>'+esc(next.competition||'')+' · '+fmtDate(next.startsAt)+'</small></p>'
     +(adminPreview(next,'escalacao')?'':'<p class="hab-note rit-window-note">⏰ Abriu! A escalação do bolão <b>fecha 2 horas antes do jogo</b> (em <b data-rit-cd="'+gwin.close+'">'+fmtCountdown(gwin.close)+'</b>), porque a oficial sai 1 hora antes.</p>')
     +'<p class="hab-note">Este é o <b>campinho da aposta</b>: monte e <b>salve</b> aqui para valer ponto. É diferente da aba Escalação, onde você monta o time ideal livre, sem valer ponto.</p>'
     +'<div class="rit-formations">'+Object.keys(BET_FORMATIONS).map(function(f){
        return '<button type="button" class="rit-tab'+(f===formation?' active':'')+'" data-bet-formation="'+f+'">'+f+'</button>';}).join('')+'</div>'
     +'<div data-bet-pitch>'+pitchHtml()+'</div>'
     +'<p class="hab-note" data-bet-count>'+count()+'/11 escolhidos'+(saved?' · já tem uma salva — salvar de novo troca.':'')+'</p>'
     +'<div class="hab-actions"><button class="hab-btn primary" data-bet-save>Salvar escalação do bolão</button></div></section>';
   }
   html+=rankingHtml('semana')+'</div>';
   el.innerHTML=html;bindHead(el);bindRanking(el);tickCountdowns(el);
   el.querySelectorAll('[data-bet-formation]').forEach(function(b){
    b.addEventListener('click',function(){
     var nf=b.getAttribute('data-bet-formation');if(nf===formation)return;
     var queue={GOL:[],DEF:[],MEI:[],ATA:[]};
     Object.keys(picks).forEach(function(k){var p=byId[String(picks[k])];if(p&&queue[p.positionGroup])queue[p.positionGroup].push(String(p.id));});
     formation=nf;picks={};
     betSlots(formation).forEach(function(slot){var id=queue[slot.group].shift();if(id)picks[slot.key]=id;});
     paint();});});
   el.querySelectorAll('[data-bet-slot]').forEach(function(btn){
    btn.addEventListener('click',function(){
     var slotKey=btn.getAttribute('data-bet-slot'),group=btn.getAttribute('data-group');
     var pool=players.filter(function(p){return p.positionGroup===group;});
     var w=sheet('Escolher '+({GOL:'goleiro',DEF:'defensor',MEI:'meio-campo',ATA:'atacante'}[group]||group),
      '<div class="rit-player-list">'+pool.map(function(p){
        var used=Object.keys(picks).some(function(k){return k!==slotKey&&String(picks[k])===String(p.id);});
        return '<button type="button" class="rit-player-row" data-pick-id="'+p.id+'"'+(used?' disabled':'')+'>'
         +(p.photoUrl?'<img src="'+esc(p.photoUrl)+'" alt="" loading="lazy">':'<span class="rit-player-ini">'+esc(p.name.slice(0,1))+'</span>')
         +'<span><b>'+esc(p.name)+'</b><small>'+esc(p.positionGroup||'')+(p.jersey?' · camisa '+p.jersey:'')+(used?' · já escalado':'')+'</small></span></button>';}).join('')+'</div>'
      +(picks[slotKey]?'<div class="hab-actions"><button class="hab-btn" data-bet-clear>Tirar deste lugar</button></div>':''));
     w.querySelectorAll('[data-pick-id]').forEach(function(row){
      row.addEventListener('click',function(){picks[slotKey]=row.getAttribute('data-pick-id');closeSheet();paint();});});
     var clr=w.querySelector('[data-bet-clear]');
     if(clr)clr.addEventListener('click',function(){delete picks[slotKey];closeSheet();paint();});
    });});
   var saveBtn=el.querySelector('[data-bet-save]');
   if(saveBtn)saveBtn.addEventListener('click',function(){
    if(!canUse(next,'escalacao')){toast('A escalação do bolão fechou 2 horas antes do jogo.');paint();return;}
    if(count()!==11){toast('Escolha os 11 titulares para salvar ('+count()+'/11).');return;}
    var ids=betSlots(formation).map(function(slot){return String(picks[slot.key]);});
    var names=ids.map(function(id){return byId[id]?byId[id].name:id;});
    var st=load();st.betLineup=st.betLineup||{};
    var prev=adminPreview(next,'escalacao');
    st.betLineup[mk]={formation:formation,picks:picks,ids:ids,names:names,savedAt:Date.now(),adminPreview:prev||undefined};
    save(st);saved=st.betLineup[mk];
    toast(prev?'Escalação de prévia salva (admin, sem pontuar) 👑':'Escalação do bolão salva! Vale +2 por titular acertado 🧠');paint();});
  }
  paint();
 }).catch(function(){el.innerHTML='<div class="hab-wrap rit-wrap">'+backHead('🧠 Escalação do bolão','')+'<p class="hab-note">Não carregou agora. Tente de novo.</p></div>';bindHead(el);});
}

/* ---------- REGRAS ---------- */
function renderRegras(el){
 var t=totals('ano');
 function linha(emoji,texto,pts){return '<div class="rit-regra"><span class="rit-regra-emoji">'+emoji+'</span><span class="rit-regra-texto">'+texto+'</span><b class="rit-regra-pts">'+pts+'</b></div>';}
 function grupo(titulo,corpo){return '<section class="hab-card rit-regras-grupo"><h4>'+titulo+'</h4>'+corpo+'</section>';}
 el.innerHTML='<div class="hab-wrap rit-wrap">'+backHead('📜 Regras e pontuação','Bateu o olho, entendeu. Simples assim.')
  +'<section class="hab-card rit-regras-total"><span>🏆 Seus pontos neste ano</span><b>'+t.total+'</b></section>'
  +grupo('🎯 Bolão — palpite do jogo',
    linha('🎯','Acertou o placar exato?','+10')
    +linha('✅','Acertou o fim da partida? Vitória, empate ou derrota','+5')
    +linha('⚽','Acertou quem faz o primeiro gol? São Paulo ou adversário','+5')
    +linha('🎩','Acertou qual jogador do São Paulo faz hat-trick (3 gols)?','+20')
    +linha('⭐','Acertou o craque do jogo?','+10')
    +linha('😱','Acertou se vai ter gol contra do São Paulo? Sim ou não','+7')
    +linha('🧱','Baliza zero: acertou se o São Paulo toma gol? Sim ou não','+3')
    +'<p class="hab-note">Cada pergunta vale sozinha e <b>soma</b>! Exemplo: falou 2 a 0 e foi 2 a 0? Placar exato +10, vitória +5, baliza zero +3… já são 18 pontos. Num jogo só dá para fazer até <b>60 pontos</b>.</p>'
    +'<p class="hab-note">🎩 No hat-trick você escolhe UM jogador do São Paulo. Só ganha os +20 se esse jogador fizer os 3 gols.</p>'
    +'<p class="hab-note">⏰ O bolão <b>abre 12 horas antes</b> do jogo e <b>fecha 30 minutos antes</b>. Pode mudar até fechar.</p>')
  +grupo('🏅 Check-in — dia de jogo',
    linha('📍','Disse onde vai assistir?','+5')
    +'<p class="hab-note">⏰ Abre <b>12 horas antes</b> do jogo e <b>fecha quando o jogo começa</b>. Uma vez por jogo.</p>')
  +grupo('🧠 Escalação que pontua',
    linha('👕','Cada titular que você acertou','+2')
    +'<p class="hab-note">Acertou os 11? São +22! Vale a <b>escalação do bolão</b>, salva no campinho da aposta — não é o campinho livre da aba Escalação.</p>'
    +'<p class="hab-note">⏰ Abre <b>12 horas antes</b> do jogo e <b>fecha 2 horas antes</b>, porque a escalação oficial sai 1 hora antes.</p>')
  +grupo('🏆 Ranking',
    linha('🥇','Top 10 da semana, do mês e do ano','')
    +'<p class="hab-note">Somam todos os pontos. Empatou? Fica na frente quem acertou mais placares certinhos.</p>'
    +'<p class="hab-note">💬 Conversar no chat não dá ponto. Bolão é brincadeira entre torcedores: sem dinheiro, sem aposta.</p>')
  +'<p class="hab-note">Cada ponto conta uma vez só. Se o resultado oficial mudar, os pontos são refeitos para todo mundo. Regras v'+RULES_VERSION+'.</p>'
  +'</div>';
 bindHead(el);
}

/* fileira do ritual na lista da Comunidade */
function stripHtml(){
 return '<div class="rit-strip-wrap">'
  +'<div class="rit-strip rit-strip--3">'
  +'<button type="button" class="rit-card" data-rit-go="bolao" data-rit-card="bolao"><span>🎯</span><b>Bolão</b><small data-rit-card-sub>Palpite</small></button>'
  +'<button type="button" class="rit-card" data-rit-sheet="checkin" data-rit-card="checkin"><span>🏅</span><b>Check-in</b><small data-rit-card-sub>Dia de jogo</small></button>'
  +'<button type="button" class="rit-card" data-rit-go="escalacao-bolao" data-rit-card="escalacao"><span>🧠</span><b>Escalação</b><small data-rit-card-sub>Do bolão</small></button>'
  +'</div></div>';
}
function bindStrip(el){
 el.querySelectorAll('[data-rit-go]').forEach(function(b){b.addEventListener('click',function(){
  location.hash='#/comunidade/'+b.getAttribute('data-rit-go');});});
 /* cartões cinzas com contagem antes de abrir (12h antes) */
 if(App.data&&App.data.loadSeed)App.data.loadSeed().then(function(seed){
  var next=seed.home&&seed.home.nextMatch;if(!next)return;
  el.querySelectorAll('[data-rit-card]').forEach(function(card){
   var kind=card.getAttribute('data-rit-card'),g=gameWindow(next,kind);
   var sub=card.querySelector('[data-rit-card-sub]');
   card.classList.toggle('rit-card--locked',g.state!=='open'&&!isAdmin());
   if(sub)sub.innerHTML=g.state==='before'
     ?(isAdmin()?'👑 Prévia do admin · abre em <b data-rit-cd="'+g.open+'">'+fmtCountdown(g.open)+'</b>'
       :'🔒 Abre em <b data-rit-cd="'+g.open+'">'+fmtCountdown(g.open)+'</b>')
     :g.state==='closed'?(isAdmin()?'👑 Prévia do admin · fechado':'🔒 Fechado')
     :'🟢 Aberto · fecha em <b data-rit-cd="'+g.close+'">'+fmtCountdown(g.close)+'</b>';
  });
  tickCountdowns(el);
 }).catch(function(){});
 el.querySelectorAll('[data-rit-sheet]').forEach(function(b){b.addEventListener('click',function(){openCheckin();});});
 var r=el.querySelector('[data-rit-regras]');if(r)r.addEventListener('click',function(){location.hash='#/comunidade/regras';});
}

App.ritual={stripHtml:stripHtml,bindStrip:bindStrip,renderBolao:renderBolao,renderEscalacaoBolao:renderEscalacaoBolao,gameWindow:gameWindow,fmtCountdown:fmtCountdown,renderQuiz:renderQuiz,renderRegras:renderRegras,openCheckin:openCheckin,openNotas:openNotas,award:award,totals:totals,settle:settle};
/* link antigo do Hábito cai na Comunidade */
if((location.hash||'').indexOf('habito')>=0)try{history.replaceState(null,'','#/comunidade');}catch(e){}
window.addEventListener('hashchange',function(){
 if((location.hash||'').replace(/^#\/?/,'')==='habito')location.hash='#/comunidade';});
})();

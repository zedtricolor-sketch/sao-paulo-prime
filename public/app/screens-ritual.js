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
 if(pred&&pred.home!=null){
  var exact=Number(pred.home)===last.homeScore&&Number(pred.away)===last.awayScore;
  var sign=function(a,b){return a>b?1:a<b?-1:0;};
  var outcome=sign(Number(pred.home),Number(pred.away))===sign(last.homeScore,last.awayScore);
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
   var draft=JSON.parse(localStorage.getItem('spfc-xi')||'null');
   var ids=draft&&(draft.ids||draft.players||draft.xi)||[];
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
  var players=(seed.players||[]).filter(function(p){return p.positionGroup!=='GOL';});
  var kickoff=next?new Date(next.startsAt).getTime():0,locked=next&&Date.now()>=kickoff;
  var mk=matchKey(next),pred=(s.bolao&&s.bolao[mk])||{},leagues=s.leagues||[];
  function opts(sel,extra){return '<option value="">Escolher jogador…</option>'+(extra||'')+players.map(function(p){return '<option value="'+esc(p.name)+'"'+(sel===p.name?' selected':'')+'>'+esc(p.name)+'</option>';}).join('');}
  function seg(name,choices,sel){return '<div class="rit-seg" data-rit-seg="'+name+'">'+choices.map(function(c){return '<button type="button" class="rit-seg-btn'+(String(sel)===String(c[0])?' active':'')+'" data-val="'+esc(c[0])+'"'+(locked?' disabled':'')+'>'+esc(c[1])+'</button>';}).join('')+'</div>';}
  function pergunta(emoji,texto,pts,corpo){return '<div class="rit-pergunta"><p class="rit-pergunta-titulo">'+emoji+' '+texto+' <b>+'+pts+'</b></p>'+corpo+'</div>';}
  var html='<div class="hab-wrap rit-wrap">'+backHead('🎯 Bolão FanHub','Sem dinheiro, sem prêmio — só orgulho e ranking.');
  html+='<section class="hab-card"><h3>Palpite do próximo jogo</h3>';
  if(next){
   html+='<p class="hab-match"><b class="fh-match">'+App.crests.matchHtml(next.homeTeam,next.awayTeam,'x')+'</b><br><small>'+esc(next.competition||'')+' · '+fmtDate(next.startsAt)+(next.venue?' · '+esc(next.venue):'')+'</small></p>';
   if(locked)html+='<p class="hab-note">Palpites travados — a bola já rolou. Boa sorte!</p>';
   html+=pergunta('🎯','Qual vai ser o placar?',10,
     '<div class="hab-score">'
    +'<label><span class="fh-team">'+App.crests.html(next.homeTeam,'fh-crest fh-crest--sm')+esc(next.homeTeam)+'</span><input type="number" min="0" max="15" inputmode="numeric" data-rit-home value="'+(pred.home!=null?pred.home:'')+'"'+(locked?' disabled':'')+'></label>'
    +'<span class="hab-x">×</span>'
    +'<label><span class="fh-team">'+App.crests.html(next.awayTeam,'fh-crest fh-crest--sm')+esc(next.awayTeam)+'</span><input type="number" min="0" max="15" inputmode="numeric" data-rit-away value="'+(pred.away!=null?pred.away:'')+'"'+(locked?' disabled':'')+'></label></div>'
    +'<p class="hab-note rit-resultado-auto" data-rit-resultado></p>')
    +pergunta('⚽','Quem faz o primeiro gol?',5,seg('firstGoal',[['spfc','São Paulo'],['adv','Adversário'],['none','Ninguém (0 a 0)']],pred.firstGoal))
    +pergunta('🎩','Quem faz um hat-trick (3 gols)?',20,'<label class="hab-field"><select data-rit-hattrick'+(locked?' disabled':'')+'>'+opts(pred.hatTrick,'<option value="none"'+(pred.hatTrick==='none'?' selected':'')+'>Não vai ter hat-trick</option>')+'</select></label>')
    +pergunta('⭐','Quem vai ser o craque do jogo?',10,'<label class="hab-field"><select data-rit-craque'+(locked?' disabled':'')+'>'+opts(pred.craque)+'</select></label>')
    +pergunta('😱','Vai ter gol contra do São Paulo?',7,seg('ownGoal',[['true','Sim'],['false','Não']],pred.ownGoal))
    +pergunta('🧱','Baliza zero: o São Paulo vai tomar gol hoje?',3,seg('concede',[['true','Sim, vai tomar'],['false','Não, baliza zero!']],pred.concede))
    +'<div class="hab-actions">'+(locked?'':'<button class="hab-btn primary" data-rit-save-bolao>Salvar palpite</button>')+'</div>'
    +'<p class="hab-note">Trava no apito inicial; dá para editar até lá. Cada pergunta vale sozinha e soma: dá para fazer até <b>60 pontos</b> num jogo só!</p>';
  }else html+='<p class="hab-note">Sem próximo jogo no calendário agora.</p>';
  html+='<div class="hab-leagues"><h4>Ligas privadas</h4>'
   +(leagues.length?leagues.map(function(l){return '<div class="hab-league"><b>'+esc(l.name)+'</b><span>código <code>'+esc(l.code)+'</code></span></div>';}).join('')
     :'<p class="hab-note">Crie uma liga para a família ou o grupo e compartilhe o código.</p>')
   +'<div class="hab-inline"><input type="text" placeholder="Nome da liga" data-rit-league-name maxlength="40"><button class="hab-btn" data-rit-create-league>Criar</button></div>'
   +'<div class="hab-inline"><input type="text" placeholder="Código de convite" data-rit-league-code maxlength="12" style="text-transform:uppercase"><button class="hab-btn" data-rit-join-league>Entrar</button></div>'
   +'</div></section>'+rankingHtml('semana')+'</div>';
  el.innerHTML=html;bindHead(el);bindRanking(el);
  el.querySelectorAll('[data-rit-seg]').forEach(function(group){
   group.querySelectorAll('.rit-seg-btn').forEach(function(btn){
    btn.addEventListener('click',function(){
     group.querySelectorAll('.rit-seg-btn').forEach(function(b){b.classList.remove('active');});
     btn.classList.add('active');});});});
  function segVal(name){var b=el.querySelector('[data-rit-seg="'+name+'"] .rit-seg-btn.active');return b?b.getAttribute('data-val'):'';}
  function updResultado(){
   var box=el.querySelector('[data-rit-resultado]');if(!box)return;
   var h=el.querySelector('[data-rit-home]').value,a=el.querySelector('[data-rit-away]').value;
   if(h===''||a===''){box.textContent='O fim da partida (vitória, empate ou derrota) sai do seu placar e vale +5 sozinho.';return;}
   var spfcHome=/s[ãa]o paulo/i.test(next.homeTeam||'');
   var sp=spfcHome?Number(h):Number(a),op=spfcHome?Number(a):Number(h);
   box.textContent='Fim da partida pelo seu placar: '+(sp>op?'vitória do São Paulo ✅':sp<op?'derrota do São Paulo':'empate')+' (+5 se acertar, soma com o placar).';}
  ['[data-rit-home]','[data-rit-away]'].forEach(function(sel){var i=el.querySelector(sel);if(i)i.addEventListener('input',updResultado);});
  updResultado();
  var saveBtn=el.querySelector('[data-rit-save-bolao]');
  if(saveBtn)saveBtn.addEventListener('click',function(){
   if(Date.now()>=kickoff){toast('Palpites travados — a bola já rolou.');renderBolao(el);return;}
   var home=el.querySelector('[data-rit-home]').value,away=el.querySelector('[data-rit-away]').value;
   if(home===''||away===''){toast('Preencha o placar do palpite.');return;}
   var answers={firstGoal:segVal('firstGoal'),hatTrick:el.querySelector('[data-rit-hattrick]').value,
    craque:el.querySelector('[data-rit-craque]').value,ownGoal:segVal('ownGoal'),concede:segVal('concede')};
   var faltando=[['firstGoal','quem faz o primeiro gol'],['hatTrick','o hat-trick'],['craque','o craque do jogo'],['ownGoal','o gol contra'],['concede','a baliza zero']]
    .filter(function(f){return !answers[f[0]];});
   if(faltando.length){toast('Falta responder: '+faltando.map(function(f){return f[1];}).join(', ')+'.');return;}
   var st=load();st.bolao=st.bolao||{};
   st.bolao[mk]={home:Number(home),away:Number(away),firstGoal:answers.firstGoal,hatTrick:answers.hatTrick,
    craque:answers.craque,ownGoal:answers.ownGoal,concede:answers.concede,ts:Date.now()};
   save(st);
   trySync('bolao_predictions',{match_key:mk,home_score:Number(home),away_score:Number(away),craque:answers.craque||null},'user_id,match_key');
   toast('Palpite salvo! Boa sorte, Tricolor 🇾🇪');renderBolao(el);});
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
 if(!next)return{open:false,msg:'Sem próximo jogo no calendário.'};
 var kick=new Date(next.startsAt).getTime(),day=new Date(next.startsAt);day.setHours(0,0,0,0);
 var from=day.getTime(),to=kick+3*3600*1000,now=Date.now();
 if(now<from)return{open:false,msg:'O check-in abre no dia do jogo ('+new Date(next.startsAt).toLocaleDateString('pt-BR')+').'};
 if(now>to)return{open:false,msg:'Check-in deste jogo encerrado.'};
 return{open:true};
}
function openCheckin(){
 App.data.loadSeed().then(function(seed){
  var next=seed.home&&seed.home.nextMatch,s=load(),mk=matchKey(next);
  var cur=s.checkins&&s.checkins[mk],win=checkinWindow(next);
  var body=next?'<p class="hab-note fh-match">Onde você vai viver '+App.crests.matchHtml(next.homeTeam,next.awayTeam,'x')+'?</p>':'';
  if(!win.open)body+='<p class="hab-note">'+esc(win.msg)+'</p>';
  else body+='<div class="hab-places">'+[['morumbi','🏟️ Morumbi'],['casa','🛋️ Sofá de casa'],['bar','🍻 Bar'],['outro','📍 Outro lugar']].map(function(p){
    return '<button class="hab-place'+(cur===p[0]?' active':'')+'" data-rit-place="'+p[0]+'">'+p[1]+'</button>';}).join('')+'</div>'
   +'<p class="hab-note">Vale 5 pts, um check-in por jogo. Dá para trocar o lugar dentro da janela, sem ponto extra.</p>';
  var medals=(s.medals||[]).length;
  body+='<p class="hab-note">Suas medalhas da temporada: <b>'+medals+'</b> · <a href="#/perfil">ver no perfil</a></p>';
  var w=sheet('🏅 Check-in do jogo',body);
  w.querySelectorAll('[data-rit-place]').forEach(function(btn){
   btn.addEventListener('click',function(){
    if(!checkinWindow(next).open){toast('Fora da janela do check-in.');return;}
    var place=btn.getAttribute('data-rit-place');
    var labels={morumbi:'Morumbi',casa:'Sofá de casa',bar:'Bar',outro:'Outro lugar'};
    var st=load();st.checkins=st.checkins||{};st.medals=st.medals||[];
    var first=!st.checkins[mk];st.checkins[mk]=place;
    if(first)st.medals.push({match:next.homeTeam+' x '+next.awayTeam,placeLabel:labels[place],date:todayKey()});
    else st.medals=st.medals.map(function(m){if(m.match===next.homeTeam+' x '+next.awayTeam)m.placeLabel=labels[place];return m;});
    save(st);award('checkin:'+mk,'checkin',5,'Check-in '+mk);
    trySync('checkins',{match_key:mk,place:place},'user_id,match_key');
    closeSheet();toast(first?'Check-in feito! +5 pts e medalha garantida 🏅':'Check-in atualizado!');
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
    +linha('🎩','Acertou quem faz um hat-trick (3 gols)?','+20')
    +linha('⭐','Acertou o craque do jogo?','+10')
    +linha('😱','Acertou se vai ter gol contra do São Paulo? Sim ou não','+7')
    +linha('🧱','Baliza zero: acertou se o São Paulo toma gol? Sim ou não','+3')
    +'<p class="hab-note">Cada pergunta vale sozinha e <b>soma</b>! Exemplo: falou 2 a 0 e foi 2 a 0? Placar exato +10, vitória +5, baliza zero +3… já são 18 pontos. Num jogo só dá para fazer até <b>60 pontos</b>.</p>'
    +'<p class="hab-note">🎩 No hat-trick você escolhe o jogador ou marca “não vai ter hat-trick”. Acertou, são +20.</p>'
    +'<p class="hab-note">⏰ Pode mudar o palpite até a bola rolar. Depois, trava.</p>')
  +grupo('🏅 Check-in — dia de jogo',
    linha('📍','Disse onde vai assistir?','+5')
    +'<p class="hab-note">Vale só no dia do jogo, até 3 horas depois que ele começa. Uma vez por jogo.</p>')
  +grupo('🧠 Escalação que pontua',
    linha('👕','Cada titular que você acertou','+2')
    +'<p class="hab-note">Acertou os 11? São +22! Vale a escalação salva antes do jogo começar.</p>')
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
 return '<div class="rit-strip-wrap"><div class="rit-strip-head rit-strip-head--sem-titulo">'
  +'<button type="button" class="rit-rules-link" data-rit-regras>📜 Regras e pontuação</button></div>'
  +'<div class="rit-strip rit-strip--3">'
  +'<button type="button" class="rit-card" data-rit-go="bolao"><span>🎯</span><b>Bolão</b><small>Palpite aberto</small></button>'
  +'<button type="button" class="rit-card" data-rit-sheet="checkin"><span>🏅</span><b>Check-in</b><small>Dia de jogo</small></button>'
  +'<button type="button" class="rit-card" data-rit-go="escalacao"><span>🧠</span><b>Escalação</b><small>Monte a sua</small></button>'
  +'</div></div>';
}
function bindStrip(el){
 el.querySelectorAll('[data-rit-go]').forEach(function(b){b.addEventListener('click',function(){
  var go=b.getAttribute('data-rit-go');
  location.hash=go==='escalacao'?'#/escalacao':'#/comunidade/'+go;});});
 el.querySelectorAll('[data-rit-sheet]').forEach(function(b){b.addEventListener('click',function(){openCheckin();});});
 var r=el.querySelector('[data-rit-regras]');if(r)r.addEventListener('click',function(){location.hash='#/comunidade/regras';});
}

App.ritual={stripHtml:stripHtml,bindStrip:bindStrip,renderBolao:renderBolao,renderQuiz:renderQuiz,renderRegras:renderRegras,openCheckin:openCheckin,openNotas:openNotas,award:award,totals:totals,settle:settle};
/* link antigo do Hábito cai na Comunidade */
if((location.hash||'').indexOf('habito')>=0)try{history.replaceState(null,'','#/comunidade');}catch(e){}
window.addEventListener('hashchange',function(){
 if((location.hash||'').replace(/^#\/?/,'')==='habito')location.hash='#/comunidade';});
})();

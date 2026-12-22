/* FanHub — onboarding, lembrete do ritual e resumo do dia (2026-12-22)
   Itens aprovados pelo Zed da análise do relatório do Cláudio.
   Estado local nesta fase (como o resto da Comunidade); sem cota nova:
   tudo lê o seed já existente. Push real segue pendente da sessão
   guiada (VAPID) — aqui o aviso é dentro do app. */
(function () {
'use strict';
var App = window.App; if (!App) return;
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function lsGet(k){try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function userKey(base){var u=App.data&&App.data.getUser&&App.data.getUser();return base+(u&&u.id?'-'+u.id:'');}
function matchKey(m){return m?(m.homeTeam+' x '+m.awayTeam+' '+String(m.startsAt).slice(0,10)):'';}
function fmtTime(ms){var m=Math.max(0,Math.round(ms/60000));if(m<60)return m+' min';var h=Math.floor(m/60);return h+'h'+(m%60?String(m%60).padStart(2,'0'):'');}

/* ---------- 1) Onboarding com primeira ação ---------- */
function maybeOnboarding(seed){
  var key=userKey('spp-onboarding-v1');
  if(lsGet(key))return;
  var app=document.getElementById('app');
  if(!app||app.hidden)return; /* espera o splash sair */
  if(document.querySelector('.fh-onb'))return;
  var next=seed&&seed.home&&seed.home.nextMatch;
  var kick=next&&next.startsAt?new Date(next.startsAt).getTime():0;
  var ritualOpen=kick&&Date.now()>=kick-12*3600*1000&&Date.now()<kick;
  var name=(App.data.getDisplayName&&App.data.getDisplayName())||'';
  var first=name?String(name).trim().split(/\s+/)[0]:'';
  var action=ritualOpen
    ?{label:'Fazer meu check-in do jogo',hash:'#/comunidade',sub:'O jogo está chegando: garanta seus pontos e entre no clima.'}
    :{label:'Entrar na Resenha',hash:'#/comunidade/resenha',sub:'A conversa da torcida, todo dia. Chega mais e se apresenta.'};
  var el=document.createElement('div');
  el.className='fh-onb';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  el.setAttribute('aria-label','Boas-vindas ao FanHub');
  el.innerHTML='<div class="fh-onb-card">'
    +'<p class="fh-onb-eyebrow">FANHUB · SÃO PAULO FC</p>'
    +'<h2>'+(first?'Salve, '+esc(first)+'!':'Salve, torcedor!')+'</h2>'
    +'<p class="fh-onb-sub">Aqui você vive o Tricolor com a torcida: notícias de quem cobre o São Paulo, bolão, escalação e a Comunidade.</p>'
    +'<p class="fh-onb-first"><b>Primeiro passo:</b> '+esc(action.sub)+'</p>'
    +'<button type="button" class="fh-onb-go">'+esc(action.label)+'</button>'
    +'<button type="button" class="fh-onb-skip">Agora não, só olhar</button>'
    +'</div>';
  document.body.appendChild(el);
  function done(go){
    lsSet(key,{done:true,at:Date.now(),action:go?action.hash:'skip'});
    el.remove();
    if(go)location.hash=action.hash;
  }
  el.querySelector('.fh-onb-go').addEventListener('click',function(){done(true);});
  el.querySelector('.fh-onb-skip').addEventListener('click',function(){done(false);});
}

/* ---------- pergunta de saída (painel Minha assinatura) ----------
   Sem cobrança ligada ainda: a pergunta fica pronta no ponto certo,
   sem inventar fluxo de cancelamento. Resposta salva no aparelho. */
function maybeExitQuestion(){
  var box=document.querySelector('[data-subscription-box]');
  if(!box||box.querySelector('.fh-exit'))return;
  if(!box.textContent||box.textContent.indexOf('Verificando')>=0)return;
  var key=userKey('spp-exit-feedback-v1');
  var saved=lsGet(key);
  var div=document.createElement('div');
  div.className='fh-exit';
  if(saved&&saved.reason){
    div.innerHTML='<p><b>Obrigado por contar.</b> Sua resposta ficou registrada: “'+esc(saved.reason)+'”.</p>';
  }else{
    var opts=['Pouco conteúdo','Não uso a Comunidade','Preço','Problemas no app','Outro motivo'];
    div.innerHTML='<p><b>Pensando em sair um dia?</b> Conta pra gente o que faltou — é um toque só.</p>'
      +'<div class="fh-exit-opts">'+opts.map(function(o){
        return '<button type="button" data-fh-exit="'+esc(o)+'">'+esc(o)+'</button>';}).join('')+'</div>';
    div.querySelectorAll('[data-fh-exit]').forEach(function(b){
      b.addEventListener('click',function(){
        lsSet(key,{reason:b.getAttribute('data-fh-exit'),at:Date.now()});
        maybeExitQuestionRefresh(div);
      });
    });
  }
  box.appendChild(div);
}
function maybeExitQuestionRefresh(div){
  var saved=lsGet(userKey('spp-exit-feedback-v1'));
  if(div&&saved)div.innerHTML='<p><b>Obrigado por contar.</b> Sua resposta ficou registrada: “'+esc(saved.reason)+'”.</p>';
}

/* ---------- 2) Lembrete “salvador” do ritual ---------- */
var RITUALS=[
  {id:'escalacao',label:'Escalação do bolão',closeMin:120,remindBeforeCloseMin:120,hash:'#/comunidade/escalacao-bolao',
   done:function(s,mk){return !!(s.betLineup&&s.betLineup[mk]);}},
  {id:'bolao',label:'Bolão',closeMin:30,remindBeforeCloseMin:90,hash:'#/comunidade/bolao',
   done:function(s,mk){return !!(s.bolao&&s.bolao[mk]&&s.bolao[mk].home!=null);}},
  {id:'checkin',label:'Check-in',closeMin:0,remindBeforeCloseMin:60,hash:'#/comunidade',
   done:function(s,mk){return !!(s.checkins&&s.checkins[mk]);}}
];
function maybeRitualReminder(seed){
  if(document.body.classList.contains('chat-open'))return; /* nunca dentro da conversa */
  if(document.querySelector('.fh-remind')||document.querySelector('.fh-onb'))return;
  var next=seed&&seed.home&&seed.home.nextMatch;
  if(!next||!next.startsAt||next.timeTbd)return; /* sem hora confirmada, sem lembrete inventado */
  var kick=new Date(next.startsAt).getTime(),now=Date.now();
  if(now<kick-12*3600*1000||now>=kick)return; /* respeita a janela de abertura */
  var mk=matchKey(next);
  var state=lsGet('spp-habito-v1')||{};
  var shown=lsGet('spp-ritual-reminders-v1')||{};
  for(var i=0;i<RITUALS.length;i++){
    var r=RITUALS[i];
    var close=kick-r.closeMin*60000;
    if(now>=close)continue;
    if(now<close-r.remindBeforeCloseMin*60000)continue;
    if(r.done(state,mk))continue; /* some quando a ação é feita */
    if(shown[mk+':'+r.id])continue; /* no máximo um por ritual por jogo */
    showReminder(r,mk,close);
    return;
  }
}
function showReminder(r,mk,close){
  var el=document.createElement('div');
  el.className='fh-remind';el.setAttribute('role','status');
  el.innerHTML='<span class="fh-remind-ico" aria-hidden="true">⏰</span>'
    +'<p><b>'+esc(r.label)+' fechando</b> — faltam '+fmtTime(close-Date.now())+' e você ainda não fez.</p>'
    +'<button type="button" class="fh-remind-go">Fazer agora</button>'
    +'<button type="button" class="fh-remind-x" aria-label="Dispensar lembrete">×</button>';
  document.body.appendChild(el);
  function mark(){var s=lsGet('spp-ritual-reminders-v1')||{};s[mk+':'+r.id]=Date.now();lsSet('spp-ritual-reminders-v1',s);}
  el.querySelector('.fh-remind-go').addEventListener('click',function(){mark();el.remove();location.hash=r.hash;});
  el.querySelector('.fh-remind-x').addEventListener('click',function(){mark();el.remove();});
}

/* ---------- 3) Resumo de notícias do dia: selo flutuante + popup ----------
   Pedido do Zed (2026-12-22): nada de card na Home empurrando as
   notícias. Selo vermelho flutuante sobreposto entre o topo e o
   primeiro card, só na janela 19h–07h (America/Sao_Paulo) para
   TODOS, inclusive admin (pedido do Zed 2026-12-22: de dia não
   aparece nem para ele), com x discreto que dispensa naquela
   janela/noite. Surge e some sozinho (tick de 1 min). */
function spNow(){
  try{
    var parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',
      year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hour12:false})
      .formatToParts(new Date());
    var o={};parts.forEach(function(x){o[x.type]=x.value;});
    return {date:o.year+'-'+o.month+'-'+o.day,hour:parseInt(o.hour,10)%24};
  }catch(e){var d=new Date();return {date:d.toISOString().slice(0,10),hour:d.getHours()};}
}
function resumoItems(seed){
  var news=(seed&&Array.isArray(seed.news))?seed.news.slice():[];
  news.sort(function(a,b){return String(b.publishedAt||'').localeCompare(String(a.publishedAt||''));});
  var seen={},used={},items=[];
  function key(n){return String(n.sourceUrl||'')+'|'+String(n.headline||'');}
  for(var i=0;i<news.length&&items.length<10;i++){
    var n=news[i];if(!n.headline||used[key(n)])continue;
    var src=n.sourceName||'';
    if(seen[src]>=2)continue; /* variedade de fontes, sem dedupe por assunto */
    seen[src]=(seen[src]||0)+1;used[key(n)]=1;items.push(n);
  }
  /* faltou variedade: completa com as mais recentes, sem repetir a materia */
  for(var j=0;j<news.length&&items.length<10;j++){
    var m=news[j];if(!m.headline||used[key(m)])continue;
    used[key(m)]=1;items.push(m);
  }
  return items;
}
function resumoPopupHtml(seed){
  var items=resumoItems(seed);
  if(!items.length)return '';
  var html='<div class="fh-resumo-head"><h2>Resumo de notícias do dia</h2><span>1 minuto · com fontes</span></div>';
  var last=seed.home&&seed.home.lastResult;
  if(last&&last.status==='finished'&&last.homeScore!=null&&last.startsAt
     &&Date.now()-new Date(last.startsAt).getTime()<48*3600*1000){
    html+='<p class="fh-resumo-posjogo"><b>Pós-jogo:</b> '+esc(last.homeTeam)+' '+last.homeScore
      +' × '+last.awayScore+' '+esc(last.awayTeam)
      +(last.competition?' · '+esc(last.competition):'')+'</p>';
  }
  html+='<ol class="fh-resumo-list">'+items.map(function(n){
    var sum=n.summary?String(n.summary):'';
    if(sum.length>180)sum=sum.slice(0,177).trim()+'…';
    return '<li><a href="'+esc(n.sourceUrl||'#/noticias')+'" target="_blank" rel="noopener">'
      +'<b>'+esc(n.headline)+'</b>'+(sum?'<span>'+esc(sum)+'</span>':'')
      +'<small>'+esc(n.sourceName||'Fonte')+' · ler na fonte</small></a></li>';
  }).join('')+'</ol>';
  return html;
}
function openResumoPopup(seed){
  if(document.querySelector('.fh-resumo-pop'))return;
  var el=document.createElement('div');
  el.className='fh-resumo-pop';el.setAttribute('role','dialog');
  el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Resumo de notícias do dia');
  el.innerHTML='<div class="fh-resumo-card">'
    +'<button type="button" class="fh-resumo-close" aria-label="Fechar resumo">×</button>'
    +resumoPopupHtml(seed)+'</div>';
  document.body.appendChild(el);
  function close(){el.remove();document.removeEventListener('keydown',onKey);}
  function onKey(e){if(e.key==='Escape')close();}
  el.querySelector('.fh-resumo-close').addEventListener('click',close);
  el.addEventListener('click',function(e){if(e.target===el)close();});
  document.addEventListener('keydown',onKey);
}
var resumoHiddenSession=false;
function maybeResumo(seed){
  var home=document.querySelector('#screen-home');
  var old=home&&home.querySelector('.fh-resumo');if(old)old.remove(); /* card antigo fora */
  if(!home||home.hidden)return;
  var now=spNow();
  var inWindow=now.hour>=19||now.hour<7;
  /* chave da noite: depois da meia-noite continua a janela que
     abriu às 19h do dia anterior (dispensar vale a noite toda) */
  var winKey=now.date;
  if(now.hour<7){var d=new Date(now.date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-1);winKey=d.toISOString().slice(0,10);}
  var dismissed=lsGet(userKey('spp-resumo-dismissed-v1'));
  var show=inWindow&&!(dismissed&&dismissed.date===winKey);
  var seal=home.querySelector('.fh-resumo-selo');
  if(!show||!resumoItems(seed).length){if(seal)seal.remove();return;}
  if(seal)return;
  seal=document.createElement('div');
  seal.className='fh-resumo-selo';
  seal.innerHTML='<button type="button" class="fh-resumo-selo-main" aria-haspopup="dialog">'
    +'Resumo de notícias do dia <svg class="fh-chev-down" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 9.5 12 16.5 19 9.5"/></svg></button>'
    +'<button type="button" class="fh-resumo-selo-x" aria-label="Fechar resumo de hoje">×</button>';
  home.appendChild(seal);
  seal.querySelector('.fh-resumo-selo-main').addEventListener('click',function(){openResumoPopup(seed);});
  seal.querySelector('.fh-resumo-selo-x').addEventListener('click',function(){
    resumoHiddenSession=true;
    lsSet(userKey('spp-resumo-dismissed-v1'),{date:winKey});
    seal.remove();
  });
}

/* ---------- arranque ---------- */
var seedCache=null;
function tick(){
  if(!seedCache)return;
  maybeOnboarding(seedCache);
  maybeRitualReminder(seedCache);
  maybeResumo(seedCache);
  maybeExitQuestion();
}
function init(){
  if(!App.data||!App.data.loadSeed)return;
  App.data.loadSeed().then(function(seed){
    seedCache=seed;
    /* espera o splash (até ~7,5s) para o onboarding não competir */
    var tries=0;
    var iv=setInterval(function(){
      tries++;
      var app=document.getElementById('app');
      if((app&&!app.hidden)||tries>20){clearInterval(iv);tick();}
    },500);
    setInterval(tick,60000);
    window.addEventListener('hashchange',function(){setTimeout(tick,350);});
    if('MutationObserver' in window){
      var t=null;
      new MutationObserver(function(){
        if(t)return;
        t=setTimeout(function(){t=null;maybeResumo(seedCache);maybeExitQuestion();},250);
      }).observe(document.body,{childList:true,subtree:true});
    }
  }).catch(function(){});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
else init();
})();

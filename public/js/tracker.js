/* FanHub Tracker — camada de eventos pronta para o Zed Tracker.
   Contrato: cada evento = {event, ts, session_id, anon_id, page, route, props, utm, referrer}
   Sem dados pessoais: nunca e-mail, nome ou conteúdo de mensagens.
   Envio: se window.FH_TRACKER_ENDPOINT estiver definido (ou localStorage
   'fh-tracker-endpoint'), faz POST JSON (sendBeacon/fetch) em lote.
   Sem endpoint, guarda fila local com teto duro para não estourar nada. */
(function(){
'use strict';
var MAX_QUEUE=300, MAX_PER_SESSION=500, BATCH=20;
var sent=0;
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
function uid(){return 'xxxxxxxxxxxx'.replace(/x/g,function(){return (Math.random()*16|0).toString(16)})+Date.now().toString(36)}
var anon=ls('fh-anon-id'); if(!anon){anon=uid();ls('fh-anon-id',anon)}
var session=uid();
/* UTM: captura na entrada, persiste a primeira e a última origem */
var q=new URLSearchParams(location.search), utm={}, has=false;
['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function(k){
  var v=q.get(k); if(v){utm[k.slice(4)]=v.slice(0,120);has=true}});
if(has){ls('fh-utm-last',JSON.stringify(utm)); if(!ls('fh-utm-first'))ls('fh-utm-first',JSON.stringify(utm));}
else{try{utm=JSON.parse(ls('fh-utm-last')||'{}')}catch(e){utm={}}}
var referrer=(document.referrer||'').slice(0,300);
function endpoint(){return window.FH_TRACKER_ENDPOINT||ls('fh-tracker-endpoint')||''}
function queue(){try{return JSON.parse(ls('fh-event-queue')||'[]')}catch(e){return[]}}
function flush(){
  var ep=endpoint(); if(!ep)return;
  var all=queue(); if(!all.length)return;
  var batch=all.slice(0,BATCH), body=JSON.stringify({source:'fanhub',events:batch});
  var done=function(ok){if(ok){ls('fh-event-queue',JSON.stringify(queue().slice(batch.length)));if(queue().length)flush()}};
  if(navigator.sendBeacon&&navigator.sendBeacon(ep,new Blob([body],{type:'application/json'}))){done(true);return}
  fetch(ep,{method:'POST',headers:{'Content-Type':'application/json'},body:body,keepalive:true})
    .then(function(r){done(r.ok)}).catch(function(){done(false)});
}
function clean(props){var o={};if(!props)return o;
  Object.keys(props).slice(0,20).forEach(function(k){
    if(/email|nome|name|senha|password|texto|mensagem|message/i.test(k))return;
    var v=props[k]; if(typeof v==='string')v=v.slice(0,160);
    if(typeof v==='number'||typeof v==='boolean'||typeof v==='string')o[k]=v});
  return o}
function track(event,props){
  if(sent>=MAX_PER_SESSION)return; sent++;
  var ev={event:String(event).slice(0,64),ts:new Date().toISOString(),
    session_id:session,anon_id:anon,
    page:location.pathname,route:location.hash||'',
    props:clean(props),utm:utm,referrer:referrer};
  var all=queue(); all.push(ev);
  if(all.length>MAX_QUEUE)all=all.slice(all.length-MAX_QUEUE);
  ls('fh-event-queue',JSON.stringify(all));
  if(window.FH_TRACKER_DEBUG)console.log('[fh-track]',ev);
  flush();
}
window.FH=window.FH||{}; window.FH.track=track; window.FH.flushEvents=flush;
/* Pageview + cada rota/tela (hash) */
function screen(){
  var route=location.hash.replace(/^#\/?/,'').split('/')[0]||'inicio';
  track('screen_view',{screen:route,path:location.pathname});
}
track('page_view',{title:document.title});
screen();
window.addEventListener('hashchange',screen);
/* Cliques em cada cantinho: delegação global, classifica pelo contexto */
function slug(s){return (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,48)}
document.addEventListener('click',function(e){
  var el=e.target.closest('a,button,[role=button],[data-track]');
  if(!el)return;
  var label=slug(el.getAttribute('data-track')||el.getAttribute('aria-label')||el.textContent);
  var href=el.getAttribute('href')||'';
  var kind='click';
  if(/instagram\.com/.test(href))kind='click_instagram';
  else if(/youtube\.com|youtu\.be/.test(href))kind='click_youtube';
  else if(/(^|\/\/)(x\.com|twitter\.com)/.test(href))kind='click_x';
  else if(/threads\./.test(href))kind='click_threads';
  else if(/ticket|ingresso/i.test(href+label))kind='click_ingressos';
  else if(/login/.test(href))kind='click_login';
  else if(/assinar|assinatura|planos/.test(label))kind='click_assinar';
  else if(el.closest('.bottom-nav'))kind='click_menu_inferior';
  else if(el.closest('[class*=comunidade],[class*=chat]'))kind='click_comunidade';
  else if(el.closest('[class*=noticia],[class*=news]'))kind='click_noticia';
  else if(el.closest('[class*=video],[class*=youtube]'))kind='click_video';
  else if(el.closest('[class*=escalacao],[class*=pitch],[class*=campo]'))kind='click_escalacao';
  else if(el.closest('[class*=bolao],[class*=ritual],[class*=checkin]'))kind='click_ritual';
  var host=''; try{host=href?new URL(href,location.href).hostname:''}catch(_){}
  track(kind,{label:label,host:host,route:location.hash||''});
},true);
/* Seções da Home vistas (quando existirem na tela) */
if('IntersectionObserver' in window){
  var seen={}, io=new IntersectionObserver(function(es){
    es.forEach(function(en){if(!en.isIntersecting)return;
      var id=en.target.id||slug(en.target.className);
      if(id&&!seen[id]){seen[id]=1;track('section_view',{section:id})}});
  },{threshold:.35});
  var watch=function(){document.querySelectorAll('section[id],section[class]').forEach(function(s){io.observe(s)})};
  setTimeout(watch,800); window.addEventListener('hashchange',function(){setTimeout(watch,800)});
}
/* Funil: formulários (login/assinatura) sem capturar valores */
document.addEventListener('submit',function(e){
  track('form_submit',{form:slug(e.target.id||e.target.className||'form')});
},true);
document.addEventListener('visibilitychange',function(){
  if(document.visibilityState==='hidden'){track('session_pause',{});flush()}
});
flush();
})();

/* COMUNIDADE — chat da torcida (2026-12-21, ordem do Zed)
   Esqueleto familiar estilo mensageiro (lista de conversas +
   balões), identidade FanHub branco/vermelho. Camada de dados
   com adaptador: tenta Supabase (tabelas chat_* da migração);
   sem tabelas/servidor, modo PRÉVIA LOCAL persistido neste
   aparelho, sinalizado na UI. Sem usuários falsos: exemplos
   são do Santo Paulo e marcados como exemplo. */
(function(){
'use strict';
var App=window.App; if(!App||!App.registerScreen) return;
var LS='fanhub-chat-v1', UNREAD='fanhub-chat-unread-v1';
/* Salas e ordem fixa (Zed, 2026-12-21 v7/v8): Avisos e Resenha
   fixadas no topo; uma sala por campeonato; Sala do jogo sempre
   por último.
   DATAS DOS CAMPEONATOS (config única — ajustar aqui se CBF/
   Conmebol mudar; calendário oficial 2027 pesquisado 2026-12-21):
   Paulista 10/01/2027 · Brasileirão 27/01/2027 · Copa do Brasil:
   São Paulo entra na 5ª fase, semana de 24/02/2027 · Sul-Americana
   03/03/2027. A sala mostra cronômetro até startsAt e DESTRANCA
   SOZINHA quando a data chega (locked:true + startsAt futuro).
   Para destrancar antes, locked:false (servidor: is_locked=false). */
var ROOMS=[
 {id:'avisos',name:'Avisos',desc:'Recados oficiais do FanHub',avatar:'📣',adminOnly:true,pinned:true,
  about:'Canal oficial do FanHub: novidades do aplicativo, mudanças importantes e recados da administração. Só a administração posta aqui; todo assinante lê.'},
 {id:'resenha',name:'Resenha',desc:'A conversa geral da torcida',avatar:'😂',pinned:true,
  about:'A conversa geral da torcida, todo dia: São Paulo em pauta, papo livre, figurinha, meme e zoeira saudável entre são-paulinos.'},
 {id:'paulista',name:'Paulista',desc:'Campeonato Paulista',avatar:'🏆',campeonato:true,comp:'Campeonato Paulista',locked:true,startsAt:'2027-01-10T00:00:00-03:00',compStartsAt:'2027-01-10T00:00:00-03:00',spLabel:'São Paulo estreia em',
  about:'A sala do Campeonato Paulista: abre quando o campeonato começar, para acompanhar o Tricolor rodada a rodada.'},
 {id:'copa-do-brasil',name:'Copa do Brasil',desc:'Copa do Brasil',avatar:'🏆',campeonato:true,comp:'Copa do Brasil',locked:true,startsAt:'2027-02-24T00:00:00-03:00',compStartsAt:'2027-01-06T00:00:00-03:00',spLabel:'São Paulo entra em',
  about:'A sala da Copa do Brasil: abre quando o campeonato começar, jogo a jogo do mata-mata.'},
 {id:'sul-americana',name:'Sul-Americana',desc:'Copa Sul-Americana',avatar:'🌎',campeonato:true,comp:'Copa Sul-Americana',locked:true,startsAt:'2027-03-03T00:00:00-03:00',compStartsAt:'2027-03-03T00:00:00-03:00',spNote:'São Paulo entra na fase de grupos (abril)',
  about:'A sala da Sul-Americana: abre quando o campeonato começar, para acompanhar a campanha continental do Tricolor.'},
 {id:'brasileirao',name:'Brasileirão',desc:'Campeonato Brasileiro',avatar:'🇧🇷',campeonato:true,comp:'Brasileirão Série A',locked:true,startsAt:'2027-01-27T00:00:00-03:00',compStartsAt:'2027-01-27T00:00:00-03:00',spLabel:'São Paulo estreia em',
  about:'A sala do Brasileirão: abre quando o campeonato começar, rodada a rodada na briga pelo título.'},
 {id:'sala-do-jogo',name:'Sala do jogo',desc:'A sala do próximo jogo',avatar:'⚽',jogo:true,
  about:'A sala do próximo jogo: abre 12 horas antes da partida e fecha 24 horas depois. Palpite, monte seu time e comemore com a torcida.'}];
function roomDef(id){return ROOMS.filter(function(r){return r.id===id;})[0];}
function roomLocked(r){
 if(r.campeonato)return !!r.locked&&(!r.startsAt||Date.now()<new Date(r.startsAt).getTime());
 if(r.jogo)return jogoState().state!=='open';
 return false;}
var RULES=['Respeito sempre: sem xingamento, ataque pessoal ou preconceito.',
 'Sem spam, propaganda ou divulgação sem autorização da administração.',
 'Sem conteúdo ilegal, pirataria ou material ofensivo.',
 'Texto, foto, áudio e figurinha — sem vídeo.',
 'O histórico da conversa apaga em 48 horas (Avisos fica).',
 'Quem desobedecer pode ser silenciado ou removido. Está nas regras do grupo. 🇾🇪'];
var EMOJI_CATS=[
 {id:'recentes',label:'🕘 Recentes',items:[]},
 {id:'carinhas',label:'😀 Carinhas',items:'😀 sorriso feliz|😁 alegria|😂 risada chorando rir|🤣 gargalhada|😊 fofo|😍 apaixonado amor|🥰 carinho|😘 beijo|😎 oculos estilo|🤩 estrela olhos|🥳 festa|😏 malicia|😌 alivio|😴 sono dormindo|🤤 babando|😜 lingua|🤪 maluco|😝 lingua olho|🤑 dinheiro|🤗 abraco|🤔 pensando duvida|🤨 desconfiado|😐 serio|😑 sem graca|🙄 revirando olhos|😬 tenso|🤐 calado segredo|🤫 silencio|🥱 bocejo cansado|😪 cansado|😷 mascara doente|🤒 doente febre|🤕 machucado|🥴 tonto bebado|😵 zonzo|🤯 cabeca explodindo choque|🥺 pidão fofo|😢 choro triste|😭 chorando muito|😱 grito medo susto|😤 raiva bufando|😡 raiva bravo|🤬 xingando palavrão|😈 diabo malvado|💀 caveira morto|💩 coco|🤡 palhaco|👻 fantasma|👽 alien|🤖 robo|🎃 abobora halloween|😺 gato|🙈 macaco nao vejo|🙉 nao ouco|🙊 nao falo'},
 {id:'gestos',label:'👍 Gestos',items:'👍 positivo joinha|👎 negativo|👏 palmas aplauso|🙌 maos comemorar|🙏 rezando obrigado por favor|🤝 aperto mao acordo|💪 forca musculo|👊 soco|✊ punho|🤜 soco direita|🤛 soco esquerda|✌️ paz vitoria|🤞 dedos cruzados sorte|🤟 te amo|🤘 rock|👌 ok perfeito|🤏 pouquinho|👈 esquerda apontar|👉 direita apontar|👆 cima|👇 baixo|☝️ um|✋ mao parar|🤚 mao levantada|🖐️ mao aberta|👋 tchau oi|🤙 liga shaka|🫡 continencia respeito|👀 olhos olhando|🧠 cerebro|🦵 perna|🦶 pe|👂 orelha|👃 nariz|👄 boca|🫂 abraco pessoas|👤 pessoa|👥 pessoas|🗣️ falando|💃 dancando|🕺 dancando homem|🧎 ajoelhado|🏃 correndo|🚶 andando'},
 {id:'coracoes',label:'❤️ Corações',items:'❤️ coracao vermelho amor|🤍 branco|🖤 preto|💔 partido quebrado|❤️‍🔥 fogo paixao|💖 brilhante|💗 crescendo|💓 batendo|💞 girando|💕 dois|💟 decoracao|💌 carta amor|💋 beijo labios|💘 flecha cupido|💝 presente|🧡 laranja|💛 amarelo|💚 verde|💙 azul|💜 roxo|🤎 marrom|🩷 rosa|🩵 azul claro|🩶 cinza|♥️ naipe copas|♦️ ouros|♠️ espadas|♣️ paus'},
 {id:'futebol',label:'⚽ Futebol',items:'⚽ bola futebol|🏆 trofeu campeao taca|🥇 ouro primeiro|🥈 prata|🥉 bronze|🏅 medalha|🎖️ medalha militar|👟 chuteira tenis|🧤 luva goleiro|🥅 gol rede|🏟️ estadio morumbi|📣 megafone torcida|🎺 trompete|🥁 tambor bateria|🚩 bandeira|🏁 bandeira quadriculada|🇾🇪 sao paulo tricolor|🔴 vermelho circulo|⚪ branco circulo|⚫ preto circulo|🔥 fogo|⭐ estrela|🌟 estrela brilhante|✨ brilho|💥 explosao|⚡ raio|🎉 festa confete|🎊 confete|🎆 fogos|🧨 bombinha|🏀 basquete|🏐 volei|🎾 tenis|🏈 futebol americano|⚾ beisebol|🥊 boxe luva|🏋️ peso academia|🚴 bicicleta|🏊 natacao|🎯 alvo dardo|🎲 dado|🃏 carta coringa'},
 {id:'comida',label:'🍺 Comida',items:'🍺 cerveja chopp|🍻 brindando cerveja|🥂 brinde taca|🍷 vinho|🥃 whisky|🍾 champanhe|🍕 pizza|🍔 hamburguer lanche|🍟 batata frita|🌭 cachorro quente|🍖 carne churrasco|🥩 bife|🍗 frango|🍿 pipoca|🥜 amendoim|🧀 queijo|🍞 pao|🥐 croissant|🍰 bolo|🎂 aniversario bolo|🍦 sorvete|🍫 chocolate|🍬 bala doce|☕ cafe|🧉 chimarrao mate|🥤 refrigerante suco|🧃 caixinha suco|🍎 maca|🍌 banana|🍓 morango|🍇 uva|🍉 melancia|🍍 abacaxi|🥑 abacate|🌽 milho|🥓 bacon|🍳 ovo frito|🍝 macarrao|🍣 sushi'},
 {id:'objetos',label:'📱 Objetos',items:'📱 celular telefone|💻 computador notebook|📺 tv televisao|📸 camera foto|📷 camera|🎥 filmadora video|🎤 microfone|🎧 fone ouvido|🔊 som alto|🔇 mudo silencio|💡 lampada ideia|🔋 bateria|🔌 tomada|💰 dinheiro saco|💵 dolar nota|💸 dinheiro voando|💳 cartao|🎁 presente|🎈 balao|🔑 chave|🔒 cadeado trancado|🔓 aberto|⏰ relogio despertador|⌚ relogio pulso|📅 calendario|📌 alfinete fixado|📎 clipe anexo|✂️ tesoura|🔨 martelo|🛠️ ferramentas|🚗 carro|🚌 onibus|✈️ aviao viagem|🚀 foguete|🏠 casa|🌧️ chuva|☀️ sol|🌙 lua|🌈 arco iris|❄️ neve frio|🌊 onda mar|🌴 palmeira|🐶 cachorro|🐱 gato|🦁 leao|🐯 tigre|🦅 aguia|🐴 cavalo'},
 {id:'simbolos',label:'✅ Símbolos',items:'✅ certo check ok|✔️ check|❌ errado x|❎ x quadrado|➕ mais|➖ menos|✖️ multiplicar|➗ dividir|❓ pergunta duvida|❗ exclamacao|‼️ dupla|⁉️ pergunta exclamacao|💯 cem nota maxima|🔞 proibido menor|🚫 proibido|⛔ nao entre|⚠️ aviso cuidado|♻️ reciclar|🔔 sino notificacao|🔕 sino mudo|💬 balao conversa|💭 pensamento|🗯️ raiva balao|🔴 vermelho|🟠 laranja|🟡 amarelo|🟢 verde|🔵 azul|🟣 roxo|⚫ preto|⚪ branco|🟤 marrom|⬛ quadrado preto|⬜ branco|🔺 triangulo cima|🔻 baixo|▶️ play|⏸️ pausa|⏩ avancar|⏪ voltar|🔀 aleatorio|🔁 repetir|#️⃣ hashtag|*️⃣ asterisco|0️⃣ zero|1️⃣ um|2️⃣ dois|3️⃣ tres'}];
function emojiItems(cat){return typeof cat.items==='string'&&cat.items?cat.items.split('|').map(function(x){var i=x.indexOf(' ');return{e:x.slice(0,i),k:x.slice(i+1)};}):[];}
function emojiPanelHtml(){
 var q=(view.emojiSearch||'').toLowerCase().trim(),items=[],title='';
 if(q){EMOJI_CATS.forEach(function(c){emojiItems(c).forEach(function(it){if(it.k.indexOf(q)>=0)items.push(it.e);});});title='Resultados';}
 else if(view.emojiCat==='recentes'){items=(DB.emojiRecent||[]).slice();title='Recentes';
  if(!items.length){items=emojiItems(EMOJI_CATS[1]).map(function(it){return it.e;});title='Carinhas';}}
 else{var c=EMOJI_CATS.filter(function(x){return x.id===view.emojiCat;})[0]||EMOJI_CATS[1];
  items=emojiItems(c).map(function(it){return it.e;});title=c.label;}
 var tabs=EMOJI_CATS.map(function(c){return'<button type="button" class="chat-emoji-tab'+(!q&&view.emojiCat===c.id?' on':'')+'" data-emoji-cat="'+c.id+'">'+c.label+'</button>';}).join('');
 var grid=items.length?items.map(function(e){return'<button type="button" data-emoji="'+e+'" aria-label="Emoji '+e+'">'+e+'</button>';}).join('')
  :'<p class="chat-emoji-empty">Nenhum emoji encontrado.</p>';
 return '<div class="chat-panel chat-emoji-panel"><input type="search" class="chat-emoji-search" placeholder="Buscar emoji (ex.: fogo, cerveja, gol)" value="'+esc(view.emojiSearch||'')+'" data-emoji-search>'
  +'<div class="chat-emoji-tabs">'+tabs+'</div><div class="chat-emoji-title">'+esc(title)+'</div>'
  +'<div class="chat-emoji-grid">'+grid+'</div></div>';
}

var STICKERS=[
 {id:'santo-gol',label:'Santo Paulo comemorando',img:'/images/santo-paulo.jpg',emoji:'🎉'},
 {id:'fh',label:'FanHub',img:'/app/images/logo-fanhub-redonda.webp',emoji:'🇾🇪'},
 {id:'gol',label:'GOOOL!',emoji:'⚽🔥'},{id:'vamos',label:'Vamos, Tricolor!',emoji:'🇾🇪💪'},
 {id:'coracao',label:'Coração tricolor',emoji:'❤️🤍🖤'},{id:'trofeu',label:'É campeão',emoji:'🏆'}];
var ICON_MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15C6.99 11.36 6.58 11 6.09 11c-.61 0-1.09.52-1 1.13.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.09c3.02-.43 5.42-2.78 5.91-5.78.1-.61-.39-1.13-1-1.13z"/></svg>';
var ICON_DOWN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg>';
var ICON_SEND='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 20.4 21.85 12 3.4 3.6l-.01 6.53L17 12 3.39 13.87z"/></svg>';
var view={mode:'list',room:null,search:'',quote:null,menuFor:null,panel:null,filter:'',unreadMark:null,pendingScroll:null,atBottom:true,lastScrollTop:0,newBelow:0,drafts:{},cursors:{},emojiCat:'recentes',emojiSearch:''};
var match=null, serverMode=false, tickTimer=null, cdTimer=null;
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function uid(){return 'm'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
function me(){return (App.data&&App.data.getDisplayName&&App.data.getDisplayName())||'Você';}
function isAdmin(){return !!(App.data&&App.data.isAdmin&&App.data.isAdmin());}
function fmtTime(ts){var d=new Date(ts);return d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});}
function fmtDay(ts){var d=new Date(ts),t=new Date(),y=new Date(Date.now()-864e5);
 if(d.toDateString()===t.toDateString())return'Hoje';
 if(d.toDateString()===y.toDateString())return'Ontem';
 return d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});}
function linkify(t){return esc(t).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');}
function fmtDur(s){s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+('0'+(s%60)).slice(-2);}
function initials(n){return String(n||'?').trim().split(/\s+/).slice(0,2).map(function(w){return w[0];}).join('').toUpperCase();}
function avatarHtml(m){
 if(m.mine){var u=App.data&&App.data.getAvatarUrl&&App.data.getAvatarUrl();
  return '<span class="chat-msg-avatar">'+(u?'<img src="'+esc(u)+'" alt="">':esc(initials(me())))+'</span>';}
 if(m.author==='Santo Paulo')return '<span class="chat-msg-avatar"><img src="/images/santo-paulo.jpg" alt=""></span>';
 return '<span class="chat-msg-avatar">'+esc(initials(m.author))+'</span>';}
var idbP=null;
function idb(){if(!idbP)idbP=new Promise(function(res,rej){
 var q=indexedDB.open('fanhub-chat-audio',1);
 q.onupgradeneeded=function(){q.result.createObjectStore('audios');};
 q.onsuccess=function(){res(q.result);};q.onerror=function(){rej(q.error);};});return idbP;}
function audioPut(id,blob){return idb().then(function(db){return new Promise(function(res,rej){
 var tx=db.transaction('audios','readwrite');tx.objectStore('audios').put(blob,id);
 tx.oncomplete=res;tx.onerror=function(){rej(tx.error);};});});}
function audioGet(id){return idb().then(function(db){return new Promise(function(res,rej){
 var rq=db.transaction('audios').objectStore('audios').get(id);
 rq.onsuccess=function(){res(rq.result||null);};rq.onerror=function(){rej(rq.error);};});});}
function audioDel(id){idb().then(function(db){db.transaction('audios','readwrite').objectStore('audios').delete(id);}).catch(function(){});}

/* ---------- estado local ---------- */
function seedState(){
 var now=Date.now();
 function ex(room,text,min,extra){var m={id:uid()+room,room:room,author:'Santo Paulo',mine:false,text:text,ts:now-min*6e4,reactions:{}};if(extra)for(var k in extra)m[k]=extra[k];return m;}
 var s={rooms:{},mutes:[],reports:[],santo:0,seeded:true};
 ROOMS.forEach(function(r){s.rooms[r.id]={messages:[],pinnedId:null,slow:false};});
 s.rooms.avisos.messages=[ex('avisos','Bem-vindo à Comunidade do FanHub! 🇾🇪 Aqui é a casa da torcida tricolor.',180)];
 s.rooms.resenha.messages=[
  ex('resenha','Salve, torcida! Essa é a Resenha: a conversa geral todo dia. 😂',95),
  ex('resenha','Regra de ouro: respeito sempre, zoeira saudável pode. 🔴⚪⚫',94)];
 s.rooms['sala-do-jogo'].messages=[ex('sala-do-jogo','A Sala do jogo abre 12h antes da partida e fecha 24h depois. Prepara o palpite! ⚽',60)];
 try{localStorage.setItem(UNREAD,JSON.stringify({avisos:1,resenha:2}));}catch(e){}
 return s;
}
function load(){try{var raw=localStorage.getItem(LS);if(raw){var s=JSON.parse(raw);if(s&&s.rooms){
 /* v7: Arquibancada excluída (mensagens arquivadas, fora da lista);
    Jogo da semana vira Sala do jogo, mantendo as mensagens. */
 if(s.rooms.arquibancada){s.archived=s.archived||{};s.archived.arquibancada=s.rooms.arquibancada;delete s.rooms.arquibancada;}
 if(s.rooms['jogo-da-semana']&&!s.rooms['sala-do-jogo']){s.rooms['sala-do-jogo']=s.rooms['jogo-da-semana'];}
 delete s.rooms['jogo-da-semana'];
 if(s.lastRead){if(s.lastRead['jogo-da-semana'])s.lastRead['sala-do-jogo']=s.lastRead['jogo-da-semana'];
  delete s.lastRead.arquibancada;delete s.lastRead['jogo-da-semana'];}
 if(s.mutedRooms)s.mutedRooms=s.mutedRooms.filter(function(id){return !!roomDef(id);});
 ROOMS.forEach(function(r){if(!s.rooms[r.id])s.rooms[r.id]={messages:[],pinnedId:null,slow:false};
  (s.rooms[r.id].messages||[]).forEach(function(m){delete m.example;if(m.text)m.text=m.text.replace(/\s*\((mensagem de )?exemplo\)/g,'');});});
 return s;}}}catch(e){}
 var s=seedState();save(s);return s;}
function save(s){try{localStorage.setItem(LS,JSON.stringify(s));}catch(e){alert('Armazenamento do aparelho cheio: apague fotos antigas do chat.');}}
var DB=load();
if(!DB.mutedRooms)DB.mutedRooms=[];
if(!DB.emojiRecent)DB.emojiRecent=[];
function isMuted(id){return DB.mutedRooms.indexOf(id)>=0;}
/* Última lida por sala (Zed, v5): guardada local nesta etapa,
   pronta para o servidor (chat_reads). Sem registro, deriva do
   contador de não lidas que já existia. */
if(!DB.lastRead)DB.lastRead={};
function lastReadIdx(id){var ms=room(id).messages,lr=DB.lastRead[id],i;
 if(lr){for(i=ms.length-1;i>=0;i--)if(ms[i].id===lr)return i;return -1;}
 var n=Math.min(ms.length,Math.max(0,parseInt(readUnread()[id],10)||0));
 return ms.length-1-n;}
function unreadCount(id){var ms=room(id).messages,c=0;
 for(var k=lastReadIdx(id)+1;k<ms.length;k++)if(!ms[k].mine&&!ms[k].deleted)c++;
 return c;}
function firstUnreadId(id){var ms=room(id).messages;
 for(var k=lastReadIdx(id)+1;k<ms.length;k++)if(!ms[k].mine&&!ms[k].deleted)return ms[k].id;
 return null;}
function markRead(id){var ms=room(id).messages;
 DB.lastRead[id]=ms.length?ms[ms.length-1].id:null;save(DB);
 view.newBelow=0;App.communityUnread.setRoom(id,0);}
function syncUnread(){var u={};ROOMS.forEach(function(r){u[r.id]=unreadCount(r.id);});
 try{localStorage.setItem(UNREAD,JSON.stringify(u));}catch(e){}}
function room(id){return DB.rooms[id];}
function readUnread(){try{return JSON.parse(localStorage.getItem(UNREAD)||'{}')||{};}catch(e){return{};}}
App.communityUnread={
 get:function(){var u=readUnread(),t=0;ROOMS.forEach(function(r){t+=Math.max(0,parseInt(u[r.id],10)||0);});return t;},
 setRoom:function(id,n){var u=readUnread();u[id]=Math.max(0,parseInt(n,10)||0);
  try{localStorage.setItem(UNREAD,JSON.stringify(u));}catch(e){}App.communityUnread.refresh();},
 unreadCount:unreadCount,firstUnreadId:firstUnreadId,markRead:markRead,
 refresh:function(){var t=App.communityUnread.get();
  document.querySelectorAll('[data-community-badge]').forEach(function(el){el.textContent=t>99?'99+':String(t);el.hidden=t<=0;});}};

/* ---------- adaptador servidor (liga após migração) ---------- */
function probeServer(){
 if(serverMode||!App.data||!App.data.supa)return;
 try{App.data.supa().from('chat_rooms').select('id').limit(1).then(function(res){
  if(res&&!res.error){serverMode=true;}
 }).catch(function(){});}catch(e){}
}

/* ---------- janela da sala do jogo ---------- */
function matchWindow(){
 if(!match||!match.startsAt)return null;
 var start=new Date(match.startsAt).getTime();
 return{start:start,open:start-12*36e5,close:start+24*36e5};}
function jogoState(){
 var w=matchWindow();if(!w)return{state:'locked'}; /* sem jogo confirmado, trancada */
 var now=Date.now();
 if(now<w.open)return{state:'locked',w:w};
 if(now>w.close)return{state:'closed',w:w};
 return{state:'open',w:w};}
function fmtCountdown(target){
 var ms=Math.max(0,target-Date.now());
 var d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.floor(ms%36e5/6e4),s=Math.floor(ms%6e4/1e3);
 var p=function(n){return(n<10?'0':'')+n;};
 return (d>0?d+'d ':'')+p(h)+':'+p(m)+':'+p(s);}
function countdownText(){
 var j=jogoState();if(!j.w)return'';
 return fmtCountdown(j.state==='locked'?j.w.open:j.w.close);}
function matchName(){return match?match.homeTeam+' x '+match.awayTeam:'Próximo jogo';}

/* ---------- ações ---------- */
function pushMsg(roomId,msg){
 msg.id=msg.id||uid();msg.room=roomId;msg.ts=msg.ts||Date.now();
 msg.author=msg.author||me();msg.mine=msg.mine!==false;msg.reactions=msg.reactions||{};
 if(msg.mine&&!msg.status)msg.status='pending';
 room(roomId).messages.push(msg);
 if(msg.mine){DB.lastRead[roomId]=msg.id;view.pendingScroll='bottom';view.newBelow=0;}
 else if(view.mode==='chat'&&view.room===roomId){
  if(view.atBottom)DB.lastRead[roomId]=msg.id;else view.newBelow++;}
 save(DB);
 App.communityUnread.setRoom(roomId,unreadCount(roomId));
 if(msg.mine)confirmMsg(msg);
 return msg;}
/* Um tique só (Zed): pendente (relógio cinza) até confirmar o envio
   ao grupo; enviado = tique verde discreto. Sem tique de leitura.
   No servidor, a confirmação será a gravação no banco; na prévia
   local, a persistência no aparelho. Sem internet, fica pendente
   e confirma sozinho quando a conexão voltar. */
function confirmMsg(msg){
 if(navigator.onLine===false)return;
 setTimeout(function(){
  if(msg.status!=='pending')return;
  msg.status='sent';save(DB);
  if(window.__chatEl&&document.body.classList.contains('chat-open'))paint(window.__chatEl);
 },600);
}
window.addEventListener('online',function(){
 ROOMS.forEach(function(r){room(r.id).messages.forEach(function(m){
  if(m.mine&&m.status==='pending')confirmMsg(m);});});
});
function lastMsg(id){var ms=room(id).messages;return ms[ms.length-1];}
function preview(m){
 if(!m)return'Sem mensagens ainda';
 if(m.deleted)return'🚫 Mensagem apagada';
 if(m.kind==='image')return'📷 Foto';
 if(m.kind==='audio')return'🎤 Áudio'+(m.duration?' '+fmtDur(m.duration):'');
 if(m.kind==='sticker')return'🏷️ '+(m.label||'Figurinha');
 if(m.kind==='poll')return'📊 '+(m.poll?m.poll.q:'Enquete');
 if(m.kind==='lineup')return'📋 Escalação compartilhada';
 return (m.mine?'Você: ':'')+(m.text||'');}

/* ---------- render ---------- */
/* Navegação com histórico de verdade (v6): lista #/comunidade,
 conversa #/comunidade/<sala>, info #/comunidade/<sala>/info.
 O voltar do aparelho anda nessa pilha: info→conversa→lista→tela
 anterior. Tocar em Comunidade na barra sempre cai na lista. */
function routeKey(){return (location.hash||'').replace(/^#\/?/,'');}
function syncRoute(){
 var parts=routeKey().split('/');
 if(parts[0]!=='comunidade')return;
 var room=parts[1]||null, info=parts[2]==='info';
 if(room&&!ROOMS.some(function(r){return r.id===room;}))room=null;
 /* Sala trancada não entra pelo toque nem por link direto; o admin
    testa com toque longo na lista (view.adminPreview). */
 if(room&&roomLocked(roomDef(room))&&view.adminPreview!==room){
  room=null;info=false;
  if(routeKey()!=='comunidade')try{history.replaceState(null,'','#/comunidade');}catch(e){}
 }
 var key='comunidade'+(room?'/'+room+(info?'/info':''):'');
 if(view.routeKey===key)return;
 var prevRoom=view.room;
 view.routeKey=key;
 if(!room){view.mode='list';view.room=null;view.menuFor=null;view.unreadMark=null;view.newBelow=0;return;}
 if(prevRoom!==room||view.mode==='list'){
  view.search='';view.quote=null;view.panel=null;view.menuFor=null;
  var c=unreadCount(room);
  view.unreadMark=c>0?{room:room,firstId:firstUnreadId(room),count:c}:null;
  view.pendingScroll=c>0?'divider':'bottom';view.newBelow=0;view.atBottom=c<=0;
 }
 view.room=room;view.mode=info?'info':'chat';view.menuFor=null;
}
/* Deep-link direto numa conversa/info: monta a pilha lista→conversa
   (→info) para o voltar do aparelho não sair do app. */
(function(){
 var parts=routeKey().split('/');
 if(parts[0]==='comunidade'&&parts[1]&&ROOMS.some(function(r){return r.id===parts[1]&&!roomLocked(r);})){
  try{
   history.replaceState(null,'','#/comunidade');
   history.pushState(null,'','#/comunidade/'+parts[1]);
   if(parts[2]==='info')history.pushState(null,'','#/comunidade/'+parts[1]+'/info');
  }catch(e){}
 }
})();
function render(el){
 syncRoute();
 probeServer();
 if(App.data&&App.data.loadSeed)App.data.loadSeed().then(function(seed){
  if(seed&&seed.home&&seed.home.nextMatch){match=seed.home.nextMatch;paint(el);}}).catch(function(){});
 paint(el);
}
function paint(el){
 clearInterval(cdTimer);syncUnread();
 if(view.mode==='info'&&view.room)paintInfo(el);else if(view.mode==='chat'&&view.room)paintChat(el);else paintList(el);
 App.communityUnread.refresh();
}
function paintList(el){
 document.body.classList.remove('chat-open');
 var u=readUnread(),j=jogoState();
 var rows=ROOMS.map(function(r){
  var m=lastMsg(r.id),n=roomLocked(r)?0:unreadCount(r.id);
  var locked=roomLocked(r);
  var name=r.name;
  var sub;
  /* v10 (Zed): linhas separadas, sem cortar — Sala do jogo:
     título / jogo · data / cadeado + cronômetro. Campeonato:
     título / data em que o campeonato começa / cronômetro até
     a estreia/entrada do São Paulo. */
  if(r.jogo){
   sub='<span class="chat-row-line">'+esc(matchName())+(match&&match.startsAt?' · '+new Date(match.startsAt).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}):'')+'</span>'
    +'<span class="chat-row-line chat-row-line--cd">'+(j.state==='locked'?'🔒 Abre em <b data-cd>'+countdownText()+'</b>'
      :j.state==='closed'?'🔒 Sala encerrada':'🟢 Aberta · fecha em <b data-cd>'+countdownText()+'</b>')+'</span>';
  }else if(r.campeonato&&locked){
   var t0=r.startsAt?new Date(r.startsAt).getTime():0;
   var compDate=r.compStartsAt?new Date(r.compStartsAt).toLocaleDateString('pt-BR'):'';
   sub='<span class="chat-row-line">Começa em '+compDate+'</span>'
    +(r.spNote
      ?'<span class="chat-row-line chat-row-line--cd">🔒 Início do torneio em <b data-cd-to="'+t0+'">'+fmtCountdown(t0)+'</b></span>'
       +'<span class="chat-row-line">'+esc(r.spNote)+'</span>'
      :'<span class="chat-row-line chat-row-line--cd">🔒 '+(r.spLabel||'São Paulo estreia em')+' <b data-cd-to="'+t0+'">'+fmtCountdown(t0)+'</b></span>');
  }else sub=esc(preview(m));
  return '<button type="button" class="chat-row'+(locked?' chat-row--locked':'')+'" data-open="'+r.id+'"'+(locked?' aria-disabled="true" title="Sala trancada"':'')+'>'
   +'<span class="chat-avatar">'+r.avatar+'</span>'
   +'<span class="chat-row-main"><span class="chat-row-top"><strong>'+esc(name)+'</strong>'
   +'<time class="'+(n?'chat-time--new':'')+'">'+(!locked&&m?fmtTime(m.ts):'')+'</time></span>'
   +'<span class="chat-row-sub"><span class="chat-row-prev">'+sub+'</span>'
   +(r.pinned?'<span class="chat-pin" title="Chat fixado">📌</span>':'')
   +(isMuted(r.id)?'<span class="chat-muted-ico" title="Notificações silenciadas">🔕</span>':'')
   +(n?'<span class="chat-badge">'+(n>99?'99+':n)+'</span>':'')+'</span></span></button>';
 }).join('');
 el.innerHTML='<div class="chat-wrap">'
  +'<div class="chat-list-head"><div><h2>Comunidade</h2></div>'
  +'<span class="chat-head-badge">🇾🇪</span></div>'
  +'<div class="chat-rows">'+rows+'</div>'
  +'</div>';
 el.querySelectorAll('[data-open]').forEach(function(b){
  var id=b.getAttribute('data-open'),timer=null,long=false;
  /* Toque normal em sala trancada não entra. Admin: toque longo
     (segurar ~0,7s) abre em prévia para testar. */
  b.addEventListener('pointerdown',function(){long=false;
   if(roomLocked(roomDef(id))&&isAdmin())timer=setTimeout(function(){long=true;
    view.adminPreview=id;location.hash='#/comunidade/'+id;},700);});
  ['pointerup','pointerleave','pointercancel'].forEach(function(ev){
   b.addEventListener(ev,function(){clearTimeout(timer);});});
  b.addEventListener('contextmenu',function(e){if(roomLocked(roomDef(id)))e.preventDefault();});
  b.addEventListener('click',function(){
   if(long)return;
   if(roomLocked(roomDef(id)))return;
   view.adminPreview=null;
   location.hash='#/comunidade/'+id;});});
 cdTimer=setInterval(function(){el.querySelectorAll('[data-cd]').forEach(function(x){x.textContent=countdownText();});el.querySelectorAll('[data-cd-to]').forEach(function(x){x.textContent=fmtCountdown(parseInt(x.getAttribute('data-cd-to'),10));});},1000);
}

function msgHtml(m,r){
 if(DB.mutes.indexOf(m.author)>=0&&!m.mine)return'';
 var react=Object.keys(m.reactions||{}).filter(function(e){return m.reactions[e]>0;})
  .map(function(e){return'<span class="chat-react">'+e+' '+(m.reactions[e]>1?m.reactions[e]:'')+'</span>';}).join('');
 var body='';
 if(m.deleted)body='<em class="chat-deleted">🚫 Mensagem apagada</em>';
 else if(m.kind==='audio')body='<div class="chat-audio"><button type="button" class="chat-audio-play" data-audio-play="'+m.id+'" aria-label="Ouvir áudio">▶</button><span class="chat-audio-track"><i data-audio-bar="'+m.id+'"></i></span><small data-audio-time="'+m.id+'">'+fmtDur(m.duration)+'</small><audio data-audio-el="'+m.id+'" preload="metadata"></audio></div>';
 else if(m.kind==='image')body='<button type="button" class="chat-photo" data-photo="'+m.id+'"><img src="'+m.image+'" alt="Foto enviada no chat"></button>'+(m.text?'<div>'+linkify(m.text)+'</div>':'');
 else if(m.kind==='sticker')body='<div class="chat-sticker">'+(m.img?'<img src="'+m.img+'" alt="'+esc(m.label||'Figurinha')+'">':'<span>'+esc(m.emoji||'🇾🇪')+'</span>')+'<small>'+esc(m.label||'')+'</small></div>';
 else if(m.kind==='poll'&&m.poll){
  var total=m.poll.options.reduce(function(a,o){return a+o.votes;},0);
  body='<div class="chat-poll"><strong>📊 '+esc(m.poll.q)+'</strong>'+m.poll.options.map(function(o,i){
   var pct=total?Math.round(o.votes/total*100):0;
   return'<button type="button" class="chat-poll-opt'+(m.poll.myVote===i?' voted':'')+'" data-vote="'+m.id+':'+i+'"><span>'+esc(o.t)+'</span><b>'+pct+'%</b><i style="width:'+pct+'%"></i></button>';}).join('')
   +'<small>'+total+' voto(s)</small></div>';}
 else if(m.kind==='lineup')body='<div class="chat-lineup"><strong>📋 Minha escalação</strong><span>'+esc(m.text||'')+'</span></div>';
 else{var urlM=(m.text||'').match(/https?:\/\/[^\s]+/);
  body='<div>'+linkify(m.text||'')+'</div>';
  if(urlM){var dom=urlM[0].replace(/^https?:\/\//,'').split('/')[0];
   body='<a class="chat-linkprev" href="'+esc(urlM[0])+'" target="_blank" rel="noopener noreferrer">'
    +'<span class="chat-linkprev-img">'+(dom.indexOf('fanhub')>=0?'<img src="/app/images/logo-fanhub-redonda.webp" alt="">':'🔗')+'</span>'
    +'<span class="chat-linkprev-txt"><b>'+esc(dom)+'</b><small>🔗 '+esc(dom)+'</small></span></a>'+body;}}
 var quote=m.quote?'<div class="chat-quote"><b>'+esc(m.quote.author)+'</b><span>'+esc(m.quote.text)+'</span></div>':'';
 return '<div class="chat-msg-row '+(m.mine?'mine':'theirs')+'" data-msg="'+m.id+'">'
  +avatarHtml(m)
  +'<div class="chat-bubble">'
  +(!m.mine?'<div class="chat-author">'+esc(m.author)+'</div>':'')
  +quote+body
  +'<div class="chat-meta"><time>'+fmtTime(m.ts)+'</time>'+(m.mine?(m.status==='pending'
   ?'<span class="chat-tick chat-tick--pending" title="Enviando…">◷</span>'
   :'<span class="chat-tick chat-tick--sent" title="Enviada">✓</span>'):'')+'</div>'
  +(react?'<div class="chat-reacts">'+react+'</div>':'')
  +'</div>'
  +'<button type="button" class="chat-msg-menu" data-menu="'+m.id+'" aria-label="Opções da mensagem">⌄</button>'
  +(view.menuFor===m.id?menuHtml(m):'')
  +'</div>';
}
function menuHtml(m){
 var opts=['❤️','😂','🔥','👏','😱'].map(function(e){
  return'<button type="button" data-react="'+m.id+':'+e+'">'+e+'</button>';}).join('');
 return '<div class="chat-pop"><div class="chat-pop-react">'+opts+'</div>'
  +'<button type="button" data-act="quote" data-id="'+m.id+'">↩️ Responder</button>'
  +(isAdmin()?'<button type="button" data-act="pin" data-id="'+m.id+'">📌 Fixar</button>':'')
  +((m.mine||isAdmin())&&!m.deleted?'<button type="button" data-act="delete" data-id="'+m.id+'">🗑️ Apagar</button>':'')
  +(!m.mine?'<button type="button" data-act="report" data-id="'+m.id+'">🚩 Denunciar</button>'
   +'<button type="button" data-act="mute" data-id="'+m.id+'">🔇 Silenciar '+esc(m.author)+'</button>':'')
  +'</div>';
}
function paintInfo(el){
 document.body.classList.add('chat-open');
 var r=ROOMS.filter(function(x){return x.id===view.room;})[0];
 var name=r.name, muted=isMuted(r.id);
 el.innerHTML='<div class="chat-wrap chat-wrap--room chat-info-wrap">'
  +'<div class="chat-head"><button type="button" class="chat-back" data-info-back aria-label="Voltar">←</button>'
  +'<div class="chat-head-main"><strong>Informações do grupo</strong></div></div>'
  +'<div class="chat-info-scroll">'
  +'<div class="chat-info-hero"><span class="chat-info-avatar">'+r.avatar+'</span>'
  +'<h3>'+esc(name)+'</h3><p>'+esc(r.jogo?matchName():r.desc)+(r.campeonato&&r.startsAt?' · '+(r.spLabel||'Começa em')+' '+new Date(r.startsAt).toLocaleDateString('pt-BR'):'')+' · Assinantes do FanHub</p></div>'
  +'<section class="chat-info-card"><h4>Descrição</h4><p>'+esc(r.about)+'</p></section>'
  +'<section class="chat-info-card"><h4>Regras do grupo</h4><ol>'
  +RULES.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ol></section>'
  +'<section class="chat-info-card chat-info-row"><div><h4>Silenciar notificações</h4>'
  +'<p>'+(muted?'Você não recebe avisos desta sala.':'Receber avisos desta sala.')+'</p></div>'
  +'<button type="button" class="chat-switch'+(muted?' on':'')+'" data-mute-room role="switch" aria-checked="'+muted+'" aria-label="Silenciar notificações"><i></i></button></section>'
  +'</div></div>';
 el.querySelector('[data-info-back]').addEventListener('click',function(){history.back();});
 el.querySelector('[data-mute-room]').addEventListener('click',function(){
  var i=DB.mutedRooms.indexOf(r.id);
  if(i>=0)DB.mutedRooms.splice(i,1);else DB.mutedRooms.push(r.id);
  save(DB);paint(el);});
 fitRoomViewport(el);
}

function paintChat(el){
 window.__chatEl=el;
 document.body.classList.add('chat-open');
 var r=ROOMS.filter(function(x){return x.id===view.room;})[0];
 var j=jogoState(), locked=roomLocked(r);
 var canPost=!locked||isAdmin();
 if(r.adminOnly&&!isAdmin())canPost=false;
 var msgs=room(r.id).messages.filter(function(m){
  return !view.search||(m.text||'').toLowerCase().indexOf(view.search.toLowerCase())>=0;});
 var html='',lastDay='';
 msgs.forEach(function(m){var d=fmtDay(m.ts);
  if(d!==lastDay){html+='<div class="chat-day"><span>'+d+'</span></div>';lastDay=d;}
  if(!view.search&&view.unreadMark&&view.unreadMark.room===r.id&&view.unreadMark.firstId===m.id)
   html+='<div class="chat-unread-divider" data-unread-divider><span>'
    +(view.unreadMark.count===1?'1 mensagem não lida':view.unreadMark.count+' mensagens não lidas')
    +'</span></div>';
  html+=msgHtml(m,r);});
 if(!msgs.length)html='<div class="chat-empty">Nenhuma mensagem aqui ainda.<br>Seja o primeiro a falar! 🇾🇪</div>';
 var pinned=room(r.id).messages.filter(function(m){return m.id===room(r.id).pinnedId;})[0];
 var hooks='';
 if(r.jogo||r.campeonato){
  hooks='<div class="chat-hooks">'
   +'<button type="button" data-hook="palpite">🎯 Palpite</button>'
   +'<button type="button" data-hook="time">⚽ Monte seu time</button>'
   +'<button type="button" data-hook="tabela">🏆 Tabela/Jogos</button>'
   +(r.jogo?'<button type="button" data-hook="share-xi">📋 Compartilhar escalação</button>'
           +'<button type="button" class="chat-santo-btn" data-hook="santo">🎉 Santo Paulo <b>'+DB.santo+'</b></button>'
          :'<button type="button" data-hook="share-xi">📋 Compartilhar escalação</button>')
   +'</div>';}
 el.innerHTML='<div class="chat-wrap chat-wrap--room">'
  +'<div class="chat-head"><button type="button" class="chat-back" data-back aria-label="Voltar">←</button>'
  +'<button type="button" class="chat-head-info" data-room-info aria-label="Informações do grupo">'
  +'<span class="chat-avatar chat-avatar--sm">'+r.avatar+'</span>'
  +'<span class="chat-head-main"><strong>'+esc(r.name)+'</strong>'
  +'<small>'+(r.jogo?esc(matchName())+(j.state==='locked'?' · 🔒 Abre em <b data-cd>'+countdownText()+'</b>':j.state==='closed'?' · 🔒 Encerrada':' · 🟢 Aberta · fecha em <b data-cd>'+countdownText()+'</b>'):esc(r.desc))
  +'</small></span></button>'
  +'<button type="button" class="chat-icon-btn chat-head-menu" data-room-menu aria-label="Menu da sala">⋮</button></div>'
  +(view.panel==='search'?'<label class="chat-search chat-search--in">🔍<input type="search" placeholder="Buscar na conversa" value="'+esc(view.search)+'" data-insearch></label>':'')
  +(view.panel==='roommenu'?'<div class="chat-roommenu">'
    +(isAdmin()?'<button type="button" data-slow>'+(room(r.id).slow?'🐢 Slow mode: ligado (10s)':'🐢 Slow mode: desligado')+'</button>':'')
    +'<button type="button" data-search-toggle>🔍 Buscar na conversa</button>'
    +'<button type="button" data-clear-read>✓ Marcar como lida</button>'
    +'</div>':'')
  +hooks
  +(pinned?'<div class="chat-pinned">📌 <span>'+esc(preview(pinned))+'</span></div>':'')
  +'<div class="chat-scroll" data-scroll>'+html+'</div>'
  +'<button type="button" class="chat-jump" data-jump hidden aria-label="Voltar às mensagens recentes">'
  +ICON_DOWN+'<span class="chat-jump-badge" data-jump-badge hidden></span></button>'
  +(view.quote?'<div class="chat-quote-bar"><div><b>'+esc(view.quote.author)+'</b><span>'+esc(view.quote.text)+'</span></div><button type="button" data-cancel-quote>✕</button></div>':'')
  +(view.panel==='emoji'?emojiPanelHtml():'')
  +(view.panel==='stickers'?'<div class="chat-panel chat-panel--stickers">'+STICKERS.map(function(s){
     return'<button type="button" data-sticker="'+s.id+'">'+(s.img?'<img src="'+s.img+'" alt="">':'<span>'+s.emoji+'</span>')+'<small>'+esc(s.label)+'</small></button>';}).join('')+'</div>':'')
  +(view.panel==='attach'?'<div class="chat-panel chat-panel--attach">'
     +'<label>🖼️ Foto<input type="file" accept="image/*" data-photo-input hidden></label>'
     +'<label>📷 Câmera<input type="file" accept="image/*" capture="environment" data-photo-input hidden></label>'
     +'<button type="button" data-poll-new>📊 Enquete</button>'
     +'<button type="button" data-stickers-open>🏷️ Figurinhas</button></div>':'')
  +(canPost
    ?'<div class="chat-rec" data-rec hidden><button type="button" class="chat-rec-cancel" data-rec-cancel aria-label="Cancelar gravação">🗑️</button><span class="chat-rec-dot"></span><b data-rec-time>0:00</b><span class="chat-rec-hint">Gravando áudio…</span><button type="button" class="chat-send" data-rec-send aria-label="Enviar áudio">'+ICON_SEND+'</button></div>'
     +'<form class="chat-composer" data-composer><div class="chat-field">'
     +'<button type="button" class="chat-icon-btn" data-emoji-toggle aria-label="Emoji">😀</button>'
     +'<textarea rows="1" placeholder="Mensagem" data-input>'+esc(view.drafts[r.id]||'')+'</textarea>'
     +'<button type="button" class="chat-icon-btn" data-attach aria-label="Anexar">📎</button>'
     +'<button type="button" class="chat-icon-btn" data-camera aria-label="Câmera">📷</button></div>'
     +'<button type="submit" class="chat-send" data-send aria-label="Gravar áudio">'+ICON_MIC+'</button></form>'
    /* Avisos (Zed, v10): usuário comum entra só para ler —
       sem barra de digitação nem faixa no lugar dela. */
    :(r.adminOnly?'':'<div class="chat-locked">'+(r.campeonato?'🔒 Sala trancada · o campeonato ainda não começou.':'🔒 Sala trancada · abre em <b data-cd>'+countdownText()+'</b>')+'</div>'))
  +'</div>';
 bindChat(el,r,canPost);fitRoomViewport(el);
 var sc=el.querySelector('[data-scroll]');
 if(sc){
  var jump=el.querySelector('[data-jump]');
  var updateJump=function(){
   var dist=sc.scrollHeight-sc.scrollTop-sc.clientHeight;
   view.atBottom=dist<80;view.lastScrollTop=sc.scrollTop;
   if(jump){jump.hidden=dist<300;
    var bd=jump.querySelector('[data-jump-badge]');
    bd.hidden=!(view.newBelow>0);
    bd.textContent=view.newBelow>99?'99+':String(view.newBelow);}
   if(view.atBottom&&unreadCount(r.id)>0)markRead(r.id);};
  sc.addEventListener('scroll',updateJump,{passive:true});
  if(jump)jump.addEventListener('click',function(){
   sc.scrollTo({top:sc.scrollHeight,behavior:'smooth'});});
  var target=view.pendingScroll;view.pendingScroll=null;
  var place=function(){
   if(target==='divider'){var dv=sc.querySelector('[data-unread-divider]');
    sc.scrollTop=dv?Math.max(0,dv.getBoundingClientRect().top-sc.getBoundingClientRect().top+sc.scrollTop-8):sc.scrollHeight;}
   else if(target==='bottom')sc.scrollTop=sc.scrollHeight;
   else sc.scrollTop=view.lastScrollTop||sc.scrollHeight;
   updateJump();};
  place();
  if(target)requestAnimationFrame(place);
 }
 hydrateAudio(el);
 cdTimer=setInterval(function(){el.querySelectorAll('[data-cd]').forEach(function(x){x.textContent=countdownText();});el.querySelectorAll('[data-cd-to]').forEach(function(x){x.textContent=fmtCountdown(parseInt(x.getAttribute('data-cd-to'),10));});},1000);
}

var vvHandler=null;
function fitRoomViewport(el){
 var wrap=el.querySelector('.chat-wrap--room');if(!wrap||!window.visualViewport)return;
 function apply(){var vv=window.visualViewport;
  /* Sem teclado, quem manda é o inset:0 do CSS (fixed de ponta a
     ponta). A altura do visualViewport só entra com o teclado
     aberto — aplicada sempre, uma medição menor que a tela no
     Android/PWA deixava vão embaixo do composer. */
  if(window.innerHeight-vv.height>80){
   wrap.style.height=vv.height+'px';wrap.style.top=vv.offsetTop+'px';wrap.style.bottom='auto';}
  else{wrap.style.height='';wrap.style.top='';wrap.style.bottom='';}
  var sc=wrap.querySelector('[data-scroll]');if(sc&&view.atBottom)sc.scrollTop=sc.scrollHeight;}
 if(vvHandler){window.visualViewport.removeEventListener('resize',vvHandler);
  window.visualViewport.removeEventListener('scroll',vvHandler);}
 vvHandler=apply;
 window.visualViewport.addEventListener('resize',apply);
 window.visualViewport.addEventListener('scroll',apply);
 apply();
}
function bindChat(el,r,canPost){
 function rerender(){paint(el);}
 el.querySelector('[data-back]').addEventListener('click',function(){history.back();});
 var ri=el.querySelector('[data-room-info]');
 if(ri)ri.addEventListener('click',function(){location.hash='#/comunidade/'+r.id+'/info';});
 var st=el.querySelector('[data-search-toggle]');if(st)st.addEventListener('click',function(){view.panel=view.panel==='search'?null:'search';rerender();});
 el.querySelector('[data-room-menu]').addEventListener('click',function(){view.panel=view.panel==='roommenu'?null:'roommenu';rerender();});
 var ins=el.querySelector('[data-insearch]');
 if(ins){ins.addEventListener('input',function(){view.search=ins.value;var v=ins.value;paintChat(el);
  var n=el.querySelector('[data-insearch]');n.focus();n.setSelectionRange(v.length,v.length);});}
 var slow=el.querySelector('[data-slow]');
 if(slow)slow.addEventListener('click',function(){room(r.id).slow=!room(r.id).slow;save(DB);rerender();});
 var cr=el.querySelector('[data-clear-read]');
 if(cr)cr.addEventListener('click',function(){markRead(r.id);view.unreadMark=null;view.panel=null;rerender();});
 el.querySelectorAll('[data-hook]').forEach(function(b){b.addEventListener('click',function(){
  var h=b.getAttribute('data-hook');
  if(h==='time'){document.body.classList.remove('chat-open');App.goTo('escalacao');}
  else if(h==='palpite'){
   if(r.jogo)createPoll(el,r,'Palpite: '+matchName()+' — quem vence?',['São Paulo','Empate',match?match.awayTeam:'Visitante']);
   else createPoll(el,r,'Palpite: até onde o São Paulo vai no '+r.name+'?',['Campeão 🏆','Final','Semifinal','Cai antes']);}
  else if(h==='tabela'){
   var comp=r.comp||(match&&match.competition)||'all';
   document.body.classList.remove('chat-open');
   App.goTo('jogos',{jogosComp:comp,jogosTab:comp==='Brasileirão Série A'?'tabela':'jogos'});}
  else if(h==='santo'){DB.santo++;pushMsg(r.id,{kind:'sticker',label:'Santo Paulo comemorando 🎉',img:'/images/santo-paulo.jpg',text:''});save(DB);rerender();}
  else if(h==='share-xi'){shareLineup(el,r);}
 });});
 el.querySelectorAll('[data-menu]').forEach(function(b){b.addEventListener('click',function(e){e.stopPropagation();
  var id=b.getAttribute('data-menu');view.menuFor=view.menuFor===id?null:id;rerender();});});
 el.querySelectorAll('[data-react]').forEach(function(b){b.addEventListener('click',function(){
  var p=b.getAttribute('data-react').split(':'),m=findMsg(r,p[0]);
  if(m){m.reactions[p[1]]=(m.reactions[p[1]]||0)+1;save(DB);}view.menuFor=null;rerender();});});
 el.querySelectorAll('[data-act]').forEach(function(b){b.addEventListener('click',function(){
  var m=findMsg(r,b.getAttribute('data-id')),act=b.getAttribute('data-act');view.menuFor=null;
  if(!m)return rerender();
  if(act==='quote')view.quote={author:m.author,text:(m.text||preview(m)).slice(0,120)};
  if(act==='pin'){room(r.id).pinnedId=m.id;save(DB);}
  if(act==='delete'){m.deleted=true;m.text='';m.image=null;if(m.kind==='audio')audioDel(m.id);save(DB);}
  if(act==='report'){DB.reports.push({room:r.id,msg:m.id,author:m.author,ts:Date.now()});save(DB);alert('Denúncia registrada. A moderação vai analisar.');}
  if(act==='mute'){if(DB.mutes.indexOf(m.author)<0)DB.mutes.push(m.author);save(DB);alert(m.author+' silenciado neste aparelho.');}
  rerender();});});
 el.querySelectorAll('[data-vote]').forEach(function(b){b.addEventListener('click',function(){
  var p=b.getAttribute('data-vote').split(':'),m=findMsg(r,p[0]),i=parseInt(p[1],10);
  if(m&&m.poll&&m.poll.myVote!==i){if(m.poll.myVote!=null)m.poll.options[m.poll.myVote].votes--;
   m.poll.myVote=i;m.poll.options[i].votes++;save(DB);rerender();}});});
 el.querySelectorAll('[data-photo]').forEach(function(b){b.addEventListener('click',function(){
  var m=findMsg(r,b.getAttribute('data-photo'));if(m&&m.image)openPhoto(m.image);});});
 var cq=el.querySelector('[data-cancel-quote]');
 if(cq)cq.addEventListener('click',function(){view.quote=null;rerender();});
 if(!canPost)return;
 var form=el.querySelector('[data-composer]'),input=el.querySelector('[data-input]'),send=el.querySelector('[data-send]');
 var lastSend=0;
 function syncSend(){send.innerHTML=input.value.trim()?ICON_SEND:ICON_MIC;send.setAttribute('aria-label',input.value.trim()?'Enviar mensagem':'Gravar áudio');
  input.style.height='auto';input.style.height=Math.min(120,input.scrollHeight)+'px';}
 function saveDraft(){view.drafts[r.id]=input.value;if(document.activeElement===input&&input.selectionStart!=null)view.cursors[r.id]=input.selectionStart;}
 input.addEventListener('input',function(){saveDraft();syncSend();});
 ['keyup','click','select'].forEach(function(ev){input.addEventListener(ev,saveDraft);});
 syncSend();
 form.addEventListener('submit',function(e){e.preventDefault();
  var text=input.value.trim();if(!text){startRecording(el,r);return;}
  if(room(r.id).slow&&!isAdmin()&&Date.now()-lastSend<10000){alert('Slow mode: aguarde alguns segundos.');return;}
  lastSend=Date.now();
  pushMsg(r.id,{text:text,quote:view.quote});view.quote=null;view.panel=null;view.drafts[r.id]='';view.cursors[r.id]=0;rerender();});
 el.querySelector('[data-emoji-toggle]').addEventListener('click',function(){
  saveDraft();var opening=view.panel!=='emoji';view.panel=opening?'emoji':null;rerender();
  if(!opening){var i=el.querySelector('[data-input]');if(i){i.focus();var c=view.cursors[r.id];if(c!=null)try{i.setSelectionRange(c,c);}catch(e){}}}});
 el.querySelector('[data-attach]').addEventListener('click',function(){view.panel=view.panel==='attach'?null:'attach';rerender();});
 el.querySelector('[data-camera]').addEventListener('click',function(){view.panel='attach';rerender();});
 function bindEmojiButtons(){
  el.querySelectorAll('[data-emoji]').forEach(function(b){b.addEventListener('click',function(){
   var e=b.getAttribute('data-emoji'),i=el.querySelector('[data-input]');
   var pos=(document.activeElement===i&&i.selectionStart!=null)?i.selectionStart:(view.cursors[r.id]!=null?view.cursors[r.id]:i.value.length);
   i.value=i.value.slice(0,pos)+e+i.value.slice(pos);
   view.cursors[r.id]=pos+e.length;view.drafts[r.id]=i.value;
   DB.emojiRecent=[e].concat((DB.emojiRecent||[]).filter(function(x){return x!==e;})).slice(0,32);save(DB);
   i.dispatchEvent(new Event('input'));view.cursors[r.id]=pos+e.length;view.drafts[r.id]=i.value;});});
  el.querySelectorAll('[data-emoji-cat]').forEach(function(b){b.addEventListener('click',function(){
   view.emojiCat=b.getAttribute('data-emoji-cat');view.emojiSearch='';saveDraft();rerender();});});
  var es=el.querySelector('[data-emoji-search]');
  if(es)es.addEventListener('input',function(){view.emojiSearch=es.value;saveDraft();rerender();
   var n=el.querySelector('[data-emoji-search]');if(n){n.focus();n.setSelectionRange(n.value.length,n.value.length);}});
 }
 bindEmojiButtons();
 var so=el.querySelector('[data-stickers-open]');
 if(so)so.addEventListener('click',function(){view.panel='stickers';rerender();});
 el.querySelectorAll('[data-sticker]').forEach(function(b){b.addEventListener('click',function(){
  var s=STICKERS.filter(function(x){return x.id===b.getAttribute('data-sticker');})[0];
  if(s.id==='santo-gol')DB.santo++;
  pushMsg(r.id,{kind:'sticker',label:s.label,img:s.img||null,emoji:s.emoji,text:''});
  view.panel=null;save(DB);rerender();});});
 var pn=el.querySelector('[data-poll-new]');
 if(pn)pn.addEventListener('click',function(){
  var q=prompt('Pergunta da enquete:');if(!q)return;
  var opts=prompt('Opções separadas por vírgula (2 a 4):','Sim,Não');if(!opts)return;
  createPoll(el,r,q,opts.split(',').map(function(x){return x.trim();}).filter(Boolean).slice(0,4));});
 el.querySelectorAll('[data-photo-input]').forEach(function(inp){
  inp.addEventListener('change',function(){
   var f=inp.files&&inp.files[0];if(!f)return;
   if(f.type.indexOf('image/')!==0){alert('Só imagem — vídeo não entra no chat.');return;}
   compressImage(f).then(function(dataUrl){
    pushMsg(r.id,{kind:'image',image:dataUrl,text:''});view.panel=null;rerender();
   }).catch(function(){alert('Não consegui ler essa foto.');});});});
}
function hydrateAudio(el){
 el.querySelectorAll('[data-audio-el]').forEach(function(au){
  var id=au.getAttribute('data-audio-el');
  audioGet(id).then(function(blob){if(blob)au.src=URL.createObjectURL(blob);}).catch(function(){});
  var btn=el.querySelector('[data-audio-play="'+id+'"]'),bar=el.querySelector('[data-audio-bar="'+id+'"]'),
      tm=el.querySelector('[data-audio-time="'+id+'"]');
  if(btn)btn.addEventListener('click',function(){
   el.querySelectorAll('[data-audio-el]').forEach(function(o){if(o!==au)o.pause();});
   el.querySelectorAll('[data-audio-play]').forEach(function(b){if(b!==btn)b.textContent='▶';});
   if(au.paused){au.play().catch(function(){alert('Não consegui tocar esse áudio.');});btn.textContent='⏸';}
   else{au.pause();btn.textContent='▶';}});
  au.addEventListener('timeupdate',function(){
   if(au.duration&&isFinite(au.duration)){bar.style.width=(au.currentTime/au.duration*100)+'%';
    tm.textContent=fmtDur(au.currentTime);}});
  au.addEventListener('ended',function(){btn.textContent='▶';bar.style.width='0%';
   var m=null;ROOMS.forEach(function(rr){room(rr.id).messages.forEach(function(x){if(x.id===id)m=x;});});
   tm.textContent=fmtDur(m?m.duration:au.duration);});
 });}
var rec=null;
function startRecording(el,r){
 if(rec)return;
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||typeof MediaRecorder==='undefined'){
  alert('Este navegador não permite gravar áudio aqui. Tente pelo Chrome atualizado.');return;}
 navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
  var chunks=[],mr=new MediaRecorder(stream),t0=Date.now(),cancelled=false;
  rec={mr:mr,stream:stream};
  var bar=el.querySelector('[data-rec]'),form=el.querySelector('[data-composer]');
  if(!bar){stream.getTracks().forEach(function(t){t.stop();});rec=null;return;}
  bar.hidden=false;form.hidden=true;
  var timer=setInterval(function(){var t=el.querySelector('[data-rec-time]');
   if(t)t.textContent=fmtDur((Date.now()-t0)/1000);},250);
  function finish(){clearInterval(timer);stream.getTracks().forEach(function(t){t.stop();});rec=null;}
  el.querySelector('[data-rec-cancel]').onclick=function(){cancelled=true;mr.stop();};
  el.querySelector('[data-rec-send]').onclick=function(){mr.stop();};
  mr.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data);};
  mr.onstop=function(){var dur=(Date.now()-t0)/1000;finish();
   if(cancelled||!chunks.length){paint(el);return;}
   var blob=new Blob(chunks,{type:mr.mimeType||'audio/webm'});
   var msg=pushMsg(r.id,{kind:'audio',text:'',duration:dur,quote:view.quote});view.quote=null;
   audioPut(msg.id,blob).then(function(){paint(el);}).catch(function(){
    alert('Não consegui guardar o áudio neste aparelho.');paint(el);});};
  mr.start();
 }).catch(function(){
  alert('Microfone não liberado. Toque no cadeado da barra do navegador, permita o microfone para este site e tente de novo.');});
}
function findMsg(r,id){return room(r.id).messages.filter(function(m){return m.id===id;})[0];}
function createPoll(el,r,q,options){
 if(!options||options.length<2)return;
 pushMsg(r.id,{kind:'poll',text:q,poll:{q:q,myVote:null,options:options.map(function(t){return{t:t,votes:0};})}});
 view.panel=null;paint(el);}
function shareLineup(el,r){
 var draft=null;try{draft=JSON.parse(localStorage.getItem('spfc-xi')||'null');}catch(e){}
 var picks=draft&&draft.picks?Object.keys(draft.picks).map(function(k){return draft.picks[k];}):[];
 if(!picks.length){alert('Monte sua escalação primeiro — te levo pra lá.');document.body.classList.remove('chat-open');App.goTo('escalacao');return;}
 var seed=App.data&&App.data.getSeed&&App.data.getSeed();
 var players=(seed&&seed.players)||[];
 var names=picks.map(function(id){
  var p=players.filter(function(x){return String(x.id)===String(id);})[0];
  return p?p.name:'Jogador '+id;});
 pushMsg(r.id,{kind:'lineup',text:(draft.formation||'')+' · '+names.join(', ')});
 paint(el);}
function compressImage(file){
 return new Promise(function(resolve,reject){
  var img=new Image(),url=URL.createObjectURL(file);
  img.onload=function(){
   var max=1280,scale=Math.min(1,max/Math.max(img.width,img.height));
   var c=document.createElement('canvas');
   c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);
   URL.revokeObjectURL(url);
   resolve(c.toDataURL('image/jpeg',0.82));};
  img.onerror=reject;img.src=url;});}
function openPhoto(src){
 var ov=document.createElement('div');ov.className='chat-photo-overlay';
 ov.innerHTML='<button type="button" class="chat-photo-close">✕</button><img src="'+src+'" alt="Foto em tela cheia">'
  +'<a class="chat-photo-dl" href="'+src+'" download="fanhub-foto.jpg">⬇ Baixar</a>';
 ov.addEventListener('click',function(e){if(e.target===ov||e.target.className==='chat-photo-close')ov.remove();});
 document.body.appendChild(ov);}
window.addEventListener('hashchange',function(){
 if(location.hash.indexOf('comunidade')<0)document.body.classList.remove('chat-open');});
App.registerScreen('comunidade',render);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',App.communityUnread.refresh);
else App.communityUnread.refresh();
})();

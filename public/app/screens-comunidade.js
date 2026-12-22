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
/* Salas e ordem fixa (Zed, 2026-12-21 v7/v8/v13): Avisos,
   Resenha e Sala do jogo fixadas no topo (nessa ordem); depois
   uma sala por campeonato.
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
 {id:'sala-do-jogo',name:'Sala do jogo',desc:'A sala do próximo jogo',avatar:'⚽',jogo:true,pinned:true,
  about:'A sala do próximo jogo: abre 12 horas antes da partida e fecha 24 horas depois. Palpite, monte seu time e comemore com a torcida.'},
 {id:'paulista',name:'Paulista',desc:'Campeonato Paulista',avatar:'🏆',campeonato:true,comp:'Campeonato Paulista',locked:true,startsAt:'2027-01-10T00:00:00-03:00',compStartsAt:'2027-01-10T00:00:00-03:00',spLabel:'São Paulo estreia em',
  about:'A sala do Campeonato Paulista: abre quando o campeonato começar, para acompanhar o Tricolor rodada a rodada.'},
 {id:'copa-do-brasil',name:'Copa do Brasil',desc:'Copa do Brasil',avatar:'🏆',campeonato:true,comp:'Copa do Brasil',locked:true,startsAt:'2027-02-24T00:00:00-03:00',compStartsAt:'2027-01-06T00:00:00-03:00',spLabel:'São Paulo entra em',
  about:'A sala da Copa do Brasil: abre quando o campeonato começar, jogo a jogo do mata-mata.'},
 {id:'sul-americana',name:'Sul-Americana',desc:'Copa Sul-Americana',avatar:'🌎',campeonato:true,comp:'Copa Sul-Americana',locked:true,startsAt:'2027-03-03T00:00:00-03:00',compStartsAt:'2027-03-03T00:00:00-03:00',spNote:'São Paulo entra na fase de grupos (abril)',
  about:'A sala da Sul-Americana: abre quando o campeonato começar, para acompanhar a campanha continental do Tricolor.'},
 {id:'brasileirao',name:'Brasileirão',desc:'Campeonato Brasileiro',avatar:'🇧🇷',campeonato:true,comp:'Brasileirão Série A',locked:true,startsAt:'2027-01-27T00:00:00-03:00',compStartsAt:'2027-01-27T00:00:00-03:00',spLabel:'São Paulo estreia em',
  about:'A sala do Brasileirão: abre quando o campeonato começar, rodada a rodada na briga pelo título.'}];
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
 {id:'carinhas',label:'😀 Carinhas',items:'😀 sorriso feliz|😁 alegria|😂 risada chorando rir|🤣 gargalhada|😊 fofo|😍 apaixonado amor|🥰 carinho|😘 beijo|😎 oculos estilo|🤩 estrela olhos|🥳 festa|😏 malicia|😌 alivio|😴 sono dormindo|🤤 babando|😜 lingua|🤪 maluco|😝 lingua olho|🤑 dinheiro|🤗 abraco|🤔 pensando duvida|🤨 desconfiado|😐 serio|😑 sem graca|🙄 revirando olhos|😬 tenso|🤐 calado segredo|🤫 silencio|🥱 bocejo cansado|😪 cansado|😷 mascara doente|🤒 doente febre|🤕 machucado|🥴 tonto bebado|😵 zonzo|🤯 cabeca explodindo choque|🥺 pidão fofo|😢 choro triste|😭 chorando muito|😱 grito medo susto|😤 raiva bufando|😡 raiva bravo|🤬 xingando palavrão|😈 diabo malvado|💀 caveira morto|💩 coco|🤡 palhaco|👻 fantasma|👽 alien|🤖 robo|🎃 abobora halloween|😺 gato|🙈 macaco nao vejo|🙉 nao ouco|🙊 nao falo|😃 smiling face with open mouth|😄 smiling face with open mouth and smiling eyes|😅 smiling face with open mouth and cold sweat|😆 smiling face with open mouth and tightly-closed eyes|😇 smiling face with halo|😉 winking face|😋 face savouring delicious food|😒 unamused face|😓 face with cold sweat|😔 pensive face|😕 confused face|😖 confounded face|😗 kissing face|😙 kissing face with smiling eyes|😚 kissing face with closed eyes|😛 face with stuck-out tongue|😞 disappointed face|😟 worried face|😠 angry face|😣 persevering face|😥 disappointed but relieved face|😦 frowning face with open mouth|😧 anguished face|😨 fearful face|😩 weary face|😫 tired face|😮 face with open mouth|😯 hushed face|😰 face with open mouth and cold sweat|😲 astonished face|😳 flushed face|😶 face without mouth|😸 grinning cat face with smiling eyes|😹 cat face with tears of joy|😻 smiling cat face with heart-shaped eyes|😼 cat face with wry smile|😽 kissing cat face with closed eyes|😾 pouting cat face|😿 crying cat face|🙀 weary cat face|🙁 slightly frowning face|🙂 slightly smiling face|🙃 upside-down face|🙅 face with no good gesture|🙆 face with ok gesture|🙇 person bowing deeply|🙋 happy person raising one hand|🙌 person raising both hands in celebration|🙍 person frowning|🙎 person with pouting face|🙏 person with folded hands|🤓 nerd face|🤘 sign of the horns|🤙 call me hand|🤚 raised back of hand|🤛 left-facing fist|🤜 right-facing fist|🤝 handshake|🤞 hand with index and middle fingers crossed|🤟 i love you hand sign|🤠 face with cowboy hat|🤢 nauseated face|🤥 lying face|🤦 face palm|🤧 sneezing face|🤭 smiling face with smiling eyes and hand covering mouth|🤮 face with open mouth vomiting|🥲 smiling face with tear|🥵 overheated face|🥶 freezing face|🥸 disguised face|🥹 face holding back tears|🧐 face with monocle|🫠 melting face|🫡 saluting face|🫢 face with open eyes and hand over mouth|🫣 face with peeking eye|🫤 face with diagonal mouth|🫥 dotted line face|🫦 biting lip|🫧 bubbles|☹ white frowning face|☺ white smiling face|☠ skull and crossbones'},
 {id:'gestos',label:'👍 Gestos',items:'👍 positivo joinha|👎 negativo|👏 palmas aplauso|💪 forca musculo|👊 soco|✊ punho|✌️ paz vitoria|👌 ok perfeito|🤏 pouquinho|👈 esquerda apontar|👉 direita apontar|👆 cima|👇 baixo|☝️ um|✋ mao parar|🖐️ mao aberta|👋 tchau oi|👀 olhos olhando|🧠 cerebro|🦵 perna|🦶 pe|👂 orelha|👃 nariz|👄 boca|🫂 abraco pessoas|👤 pessoa|👥 pessoas|🗣️ falando|💃 dancando|🕺 dancando homem|🧎 ajoelhado|🏃 correndo|🚶 andando|👁 eye|👅 tongue|👐 open hands sign|👦 boy|👧 girl|👨 man|👩 woman|👪 family|👫 man and woman holding hands|👬 two men holding hands|👭 two women holding hands|👮 police officer|👯 woman with bunny ears|👰 bride with veil|👱 person with blond hair|👲 man with gua pi mao|👳 man with turban|👴 older man|👵 older woman|👶 baby|👷 construction worker|👸 princess|👹 japanese ogre|👺 japanese goblin|👼 baby angel|👾 alien monster|👿 imp|💁 information desk person|💂 guardsman|💄 lipstick|💅 nail polish|💆 face massage|💇 haircut|🧑 adult|🧒 child|🧓 older adult|🧔 bearded person|🧕 person with headscarf|🧖 person in steamy room|🧗 person climbing|🧘 person in lotus position|🧙 mage|🧚 fairy|🧛 vampire|🧜 merperson|🧝 elf|🧞 genie|🧟 zombie|🫃 pregnant man|🫄 pregnant person|🫅 person with crown|🫰 hand with index finger and thumb crossed|🫱 rightwards hand|🫲 leftwards hand|🫳 palm down hand|🫴 palm up hand|🫵 index pointing at the viewer|🫶 heart hands|✌ victory hand|✍ writing hand|🖕 reversed hand with middle finger extended|🖖 raised hand with part between middle and ring fingers|🦷 tooth|🦸 superhero|🦹 supervillain|🦺 safety vest|🦻 ear with hearing aid|🦾 mechanical arm|🦿 mechanical leg'},
 {id:'coracoes',label:'❤️ Corações',items:'❤️ coracao vermelho amor|🤍 branco|🖤 preto|💔 partido quebrado|❤️‍🔥 fogo paixao|💖 brilhante|💗 crescendo|💓 batendo|💞 girando|💕 dois|💟 decoracao|💌 carta amor|💋 beijo labios|💘 flecha cupido|💝 presente|🧡 laranja|💛 amarelo|💚 verde|💙 azul|💜 roxo|🤎 marrom|🩷 rosa|🩵 azul claro|🩶 cinza|♥️ naipe copas|♦️ ouros|♠️ espadas|♣️ paus|❣ heavy heart exclamation mark ornament|❤ heavy black heart|❥ rotated heavy black heart bullet|❦ floral heart|❧ rotated floral heart bullet'},
 {id:'futebol',label:'⚽ Futebol',items:'⚽ bola futebol|🏆 trofeu campeao taca|🥇 ouro primeiro|🥈 prata|🥉 bronze|🏅 medalha|🎖️ medalha militar|👟 chuteira tenis|🧤 luva goleiro|🥅 gol rede|🏟️ estadio morumbi|📣 megafone torcida|🎺 trompete|🥁 tambor bateria|🚩 bandeira|🏁 bandeira quadriculada|🇾🇪 sao paulo tricolor|🔴 vermelho circulo|⚪ branco circulo|⚫ preto circulo|🔥 fogo|⭐ estrela|🌟 estrela brilhante|✨ brilho|💥 explosao|⚡ raio|🎉 festa confete|🎊 confete|🎆 fogos|🧨 bombinha|🏀 basquete|🏐 volei|🎾 tenis|🏈 futebol americano|⚾ beisebol|🥊 boxe luva|🏋️ peso academia|🚴 bicicleta|🏊 natacao|🎯 alvo dardo|🎲 dado|🃏 carta coringa|🎠 carousel horse|🎡 ferris wheel|🎢 roller coaster|🎣 fishing pole and fish|🎤 microphone|🎥 movie camera|🎦 cinema|🎧 headphone|🎨 artist palette|🎩 top hat|🎪 circus tent|🎫 ticket|🎬 clapper board|🎭 performing arts|🎮 video game|🎰 slot machine|🎱 billiards|🎳 bowling|🎴 flower playing cards|🎵 musical note|🎶 multiple musical notes|🎷 saxophone|🎸 guitar|🎹 musical keyboard|🎻 violin|🎼 musical score|🎽 running shirt with sash|🎿 ski and ski boot|🏂 snowboarder|🏄 surfer|🏇 horse racing|🏉 rugby football|🏋 weight lifter|🏌 golfer|🏍 racing motorcycle|🏎 racing car|🏏 cricket bat and ball|🏑 field hockey stick and ball|🏒 ice hockey stick and puck|🏓 table tennis paddle and ball|🏔 snow capped mountain|🏕 camping|🏖 beach with umbrella|🏗 building construction|🏘 house buildings|🏙 cityscape|🏚 derelict house building|🏛 classical building|🏜 desert|🏝 desert island|🏞 national park|🏟 stadium|🏠 house building|🏡 house with garden|🏢 office building|🏣 japanese post office|🏤 european post office|🏥 hospital|🏦 bank|🏧 automated teller machine|🏨 hotel|🏩 love hotel|🏪 convenience store|🏫 school|🏬 department store|🏭 factory|🏮 izakaya lantern|🏯 japanese castle|🏰 european castle|🏱 white pennant|🏲 black pennant|🏳 waving white flag|🏴 waving black flag|🏵 rosette|🏶 black rosette|🏷 label|🏸 badminton racquet and shuttlecock|🏹 bow and arrow|🏺 amphora|🤸 person doing cartwheel|🤹 juggling|🤺 fencer|🤻 modern pentathlon|🤼 wrestlers|🤽 water polo|🤾 handball|🚵 mountain bicyclist'},
 {id:'animais',label:'🐶 Animais',items:'🐀 rat|🐁 mouse|🐂 ox|🐃 water buffalo|🐄 cow|🐅 tiger|🐆 leopard|🐇 rabbit|🐈 cat|🐉 dragon|🐊 crocodile|🐋 whale|🐌 snail|🐍 snake|🐎 horse|🐏 ram|🐐 goat|🐑 sheep|🐒 monkey|🐓 rooster|🐔 chicken|🐕 dog|🐖 pig|🐗 boar|🐘 elephant|🐙 octopus|🐚 spiral shell|🐛 bug|🐜 ant|🐝 honeybee|🐞 lady beetle|🐟 fish|🐠 tropical fish|🐡 blowfish|🐢 turtle|🐣 hatching chick|🐤 baby chick|🐥 front-facing baby chick|🐦 bird|🐧 penguin|🐨 koala|🐩 poodle|🐪 dromedary camel|🐫 bactrian camel|🐬 dolphin|🐭 mouse face|🐮 cow face|🐯 tiger face|🐰 rabbit face|🐱 cat face|🐲 dragon face|🐳 spouting whale|🐴 horse face|🐵 monkey face|🐶 dog face|🐷 pig face|🐸 frog face|🐹 hamster face|🐺 wolf face|🐻 bear face|🐼 panda face|🐽 pig nose|🐾 paw prints|🐿 chipmunk|🦀 crab|🦁 lion face|🦂 scorpion|🦃 turkey|🦄 unicorn face|🦅 eagle|🦆 duck|🦇 bat|🦈 shark|🦉 owl|🦊 fox face|🦋 butterfly|🦌 deer|🦍 gorilla|🦎 lizard|🦏 rhinoceros|🦐 shrimp|🦑 squid|🦒 giraffe face|🦓 zebra face|🦔 hedgehog|🦕 sauropod|🦖 t-rex|🦗 cricket|🦘 kangaroo|🦙 llama|🦚 peacock|🦛 hippopotamus|🦜 parrot|🦝 raccoon|🦞 lobster|🦟 mosquito|🦠 microbe|🦡 badger|🦢 swan|🦣 mammoth|🦤 dodo|🦥 sloth|🦦 otter|🦧 orangutan|🦨 skunk|🦩 flamingo|🦪 oyster|🦫 beaver|🦬 bison|🦭 seal|🦮 guide dog|🦰 emoji component red hair|🦱 emoji component curly hair|🦲 emoji component bald|🦳 emoji component white hair|🦴 bone|🌰 chestnut|🌱 seedling|🌲 evergreen tree|🌳 deciduous tree|🌴 palm tree|🌵 cactus|🌶 hot pepper|🌷 tulip|🌸 cherry blossom|🌹 rose|🌺 hibiscus|🌻 sunflower|🌼 blossom|🌽 ear of maize|🌾 ear of rice|🌿 herb|🌀 cyclone|🌁 foggy|🌂 closed umbrella|🌃 night with stars|🌄 sunrise over mountains|🌅 sunrise|🌆 cityscape at dusk|🌇 sunset over buildings|🌈 rainbow|🌉 bridge at night|🌊 water wave|🌋 volcano|🌌 milky way|🌍 earth globe europe-africa|🌎 earth globe americas|🌏 earth globe asia-australia|🌐 globe with meridians|🌑 new moon symbol|🌒 waxing crescent moon symbol|🌓 first quarter moon symbol|🌔 waxing gibbous moon symbol|🌕 full moon symbol|🌖 waning gibbous moon symbol|🌗 last quarter moon symbol|🌘 waning crescent moon symbol|🌙 crescent moon|🌚 new moon with face|🌛 first quarter moon with face|🌜 last quarter moon with face|🌝 full moon with face|🌞 sun with face|🌠 shooting star|🌡 thermometer|🌢 black droplet|🌣 white sun|🌤 white sun with small cloud|🌥 white sun behind cloud|🌦 white sun behind cloud with rain|🌧 cloud with rain|🌨 cloud with snow|🌩 cloud with lightning|🌪 cloud with tornado|🌫 fog|🌬 wind blowing face|🌭 hot dog|🌮 taco|🌯 burrito|🪰 fly|🪱 worm|🪲 beetle|🪳 cockroach|🪴 potted plant|🪵 wood|🪶 feather|🪷 lotus|🪸 coral|🪹 empty nest|🪺 nest with eggs|🪻 hyacinth|🪼 jellyfish|🪽 wing|🪿 goose'},
 {id:'comida',label:'🍺 Comida',items:'🍺 cerveja chopp|🍻 brindando cerveja|🥂 brinde taca|🍷 vinho|🥃 whisky|🍾 champanhe|🍕 pizza|🍔 hamburguer lanche|🍟 batata frita|🍖 carne churrasco|🥩 bife|🍗 frango|🍿 pipoca|🥜 amendoim|🧀 queijo|🍞 pao|🥐 croissant|🍰 bolo|🎂 aniversario bolo|🍦 sorvete|🍫 chocolate|🍬 bala doce|☕ cafe|🧉 chimarrao mate|🥤 refrigerante suco|🧃 caixinha suco|🍎 maca|🍌 banana|🍓 morango|🍇 uva|🍉 melancia|🍍 abacaxi|🥑 abacate|🥓 bacon|🍳 ovo frito|🍝 macarrao|🍣 sushi|🍀 four leaf clover|🍁 maple leaf|🍂 fallen leaf|🍃 leaf fluttering in wind|🍄 mushroom|🍅 tomato|🍆 aubergine|🍈 melon|🍊 tangerine|🍋 lemon|🍏 green apple|🍐 pear|🍑 peach|🍒 cherries|🍘 rice cracker|🍙 rice ball|🍚 cooked rice|🍛 curry and rice|🍜 steaming bowl|🍠 roasted sweet potato|🍡 dango|🍢 oden|🍤 fried shrimp|🍥 fish cake with swirl design|🍧 shaved ice|🍨 ice cream|🍩 doughnut|🍪 cookie|🍭 lollipop|🍮 custard|🍯 honey pot|🍱 bento box|🍲 pot of food|🍴 fork and knife|🍵 teacup without handle|🍶 sake bottle and cup|🍸 cocktail glass|🍹 tropical drink|🍼 baby bottle|🍽 fork and knife with plate|🥒 cucumber|🥔 potato|🥕 carrot|🥖 baguette bread|🥗 green salad|🥘 shallow pan of food|🥙 stuffed flatbread|🥚 egg|🥛 glass of milk|🥝 kiwifruit|🥞 pancakes|🥟 dumpling|🥠 fortune cookie|🥡 takeout box|🥢 chopsticks|🥣 bowl with spoon|🥥 coconut|🥦 broccoli|🥧 pie|🥨 pretzel|🥪 sandwich|🥫 canned food|🥬 leafy green|🥭 mango|🥮 moon cake|🥯 bagel|🧁 cupcake|🧂 salt shaker|🧄 garlic|🧅 onion|🧆 falafel|🧇 waffle|🧈 butter|🧊 ice cube|🧋 bubble tea|🫐 blueberries|🫑 bell pepper|🫒 olive|🫓 flatbread|🫔 tamale|🫕 fondue|🫖 teapot|🫗 pouring liquid|🫘 beans|🫙 jar'},
 {id:'viagem',label:'✈️ Viagem',items:'🚀 rocket|🚁 helicopter|🚂 steam locomotive|🚃 railway car|🚄 high-speed train|🚅 high-speed train with bullet nose|🚆 train|🚇 metro|🚈 light rail|🚉 station|🚊 tram|🚋 tram car|🚌 bus|🚍 oncoming bus|🚎 trolleybus|🚏 bus stop|🚐 minibus|🚑 ambulance|🚒 fire engine|🚓 police car|🚔 oncoming police car|🚕 taxi|🚖 oncoming taxi|🚗 automobile|🚘 oncoming automobile|🚙 recreational vehicle|🚚 delivery truck|🚛 articulated lorry|🚜 tractor|🚝 monorail|🚞 mountain railway|🚟 suspension railway|🚠 mountain cableway|🚡 aerial tramway|🚢 ship|🚣 rowboat|🚤 speedboat|🚥 horizontal traffic light|🚦 vertical traffic light|🚧 construction sign|🚨 police cars revolving light|🚪 door|🚫 no entry sign|🚬 smoking symbol|🚭 no smoking symbol|🚮 put litter in its place symbol|🚯 do not litter symbol|🚰 potable water symbol|🚱 non-potable water symbol|🚲 bicycle|🚳 no bicycles|🚷 no pedestrians|🚸 children crossing|🚹 mens symbol|🚺 womens symbol|🚻 restroom|🚼 baby symbol|🚽 toilet|🚾 water closet|🚿 shower|🛀 bath|🛁 bathtub|🛂 passport control|🛃 customs|🛄 baggage claim|🛅 left luggage|🛆 triangle with rounded corners|🛇 prohibited sign|🛈 circled information source|🛉 boys symbol|🛊 girls symbol|🛋 couch and lamp|🛌 sleeping accommodation|🛍 shopping bags|🛎 bellhop bell|🛏 bed|🛐 place of worship|🛑 octagonal sign|🛒 shopping trolley|🛓 stupa|🛔 pagoda|🛕 hindu temple|🛖 hut|🛗 elevator|🛜 wireless|🛝 playground slide|🛞 wheel|🛟 ring buoy|🛠 hammer and wrench|🛡 shield|🛢 oil drum|🛣 motorway|🛤 railway track|🛥 motor boat|🛦 up-pointing military airplane|🛧 up-pointing airplane|🛨 up-pointing small airplane|🛩 small airplane|🛪 northeast-pointing airplane|🛫 airplane departure|🛬 airplane arriving|🛰 satellite|🛱 oncoming fire engine|🛲 diesel locomotive|🛳 passenger ship|🛴 scooter|🛵 motor scooter|🛶 canoe|🛷 sled|🛸 flying saucer|🛹 skateboard|🛺 auto rickshaw|🛻 pickup truck|🛼 roller skate|⛰ mountain|⛱ umbrella on ground|⛲ fountain|⛳ flag in hole|⛴ ferry|⛵ sailboat|⛶ square four corners|⛷ skier|⛸ ice skate|⛹ person with ball|⛺ tent|🗻 mount fuji|🗼 tokyo tower|🗽 statue of liberty|🗾 silhouette of japan|🗿 moyai'},
 {id:'objetos',label:'📱 Objetos',items:'📱 celular telefone|💻 computador notebook|📺 tv televisao|📸 camera foto|📷 camera|🔊 som alto|🔇 mudo silencio|💡 lampada ideia|🔋 bateria|🔌 tomada|💰 dinheiro saco|💵 dolar nota|💸 dinheiro voando|💳 cartao|🎁 presente|🎈 balao|🔑 chave|🔒 cadeado trancado|🔓 aberto|⏰ relogio despertador|⌚ relogio pulso|📅 calendario|📌 alfinete fixado|📎 clipe anexo|✂️ tesoura|🔨 martelo|🛠️ ferramentas|✈️ aviao viagem|🌧️ chuva|☀️ sol|❄️ neve frio|💠 diamond shape with a dot inside|💢 anger symbol|💣 bomb|💤 sleeping symbol|💦 splashing sweat symbol|💧 droplet|💨 dash symbol|💫 dizzy symbol|💬 speech balloon|💭 thought balloon|💮 white flower|💯 hundred points symbol|💱 currency exchange|💲 heavy dollar sign|💴 banknote with yen sign|💶 banknote with euro sign|💷 banknote with pound sign|💹 chart with upwards trend and yen sign|💺 seat|💼 briefcase|💽 minidisc|💾 floppy disk|💿 optical disc|📀 dvd|📁 file folder|📂 open file folder|📃 page with curl|📄 page facing up|📆 tear-off calendar|📇 card index|📈 chart with upwards trend|📉 chart with downwards trend|📊 bar chart|📋 clipboard|📍 round pushpin|📏 straight ruler|📐 triangular ruler|📑 bookmark tabs|📒 ledger|📓 notebook|📔 notebook with decorative cover|📕 closed book|📖 open book|📗 green book|📘 blue book|📙 orange book|📚 books|📛 name badge|📜 scroll|📝 memo|📞 telephone receiver|📟 pager|📠 fax machine|📡 satellite antenna|📢 public address loudspeaker|📤 outbox tray|📥 inbox tray|📦 package|📧 e-mail symbol|📨 incoming envelope|📩 envelope with downwards arrow above|📪 closed mailbox with lowered flag|📫 closed mailbox with raised flag|📬 open mailbox with raised flag|📭 open mailbox with lowered flag|📮 postbox|📯 postal horn|📰 newspaper|📲 mobile phone with rightwards arrow at left|📳 vibration mode|📴 mobile phone off|📵 no mobile phones|📶 antenna with bars|📹 video camera|📻 radio|📼 videocassette|📽 film projector|📾 portable stereo|📿 prayer beads|🧢 billed cap|🧣 scarf|🧥 coat|🧦 socks|🧧 red gift envelope|🧩 jigsaw puzzle piece|🧪 test tube|🧫 petri dish|🧬 dna double helix|🧭 compass|🧮 abacus|🧯 fire extinguisher|🧰 toolbox|🧱 brick|🧲 magnet|🧳 luggage|🧴 lotion bottle|🧵 spool of thread|🧶 ball of yarn|🧷 safety pin|🧸 teddy bear|🧹 broom|🧺 basket|🧻 roll of paper|🧼 bar of soap|🧽 sponge|🧾 receipt|🧿 nazar amulet|🩰 ballet shoes|🩱 one-piece swimsuit|🩲 briefs|🩳 shorts|🩴 thong sandal|🩸 drop of blood|🩹 adhesive bandage|🩺 stethoscope|🩻 x-ray|🩼 crutch|🪀 yo-yo|🪁 kite|🪂 parachute|🪃 boomerang|🪄 magic wand|🪅 pinata|🪆 nesting dolls|🪇 maracas|🪈 flute|🪐 ringed planet|🪑 chair|🪒 razor|🪓 axe|🪔 diya lamp|🪕 banjo|🪖 military helmet|🪗 accordion|🪘 long drum|🪙 coin|🪚 carpentry saw|🪛 screwdriver|🪜 ladder|🪝 hook|🪞 mirror|🪟 window|🪠 plunger|🪡 sewing needle|🪢 knot|🪣 bucket|🪤 mouse trap|🪥 toothbrush|🪦 headstone|🪧 placard|🪨 rock|🪩 mirror ball|🪪 identification card|🪫 low battery|🪬 hamsa|🪭 folding hand fan|🪮 hair pick|🪯 khanda|🫀 anatomical heart|🫁 lungs|🫎 moose|🫏 donkey|🫚 ginger root|🫛 pea pod|🫨 shaking face|🫷 leftwards pushing hand|🫸 rightwards pushing hand|⌛ hourglass|⏩ black right-pointing double triangle|⏪ black left-pointing double triangle|⏫ black up-pointing double triangle|⏬ black down-pointing double triangle|⏭ black right-pointing double triangle with vertical bar|⏮ black left-pointing double triangle with vertical bar|⏯ black right-pointing triangle with double vertical bar|⏱ stopwatch|⏲ timer clock|⏳ hourglass with flowing sand|⏸ double vertical bar|⏹ black square for stop|⏺ black circle for record'},
 {id:'simbolos',label:'✅ Símbolos',items:'✅ certo check ok|✔️ check|❌ errado x|❎ x quadrado|➕ mais|➖ menos|✖️ multiplicar|➗ dividir|❓ pergunta duvida|❗ exclamacao|‼️ dupla|⁉️ pergunta exclamacao|🔞 proibido menor|⛔ nao entre|⚠️ aviso cuidado|♻️ reciclar|🔔 sino notificacao|🔕 sino mudo|🗯️ raiva balao|🟠 laranja|🟡 amarelo|🟢 verde|🔵 azul|🟣 roxo|🟤 marrom|⬛ quadrado preto|⬜ branco|🔺 triangulo cima|🔻 baixo|▶️ play|⏸️ pausa|🔀 aleatorio|🔁 repetir|#️⃣ hashtag|*️⃣ asterisco|0️⃣ zero|1️⃣ um|2️⃣ dois|3️⃣ tres|☀ black sun with rays|☁ cloud|☂ umbrella|☃ snowman|☄ comet|★ black star|☆ white star|☇ lightning|☈ thunderstorm|☉ sun|☊ ascending node|☋ descending node|☌ conjunction|☍ opposition|☎ black telephone|☏ white telephone|☐ ballot box|☑ ballot box with check|☒ ballot box with x|☓ saltire|☔ umbrella with rain drops|☖ white shogi piece|☗ black shogi piece|☘ shamrock|☙ reversed rotated floral heart bullet|☚ black left pointing index|☛ black right pointing index|☜ white left pointing index|☝ white up pointing index|☞ white right pointing index|☟ white down pointing index|☡ caution sign|☢ radioactive sign|☣ biohazard sign|☤ caduceus|☥ ankh|☦ orthodox cross|☧ chi rho|☨ cross of lorraine|☩ cross of jerusalem|☪ star and crescent|☫ farsi symbol|☬ adi shakti|☭ hammer and sickle|☮ peace symbol|☯ yin yang|☰ trigram for heaven|☱ trigram for lake|☲ trigram for fire|☳ trigram for thunder|☴ trigram for wind|☵ trigram for water|☶ trigram for mountain|☷ trigram for earth|☸ wheel of dharma|☻ black smiling face|☼ white sun with rays|☽ first quarter moon|☾ last quarter moon|☿ mercury|♀ female sign|♁ earth|♂ male sign|♃ jupiter|♄ saturn|♅ uranus|♆ neptune|♇ pluto|♈ aries|♉ taurus|♊ gemini|♋ cancer|♌ leo|♍ virgo|♎ libra|♏ scorpius|♐ sagittarius|♑ capricorn|♒ aquarius|♓ pisces|♔ white chess king|♕ white chess queen|♖ white chess rook|♗ white chess bishop|♘ white chess knight|♙ white chess pawn|♚ black chess king|♛ black chess queen|♜ black chess rook|♝ black chess bishop|♞ black chess knight|♟ black chess pawn|♠ black spade suit|♡ white heart suit|♢ white diamond suit|♣ black club suit|♤ white spade suit|♥ black heart suit|♦ black diamond suit|♧ white club suit|♨ hot springs|♩ quarter note|♪ eighth note|♫ beamed eighth notes|♬ beamed sixteenth notes|♭ music flat sign|♮ music natural sign|♯ music sharp sign|♰ west syriac cross|♱ east syriac cross|♲ universal recycling symbol|♳ recycling symbol for type-1 plastics|♴ recycling symbol for type-2 plastics|♵ recycling symbol for type-3 plastics|♶ recycling symbol for type-4 plastics|♷ recycling symbol for type-5 plastics|♸ recycling symbol for type-6 plastics|♹ recycling symbol for type-7 plastics|♺ recycling symbol for generic materials|♻ black universal recycling symbol|♼ recycled paper symbol|♽ partially-recycled paper symbol|♾ permanent paper sign|♿ wheelchair symbol|⚀ die face-1|⚁ die face-2|⚂ die face-3|⚃ die face-4|⚄ die face-5|⚅ die face-6|⚆ white circle with dot right|⚇ white circle with two dots|⚈ black circle with white dot right|⚉ black circle with two white dots|⚊ monogram for yang|⚋ monogram for yin|⚌ digram for greater yang|⚍ digram for lesser yin|⚎ digram for lesser yang|⚏ digram for greater yin|⚐ white flag|⚑ black flag|⚒ hammer and pick|⚓ anchor|⚔ crossed swords|⚕ staff of aesculapius|⚖ scales|⚗ alembic|⚘ flower|⚙ gear|⚚ staff of hermes|⚛ atom symbol|⚜ fleur-de-lis|⚝ outlined white star|⚞ three lines converging right|⚟ three lines converging left|⚠ warning sign|⚢ doubled female sign|⚣ doubled male sign|⚤ interlocked female and male sign|⚥ male and female sign|⚦ male with stroke sign|⚧ male with stroke and male and female sign|⚨ vertical male with stroke sign|⚩ horizontal male with stroke sign|⚬ medium small white circle|⚭ marriage symbol|⚮ divorce symbol|⚯ unmarried partnership symbol|⚰ coffin|⚱ funeral urn|⚲ neuter|⚳ ceres|⚴ pallas|⚵ juno|⚶ vesta|⚷ chiron|⚸ black moon lilith|⚹ sextile|⚺ semisextile|⚻ quincunx|⚼ sesquiquadrate|⚿ squared key|⛀ white draughts man|⛁ white draughts king|⛂ black draughts man|⛃ black draughts king|⛄ snowman without snow|⛅ sun behind cloud|⛆ rain|⛇ black snowman|⛈ thunder cloud and rain|⛉ turned white shogi piece|⛊ turned black shogi piece|⛋ white diamond in square|⛌ crossing lanes|⛍ disabled car|⛎ ophiuchus|⛏ pick|⛐ car sliding|⛑ helmet with white cross|⛒ circled crossing lanes|⛓ chains|⛕ alternate one-way left way traffic|⛖ black two-way left way traffic|⛗ white two-way left way traffic|⛘ black left lane merge|⛙ white left lane merge|⛚ drive slow sign|⛛ heavy white down-pointing triangle|⛜ left closed entry|⛝ squared saltire|⛞ falling diagonal in white circle in black square|⛟ black truck|⛠ restricted left entry-1|⛡ restricted left entry-2|⛢ astronomical symbol for uranus|⛣ heavy circle with stroke and two dots above|⛤ pentagram|⛥ right-handed interlaced pentagram|⛦ left-handed interlaced pentagram|⛧ inverted pentagram|⛨ black cross on shield|⛩ shinto shrine|⛪ church|⛫ castle|⛬ historic site|⛭ gear without hub|⛮ gear with handles|⛯ map symbol for lighthouse|⛻ japanese bank symbol|⛼ headstone graveyard symbol|⛽ fuel pump|⛾ cup on black square|⛿ white flag with horizontal middle black stripe|✀ black safety scissors|✁ upper blade scissors|✂ black scissors|✃ lower blade scissors|✄ white scissors|✆ telephone location sign|✇ tape drive|✈ airplane|✉ envelope|✎ lower right pencil|✏ pencil|✐ upper right pencil|✑ white nib|✒ black nib|✓ check mark|✔ heavy check mark|✕ multiplication x|✖ heavy multiplication x|✗ ballot x|✘ heavy ballot x|✙ outlined greek cross|✚ heavy greek cross|✛ open centre cross|✜ heavy open centre cross|✝ latin cross|✞ shadowed white latin cross|✟ outlined latin cross|✠ maltese cross|✡ star of david|✢ four teardrop-spoked asterisk|✣ four balloon-spoked asterisk|✤ heavy four balloon-spoked asterisk|✥ four club-spoked asterisk|✦ black four pointed star|✧ white four pointed star|✩ stress outlined white star|✪ circled white star|✫ open centre black star|✬ black centre white star|✭ outlined black star|✮ heavy outlined black star|✯ pinwheel star|✰ shadowed white star|✱ heavy asterisk|✲ open centre asterisk|✳ eight spoked asterisk|✴ eight pointed black star|✵ eight pointed pinwheel star|✶ six pointed black star|✷ eight pointed rectilinear black star|✸ heavy eight pointed rectilinear black star|✹ twelve pointed black star|✺ sixteen pointed asterisk|✻ teardrop-spoked asterisk|✼ open centre teardrop-spoked asterisk|✽ heavy teardrop-spoked asterisk|✾ six petalled black and white florette|✿ black florette|❀ white florette|❁ eight petalled outlined black florette|❂ circled open centre eight pointed star|❃ heavy teardrop-spoked pinwheel asterisk|❄ snowflake|❅ tight trifoliate snowflake|❆ heavy chevron snowflake|❇ sparkle|❈ heavy sparkle|❉ balloon-spoked asterisk|❊ eight teardrop-spoked propeller asterisk|❋ heavy eight teardrop-spoked propeller asterisk|❍ shadowed white circle|❏ lower right drop-shadowed white square|❐ upper right drop-shadowed white square|❑ lower right shadowed white square|❒ upper right shadowed white square|❔ white question mark ornament|❕ white exclamation mark ornament|❖ black diamond minus white x|❘ light vertical bar|❙ medium vertical bar|❚ heavy vertical bar|❛ heavy single turned comma quotation mark ornament|❜ heavy single comma quotation mark ornament|❝ heavy double turned comma quotation mark ornament|❞ heavy double comma quotation mark ornament|❟ heavy low single comma quotation mark ornament|❠ heavy low double comma quotation mark ornament|❡ curved stem paragraph sign ornament|❢ heavy exclamation mark ornament|❨ medium left parenthesis ornament|❩ medium right parenthesis ornament|❪ medium flattened left parenthesis ornament|❫ medium flattened right parenthesis ornament|❬ medium left-pointing angle bracket ornament|❭ medium right-pointing angle bracket ornament|❮ heavy left-pointing angle quotation mark ornament|❯ heavy right-pointing angle quotation mark ornament|❰ heavy left-pointing angle bracket ornament|❱ heavy right-pointing angle bracket ornament|❲ light left tortoise shell bracket ornament|❳ light right tortoise shell bracket ornament|❴ medium left curly bracket ornament|❵ medium right curly bracket ornament|❶ dingbat negative circled digit one|❷ dingbat negative circled digit two|❸ dingbat negative circled digit three|❹ dingbat negative circled digit four|❺ dingbat negative circled digit five|❻ dingbat negative circled digit six|❼ dingbat negative circled digit seven|❽ dingbat negative circled digit eight|❾ dingbat negative circled digit nine|❿ dingbat negative circled number ten|➀ dingbat circled sans-serif digit one|➁ dingbat circled sans-serif digit two|➂ dingbat circled sans-serif digit three|➃ dingbat circled sans-serif digit four|➄ dingbat circled sans-serif digit five|➅ dingbat circled sans-serif digit six|➆ dingbat circled sans-serif digit seven|➇ dingbat circled sans-serif digit eight|➈ dingbat circled sans-serif digit nine|➉ dingbat circled sans-serif number ten|➊ dingbat negative circled sans-serif digit one|➋ dingbat negative circled sans-serif digit two|➌ dingbat negative circled sans-serif digit three|➍ dingbat negative circled sans-serif digit four|➎ dingbat negative circled sans-serif digit five|➏ dingbat negative circled sans-serif digit six|➐ dingbat negative circled sans-serif digit seven|➑ dingbat negative circled sans-serif digit eight|➒ dingbat negative circled sans-serif digit nine|➓ dingbat negative circled sans-serif number ten|➔ heavy wide-headed rightwards arrow|➘ heavy south east arrow|➙ heavy rightwards arrow|➚ heavy north east arrow|➛ drafting point rightwards arrow|➜ heavy round-tipped rightwards arrow|➝ triangle-headed rightwards arrow|➞ heavy triangle-headed rightwards arrow|➟ dashed triangle-headed rightwards arrow|➠ heavy dashed triangle-headed rightwards arrow|➡ black rightwards arrow|➢ three-d top-lighted rightwards arrowhead|➣ three-d bottom-lighted rightwards arrowhead|➤ black rightwards arrowhead|➥ heavy black curved downwards and rightwards arrow|➦ heavy black curved upwards and rightwards arrow|➧ squat black rightwards arrow|➨ heavy concave-pointed black rightwards arrow|➩ right-shaded white rightwards arrow|➪ left-shaded white rightwards arrow|➫ back-tilted shadowed white rightwards arrow|➬ front-tilted shadowed white rightwards arrow|➭ heavy lower right-shadowed white rightwards arrow|➮ heavy upper right-shadowed white rightwards arrow|➯ notched lower right-shadowed white rightwards arrow|➰ curly loop|➱ notched upper right-shadowed white rightwards arrow|➲ circled heavy white rightwards arrow|➳ white-feathered rightwards arrow|➴ black-feathered south east arrow|➵ black-feathered rightwards arrow|➶ black-feathered north east arrow|➷ heavy black-feathered south east arrow|➸ heavy black-feathered rightwards arrow|➹ heavy black-feathered north east arrow|➺ teardrop-barbed rightwards arrow|➻ heavy teardrop-shanked rightwards arrow|➼ wedge-tailed rightwards arrow|➽ heavy wedge-tailed rightwards arrow|➾ open-outlined rightwards arrow|➿ double curly loop|⬀ north east white arrow|⬁ north west white arrow|⬂ south east white arrow|⬃ south west white arrow|⬄ left right white arrow|⬅ leftwards black arrow|⬆ upwards black arrow|⬇ downwards black arrow|⬈ north east black arrow|⬉ north west black arrow|⬊ south east black arrow|⬋ south west black arrow|⬌ left right black arrow|⬍ up down black arrow|⬎ rightwards arrow with tip downwards|⬏ rightwards arrow with tip upwards|⬐ leftwards arrow with tip downwards|⬑ leftwards arrow with tip upwards|⬒ square with top half black|⬓ square with bottom half black|⬔ square with upper right diagonal half black|⬕ square with lower left diagonal half black|⬖ diamond with left half black|⬗ diamond with right half black|⬘ diamond with top half black|⬙ diamond with bottom half black|⬚ dotted square|⬝ black very small square|⬞ white very small square|⬟ black pentagon|⬠ white pentagon|⬡ white hexagon|⬢ black hexagon|⬣ horizontal black hexagon|⬤ black large circle|⬥ black medium diamond|⬦ white medium diamond|⬧ black medium lozenge|⬨ white medium lozenge|⬩ black small diamond|⬪ black small lozenge|⬫ white small lozenge|⬬ black horizontal ellipse|⬭ white horizontal ellipse|⬮ black vertical ellipse|⬯ white vertical ellipse|⬰ left arrow with small circle|⬱ three leftwards arrows|⬲ left arrow with circled plus|⬳ long leftwards squiggle arrow|⬴ leftwards two-headed arrow with vertical stroke|⬵ leftwards two-headed arrow with double vertical stroke|⬶ leftwards two-headed arrow from bar|⬷ leftwards two-headed triple dash arrow|⬸ leftwards arrow with dotted stem|⬹ leftwards arrow with tail with vertical stroke|⬺ leftwards arrow with tail with double vertical stroke|⬻ leftwards two-headed arrow with tail|⬼ leftwards two-headed arrow with tail with vertical stroke|⬽ leftwards two-headed arrow with tail with double vertical stroke|⬾ leftwards arrow through x|⬿ wave arrow pointing directly left|⭀ equals sign above leftwards arrow|⭁ reverse tilde operator above leftwards arrow|⭂ leftwards arrow above reverse almost equal to|⭃ rightwards arrow through greater-than|⭄ rightwards arrow through superset|⭅ leftwards quadruple arrow|⭆ rightwards quadruple arrow|⭇ reverse tilde operator above rightwards arrow|⭈ rightwards arrow above reverse almost equal to|⭉ tilde operator above leftwards arrow|⭊ leftwards arrow above almost equal to|⭋ leftwards arrow above reverse tilde operator|⭌ rightwards arrow above reverse tilde operator|⭍ downwards triangle-headed zigzag arrow|⭎ short slanted north arrow|⭏ short backslanted south arrow|⭑ black small star|⭒ white small star|⭓ black right-pointing pentagon|⭔ white right-pointing pentagon|⭕ heavy large circle|⭖ heavy oval with oval inside|⭗ heavy circle with circle inside|⭘ heavy circle|⭙ heavy circled saltire|⭚ slanted north arrow with hooked head|⭛ backslanted south arrow with hooked tail|⭜ slanted north arrow with horizontal tail|⭝ backslanted south arrow with horizontal tail|⭞ bent arrow pointing downwards then north east|⭟ short bent arrow pointing downwards then north east|⭠ leftwards triangle-headed arrow|⭡ upwards triangle-headed arrow|⭢ rightwards triangle-headed arrow|⭣ downwards triangle-headed arrow|⭤ left right triangle-headed arrow|⭥ up down triangle-headed arrow|⭦ north west triangle-headed arrow|⭧ north east triangle-headed arrow|⭨ south east triangle-headed arrow|⭩ south west triangle-headed arrow|⭪ leftwards triangle-headed dashed arrow|⭫ upwards triangle-headed dashed arrow|⭬ rightwards triangle-headed dashed arrow|⭭ downwards triangle-headed dashed arrow|⭮ clockwise triangle-headed open circle arrow|⭯ anticlockwise triangle-headed open circle arrow|⭰ leftwards triangle-headed arrow to bar|⭱ upwards triangle-headed arrow to bar|⭲ rightwards triangle-headed arrow to bar|⭳ downwards triangle-headed arrow to bar|⭶ north west triangle-headed arrow to bar|⭷ north east triangle-headed arrow to bar|⭸ south east triangle-headed arrow to bar|⭹ south west triangle-headed arrow to bar|⭺ leftwards triangle-headed arrow with double horizontal stroke|⭻ upwards triangle-headed arrow with double horizontal stroke|⭼ rightwards triangle-headed arrow with double horizontal stroke|⭽ downwards triangle-headed arrow with double horizontal stroke|⭾ horizontal tab key|⭿ vertical tab key|⮀ leftwards triangle-headed arrow over rightwards triangle-headed arrow|⮁ upwards triangle-headed arrow leftwards of downwards triangle-headed arrow|⮂ rightwards triangle-headed arrow over leftwards triangle-headed arrow|⮃ downwards triangle-headed arrow leftwards of upwards triangle-headed arrow|⮄ leftwards triangle-headed paired arrows|⮅ upwards triangle-headed paired arrows|⮆ rightwards triangle-headed paired arrows|⮇ downwards triangle-headed paired arrows|⮈ leftwards black circled white arrow|⮉ upwards black circled white arrow|⮊ rightwards black circled white arrow|⮋ downwards black circled white arrow|⮌ anticlockwise triangle-headed right u-shaped arrow|⮍ anticlockwise triangle-headed bottom u-shaped arrow|⮎ anticlockwise triangle-headed left u-shaped arrow|⮏ anticlockwise triangle-headed top u-shaped arrow|⮐ return left|⮑ return right|⮒ newline left|⮓ newline right|⮔ four corner arrows circling anticlockwise|⮕ rightwards black arrow|⮗ symbol for type a electronics|⮘ three-d top-lighted leftwards equilateral arrowhead|⮙ three-d right-lighted upwards equilateral arrowhead|⮚ three-d top-lighted rightwards equilateral arrowhead|⮛ three-d left-lighted downwards equilateral arrowhead|⮜ black leftwards equilateral arrowhead|⮝ black upwards equilateral arrowhead|⮞ black rightwards equilateral arrowhead|⮟ black downwards equilateral arrowhead|⮠ downwards triangle-headed arrow with long tip leftwards|⮡ downwards triangle-headed arrow with long tip rightwards|⮢ upwards triangle-headed arrow with long tip leftwards|⮣ upwards triangle-headed arrow with long tip rightwards|⮤ leftwards triangle-headed arrow with long tip upwards|⮥ rightwards triangle-headed arrow with long tip upwards|⮦ leftwards triangle-headed arrow with long tip downwards|⮧ rightwards triangle-headed arrow with long tip downwards|⮨ black curved downwards and leftwards arrow|⮩ black curved downwards and rightwards arrow|⮪ black curved upwards and leftwards arrow|⮫ black curved upwards and rightwards arrow|⮬ black curved leftwards and upwards arrow|⮭ black curved rightwards and upwards arrow|⮮ black curved leftwards and downwards arrow|⮯ black curved rightwards and downwards arrow|⮰ ribbon arrow down left|⮱ ribbon arrow down right|⮲ ribbon arrow up left|⮳ ribbon arrow up right|⮴ ribbon arrow left up|⮵ ribbon arrow right up|⮶ ribbon arrow left down|⮷ ribbon arrow right down|⮸ upwards white arrow from bar with horizontal bar|⮹ up arrowhead in a rectangle box|⮺ overlapping white squares|⮻ overlapping white and black squares|⮼ overlapping black squares|⮽ ballot box with light x|⮾ circled x|⮿ circled bold x|⯀ black square centred|⯁ black diamond centred|⯂ turned black pentagon|⯃ horizontal black octagon|⯄ black octagon|⯅ black medium up-pointing triangle centred|⯆ black medium down-pointing triangle centred|⯇ black medium left-pointing triangle centred|⯈ black medium right-pointing triangle centred|⯉ neptune form two|⯊ top half black circle|⯋ bottom half black circle|⯌ light four pointed black cusp|⯍ rotated light four pointed black cusp|⯎ white four pointed cusp|⯏ rotated white four pointed cusp|⯐ square position indicator|⯑ uncertainty sign|⯒ group mark|⯓ pluto form two|⯔ pluto form three|⯕ pluto form four|⯖ pluto form five|⯗ transpluto|⯘ proserpina|⯙ astraea|⯚ hygiea|⯛ pholus|⯜ nessus|⯝ white moon selena|⯞ black diamond on cross|⯟ true light moon arta|⯠ cupido|⯡ hades|⯢ zeus|⯣ kronos|⯤ apollon|⯥ admetos|⯦ vulcanus|⯧ poseidon|⯨ left half black star|⯩ right half black star|⯪ star with left half black|⯫ star with right half black|⯬ leftwards two-headed arrow with triangle arrowheads|⯭ upwards two-headed arrow with triangle arrowheads|⯮ rightwards two-headed arrow with triangle arrowheads|⯯ downwards two-headed arrow with triangle arrowheads|⯰ eris form one|⯱ eris form two|⯲ sedna|⯳ russian astrological symbol vigintile|⯴ russian astrological symbol novile|⯵ russian astrological symbol quintile|⯶ russian astrological symbol binovile|⯷ russian astrological symbol sentagon|⯸ russian astrological symbol tredecile|⯹ equals sign with infinity below|⯺ united symbol|⯻ separated symbol|⯼ doubled symbol|⯽ passed symbol|⯾ reversed right angle|⯿ hellschreiber pause symbol|🔂 clockwise rightwards and leftwards open circle arrows with circled one overlay|🔃 clockwise downwards and upwards open circle arrows|🔄 anticlockwise downwards and upwards open circle arrows|🔅 low brightness symbol|🔆 high brightness symbol|🔈 speaker|🔉 speaker with one sound wave|🔍 left-pointing magnifying glass|🔎 right-pointing magnifying glass|🔏 lock with ink pen|🔐 closed lock with key|🔖 bookmark|🔗 link symbol|🔘 radio button|🔙 back with leftwards arrow above|🔚 end with leftwards arrow above|🔛 on with exclamation mark with left right arrow above|🔜 soon with rightwards arrow above|🔝 top with upwards arrow above|🔟 keycap ten|🔠 input symbol for latin capital letters|🔡 input symbol for latin small letters|🔢 input symbol for numbers|🔣 input symbol for symbols|🔤 input symbol for latin letters|🔦 electric torch|🔧 wrench|🔩 nut and bolt|🔪 hocho|🔫 pistol|🔬 microscope|🔭 telescope|🔮 crystal ball|🔯 six pointed star with middle dot|🔰 japanese symbol for beginner|🔱 trident emblem|🔲 black square button|🔳 white square button|🔶 large orange diamond|🔷 large blue diamond|🔸 small orange diamond|🔹 small blue diamond|🔼 up-pointing small red triangle|🔽 down-pointing small red triangle|‼ double exclamation mark|⁉ exclamation question mark|™ trade mark sign|ℹ information source'},
 {id:'bandeiras',label:'🏳️ Bandeiras',items:'🇧🇷 bandeira br|🇦🇷 bandeira ar|🇺🇾 bandeira uy|🇵🇾 bandeira py|🇨🇱 bandeira cl|🇨🇴 bandeira co|🇵🇪 bandeira pe|🇻🇪 bandeira ve|🇪🇨 bandeira ec|🇧🇴 bandeira bo|🇲🇽 bandeira mx|🇺🇸 bandeira us|🇨🇦 bandeira ca|🇬🇹 bandeira gt|🇨🇺 bandeira cu|🇩🇴 bandeira do|🇵🇷 bandeira pr|🇨🇷 bandeira cr|🇵🇦 bandeira pa|🇭🇳 bandeira hn|🇸🇻 bandeira sv|🇳🇮 bandeira ni|🇯🇲 bandeira jm|🇭🇹 bandeira ht|🇹🇹 bandeira tt|🇧🇸 bandeira bs|🇧🇿 bandeira bz|🇬🇾 bandeira gy|🇸🇷 bandeira sr|🇬🇫 bandeira gf|🇫🇰 bandeira fk|🇪🇸 bandeira es|🇵🇹 bandeira pt|🇫🇷 bandeira fr|🇩🇪 bandeira de|🇮🇹 bandeira it|🇬🇧 bandeira gb|🇮🇪 bandeira ie|🇳🇱 bandeira nl|🇧🇪 bandeira be|🇨🇭 bandeira ch|🇦🇹 bandeira at|🇵🇱 bandeira pl|🇨🇿 bandeira cz|🇸🇰 bandeira sk|🇭🇺 bandeira hu|🇷🇴 bandeira ro|🇧🇬 bandeira bg|🇬🇷 bandeira gr|🇭🇷 bandeira hr|🇷🇸 bandeira rs|🇧🇦 bandeira ba|🇲🇪 bandeira me|🇲🇰 bandeira mk|🇦🇱 bandeira al|🇸🇮 bandeira si|🇱🇹 bandeira lt|🇱🇻 bandeira lv|🇪🇪 bandeira ee|🇩🇰 bandeira dk|🇸🇪 bandeira se|🇳🇴 bandeira no|🇫🇮 bandeira fi|🇮🇸 bandeira is|🇷🇺 bandeira ru|🇺🇦 bandeira ua|🇧🇾 bandeira by|🇹🇷 bandeira tr|🇮🇱 bandeira il|🇵🇸 bandeira ps|🇸🇦 bandeira sa|🇦🇪 bandeira ae|🇶🇦 bandeira qa|🇰🇼 bandeira kw|🇴🇲 bandeira om|🇧🇭 bandeira bh|🇯🇴 bandeira jo|🇱🇧 bandeira lb|🇮🇶 bandeira iq|🇮🇷 bandeira ir|🇵🇰 bandeira pk|🇮🇳 bandeira in|🇧🇩 bandeira bd|🇱🇰 bandeira lk|🇳🇵 bandeira np|🇨🇳 bandeira cn|🇯🇵 bandeira jp|🇰🇷 bandeira kr|🇹🇼 bandeira tw|🇭🇰 bandeira hk|🇸🇬 bandeira sg|🇲🇾 bandeira my|🇮🇩 bandeira id|🇹🇭 bandeira th|🇻🇳 bandeira vn|🇵🇭 bandeira ph|🇦🇺 bandeira au|🇳🇿 bandeira nz|🇿🇦 bandeira za|🇳🇬 bandeira ng|🇰🇪 bandeira ke|🇪🇬 bandeira eg|🇲🇦 bandeira ma|🇩🇿 bandeira dz|🇹🇳 bandeira tn|🇬🇭 bandeira gh|🇨🇮 bandeira ci|🇨🇲 bandeira cm|🇸🇳 bandeira sn|🇦🇴 bandeira ao|🇲🇿 bandeira mz|🇪🇹 bandeira et|🇹🇿 bandeira tz|🇺🇬 bandeira ug|🇿🇲 bandeira zm|🇿🇼 bandeira zw|🇧🇼 bandeira bw|🇳🇦 bandeira na|🇲🇺 bandeira mu|🇲🇬 bandeira mg'}];
function emojiItems(cat){return typeof cat.items==='string'&&cat.items?cat.items.split('|').map(function(x){var i=x.indexOf(' ');return{e:x.slice(0,i),k:x.slice(i+1)};}):[];}
function emojiGridHtml(items){
 return items.length?'<div class="chat-emoji-grid">'+items.map(function(e){return'<button type="button" data-emoji="'+e+'" aria-label="Emoji '+e+'">'+e+'</button>';}).join('')+'</div>'
  :'<p class="chat-emoji-empty">Nenhum emoji encontrado.</p>';}
function emojiPanelHtml(){
 var q=(view.emojiSearch||'').toLowerCase().trim();
 /* v30 (Zed): primeira aba = TODOS (grade completa desde a abertura);
    Recentes vem depois. */
 var tabs='<button type="button" class="chat-emoji-tab'+(!q&&view.emojiCat==='todos'?' on':'')+'" data-emoji-cat="todos">😀 Todos</button>'
  +EMOJI_CATS.map(function(c){return'<button type="button" class="chat-emoji-tab'+(!q&&view.emojiCat===c.id?' on':'')+'" data-emoji-cat="'+c.id+'">'+c.label+'</button>';}).join('');
 var body;
 if(q){var items=[];EMOJI_CATS.forEach(function(c){emojiItems(c).forEach(function(it){if(it.k.indexOf(q)>=0&&items.indexOf(it.e)<0)items.push(it.e);});});
  body='<section class="chat-emoji-section" data-emoji-section="resultados"><div class="chat-emoji-title">Resultados</div>'+emojiGridHtml(items)+'</section>';}
 else{body=EMOJI_CATS.map(function(c){
   var items=c.id==='recentes'?(DB.emojiRecent||[]).slice():emojiItems(c).map(function(it){return it.e;});
   /* v30: sem recentes, a secao nem entra — a grade abre direto
      nos emojis (nada de tela vazia na abertura). */
   if(c.id==='recentes'&&!items.length)return '';
   return '<section class="chat-emoji-section" data-emoji-section="'+c.id+'"><div class="chat-emoji-title">'+esc(c.label.replace(/^\S+\s/,''))+'</div>'+emojiGridHtml(items)+'</section>';}).join('');}
 return '<div class="chat-panel chat-emoji-panel"><input type="search" class="chat-emoji-search" placeholder="Buscar emoji (ex.: fogo, cerveja, gol)" value="'+esc(view.emojiSearch||'')+'" data-emoji-search>'
  +'<div class="chat-emoji-tabs">'+tabs+'</div>'
  +'<div class="chat-emoji-scroll" data-emoji-scroll>'+body+'</div></div>';
}

var STICKERS=[
 {id:'santo-gol',label:'Santo Paulo comemorando',img:'/images/santo-paulo.jpg',emoji:'🎉'},
 {id:'fh',label:'FanHub',img:'/app/images/logo-fanhub-redonda.webp',emoji:'🇾🇪'},
 {id:'gol',label:'GOOOL!',emoji:'⚽🔥'},{id:'vamos',label:'Vamos, Tricolor!',emoji:'🇾🇪💪'},
 {id:'coracao',label:'Coração tricolor',emoji:'❤️🤍🖤'},{id:'trofeu',label:'É campeão',emoji:'🏆'}];
var ICON_MIC='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15C6.99 11.36 6.58 11 6.09 11c-.61 0-1.09.52-1 1.13.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.09c3.02-.43 5.42-2.78 5.91-5.78.1-.61-.39-1.13-1-1.13z"/></svg>';
var ICON_DOWN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg>';
var ICON_SEND='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 20.4 21.85 12 3.4 3.6l-.01 6.53L17 12 3.39 13.87z"/></svg>';
var view={mode:'list',room:null,search:'',quote:null,menuFor:null,panel:null,filter:'',unreadMark:null,pendingScroll:null,atBottom:true,lastScrollTop:0,newBelow:0,drafts:{},cursors:{},emojiCat:'todos',emojiSearch:''};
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
/* v32 (Zed): denuncia com prova, bloqueio pessoal, painel do
   admin, relatar erro e punicoes com prazo. Local nesta etapa,
   no formato das tabelas chat_reports/chat_mutes/chat_bans/
   chat_moderation_log para sincronizar quando o servidor ligar. */
if(!DB.blocks)DB.blocks=(DB.mutes||[]).slice();
if(!DB.reports)DB.reports=[];
if(!DB.errors)DB.errors=[];
if(!DB.mod)DB.mod={mutes:{},bans:{},log:[]};
function isBlocked(author){return DB.blocks.indexOf(author)>=0;}
function fmtDateTime(ts){return new Date(ts).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});}
function durLabel(days){return days===3?'3 dias':days===7?'1 semana':'1 mês';}
function punishment(author){
 var now=Date.now(),b=DB.mod.bans[author],m=DB.mod.mutes[author];
 if(b&&b.until>now)return{type:'ban',until:b.until,reason:b.reason};
 if(m&&m.until>now)return{type:'mute',until:m.until,reason:m.reason};
 return null;}
function logMod(action,detail){DB.mod.log.unshift({id:uid(),action:action,detail:detail,ts:Date.now()});
 DB.mod.log=DB.mod.log.slice(0,100);}
function applyPunishment(type,author,days,reason){
 var until=Date.now()+days*864e5;
 DB.mod[type==='ban'?'bans':'mutes'][author]={until:until,reason:reason||'',days:days,ts:Date.now()};
 logMod(type==='ban'?'ban':'mute',author+' · '+(type==='ban'?'banido':'silenciado')+' por '+durLabel(days)+' (até '+fmtDateTime(until)+')'+(reason?' · '+reason:''));}
function openCount(){return DB.reports.filter(function(x){return x.status==='aberta';}).length
 +DB.errors.filter(function(x){return x.status==='aberta';}).length;}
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
function matchHtml(){return match?App.crests.matchHtml(match.homeTeam,match.awayTeam,'x','fh-crest fh-crest--sm'):esc(matchName());}
/* ---------- selo do jogo (Zed, 2026-12-22) ----------
   Barra FINA colada ao topo da Sala do jogo, menor possível,
   sem competir com o chat: escudos pequenos nas pontas do
   placar compacto e lances (gol/cartões) em selinhos com
   minuto+nome rolando ao lado. Dados da MESMA fonte do centro
   ao vivo (live_match/live_events) — zero cota nova. Sem jogo
   ao vivo: confronto + data, sem placar inventado. */
var seloTimer=null,seloData=null,seloSig='';
function teamShort(n){if(!n)return'???';if(/são paulo/i.test(n))return'SPFC';
 return n.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z ]/g,'').replace(/ /g,'').slice(0,3).toUpperCase();}
function seloChip(ev){
 var icon=ev.type==='goal'?'<span class="chat-selo-ball" aria-hidden="true">⚽</span>'
  :'<span class="chat-selo-card'+(/red/i.test(ev.detail||'')?' is-red':'')+'" aria-hidden="true"></span>';
 var min=ev.minute!=null?ev.minute+(ev.minute_extra?'+'+ev.minute_extra:'')+"'":'';
 var name=ev.player_name||'';
 return '<span class="chat-selo-chip'+(ev.corrected?' is-corrected':'')+'" title="'+esc(ev.text_pt||name)+'">'
  +icon+'<b>'+esc(min)+'</b>'+esc(name)+'</span>';}
function seloInner(){
 var m=seloData&&seloData.m,evs=(seloData&&seloData.events)||[];
 var home=m?m.home_team:(match&&match.homeTeam),away=m?m.away_team:(match&&match.awayTeam);
 if(!home||!away)return'';
 var live=m&&(m.status==='live'||m.status==='halftime');
 var finished=m&&m.status==='finished';
 var score=(live||finished)&&m.home_score!=null&&m.away_score!=null
  ?m.home_score+' × '+m.away_score:'×';
 var state='';
 if(live)state='<span class="chat-selo-live"><i></i>'+esc(m.status==='halftime'?'Intervalo':(m.elapsed!=null?m.elapsed+"'":'Ao vivo'))+'</span>';
 else if(finished)state='<span class="chat-selo-state">Fim</span>';
 else if(match&&match.startsAt){var d=new Date(match.startsAt);
  state='<span class="chat-selo-state">'+d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})
   +(match.timeTbd?'':' · '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))+'</span>';}
 var chips=evs.filter(function(e){return e.type==='goal'||e.type==='card';}).map(seloChip).join('');
 return '<span class="chat-selo-score">'+App.crests.html(home,'chat-selo-crest')
  +'<b>'+esc(teamShort(home))+'</b><strong>'+esc(score)+'</strong><b>'+esc(teamShort(away))+'</b>'
  +App.crests.html(away,'chat-selo-crest')+state+'</span>'
  +(chips?'<span class="chat-selo-events">'+chips+'</span>':'');}
function seloHtml(){return '<div class="chat-selo" data-selo aria-label="Placar e lances do jogo">'+seloInner()+'</div>';}
function seloPaint(el){var n=el.querySelector('[data-selo]');if(!n)return;
 var html=seloInner();if(html!==seloSig){seloSig=html;n.innerHTML=html;
  var ev=n.querySelector('.chat-selo-events');if(ev)ev.scrollLeft=ev.scrollWidth;}}
function seloFetch(el){
 if(!App.data||!App.data.supa)return;
 var client;try{client=App.data.supa();}catch(e){return;}
 client.from('live_match').select('*').order('kickoff_at',{ascending:false}).limit(1)
 .then(function(res){
  if(res.error||!res.data||!res.data.length)return;
  var m=res.data[0],kick=m.kickoff_at?new Date(m.kickoff_at).getTime():NaN;
  var seedKick=match&&match.startsAt?new Date(match.startsAt).getTime():NaN;
  var live=m.status==='live'||m.status==='halftime';
  var finRecent=m.status==='finished'&&!isNaN(kick)&&Date.now()-kick<6*36e5;
  var sameGame=!isNaN(kick)&&!isNaN(seedKick)&&Math.abs(kick-seedKick)<48*36e5;
  if(!live&&!finRecent&&!sameGame)return; /* linha de outro jogo não entra */
  if(m.status==='scheduled'&&!live){seloData=null;seloPaint(el);return;}
  client.from('live_events').select('*').eq('live_match_id',m.id)
   .order('minute',{ascending:true}).order('minute_extra',{ascending:true})
   .order('created_at',{ascending:true})
   .then(function(evRes){seloData={m:m,events:(!evRes.error&&Array.isArray(evRes.data))?evRes.data:[]};
    seloPaint(el);}).catch(function(){seloData={m:m,events:[]};seloPaint(el);});
 }).catch(function(){});}
function startSelo(el,r){
 if(seloTimer){clearInterval(seloTimer);seloTimer=null;}
 if(!r.jogo)return;
 seloSig='';seloPaint(el);seloFetch(el);
 /* Atualiza só com a sala aberta e visível, e só perto/durante o
    jogo — leitura leve da mesma tabela, sem cota nova da API. */
 seloTimer=setInterval(function(){
  if(!el.isConnected||document.hidden||view.room!==r.id||view.mode!=='chat')return;
  var m=seloData&&seloData.m;
  var near=match&&match.startsAt&&Math.abs(Date.now()-new Date(match.startsAt).getTime())<3*36e5;
  if((m&&(m.status==='live'||m.status==='halftime'))||near)seloFetch(el);
 },25000);}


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
 if(room==='bolao'||room==='regras'||room==='escalacao-bolao'||(room==='admin'&&isAdmin())){
  var rk='comunidade/'+room;
  if(view.routeKey!==rk){view.routeKey=rk;view.mode=room;view.room=null;view.menuFor=null;}
  return;
 }
 if(room&&!ROOMS.some(function(r){return r.id===room;}))room=null;
 /* Sala trancada não entra pelo toque nem por link direto; o admin
    testa com toque longo na lista (view.adminPreview). */
 if(room&&roomLocked(roomDef(room))&&!isAdmin()&&view.adminPreview!==room){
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
 document.body.classList.toggle('chat-open',view.mode==='chat'||view.mode==='info');
 if(view.mode==='bolao'&&App.ritual)App.ritual.renderBolao(el);
 else if(view.mode==='regras'&&App.ritual)App.ritual.renderRegras(el);
 else if(view.mode==='escalacao-bolao'&&App.ritual)App.ritual.renderEscalacaoBolao(el);
 else if(view.mode==='admin'&&isAdmin())paintAdmin(el);
 else if(view.mode==='info'&&view.room)paintInfo(el);else if(view.mode==='chat'&&view.room)paintChat(el);else paintList(el);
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
   sub='<span class="chat-row-line fh-match">'+matchHtml()+(match&&match.startsAt?' · '+new Date(match.startsAt).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}):'')+'</span>'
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
 /* v89 (Zed, 2026-12-22): topo redesenhado no padrão das seções
    da Home — título colado ao topo + filete tricolor; selo Regras
    na mesma linha com flechinha para baixo dentro dele; Relatar
    erro e Painel do administrador saíram daqui para o menu ☰. */
 el.innerHTML='<div class="chat-wrap">'
  +'<div class="chat-list-head"><span class="chat-head-chip" aria-hidden="true"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-4.4-7.6L21 3l-1.2 4.1c.8 1.4 1.2 3 1.2 4.9z"/></svg></span>'
  +'<h2>Comunidade</h2>'
  +'<button type="button" class="chat-rules-seal" data-rules-seal aria-label="Regras e pontuação — ver minha pontuação"><span>📜 Regras e pontuação</span>'
  +'<svg class="fh-chev-down" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 9.5 12 16.5 19 9.5"/></svg></button>'
  +'<span class="chat-head-filete" aria-hidden="true"></span></div>'
  +(App.ritual?App.ritual.stripHtml():'')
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
   if(roomLocked(roomDef(id))&&!isAdmin())return;
   view.adminPreview=null;
   location.hash='#/comunidade/'+id;});});
 var seal=el.querySelector('[data-rules-seal]');
 if(seal)seal.addEventListener('click',function(){location.hash='#/comunidade/regras';});
 if(App.ritual)App.ritual.bindStrip(el);
 cdTimer=setInterval(function(){el.querySelectorAll('[data-cd]').forEach(function(x){x.textContent=countdownText();});el.querySelectorAll('[data-cd-to]').forEach(function(x){x.textContent=fmtCountdown(parseInt(x.getAttribute('data-cd-to'),10));});},1000);
}

function msgHtml(m,r){
 if(isBlocked(m.author)&&!m.mine)return '<div class="chat-msg-row theirs" data-msg="'+m.id+'">'
  +'<div class="chat-blocked-msg">🚫 Mensagem de pessoa bloqueada '
  +'<button type="button" data-unblock="'+esc(m.author)+'">Desbloquear</button></div></div>';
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
   return'<button type="button" class="chat-poll-opt'+(m.poll.myVote===i?' voted':'')+'" data-vote="'+m.id+':'+i+'"'+(m.poll.closed?' disabled':'')+'><span>'+(m.poll.myVote===i?'✓ ':'')+esc(o.t)+'</span><b>'+pct+'%</b><i style="width:'+pct+'%"></i></button>';}).join('')
   +'<small>'+(m.poll.closed?'Enquete encerrada · ':'')+total+(total===1?' voto':' votos')+'</small></div>';}
 else if(m.kind==='lineup')body=(m.image?'<button type="button" class="chat-photo chat-photo--lineup" data-photo="'+m.id+'"><img src="'+m.image+'" alt="Imagem da escalação compartilhada"></button>':'')+'<div class="chat-lineup"><strong>📋 Minha escalação</strong><span>'+esc(m.text||'')+'</span></div>';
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
  +'<button type="button" class="chat-reply-btn" data-reply="'+m.id+'" aria-label="Responder a esta mensagem" title="Responder"><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M14 9V5l7 7-7 7v-4.1c-5 0-8.5 1.6-11 5.1 1-5 4-10 11-11z"/></svg></button>'
  +(view.menuFor===m.id?menuHtml(m):'')
  +'</div>';
}
function menuHtml(m){
 var opts=['❤️','😂','🔥','👏','😱'].map(function(e){
  return'<button type="button" data-react="'+m.id+':'+e+'">'+e+'</button>';}).join('');
 return '<div class="chat-pop"><div class="chat-pop-react">'+opts+'</div>'
  +'<button type="button" data-act="quote" data-id="'+m.id+'">↩️ Responder</button>'
  +(isAdmin()?'<button type="button" data-act="pin" data-id="'+m.id+'">📌 Fixar</button>':'')
  +(m.kind==='poll'&&m.poll&&!m.poll.closed&&(m.mine||isAdmin())?'<button type="button" data-act="poll-close" data-id="'+m.id+'">📊 Encerrar enquete</button>':'')
  +((m.mine||isAdmin())&&!m.deleted?'<button type="button" data-act="delete" data-id="'+m.id+'">🗑️ Apagar</button>':'')
  +(!m.mine?'<button type="button" data-act="report" data-id="'+m.id+'">🚩 Denunciar ao administrador</button>'
   +'<button type="button" data-act="block" data-id="'+m.id+'">🚫 Bloquear '+esc(m.author)+'</button>':'')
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
  +'<h3>'+esc(name)+'</h3><p>'+(r.jogo?matchHtml():esc(r.desc))+(r.campeonato&&r.startsAt?' · '+(r.spLabel||'Começa em')+' '+new Date(r.startsAt).toLocaleDateString('pt-BR'):'')+' · Assinantes do FanHub</p></div>'
  +'<section class="chat-info-card"><h4>Descrição</h4><p>'+esc(r.about)+'</p></section>'
  +'<section class="chat-info-card"><h4>Regras do grupo</h4><ol>'
  +RULES.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ol></section>'
  +'<section class="chat-info-card chat-info-row"><div><h4>Silenciar notificações</h4>'
  +'<p>'+(muted?'Você não recebe avisos desta sala.':'Receber avisos desta sala.')+'</p></div>'
  +'<button type="button" class="chat-switch'+(muted?' on':'')+'" data-mute-room role="switch" aria-checked="'+muted+'" aria-label="Silenciar notificações"><i></i></button></section>'
  +'<section class="chat-info-card"><h4>Pessoas bloqueadas</h4>'
  +(DB.blocks.length?DB.blocks.map(function(a){
     return '<div class="chat-blocked-row"><span>🚫 '+esc(a)+'</span>'
      +'<button type="button" data-unblock="'+esc(a)+'">Desbloquear</button></div>';}).join('')
    :'<p>Ninguém bloqueado. Bloquear é só para você: a pessoa continua na sala, mas você não vê as mensagens dela.</p>')
  +'</section>'
  +'<section class="chat-info-card"><h4>Algo não funcionou?</h4>'
  +'<p>Conte o erro que a gente conserta.</p>'
  +'<button type="button" class="chat-error-btn" data-report-error>🐞 Relatar erro do app</button></section>'
  +'</div></div>';
 bindErrorBtn(el);
 el.querySelectorAll('[data-unblock]').forEach(function(b){b.addEventListener('click',function(){
  DB.blocks=DB.blocks.filter(function(a){return a!==b.getAttribute('data-unblock');});
  save(DB);paint(el);});});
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
 var myPun=punishment(me());
 if(myPun&&!isAdmin())canPost=false;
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
 if(r.id==='resenha'){
  hooks='<div class="chat-hooks"><button type="button" data-hook="enquete">📊 Enquete rápida</button></div>';}
 if(r.jogo||r.campeonato){
  hooks='<div class="chat-hooks">'
   +'<button type="button" data-hook="palpite">🎯 Palpite</button>'
   +'<button type="button" data-hook="time">⚽ Monte seu time</button>'
   +'<button type="button" data-hook="tabela">🏆 Tabela/Jogos</button>'
   +'<button type="button" data-hook="enquete">📊 Enquete rápida</button>'
   +(r.jogo?'<button type="button" data-hook="share-xi">📋 Compartilhar escalação</button>'
           +'<button type="button" class="chat-santo-btn" data-hook="santo">🎉 Santo Paulo <b>'+DB.santo+'</b></button>'
          :'<button type="button" data-hook="share-xi">📋 Compartilhar escalação</button>')
   +'</div>';}
 el.innerHTML='<div class="chat-wrap chat-wrap--room">'
  +'<div class="chat-head"><button type="button" class="chat-back" data-back aria-label="Voltar">←</button>'
  +'<button type="button" class="chat-head-info" data-room-info aria-label="Informações do grupo">'
  +'<span class="chat-avatar chat-avatar--sm">'+r.avatar+'</span>'
  +'<span class="chat-head-main"><strong>'+esc(r.name)+'</strong>'
  +'<small>'+(r.jogo?matchHtml()+(j.state==='locked'?' · 🔒 Abre em <b data-cd>'+countdownText()+'</b>':j.state==='closed'?' · 🔒 Encerrada':' · 🟢 Aberta · fecha em <b data-cd>'+countdownText()+'</b>'):esc(r.desc))
  +'</small></span></button>'
  +'<button type="button" class="chat-icon-btn chat-head-menu" data-room-menu aria-label="Menu da sala">⋮</button></div>'
  +(r.jogo?seloHtml():'')
  +(view.panel==='search'?'<label class="chat-search chat-search--in">🔍<input type="search" placeholder="Buscar na conversa" value="'+esc(view.search)+'" data-insearch></label>':'')
  +(view.panel==='roommenu'?'<div class="chat-roommenu">'
    +(isAdmin()?'<button type="button" data-slow>'+(room(r.id).slow?'🐢 Slow mode: ligado (10s)':'🐢 Slow mode: desligado')+'</button>':'')
    +'<button type="button" data-search-toggle>🔍 Buscar na conversa</button>'
    +'<button type="button" data-clear-read>✓ Marcar como lida</button>'
    +'</div>':'')
  +(myPun&&!isAdmin()?'<div class="chat-pun-seal">'+(myPun.type==='ban'
     ?'🚫 Você está banido da Comunidade até '+fmtDateTime(myPun.until)+'. Depois disso, volta sozinho.'
     :'🔇 Você está silenciado até '+fmtDateTime(myPun.until)+'. Pode ler, mas não pode mandar mensagem. Depois disso, volta sozinho.')
   +'</div>':'')
  +(locked&&isAdmin()?'<div class="chat-admin-seal">👑 Prévia do admin — para o torcedor esta sala está fechada.</div>':'')
  +hooks
  +(pinned?'<div class="chat-pinned">📌 <span>'+esc(preview(pinned))+'</span></div>':'')
  +'<div class="chat-scroll" data-scroll>'+html+'</div>'
  +'<button type="button" class="chat-jump" data-jump hidden aria-label="Voltar às mensagens recentes">'
  +ICON_DOWN+'<span class="chat-jump-badge" data-jump-badge hidden></span></button>'
  +(view.quote?'<div class="chat-quote-bar"><div><b>'+esc(view.quote.author)+'</b><span>'+esc(view.quote.text)+'</span></div><button type="button" data-cancel-quote>✕</button></div>':'')
  +(view.panel==='emoji'?emojiPanelHtml():'')
  +(view.panel==='stickers'?'<div class="chat-panel chat-panel--stickers">'+STICKERS.map(function(s){
     return'<button type="button" data-sticker="'+s.id+'">'+(s.img?'<img src="'+s.img+'" alt="">':'<span>'+s.emoji+'</span>')+'<small>'+esc(s.label)+'</small></button>';}).join('')+'</div>':'')
  +(view.panel==='pollnew'?pollSheetHtml(r):'')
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
    :(myPun&&!isAdmin()?'<div class="chat-locked">'+(myPun.type==='ban'?'🚫 Banido até ':'🔇 Silenciado até ')+fmtDateTime(myPun.until)+'</div>'
      :r.adminOnly?'':'<div class="chat-locked">'+(r.campeonato?'🔒 Sala trancada · o campeonato ainda não começou.':'🔒 Sala trancada · abre em <b data-cd>'+countdownText()+'</b>')+'</div>'))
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
 startSelo(el,r);
 bindPollSheet(el,r,rerender);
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
  else if(h==='enquete'){if(!canPost)return;view.panel=view.panel==='pollnew'?null:'pollnew';rerender();}
  else if(h==='share-xi'){shareLineup(el,r);}
 });});
 /* v28: flechinha curvada ao lado do balao responde citando (estilo WhatsApp);
    reacoes/menu seguem no toque longo no balao. */
 el.querySelectorAll('[data-reply]').forEach(function(b){b.addEventListener('click',function(e){e.stopPropagation();
  var m=findMsg(r,b.getAttribute('data-reply'));if(!m)return;
  view.quote={author:m.author,text:(m.text||preview(m)).slice(0,120)};view.menuFor=null;rerender();
  var i=el.querySelector('[data-input]');if(i)i.focus();});});
 el.querySelectorAll('[data-msg] .chat-bubble').forEach(function(bub){
  var row=bub.closest('[data-msg]'),id=row&&row.getAttribute('data-msg'),timer=null;
  function cancel(){if(timer){clearTimeout(timer);timer=null;}}
  bub.addEventListener('pointerdown',function(){cancel();
   timer=setTimeout(function(){view.menuFor=view.menuFor===id?null:id;rerender();},500);});
  ['pointerup','pointerleave','pointercancel'].forEach(function(ev){bub.addEventListener(ev,cancel);});
  bub.addEventListener('contextmenu',function(e){e.preventDefault();});});
 el.querySelectorAll('[data-react]').forEach(function(b){b.addEventListener('click',function(){
  var p=b.getAttribute('data-react').split(':'),m=findMsg(r,p[0]);
  if(m){m.reactions[p[1]]=(m.reactions[p[1]]||0)+1;save(DB);}view.menuFor=null;rerender();});});
 el.querySelectorAll('[data-act]').forEach(function(b){b.addEventListener('click',function(){
  var m=findMsg(r,b.getAttribute('data-id')),act=b.getAttribute('data-act');view.menuFor=null;
  if(!m)return rerender();
  if(act==='quote')view.quote={author:m.author,text:(m.text||preview(m)).slice(0,120)};
  if(act==='pin'){room(r.id).pinnedId=m.id;save(DB);}
  if(act==='poll-close'&&m.poll){m.poll.closed=true;save(DB);}
  if(act==='delete'){m.deleted=true;m.text='';m.image=null;if(m.kind==='audio')audioDel(m.id);save(DB);}
  if(act==='report'){rerender();openReportSheet(el,r,m);return;}
  if(act==='block'){rerender();openBlockSheet(el,m.author);return;}
  rerender();});});
 el.querySelectorAll('[data-unblock]').forEach(function(b){b.addEventListener('click',function(){
  DB.blocks=DB.blocks.filter(function(a){return a!==b.getAttribute('data-unblock');});
  save(DB);rerender();});});
 el.querySelectorAll('[data-vote]').forEach(function(b){b.addEventListener('click',function(){
  var p=b.getAttribute('data-vote').split(':'),m=findMsg(r,p[0]),i=parseInt(p[1],10);
  if(m&&m.poll&&!m.poll.closed&&m.poll.myVote!==i){if(m.poll.myVote!=null)m.poll.options[m.poll.myVote].votes--;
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
  saveDraft();var opening=view.panel!=='emoji';view.panel=opening?'emoji':null;
  /* v30: abrir sempre limpo — busca antiga persistida zerava a
     grade; abre em Todos, no topo, emojis visiveis na hora. */
  if(opening){view.emojiSearch='';view.emojiCat='todos';}
  /* v29: abrir emojis fecha o teclado (igual WhatsApp) — senao o
     visualViewport encolhido espremia o painel. O texto e o cursor
     ficam salvos no rascunho e voltam ao fechar o painel. */
  if(opening&&document.activeElement&&document.activeElement.blur)document.activeElement.blur();
  rerender();
  if(opening){var esc0=el.querySelector('[data-emoji-scroll]');if(esc0)esc0.scrollTop=0;}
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
   var id=b.getAttribute('data-emoji-cat');view.emojiCat=id;
   el.querySelectorAll('[data-emoji-cat]').forEach(function(x){x.classList.toggle('on',x.getAttribute('data-emoji-cat')===id);});
   var sc=el.querySelector('[data-emoji-scroll]'),sec=sc&&sc.querySelector('[data-emoji-section="'+id+'"]');
   if(sc)sc.scrollTo({top:sec?sec.offsetTop:0,behavior:'smooth'});});});
  var esc2=el.querySelector('[data-emoji-scroll]');
  if(esc2&&!view.emojiSearch){var ticking=false;
   esc2.addEventListener('scroll',function(){if(ticking)return;ticking=true;
    requestAnimationFrame(function(){ticking=false;var cur='todos';
     esc2.querySelectorAll('[data-emoji-section]').forEach(function(sec){if(sec.offsetTop<=esc2.scrollTop+24)cur=sec.getAttribute('data-emoji-section');});
     if(cur!==view.emojiCat){view.emojiCat=cur;
      el.querySelectorAll('[data-emoji-cat]').forEach(function(x){var on=x.getAttribute('data-emoji-cat')===cur;x.classList.toggle('on',on);
       if(on&&x.scrollIntoView)try{x.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});}catch(e){}});}});},{passive:true});}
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
 if(pn)pn.addEventListener('click',function(){view.panel='pollnew';rerender();});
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
/* Enquete rápida (2026-12-22): painel no próprio chat, modelos
   de um toque p/ Resenha e Sala do jogo, voto com toque e
   resultado em %. Estado local nesta fase, como o resto da
   Comunidade. Admin cria como qualquer um; autor/admin encerra. */
function pollTemplates(r){
 if(r.jogo)return[
  {q:'Quem vence o jogo?',o:['São Paulo','Empate',match?match.awayTeam:'Adversário']},
  {q:'Vai ter gol do Tricolor no 1º tempo?',o:['Sim','Não']},
  {q:'O craque do jogo vai ser do São Paulo?',o:['Sim','Não']}];
 return[
  {q:'Você confia no Tricolor para a temporada?',o:['Confio','Com reforços','Não']},
  {q:'Qual é o setor mais forte do time hoje?',o:['Defesa','Meio-campo','Ataque']},
  {q:'A torcida lota o Morumbi no próximo jogo em casa?',o:['Lota','Quase','Não']}];}
function pollSheetHtml(r){
 var tpls=pollTemplates(r).map(function(t,i){
  return '<button type="button" class="chat-poll-tpl" data-poll-tpl="'+i+'">'+esc(t.q)+'</button>';}).join('');
 return '<div class="chat-panel chat-panel--poll">'
  +'<strong>📊 Enquete rápida</strong>'
  +'<div class="chat-poll-tpls">'+tpls+'</div>'
  +'<input type="text" data-poll-q maxlength="120" placeholder="Pergunta da enquete">'
  +'<input type="text" data-poll-o maxlength="60" placeholder="Opção 1">'
  +'<input type="text" data-poll-o maxlength="60" placeholder="Opção 2">'
  +'<input type="text" data-poll-o maxlength="60" placeholder="Opção 3 (opcional)">'
  +'<input type="text" data-poll-o maxlength="60" placeholder="Opção 4 (opcional)">'
  +'<div class="chat-poll-actions"><button type="button" data-poll-cancel>Cancelar</button>'
  +'<button type="button" class="chat-poll-go" data-poll-go>Criar enquete</button></div></div>';}
function bindPollSheet(el,r,rerender){
 var sheet=el.querySelector('.chat-panel--poll');if(!sheet)return;
 var q=sheet.querySelector('[data-poll-q]'),
     opts=sheet.querySelectorAll('[data-poll-o]');
 sheet.querySelectorAll('[data-poll-tpl]').forEach(function(b){
  b.addEventListener('click',function(){
   var t=pollTemplates(r)[parseInt(b.getAttribute('data-poll-tpl'),10)];if(!t)return;
   q.value=t.q;opts.forEach(function(inp,i){inp.value=t.o[i]||'';});q.focus();});});
 sheet.querySelector('[data-poll-cancel]').addEventListener('click',function(){
  view.panel=null;rerender();});
 sheet.querySelector('[data-poll-go]').addEventListener('click',function(){
  var question=q.value.trim();
  var options=[];opts.forEach(function(inp){var v=inp.value.trim();if(v)options.push(v);});
  if(!question){q.focus();return;}
  if(options.length<2){opts[0].focus();return;}
  createPoll(el,r,question,options.slice(0,4));});
 q.focus();}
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
 var text='Minha escalação · '+(draft.formation||'')+' · '+names.join(', ')+' · Técnico: Rafael Guanaes';
 lineupImageData(draft,players).then(function(img){
  pushMsg(r.id,{kind:'lineup',text:text,image:img||undefined});paint(el);});}
/* Imagem leve do campinho para o chat (v25, Zed): reaproveita o
   motor SPPShareImage da tela Escalação e reduz p/ JPEG ~720px. */
function lineupImageData(draft,players){
 return new Promise(function(resolve){
  try{
   if(!window.SPPShareImage||!draft||!draft.picks){resolve(null);return;}
   var COORD={'4-3-3':[[50,88],[15,66],[38,70],[62,70],[85,66],[25,44],[50,48],[75,44],[18,18],[50,12],[82,18]],
    '4-4-2':[[50,88],[15,66],[38,70],[62,70],[85,66],[15,42],[38,46],[62,46],[85,42],[35,16],[65,16]],
    '4-2-3-1':[[50,88],[15,66],[38,70],[62,70],[85,66],[35,50],[65,50],[18,28],[50,32],[82,28],[50,12]],
    '3-5-2':[[50,88],[25,68],[50,71],[75,68],[12,42],[32,48],[50,44],[68,48],[88,42],[35,16],[65,16]],
    '5-3-2':[[50,88],[12,64],[31,68],[50,71],[69,68],[88,64],[25,44],[50,48],[75,44],[35,16],[65,16]]};
   var KEYS=['GOL-1','DEF-1','DEF-2','DEF-3','DEF-4','MEI-1','MEI-2','MEI-3','ATA-1','ATA-2','ATA-3'];
   var coords=COORD[draft.formation]||COORD['4-3-3'];
   var entries=KEYS.map(function(k,i){
    var p=players.filter(function(x){return String(x.id)===String(draft.picks[k]);})[0];
    return{x:coords[i][0],y:coords[i][1],name:p?p.name:'',jersey:p?p.jersey:null,photoUrl:p?(p.photoUrl||null):null};})
    .filter(function(e){return e.name;});
   if(entries.length<11){ /* rascunho sem slots: ordem dos picks */
    var ids=Object.keys(draft.picks).map(function(k){return draft.picks[k];});
    entries=ids.map(function(id,i){var p=players.filter(function(x){return String(x.id)===String(id);})[0];
     return{x:coords[i]?coords[i][0]:50,y:coords[i]?coords[i][1]:50,name:p?p.name:'Jogador '+id,jersey:p?p.jersey:null,photoUrl:p?(p.photoUrl||null):null};});}
   entries.push({coach:true,name:'Guanaes',photoUrl:'images/players/guanaes.jpg'});
   Promise.all(entries.map(function(e){
    if(!e.photoUrl)return Promise.resolve(e);
    return new Promise(function(res){var img=new Image();
     img.onload=function(){e.photoImg=img;res(e);};img.onerror=function(){res(e);};img.src=e.photoUrl;});}))
   .then(function(list){
    var src=window.SPPShareImage.buildLineupCanvas(draft.formation||'4-3-3',list);
    var c=document.createElement('canvas');c.width=720;c.height=900;
    c.getContext('2d').drawImage(src,0,0,720,900);
    resolve(c.toDataURL('image/jpeg',0.8));})
   .catch(function(){resolve(null);});
  }catch(e){resolve(null);}
 });}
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
/* Ponte da tela Escalacao (v18): posta o card na Resenha e
   devolve a sala; quem chama navega para a conversa. */
function lineupText(payload){
 return (payload.title||'Minha escalação')+' · '+(payload.formation||'')+' · '+
  (payload.names||[]).join(', ')+
  (payload.coach?' · Técnico: '+payload.coach:'');}
App.communityPostLineup=function(payload,roomId){
 payload=payload||{};
 var room=roomId&&roomDef(roomId)&&!roomDef(roomId).adminOnly&&(!roomLocked(roomDef(roomId))||isAdmin())?roomId:'resenha';
 pushMsg(room,{kind:'lineup',text:lineupText(payload),image:payload.image||undefined});
 return room;};
/* v25 (Zed): compartilhar escalação escolhendo o chat, estilo
   WhatsApp — lista das salas (Avisos fora: só admin posta;
   trancadas cinzas com cadeado, sem poder escolher). */
App.communityShareLineup=function(payload){
 payload=payload||{};
 var ov=document.createElement('div');ov.className='chat-share-overlay';
 var rows=ROOMS.filter(function(r){return !r.adminOnly;}).map(function(r){
  var locked=roomLocked(r)&&!isAdmin();
  var sub=roomLocked(r)?(isAdmin()?'👑 Prévia do admin — fechada para o torcedor':(r.jogo?'🔒 Abre 12h antes do jogo':'🔒 Ainda não começou')):esc(r.desc||'');
  return '<button type="button" class="chat-share-row'+(locked?' chat-share-row--locked':'')+'"'
   +(locked?' disabled aria-disabled="true"':'')+' data-share-room="'+r.id+'">'
   +'<span class="chat-avatar">'+r.avatar+'</span>'
   +'<span class="chat-share-main"><strong>'+esc(r.name)+'</strong><small>'+sub+'</small></span>'
   +(locked?'<span class="chat-share-lock">🔒</span>':'')+'</button>';}).join('');
 ov.innerHTML='<div class="chat-share-sheet" role="dialog" aria-label="Escolher chat">'
  +'<div class="chat-share-head"><strong>Compartilhar escalação em…</strong>'
  +'<button type="button" class="chat-share-close" aria-label="Fechar">✕</button></div>'
  +(payload.image?'<img class="chat-share-thumb" src="'+payload.image+'" alt="Prévia da escalação">':'')
  +'<div class="chat-share-rows">'+rows+'</div></div>';
 ov.addEventListener('click',function(e){
  if(e.target===ov||e.target.closest('.chat-share-close')){ov.remove();return;}
  var b=e.target.closest('[data-share-room]');if(!b||b.disabled)return;
  var room=App.communityPostLineup(payload,b.getAttribute('data-share-room'));
  ov.remove();
  document.body.classList.remove('chat-open');
  location.hash='#/comunidade/'+room;
  if(App.showScreen)App.showScreen('comunidade');});
 document.body.appendChild(ov);};

/* ---------- v32: denuncia, bloqueio, relatar erro, painel admin ---------- */
function openSheet(title,bodyHtml,bind){
 var ov=document.createElement('div');ov.className='chat-share-overlay';
 ov.innerHTML='<div class="chat-share-sheet chat-mod-sheet" role="dialog" aria-label="'+esc(title)+'">'
  +'<div class="chat-share-head"><strong>'+esc(title)+'</strong>'
  +'<button type="button" class="chat-share-close" aria-label="Fechar">✕</button></div>'
  +bodyHtml+'</div>';
 ov.addEventListener('click',function(e){
  if(e.target===ov||e.target.closest('.chat-share-close'))ov.remove();});
 document.body.appendChild(ov);
 if(bind)bind(ov,function(){ov.remove();});
 return ov;}
function evidenceOf(m){return{text:(m.text||preview(m)).slice(0,500),kind:m.kind||'text',ts:m.ts};}
function openReportSheet(el,r,m){
 var reasons=['🤬 Xingamento ou ofensa','📢 Spam ou propaganda','🔞 Conteúdo impróprio','❓ Outro problema'];
 var chosen=null;
 openSheet('Denunciar ao administrador',
  '<p class="chat-mod-txt">O administrador vai ver esta mensagem e decidir. A pessoa não fica sabendo que foi você.</p>'
  +'<div class="chat-mod-evidence"><b>'+esc(m.author)+'</b><span>'+esc(evidenceOf(m).text)+'</span>'
  +'<small>'+esc(r.name)+' · '+fmtDateTime(m.ts)+'</small></div>'
  +'<p class="chat-mod-q">Qual é o problema?</p>'
  +reasons.map(function(x){return '<button type="button" class="chat-mod-opt" data-reason="'+esc(x)+'">'+esc(x)+'</button>';}).join('')
  +'<button type="button" class="chat-mod-send" data-send-report disabled>Enviar denúncia</button>',
  function(ov,close){
   ov.querySelectorAll('[data-reason]').forEach(function(b){b.addEventListener('click',function(){
    chosen=b.getAttribute('data-reason');
    ov.querySelectorAll('[data-reason]').forEach(function(x){x.classList.toggle('on',x===b);});
    ov.querySelector('[data-send-report]').disabled=false;});});
   ov.querySelector('[data-send-report]').addEventListener('click',function(){
    if(!chosen)return;
    DB.reports.unshift({id:uid(),room:r.id,roomName:r.name,msgId:m.id,author:m.author,
     reporter:me(),reason:chosen,evidence:evidenceOf(m),ts:Date.now(),status:'aberta',action:''});
    save(DB);close();alert('✅ Denúncia enviada ao administrador. Obrigado por cuidar da torcida!');});});}
function openBlockSheet(el,author){
 openSheet('Bloquear '+author+'?',
  '<p class="chat-mod-txt">Você não vai mais ver as mensagens de <b>'+esc(author)+'</b>. '
  +'Isso é só para você: a pessoa continua na sala e não fica sabendo. '
  +'Dá para desbloquear depois nas informações do grupo.</p>'
  +'<button type="button" class="chat-mod-send chat-mod-send--danger" data-do-block>🚫 Bloquear pessoa</button>'
  +'<button type="button" class="chat-mod-cancel" data-cancel-block>Cancelar</button>',
  function(ov,close){
   ov.querySelector('[data-cancel-block]').addEventListener('click',close);
   ov.querySelector('[data-do-block]').addEventListener('click',function(){
    if(!isBlocked(author))DB.blocks.push(author);
    save(DB);close();paint(el);});});}
function openErrorSheet(){
   {
   openSheet('Relatar erro do app',
    '<p class="chat-mod-txt">Conte o que não funcionou, do seu jeito mesmo. '
    +'Cai direto no painel do administrador para a gente consertar.</p>'
    +'<textarea class="chat-mod-area" data-error-text rows="4" '
    +'placeholder="Ex.: apertei no botão e a tela ficou branca…"></textarea>'
    +'<button type="button" class="chat-mod-send" data-send-error>Enviar relato</button>',
    function(ov,close){
     ov.querySelector('[data-send-error]').addEventListener('click',function(){
      var t=ov.querySelector('[data-error-text]').value.trim();
      if(!t){alert('Escreva o que aconteceu, rapidinho.');return;}
      DB.errors.unshift({id:uid(),reporter:me(),text:t.slice(0,1000),ts:Date.now(),status:'aberta'});
      save(DB);close();alert('✅ Relato enviado! Obrigado por avisar.');});});}}
function bindErrorBtn(el){
 el.querySelectorAll('[data-report-error]').forEach(function(b){
  b.addEventListener('click',openErrorSheet);});}
/* Menu ☰ (app.js) abre o relato e o painel daqui (v89). */
App.communityActions={reportError:openErrorSheet,
 openAdminPanel:function(){location.hash='#/comunidade/admin';},
 openCount:openCount};
function durSelect(id){return '<label class="chat-mod-dur">Prazo '
 +'<select data-dur="'+id+'"><option value="3">3 dias</option>'
 +'<option value="7">1 semana</option><option value="30">1 mês</option></select></label>';}
function paintAdmin(el){
 document.body.classList.remove('chat-open');
 var tab=view.adminTab||'denuncias';
 var openR=DB.reports.filter(function(x){return x.status==='aberta';});
 var openE=DB.errors.filter(function(x){return x.status==='aberta';});
 var body='';
 if(tab==='denuncias'){
  body=openR.length?openR.map(function(x){
   return '<article class="chat-admin-card"><header><b>'+esc(x.reason)+'</b>'
    +'<time>'+fmtDateTime(x.ts)+'</time></header>'
    +'<div class="chat-mod-evidence"><b>'+esc(x.author)+'</b>'
    +'<span>'+esc(x.evidence?x.evidence.text:'')+'</span>'
    +'<small>'+esc(x.roomName||x.room)+' · '+fmtDateTime(x.evidence?x.evidence.ts:x.ts)
    +' · denunciado por '+esc(x.reporter||'?')+'</small></div>'
    +'<div class="chat-admin-actions">'+durSelect(x.id)
    +'<button type="button" data-admin-act="delete" data-id="'+x.id+'">🗑️ Apagar mensagem</button>'
    +'<button type="button" data-admin-act="mute" data-id="'+x.id+'">🔇 Silenciar '+esc(x.author)+'</button>'
    +'<button type="button" data-admin-act="ban" data-id="'+x.id+'">🚫 Banir '+esc(x.author)+'</button>'
    +'<button type="button" data-admin-act="dismiss" data-id="'+x.id+'">✓ Resolver sem punição</button>'
    +'</div></article>';}).join('')
   :'<p class="chat-admin-empty">🎉 Nenhuma denúncia esperando. A torcida está se comportando!</p>';
  var done=DB.reports.filter(function(x){return x.status!=='aberta';}).slice(0,10);
  if(done.length)body+='<h3 class="chat-admin-h">Resolvidas</h3>'+done.map(function(x){
   return '<article class="chat-admin-card chat-admin-card--done"><b>'+esc(x.author)+'</b> · '
    +esc(x.reason)+'<br><small>'+esc(x.action||'Resolvida')+' · '+fmtDateTime(x.ts)+'</small></article>';}).join('');
 }else if(tab==='erros'){
  body=openE.length?openE.map(function(x){
   return '<article class="chat-admin-card"><header><b>🐞 Erro relatado</b>'
    +'<time>'+fmtDateTime(x.ts)+'</time></header><p>'+esc(x.text)+'</p>'
    +'<small>por '+esc(x.reporter||'?')+'</small>'
    +'<div class="chat-admin-actions"><button type="button" data-error-done="'+x.id+'">✓ Marcar resolvido</button></div></article>';}).join('')
   :'<p class="chat-admin-empty">🎉 Nenhum erro relatado esperando.</p>';
 }else{
  var act=[];
  Object.keys(DB.mod.bans).forEach(function(a){var p=punishment(a);
   if(p&&p.type==='ban')act.push({a:a,p:p});});
  Object.keys(DB.mod.mutes).forEach(function(a){var p=punishment(a);
   if(p&&p.type==='mute')act.push({a:a,p:p});});
  body='<article class="chat-admin-card"><h3 class="chat-admin-h">Punir um membro</h3>'
   +'<input class="chat-mod-input" data-pun-name placeholder="Nome do membro">'
   +'<div class="chat-admin-actions">'+durSelect('manual')
   +'<button type="button" data-pun-manual="mute">🔇 Silenciar</button>'
   +'<button type="button" data-pun-manual="ban">🚫 Banir</button></div>'
   +'<small>Quem viola as regras fica fora pelo prazo e volta sozinho quando vencer.</small></article>'
   +'<h3 class="chat-admin-h">Punições valendo agora</h3>'
   +(act.length?act.map(function(x){
      return '<article class="chat-admin-card"><b>'+(x.p.type==='ban'?'🚫 Banido: ':'🔇 Silenciado: ')
       +esc(x.a)+'</b><br><small>até '+fmtDateTime(x.p.until)+'</small>'
       +'<div class="chat-admin-actions"><button type="button" data-revoke="'+esc(x.a)+'">Revogar agora</button></div></article>';}).join('')
     :'<p class="chat-admin-empty">Ninguém punido agora.</p>')
   +'<h3 class="chat-admin-h">Histórico de moderação</h3>'
   +(DB.mod.log.length?DB.mod.log.slice(0,30).map(function(x){
      return '<article class="chat-admin-card chat-admin-card--done">'+esc(x.detail)
       +'<br><small>'+fmtDateTime(x.ts)+'</small></article>';}).join('')
     :'<p class="chat-admin-empty">Nada por aqui ainda.</p>');
 }
 el.innerHTML='<div class="chat-wrap"><div class="chat-list-head">'
  +'<h2>👑 Painel do administrador</h2>'
  +'<button type="button" class="chat-rules-seal" data-admin-back>← Comunidade</button></div>'
  +'<div class="chat-admin-tabs">'
  +'<button type="button" data-admin-tab="denuncias" class="'+(tab==='denuncias'?'on':'')+'">🚩 Denúncias'+(openR.length?' ('+openR.length+')':'')+'</button>'
  +'<button type="button" data-admin-tab="erros" class="'+(tab==='erros'?'on':'')+'">🐞 Relatórios de erro'+(openE.length?' ('+openE.length+')':'')+'</button>'
  +'<button type="button" data-admin-tab="punicoes" class="'+(tab==='punicoes'?'on':'')+'">⚖️ Punições</button>'
  +'</div>'+body+'</div>';
 el.querySelector('[data-admin-back]').addEventListener('click',function(){location.hash='#/comunidade';});
 el.querySelectorAll('[data-admin-tab]').forEach(function(b){b.addEventListener('click',function(){
  view.adminTab=b.getAttribute('data-admin-tab');paint(el);});});
 el.querySelectorAll('[data-admin-act]').forEach(function(b){b.addEventListener('click',function(){
  var x=DB.reports.filter(function(y){return y.id===b.getAttribute('data-id');})[0];
  if(!x)return;
  var act=b.getAttribute('data-admin-act');
  var sel=el.querySelector('[data-dur="'+x.id+'"]');
  var days=sel?parseInt(sel.value,10):3;
  if(act==='delete'){
   var m=room(x.room)&&room(x.room).messages.filter(function(y){return y.id===x.msgId;})[0];
   if(m){m.deleted=true;m.text='';m.image=null;}
   x.action='Mensagem apagada';logMod('delete','Mensagem de '+x.author+' apagada ('+x.reason+')');}
  else if(act==='mute'||act==='ban'){
   applyPunishment(act,x.author,days,x.reason);
   x.action=(act==='ban'?'Banido':'Silenciado')+' por '+durLabel(days);}
  else{x.action='Resolvida sem punição';logMod('report_resolved','Denúncia de '+x.author+' resolvida sem punição');}
  x.status='resolvida';save(DB);paint(el);});});
 el.querySelectorAll('[data-error-done]').forEach(function(b){b.addEventListener('click',function(){
  var x=DB.errors.filter(function(y){return y.id===b.getAttribute('data-error-done');})[0];
  if(x)x.status='resolvida';save(DB);paint(el);});});
 el.querySelectorAll('[data-pun-manual]').forEach(function(b){b.addEventListener('click',function(){
  var name=(el.querySelector('[data-pun-name]').value||'').trim();
  if(!name){alert('Escreva o nome do membro.');return;}
  var days=parseInt(el.querySelector('[data-dur="manual"]').value,10);
  applyPunishment(b.getAttribute('data-pun-manual'),name,days,'');
  save(DB);paint(el);});});
 el.querySelectorAll('[data-revoke]').forEach(function(b){b.addEventListener('click',function(){
  var a=b.getAttribute('data-revoke');
  delete DB.mod.bans[a];delete DB.mod.mutes[a];
  logMod('unban','Punição de '+a+' revogada pelo administrador');
  save(DB);paint(el);});});
}

App.registerScreen('comunidade',render);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',App.communityUnread.refresh);
else App.communityUnread.refresh();
})();

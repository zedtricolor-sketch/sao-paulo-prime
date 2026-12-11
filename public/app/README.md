# São Paulo Prime — app em produção (frente b: shell + auth guard + splash)

Espelho de `public/app/` no repo `zedtricolor-sketch/sao-paulo-prime`
(branch `main`, Cloudflare Pages publica `public/` a cada push, sem build).
Destino final destes arquivos: `public/app/index.html`, `public/app/app.css`,
`public/app/app.js`, `public/app/data/seed.json`.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | Shell: splash, header com logo, 4 telas vazias, rodapé não-oficial, nav inferior |
| `app.css` | Design system escuro tricolor (mesmo do login/vendas) |
| `app.js` | Config, auth guard, roteador `#/`, `App.data`, stubs de render |
| `data/seed.json` | Seed inicial (vazio por enquanto — nunca inventar conteúdo) |
| `README.md` | Este arquivo |

## Decisões da frente (b)

### Anon key
Extraída ao vivo de `https://saopauloprime.pages.dev/login.html`
(`supabaseAnonKey`) em 2026-12-10 e reutilizada em `app.js`
(`window.SPP_CONFIG`). É a mesma chave pública por design já publicada
no login. **Nunca** colocar `service_role`, senhas ou tokens aqui.

### Auth guard
Ao abrir: `supabase.auth.getSession()` — sem sessão, redireciona para
`/login.html`. Com sessão, verifica `profiles.is_admin` com o padrão
seguro do login (cliente novo + `Authorization: Bearer <access_token>`
explícito, timeout de 15 s). O resultado fica em `App.data.isAdmin()`.
O app **não bloqueia** contas não-admin por inteiro: o login já barra
não-admin no acesso de administrador, e o Google login de torcedores
ainda está pendente — as telas devem usar `isAdmin()` para gatingar
apenas as funções de admin. Se a checagem de perfil falhar (erro ou
timeout), `isAdmin` fica `false` e o app segue aberto (falha registrada
no console).

### Splash
~3 s, toque para pular (ou Enter/Espaço), versão rápida (600 ms) com
`prefers-reduced-motion`. Arte: **logo branca oficial + estrela em
SVG/CSS + faixa tricolor** — sem mascote desenhado/inventado.
Motivo: a foto do boneco Santo Paulo existe apenas no workspace
(`~/workspace/user/media_library/image/images.jpg`, foto do boneco
enviada pelo Zed) e **não está publicada no repo/site**; referenciar
um caminho do workspace quebraria em produção.
Upgrade futuro (frente e): publicar a foto como
`public/images/santo-paulo.jpg` no repo e trocar o bloco da estrela +
logo no `#splash` por `<img src="/images/santo-paulo.jpg">`. Não
desenhar mascote por IA/CSS no lugar da foto real.

### Assinatura
Modo protótipo: `App.state.subscription = { status: 'prototype', ... }`.
Preços exibidos: R$ 9,90/mês e R$ 87/ano à vista. **Nenhum checkout**
foi inventado — Mercado Pago TEST ainda pendente.

## Convenções para as frentes (c) e (d)

### Registrar uma tela
Não editar os stubs em `app.js` — sobrescrever por cima com
`App.registerScreen(nome, fn)`, em arquivo próprio carregado **depois**
de `app.js` (ex.: `app-home.js`, `app-jogos.js`) ou no mesmo `app.js`
da frente correspondente. A função recebe o `<section>` da tela e pode
retornar uma Promise:

```js
App.registerScreen('home', async function (el) {
  const seed = await App.data.loadSeed();
  el.innerHTML = /* ... */;
});
```

Telas válidas: `home`, `jogos`, `setoristas`, `mais`. Rotas:
`#/` (home), `#/jogos`, `#/setoristas`, `#/mais`.
`App.showScreen(nome)` troca a tela e atualiza a nav inferior.
O router chama o renderer **toda vez** que a aba é aberta — funções de
render devem ser idempotentes (recriar o conteúdo, não acumular).

### Acessar dados — `App.data`
- `App.data.getSession()` / `getUser()` — sessão e usuário logado (ou `null`).
- `App.data.isAdmin()` — boolean de `profiles.is_admin`.
- `App.data.getSeed()` — seed já carregado (ou `null`); `loadSeed()` faz
  fetch de `data/seed.json` (relativo a `public/app/`) com cache, e em
  falha devolve um seed vazio e avisa no console (nunca quebra a tela).
- `App.data.supa()` — cliente Supabase autenticado (token explícito),
  para `lineups` e `mural_messages`. RLS: cada usuário só vê/edita as
  próprias linhas (`user_id = auth.uid()`). Lança erro sem sessão.
- `App.data.getSubscription()` — estado protótipo da assinatura.
- `App.logout()` — `signOut()` + volta para `/login.html`.
- `App.config.prices` — `{ monthly: 9.90, yearly: 87 }`.

### Classes CSS disponíveis (`app.css`)
`.card`, `.news-card` (imagem 16:9 + título + resumo + `.news-meta`),
`.btn`, `.btn-ghost`, `.btn-small`, `.btn-block`, `.badge`
(`.green`, `.grey`), `.empty-state`, `.loading`, `.notice`
(`.warn`, `.error`, `.ok`), `.muted`, `.small`, `.row`, `.spacer`,
`.stripe` (faixa tricolor). Variáveis: `--red #c8102e`,
`--red-dark #9c0c24`, `--black #111`, `--card #1e1e1e`,
`--card-border #2c2c2c`, `--grey #bbb`, `--muted #999`.

### Formato esperado de `data/seed.json`
```json
{
  "version": 1,
  "updated_at": "2026-12-10T22:17:00-03:00",
  "news": [
    { "id": "n1", "title": "...", "summary": "...",
      "url": "https://fonte/...", "source": "Nome da fonte",
      "image": "https://.../foto.jpg", "published_at": "2026-12-10T10:00:00-03:00" }
  ],
  "fixtures": [
    { "id": "j1", "competition": "Brasileirão", "home": "São Paulo",
      "away": "Adversário", "date": "2026-12-14T16:00:00-03:00",
      "venue": "Morumbis", "home_score": null, "away_score": null }
  ],
  "setoristas": {
    "youtube": [ { "id": "yt1", "name": "Canal...", "channel_url": "https://youtube.com/@...",
                  "avatar": "https://.../foto.jpg" } ],
    "x": [ { "id": "x1", "name": "...", "handle": "@...",
             "profile_url": "https://x.com/...", "avatar": "https://.../foto.jpg" } ]
  }
}
```
Regras: nunca inventar notícia, jogo ou setorista; `image`/`avatar`
ausente = card tipográfico sem foto (nunca foto inventada); todo item
de notícia tem `url` e `source` (link para a fonte original).

## O que ficou pendente

- **(c) Home/Jogos:** implementar `renderHome` (feed de notícias com
  imagens) e `renderJogos` (próximos jogos, resultados, tabela por
  campeonato) por cima dos stubs.
- **(d) Setoristas/Mais:** implementar `renderSetoristas` (galerias
  YouTube e X) e `renderMais` (escalação do torcedor, mural, conta,
  assinatura) por cima dos stubs.
- **(e) Deploy/integração:** copiar `port/app/` para `public/app/` no
  repo, publicar a foto do Santo Paulo (`public/images/santo-paulo.jpg`)
  e ligar o splash com ela; confirmar que `/app/` abre atrás do login
  em `https://saopauloprime.pages.dev/app/`; Google OAuth (login de
  torcedores) e Mercado Pago TEST seguem pendentes.
- **Limpeza (outra frente):** remover a linha de diagnóstico
  (`#diag` / `public/js/diag.js`) de `login.html` — não tocado aqui.
- **Não feito aqui (por escopo):** `public/login.html` e
  `public/index.html` não foram editados; nenhum commit no GitHub.

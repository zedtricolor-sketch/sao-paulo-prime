# São Paulo Prime

App de torcedores do São Paulo Futebol Clube — **não oficial**.
Beta fechado, tudo no plano gratuito no começo.

> **Aviso de marca:** este é um app feito por torcedores. Não é um produto
> oficial do São Paulo Futebol Clube, não usa o escudo oficial e não fala
> em nome do clube. "São Paulo", "SPFC" e o escudo são marcas do clube.

> **Logo oficial (2026-12-10):** a logomarca branca SPP gerada pelo Zed
> (fundo branco em fibra de carbono, monograma SPP vermelho/prata, escudo
> SPFC no topo, "SÃO PAULO PRIME" em preto e vermelho) é a logo oficial.
> O ícone da PWA é `public/icons/icon-512.jpg` (512×512, derivado do
> arquivo original `workspace/user/media_library/image/Redesigning_app_icon_logo_2210e8da_2K.jpg`);
> o SVG provisório anterior foi removido. Zed entende que o escudo aparece
> em segundo plano e que o app deixa explícito que não é oficial.

## O que é

- Notícias do Tricolor: manchete, resumo original e link para a fonte
- Jogos, tabela, estatísticas e vídeos dos gols (canal oficial)
- Crias de Cotia, São Paulo Feminino e Política Tricolor
- Escalação do torcedor, mural e (em breve) chat com moderação Santo Paulo
- Assinatura **R$ 9,90/mês** ou **R$ 97/ano à vista** (R$ 8,08/mês) via Mercado Pago (modo de teste por enquanto)
- Página de vendas em `public/index.html` e tela de login em `public/login.html` (Google via Supabase Auth; admin: zedtricolor@gmail.com)

## Endereço (gratuito, Cloudflare Pages)

- Produção: https://saopauloprime.pages.dev
- Projeto Cloudflare Pages: `saopauloprime`
- Conta Cloudflare: zedtricolor@gmail.com
- Branch de produção: `main`

Migração para domínio próprio depois: comprar o domínio, apontar na
Cloudflare, atualizar o redirect do Google, a Site URL no Supabase e o
manifest. O app continua o mesmo, só muda o endereço.

## Stack gratuita

| Camada | Serviço | Plano |
|---|---|---|
| Hospedagem / HTTPS | Cloudflare Pages | Free |
| Código | GitHub `zedtricolor-sketch/sao-paulo-prime` | Free, privado |
| Backend / Auth / DB | Supabase | Free (500 MB DB, 50 mil MAUs, 1 GB storage; pausa após 1 semana sem atividade) |
| Login | Google OAuth via Supabase Auth | Free |
| Pagamento | Mercado Pago | Modo de teste (sem cobrança real) |
| PWA | manifest + service worker neste repo | — |

## Estrutura

```
public/                 PWA shell estático (index = página de vendas, login.html, manifest, service worker)
supabase/               schema.sql — tabelas + RLS (rodar no SQL Editor)
functions/              Edge Function de refresh de notícias (esqueleto)
payments/mercado-pago/  assinatura R$ 9,90 em modo de teste (esqueleto)
docs/                   SETUP.md (Supabase/Google/Mercado Pago) e DEPLOY.md
```

## Começo rápido (local)

```bash
cp .env.example .env   # preencher só depois de criar o projeto Supabase
# servir a pasta public/ em qualquer servidor estático
npx serve public
```

## Status

- [x] Repositório GitHub (privado) — *verificar: criação via App foi recusada (403); criar em github.com/new se necessário*
- [x] Projeto Cloudflare Pages `saopauloprime` criado — https://saopauloprime.pages.dev (sem deploy ainda)
- [x] Projeto Supabase criado pelo Zed — https://sldwwwbghyalxukpsqms.supabase.co — **falta rodar `supabase/schema.sql` no SQL Editor e copiar a anon key para `public/login.html`**
- [ ] Login com Google ligado (precisa do OAuth client do Google Cloud + Supabase — ver docs/SETUP.md)
- [x] Primeiro deploy na Pages a partir do GitHub — https://saopauloprime.pages.dev (deploy nativo do Pages, sem GitHub Actions)
- [ ] Mercado Pago em modo de teste — **bloqueado: precisa das credenciais de teste via entrada segura**
- [ ] Beta fechado no celular

## Custos no lançamento

- Mercado Pago Pix 0,99% sobre R$ 9,90 ≈ R$ 0,10 → líquido ≈ R$ 9,80
  (conferido em 10/12/2026; taxas mudam). Pix Automático só para empresas
  com mais de 6 meses — no lançamento, cartão recorrente + Pix mês a mês.
- Supabase Pro (US$ 25/mês) só quando o Free pausar/apertar.

# DEPLOY — GitHub → Cloudflare Pages

Endereço final: https://saopauloprime.pages.dev
Projeto Pages (já criado, 10/12/2026): `saopauloprime`
Conta Cloudflare: zedtricolor@gmail.com
ID do projeto: `4a09b7b2-3343-4896-abd1-bc0b72788926`

## Estado atual (10/12/2026)

- Projeto Pages criado e verificado via API: `subdomain: saopauloprime.pages.dev`,
  `domains: ["saopauloprime.pages.dev"]`, `latest_deployment: null`.
- Sem deploy ainda: o endereço responde 403 porque não há nenhum arquivo
  publicado. Isso é esperado até o primeiro deploy — não é erro de DNS.
- Repositório GitHub: **bloqueado**. A criação via conector GitHub foi
  recusada com `403 Resource not accessible by integration` — o App do
  Muse não tem permissão para criar repositório na conta pessoal.
  Criar o repositório à mão (1 minuto, ver abaixo) e depois conectar.

## 1. Criar o repositório (o Zed, no navegador)

1. Abrir https://github.com/new
2. Owner: `zedtricolor-sketch`, Repository name: `sao-paulo-prime`
3. **Private** (beta fechado), sem README/licença (o conteúdo já está pronto).
4. Create repository.
5. No Muse, abrir o link "Select repositories" do GitHub e incluir
   `sao-paulo-prime` na instalação do App — sem isso o Muse não vê o repo.

## 2. Subir o conteúdo deste scaffold

Depois do repo criado e selecionado, o Muse sobe estes arquivos para a
branch `main` (ou: `git clone` + copiar esta pasta + `git push`).

## 3. Ligar o GitHub ao Pages

Opção A — pelo Dashboard (recomendado no começo):
1. Cloudflare Dashboard → Workers & Pages → `saopauloprime` → Settings.
2. Conectar o repositório `zedtricolor-sketch/sao-paulo-prime`, branch `main`.
3. Build: Framework preset **None / Static**, Build command vazio,
   Output directory `public`.
4. Deploy. Cada push em `main` publica de novo automaticamente.

Opção B — GitHub Actions (arquivo já neste repo):
`.github/workflows/deploy-cloudflare-pages.yml` — precisa dos secrets
no GitHub (Settings → Secrets → Actions):
- `CLOUDFLARE_API_TOKEN` (token com permissão Pages:Edit)
- `CLOUDFLARE_ACCOUNT_ID` = `bd2ed25bc5b05f9c303eba9b41338593`

## 4. Migrar o app do protótipo para cá

O protótipo atual vive no Muse (artifact `sao-paulo-fc-fan-app`) e não
é um repositório. O passo seguinte, depois do primeiro deploy do shell
desta pasta, é portar as telas do protótipo (Home, Jogos, Setoristas,
Mais, escalação, mural) para `public/` como app estático + Supabase,
mantendo: notícias com imagem, teto de 6 resumos novos na feed e 4 por
seção, dedupe por link, e o aviso de app não oficial.

## 5. Domínio próprio (depois)

1. Comprar o domínio.
2. Cloudflare → Pages → `saopauloprime` → Custom domains → Set up.
3. Atualizar: Google OAuth redirect, Supabase Site URL, `manifest.webmanifest`.

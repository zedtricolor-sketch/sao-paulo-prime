# SETUP — São Paulo Prime (tudo gratuito)

Ordem: Supabase → Google login → Mercado Pago (teste). Nada aqui cobra nada.

## 1. Supabase — criar o projeto

**Bloqueio atual (10/12/2026):** não existe conta/projeto Supabase do Zed
ainda, e criar projeto pela API exige um Personal Access Token (PAT).
Caminho legítimo, sem inventar credencial:

1. Criar a conta em https://supabase.com/dashboard/sign-up (e-mail do Zed).
2. Criar um projeto: nome `sao-paulo-prime`, senha de banco forte
   (guardar num gerenciador de senhas), região **São Paulo (sa-east-1)**
   se disponível, plano **Free**.
3. No Dashboard do projeto, copiar:
   - **Project URL** → `SUPABASE_URL`
   - **anon / public key** → `SUPABASE_ANON_KEY`
   - **service_role key** → só no servidor, nunca no app/repo.
4. Abrir **SQL Editor → New query**, colar `supabase/schema.sql` inteiro
   e rodar. Confirmar que as tabelas `profiles`, `lineups`,
   `mural_messages`, `reports`, `subscriptions`, `news_items` e
   `push_subscriptions` foram criadas com RLS ligado.

### Via API (quando houver PAT — para o Muse)

- Gerar o PAT em https://supabase.com/dashboard/account/tokens
  ("Generate new token", nome `muse-sao-paulo-prime`).
- O PAT é mostrado **uma única vez**. Entregar via entrada segura do
  Muse (nunca em chat, arquivo ou log).
- Com o PAT, a Management API (`https://api.supabase.com/v1`) pode criar
  o projeto: `POST /v1/projects` com `organization_id`, `name`,
  `db_pass`, `region` (`sa-east-1`) e `plan: "free"`.
- Sem PAT não há como o Muse criar o projeto sozinho — é por desenho
  da Supabase, não falta de tentativa.

## 2. Login com Google

1. Google Cloud Console → criar projeto (grátis) → **APIs & Services →
   OAuth consent screen** → tipo External, nome "São Paulo Prime".
2. **Credentials → Create OAuth client ID → Web application**.
3. Authorized redirect URIs (usar o endereço gratuito, sem domínio próprio):
   - `https://saopauloprime.pages.dev/auth/callback`
   - `https://SEU-PROJETO.supabase.co/auth/v1/callback`
4. Copiar Client ID e Client Secret.
5. Supabase → **Authentication → Sign-in Providers → Google** → ligar,
   colar Client ID/Secret.
6. Supabase → **Authentication → URL Configuration**:
   - Site URL: `https://saopauloprime.pages.dev`
   - Redirect URLs: adicionar `https://saopauloprime.pages.dev/**`

Sem domínio próprio o login funciona igual — o redirect usa o
`pages.dev`, que já tem HTTPS.

## 3. Mercado Pago — modo de teste

**Decisão do Zed (10/12/2026): assinaturas pelo Mercado Pago, não Stripe.**

1. Criar a conta Mercado Pago e entrar em
   https://www.mercadopago.com.br/developers/panel
2. Criar um **usuário de teste** (Test Users) e/ou usar as credenciais
   de teste do aplicativo.
3. Copiar **Access Token de teste** (`TEST-...`) e **Public Key de teste**.
4. Entregar via entrada segura do Muse — nunca em chat.
5. Criar a assinatura de teste com o esqueleto em
   `payments/mercado-pago/preapproval.js` (R$ 4,90/mês, `auto_recurring`).
6. Webhook: cadastrar no painel do Mercado Pago a URL
   `https://saopauloprime.pages.dev/api/mp-webhook` e guardar o segredo
   em `MERCADO_PAGO_WEBHOOK_SECRET`.
7. Testar com o usuário de teste: assinar, confirmar que o webhook marca
   `subscriptions.status = 'active'` no Supabase e cancelar a assinatura
   de teste depois.

**Não criar produto real, não cobrar ninguém de verdade nesta fase.**
Pix Automático só para empresas com mais de 6 meses — no lançamento,
cartão recorrente + Pix mês a mês com lembrete.

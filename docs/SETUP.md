# SETUP — São Paulo Prime (tudo gratuito)

Ordem: Supabase → Google login → Mercado Pago (teste). Nada aqui cobra nada.

## 1. Supabase — projeto (já existe)

**Projeto criado pelo Zed (10/12/2026):** `https://sldwwwbghyalxukpsqms.supabase.co`
(ref `sldwwwbghyalxukpsqms`). Falta só rodar o schema e copiar as chaves:

1. No Dashboard do projeto, copiar:
   - **Project URL** → `SUPABASE_URL` (já conhecida: a URL acima)
   - **anon / public key** → `SUPABASE_ANON_KEY` — colar em
     `public/login.html` (`window.SPP_CONFIG.supabaseAnonKey`) e no `.env`.
     Sem ela, a tela de login mostra "em configuração" e não finge login.
   - **service_role key** → só no servidor, nunca no app/repo.
2. Abrir **SQL Editor → New query**, colar `supabase/schema.sql` inteiro
   e rodar. Confirmar que as tabelas `profiles`, `lineups`,
   `mural_messages`, `reports`, `subscriptions`, `news_items` e
   `push_subscriptions` foram criadas com RLS ligado.
3. **Admin:** depois do primeiro login do Zed, rodar no SQL Editor o
   `UPDATE` do bloco ADMIN no fim de `supabase/schema.sql` para marcar
   `is_admin = true` no perfil de `zedtricolor@gmail.com`. A senha do
   admin é definida pelo Zed no Supabase Auth (Authentication → Users →
   Add user) ou por entrada segura — nunca vai para o código ou o repo.

## 2. Login com Google

1. Google Cloud Console → criar projeto (grátis) → **APIs & Services →
   OAuth consent screen** → tipo External, nome "São Paulo Prime".
2. **Credentials → Create OAuth client ID → Web application**.
3. Authorized redirect URIs (usar o endereço gratuito, sem domínio próprio):
   - `https://saopauloprime.pages.dev/login.html` (é para cá que o app
     manda o usuário depois do Google — `public/login.html` lê a sessão)
   - `https://sldwwwbghyalxukpsqms.supabase.co/auth/v1/callback`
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
   `payments/mercado-pago/preapproval.js` (R$ 9,90/mês, `auto_recurring`;
   anual R$ 97 à vista é um pagamento único, não recorrência).
6. Webhook: cadastrar no painel do Mercado Pago a URL
   `https://saopauloprime.pages.dev/api/mp-webhook` e guardar o segredo
   em `MERCADO_PAGO_WEBHOOK_SECRET`.
7. Testar com o usuário de teste: assinar, confirmar que o webhook marca
   `subscriptions.status = 'active'` no Supabase e cancelar a assinatura
   de teste depois.

**Não criar produto real, não cobrar ninguém de verdade nesta fase.**
Pix Automático só para empresas com mais de 6 meses — no lançamento,
cartão recorrente + Pix mês a mês com lembrete.

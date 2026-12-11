-- São Paulo Prime — schema Supabase (Free)
-- Rodar no Supabase Dashboard → SQL Editor, num projeto novo.
-- Pré-requisito: Auth com Google ligado (ver docs/SETUP.md).
-- Nada aqui cobra nada nem cria usuário: só tabelas + RLS.
-- Nome do projeto sugerido: sao-paulo-prime | Região: São Paulo (sa-east-1) se disponível.

-- ============ perfis ============
-- Um perfil por usuário autenticado (auth.users.id). O app cria o perfil
-- no primeiro login; is_admin só o Zed (admin) pode marcar — nunca via app.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  favorite_player text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============ escalações ============
create table if not exists public.lineups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Minha escalação',
  formation text not null default '4-3-3',
  -- players: [{slot, player_id, player_name, position}] em JSON
  players jsonb not null default '[]'::jsonb,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lineups_user_id_idx on public.lineups (user_id);
create index if not exists lineups_created_at_idx on public.lineups (created_at desc);

-- ============ mural / chat ============
create table if not exists public.mural_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  is_flagged boolean not null default false,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists mural_created_at_idx on public.mural_messages (created_at desc);

-- Denúncias (fila de moderação do Santo Paulo / admin)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.mural_messages(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  status text not null default 'open' check (status in ('open','reviewed','dismissed')),
  created_at timestamptz not null default now()
);

-- ============ assinaturas (Mercado Pago, modo de teste) ============
-- status é espelho do Mercado Pago via webhook — nunca editar à mão no app.
-- preapproval_id: id da assinatura (preapproval) no Mercado Pago.
-- Nunca guardar cartão, token de cartão ou chave secreta aqui.
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'mercado_pago',
  preapproval_id text,
  status text not null default 'pending'
    check (status in ('pending','authorized','active','paused','cancelled','expired')),
  plan_amount_cents integer not null default 990, -- R$ 9,90/mês (anual: R$ 87 à vista = 8700 cents, plano separado)
  currency text not null default 'BRL',
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);
create index if not exists subscriptions_user_id_idx on public.subscriptions (user_id);

-- ============ notícias (cache do refresh de produção) ============
-- O refresh de produção (Edge Function) grava aqui; o app só lê.
-- Dedupe por link: um link, uma linha.
create table if not exists public.news_items (
  id uuid primary key default gen_random_uuid(),
  link text not null unique,
  title text not null,
  summary text not null,
  source text not null,
  section text not null default 'principal',
  image_url text,
  image_blob_key text,
  published_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists news_items_section_created_idx
  on public.news_items (section, created_at desc);

-- ============ push ============
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  keys jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

-- ============ ADMIN ============
-- E-mail do administrador (Zed): zedtricolor@gmail.com
-- ADMIN_EMAILS (mesma lista em public/login.html, só para rotular a tela).
-- A checagem que vale é profiles.is_admin. Depois de criar o usuário no
-- Supabase Auth (login com Google ou e-mail/senha), rodar no SQL Editor:
--   update public.profiles set is_admin = true
--    where id = (select id from auth.users where email = 'zedtricolor@gmail.com');
-- is_admin só pode ser marcado por esse SQL (service_role / dashboard) —
-- nunca pelo app, nunca por outro usuário (ver RLS de profiles).
-- A senha do admin é definida pelo próprio Zed no Supabase Auth ou numa
-- entrada segura; NUNCA vai para o código, o repo ou o chat.

-- ============ RLS ============
alter table public.profiles enable row level security;
alter table public.lineups enable row level security;
alter table public.mural_messages enable row level security;
alter table public.reports enable row level security;
alter table public.subscriptions enable row level security;
alter table public.news_items enable row level security;
alter table public.push_subscriptions enable row level security;

-- Perfis: qualquer usuário logado lê; cada um só edita o seu.
create policy "profiles_read" on public.profiles for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated
  with check (auth.uid() = id);

-- Escalações: públicas para leitura; só o dono edita/apaga.
create policy "lineups_read" on public.lineups for select to authenticated using (is_public or auth.uid() = user_id);
create policy "lineups_insert_own" on public.lineups for insert to authenticated with check (auth.uid() = user_id);
create policy "lineups_update_own" on public.lineups for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "lineups_delete_own" on public.lineups for delete to authenticated using (auth.uid() = user_id);

-- Mural: ler mensagens não apagadas; postar logado; apagar só o dono (moderação via admin depois).
create policy "mural_read" on public.mural_messages for select to authenticated using (not is_deleted);
create policy "mural_insert_own" on public.mural_messages for insert to authenticated with check (auth.uid() = user_id);
create policy "mural_delete_own" on public.mural_messages for delete to authenticated using (auth.uid() = user_id);

-- Denúncias: só quem denunciou e admins (admin via service_role no painel).
create policy "reports_insert_own" on public.reports for insert to authenticated with check (auth.uid() = reporter_id);
create policy "reports_read_own" on public.reports for select to authenticated using (auth.uid() = reporter_id);

-- Assinaturas: cada um só vê a sua. Escrita SOMENTE via service_role (webhook).
create policy "subscriptions_read_own" on public.subscriptions for select to authenticated using (auth.uid() = user_id);

-- Notícias: leitura pública para logados; escrita SOMENTE via service_role (Edge Function).
create policy "news_read" on public.news_items for select to authenticated using (true);

-- Push: cada um só gerencia a sua.
create policy "push_read_own" on public.push_subscriptions for select to authenticated using (auth.uid() = user_id);
create policy "push_insert_own" on public.push_subscriptions for insert to authenticated with check (auth.uid() = user_id);
create policy "push_delete_own" on public.push_subscriptions for delete to authenticated using (auth.uid() = user_id);

-- ============ GRANTs (permissões) ============
-- Sem GRANT, a policy RLS nunca chega a ser avaliada: o Postgres recusa
-- a consulta com 42501 "permission denied for table" antes do RLS.
-- Projetos Supabase criados a partir do novo padrão (2026) NÃO recebem
-- mais privilégios automáticos em tabelas novas do schema public, por
-- isso este bloco é obrigatório — sem ele, nem usuário logado lê nada.
-- Os GRANTs são por coluna onde importa: is_admin, is_flagged, is_deleted
-- e status NUNCA podem ser escritos pelo app (só via service_role/SQL).
grant select on public.profiles to authenticated;
grant insert (id, display_name, avatar_url, favorite_player) on public.profiles to authenticated;
grant update (display_name, avatar_url, favorite_player, updated_at) on public.profiles to authenticated;
grant select, insert, update, delete on public.lineups to authenticated;
grant select, delete on public.mural_messages to authenticated;
grant insert (user_id, body) on public.mural_messages to authenticated;
grant select on public.reports to authenticated;
grant insert (message_id, reporter_id, reason) on public.reports to authenticated;
grant select on public.subscriptions to authenticated;
grant select on public.news_items to authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;
grant all on all tables in schema public to service_role;

-- NOTA: service_role ignora RLS (é o que o webhook do Mercado Pago e a
-- Edge Function de notícias usam, sempre no servidor, nunca no app).

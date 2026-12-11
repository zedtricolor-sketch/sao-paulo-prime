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

-- ============================================================
-- São Paulo Prime — migração 001: Fórum da Torcida
-- ============================================================
-- O Mural da Torcida (chat-style, tabela public.mural_messages)
-- SAI do app. No lugar entra um FÓRUM (tópicos/threads por
-- assunto), com moderação de admin. As tabelas do mural NÃO são
-- apagadas aqui (o histórico fica no banco); o app simplesmente
-- deixa de ler/escrever nelas.
--
-- COMO APLICAR: Supabase Dashboard → SQL Editor → projeto
-- sldwwwbghyalxukpsqms → colar este arquivo inteiro → Run.
-- É idempotente (pode rodar de novo sem duplicar nada).
-- Depois de aplicar, o mesmo bloco deve ser anexado ao final de
-- supabase/schema.sql no repo (antes da NOTA sobre service_role),
-- para um banco recriado já nascer com o fórum — ver
-- port/migrations/README.md.
--
-- DECISÃO DE MODERAÇÃO (o ponto delicado — leia antes de mudar):
-- As flags is_pinned / is_closed / is_deleted NUNCA podem ser
-- escritas por um torcedor comum, MAS o admin precisa fixar,
-- fechar e excluir pelo app. O mecanismo escolhido é DEFESA EM
-- DUAS CAMADAS, explícito e documentado:
--   1) GRANT por coluna: o INSERT do app nem inclui as flags
--      (tópico novo sempre nasce desafixado, aberto e visível) e
--      o UPDATE inclui as flags no GRANT — porque o admin também
--      usa o app — MAS...
--   2) TRIGGER BEFORE INSERT OR UPDATE (a trava real): a trigger
--      forum_guard_topic_flags / forum_guard_post_flags compara
--      os valores antigos e novos das flags e só deixa a mudança
--      passar se quem está escrevendo for admin
--      (public.forum_is_admin() = existe perfil com
--      profiles.is_admin = true para auth.uid()) ou se a escrita
--      vier do servidor (role postgres no SQL Editor, ou
--      service_role nas Edge Functions/webhooks — que ignoram RLS
--      e precisam continuar podendo moderar).
--      Qualquer outro usuário que tente mudar uma flag recebe um
--      erro do banco ("só o admin pode...") e o app mostra isso
--      como erro honesto, sem inventar contorno.
--   Por que não uma policy com WITH CHECK comparando OLD/NEW?
--   Policy não enxerga o valor antigo da linha (só o novo, via
--   WITH CHECK), então não dá para dizer "só muda a flag se você
--   for admin, mas pode mudar título/corpo sendo dono" numa única
--   policy sem bloquear um dos dois casos. A trigger enxerga OLD
--   e NEW e resolve exatamente isso.
--   A função public.forum_is_admin() é SECURITY DEFINER (roda
--   como dona do banco e lê profiles sem depender da policy de
--   leitura de profiles) e é usada também nas policies de
--   UPDATE/DELETE ("dono OU admin").
--   As triggers de guarda são funções COMUNS (não SECURITY
--   DEFINER) de propósito: dentro de uma função SECURITY DEFINER,
--   current_user vira o dono da função e não dá para distinguir
--   quem chamou; como função comum, current_user reflete o role
--   da sessão (authenticated / service_role / postgres) e o
--   bypass de servidor funciona.
-- ============================================================

-- ============ tabelas ============

create table if not exists public.forum_topics (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  category text not null
    check (category in ('jogos', 'escalações', 'mercado', 'política-tricolor', 'geral')),
  body text not null check (char_length(body) between 1 and 5000),
  is_pinned boolean not null default false,
  is_closed boolean not null default false,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists forum_topics_created_at_idx
  on public.forum_topics (created_at desc);
create index if not exists forum_topics_category_idx
  on public.forum_topics (category);

create table if not exists public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.forum_topics(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists forum_posts_topic_created_idx
  on public.forum_posts (topic_id, created_at asc);

-- Denúncias do fórum. NÃO reutiliza public.reports: aquela tabela
-- tem message_id uuid NOT NULL references mural_messages(id) e
-- portanto não aceita denúncia de tópico/post do fórum.
-- Exatamente um dos dois alvos deve estar preenchido (tópico OU post).
create table if not exists public.forum_reports (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid references public.forum_topics(id) on delete cascade,
  post_id uuid references public.forum_posts(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  status text not null default 'open'
    check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now(),
  check (
    (case when topic_id is not null then 1 else 0 end) +
    (case when post_id is not null then 1 else 0 end) = 1
  )
);
create index if not exists forum_reports_status_idx
  on public.forum_reports (status, created_at desc);

-- ============ funções de apoio ============

-- É admin? Lê profiles.is_admin do usuário da sessão.
-- SECURITY DEFINER de propósito: a checagem de moderação não pode
-- depender da policy de leitura de profiles nem falhar por RLS.
-- search_path travado (boa prática para SECURITY DEFINER).
create or replace function public.forum_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where public.profiles.id = auth.uid()
      and public.profiles.is_admin = true
  );
$$;

-- Atualiza updated_at em todo UPDATE de tópico/post.
create or replace function public.forum_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Trava das flags de tópico (ver o cabeçalho deste arquivo).
-- Bloqueia: fixar/desafixar, fechar/reabrir, excluir (soft delete)
-- por quem não é admin. Título/corpo passam livres (a policy de
-- UPDATE decide quem pode editá-los: dono ou admin).
create or replace function public.forum_guard_topic_flags()
returns trigger
language plpgsql
as $$
begin
  -- Escrita vinda do servidor (SQL Editor, Edge Function, webhook):
  -- passa direto. A trava vale para o app (role authenticated).
  if current_user in ('postgres', 'service_role') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if (new.is_pinned or new.is_closed or new.is_deleted)
       and not public.forum_is_admin() then
      raise exception 'só o admin pode fixar, fechar ou excluir tópicos';
    end if;
    return new;
  end if;
  -- UPDATE: só dispara se alguma flag realmente mudou.
  if (old.is_pinned is distinct from new.is_pinned
      or old.is_closed is distinct from new.is_closed
      or old.is_deleted is distinct from new.is_deleted)
     and not public.forum_is_admin() then
    raise exception 'só o admin pode fixar, fechar ou excluir tópicos';
  end if;
  return new;
end;
$$;

-- Trava da flag de post: só o admin pode marcar is_deleted.
-- (O dono apaga o próprio post com DELETE de linha, não com flag.)
create or replace function public.forum_guard_post_flags()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('postgres', 'service_role') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.is_deleted and not public.forum_is_admin() then
      raise exception 'só o admin pode excluir posts';
    end if;
    return new;
  end if;
  if (old.is_deleted is distinct from new.is_deleted)
     and not public.forum_is_admin() then
    raise exception 'só o admin pode excluir posts';
  end if;
  return new;
end;
$$;

-- ============ triggers ============

drop trigger if exists forum_topics_touch_updated_at on public.forum_topics;
create trigger forum_topics_touch_updated_at
  before update on public.forum_topics
  for each row execute function public.forum_touch_updated_at();

drop trigger if exists forum_topics_guard_flags on public.forum_topics;
create trigger forum_topics_guard_flags
  before insert or update on public.forum_topics
  for each row execute function public.forum_guard_topic_flags();

drop trigger if exists forum_posts_touch_updated_at on public.forum_posts;
create trigger forum_posts_touch_updated_at
  before update on public.forum_posts
  for each row execute function public.forum_touch_updated_at();

drop trigger if exists forum_posts_guard_flags on public.forum_posts;
create trigger forum_posts_guard_flags
  before insert or update on public.forum_posts
  for each row execute function public.forum_guard_post_flags();

-- ============ RLS ============

alter table public.forum_topics enable row level security;
alter table public.forum_posts enable row level security;
alter table public.forum_reports enable row level security;

-- Tópicos: ler os não-apagados; criar como autor; editar/apagar
-- sendo o dono OU admin (a trigger trava as flags para não-admin).
drop policy if exists "forum_topics_read" on public.forum_topics;
create policy "forum_topics_read" on public.forum_topics for select to authenticated
  using (not is_deleted);
drop policy if exists "forum_topics_insert_own" on public.forum_topics;
create policy "forum_topics_insert_own" on public.forum_topics for insert to authenticated
  with check (auth.uid() = author_id);
drop policy if exists "forum_topics_update_own_or_admin" on public.forum_topics;
create policy "forum_topics_update_own_or_admin" on public.forum_topics for update to authenticated
  using (auth.uid() = author_id or public.forum_is_admin())
  with check (auth.uid() = author_id or public.forum_is_admin());
drop policy if exists "forum_topics_delete_own_or_admin" on public.forum_topics;
create policy "forum_topics_delete_own_or_admin" on public.forum_topics for delete to authenticated
  using (auth.uid() = author_id or public.forum_is_admin());

-- Posts: ler os não-apagados de tópicos não-apagados; responder só
-- em tópico aberto e não-apagado; editar/apagar sendo o dono OU admin.
drop policy if exists "forum_posts_read" on public.forum_posts;
create policy "forum_posts_read" on public.forum_posts for select to authenticated
  using (not is_deleted
    and exists (select 1 from public.forum_topics t
                where t.id = topic_id and not t.is_deleted));
drop policy if exists "forum_posts_insert_own" on public.forum_posts;
create policy "forum_posts_insert_own" on public.forum_posts for insert to authenticated
  with check (auth.uid() = author_id
    and exists (select 1 from public.forum_topics t
                where t.id = topic_id and not t.is_closed and not t.is_deleted));
drop policy if exists "forum_posts_update_own_or_admin" on public.forum_posts;
create policy "forum_posts_update_own_or_admin" on public.forum_posts for update to authenticated
  using (auth.uid() = author_id or public.forum_is_admin())
  with check (auth.uid() = author_id or public.forum_is_admin());
drop policy if exists "forum_posts_delete_own_or_admin" on public.forum_posts;
create policy "forum_posts_delete_own_or_admin" on public.forum_posts for delete to authenticated
  using (auth.uid() = author_id or public.forum_is_admin());

-- Denúncias: qualquer usuário logado pode denunciar (um alvo por
-- vez); cada um lê as próprias denúncias e o admin lê todas.
drop policy if exists "forum_reports_insert_own" on public.forum_reports;
create policy "forum_reports_insert_own" on public.forum_reports for insert to authenticated
  with check (auth.uid() = reporter_id);
drop policy if exists "forum_reports_read_own_or_admin" on public.forum_reports;
create policy "forum_reports_read_own_or_admin" on public.forum_reports for select to authenticated
  using (auth.uid() = reporter_id or public.forum_is_admin());

-- ============ GRANTs (permissões) ============
-- Mesmo padrão de supabase/schema.sql: sem GRANT, a policy RLS
-- nunca chega a ser avaliada (Postgres recusa com 42501 antes do
-- RLS). GRANTs por coluna onde importa: as flags de moderação
-- (is_pinned, is_closed, is_deleted) NÃO entram no INSERT — tópico
-- novo sempre nasce desafixado/aberto/visível — e entram no UPDATE
-- porque o admin também usa o app; a trava real contra uso por
-- não-admin é a trigger (ver cabeçalho). status de denúncia e
-- reporter_id nunca são graváveis além da criação.
-- NUNCA grant all para authenticated. service_role tem acesso total.
grant select on public.forum_topics to authenticated;
grant insert (author_id, title, category, body) on public.forum_topics to authenticated;
grant update (title, body, is_pinned, is_closed, is_deleted, updated_at)
  on public.forum_topics to authenticated;
grant delete on public.forum_topics to authenticated;

grant select on public.forum_posts to authenticated;
grant insert (topic_id, author_id, body) on public.forum_posts to authenticated;
grant update (body, is_deleted, updated_at) on public.forum_posts to authenticated;
grant delete on public.forum_posts to authenticated;

grant select on public.forum_reports to authenticated;
grant insert (topic_id, post_id, reporter_id, reason) on public.forum_reports to authenticated;

grant execute on function public.forum_is_admin() to authenticated;

grant all on public.forum_topics to service_role;
grant all on public.forum_posts to service_role;
grant all on public.forum_reports to service_role;

-- NOTA: service_role ignora RLS (webhooks / Edge Functions no
-- servidor, nunca no app). O fórum começa VAZIO: nenhum tópico ou
-- post de seed é criado aqui — nada inventado.

-- NOTA: service_role ignora RLS (é o que o webhook do Mercado Pago e a
-- Edge Function de notícias usam, sempre no servidor, nunca no app).

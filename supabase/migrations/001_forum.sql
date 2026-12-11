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

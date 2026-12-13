-- PontoOS | Sessões temporárias de checklist online
-- Execute no SQL Editor do seu projeto Supabase.
-- Este SQL NÃO concede acesso geral aos dados: cada chamada REST precisa
-- enviar o cabeçalho x-pontoos-session com o mesmo token aleatório da linha.

create table if not exists public.pontoos_checklists (
  id text primary key,
  payload jsonb not null,
  result jsonb,
  status text not null default 'pending' check (status in ('pending','completed')),
  created_at timestamptz not null default now()
);

alter table public.pontoos_checklists enable row level security;
grant select, insert, update, delete on public.pontoos_checklists to anon;

drop policy if exists "PontoOS session token access" on public.pontoos_checklists;
create policy "PontoOS session token access"
on public.pontoos_checklists
for all
to anon
using (
  id = (coalesce(current_setting('request.headers', true), '{}')::json ->> 'x-pontoos-session')
)
with check (
  id = (coalesce(current_setting('request.headers', true), '{}')::json ->> 'x-pontoos-session')
);

-- Opcional: índice para limpeza/consulta de sessões antigas no futuro.
create index if not exists pontoos_checklists_created_at_idx
  on public.pontoos_checklists (created_at);

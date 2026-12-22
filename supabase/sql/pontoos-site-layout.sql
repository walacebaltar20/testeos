create table if not exists public.pontoos_site_layout (
  id text primary key default 'landing',
  layout jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.pontoos_site_layout enable row level security;
drop policy if exists "Public can read landing layout" on public.pontoos_site_layout;
create policy "Public can read landing layout"
on public.pontoos_site_layout for select to anon, authenticated using (id = 'landing');
revoke all on public.pontoos_site_layout from anon, authenticated;
grant select on public.pontoos_site_layout to anon, authenticated;

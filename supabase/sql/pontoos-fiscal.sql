-- Acesso exclusivo pela Edge Function, via conexão Postgres do projeto.
create schema pontoos_fiscal;
revoke all on schema pontoos_fiscal from public, anon, authenticated, service_role;

create table pontoos_fiscal.profiles (
  owner uuid not null references auth.users(id) on delete cascade,
  environment text not null check (environment in ('homologacao','producao')),
  company jsonb not null check(jsonb_typeof(company)='object' and company ? 'cnpj'),
  secret_id uuid unique,
  revision uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  primary key(owner,environment)
);

create table pontoos_fiscal.documents (
  ref uuid primary key default gen_random_uuid(),
  owner uuid not null,
  environment text not null,
  model text not null check (model in ('nfe','nfce','nfse','nfsen')),
  source_key text not null check(length(source_key) between 4 and 120),
  source_label text not null,
  total numeric(15,2) not null check(total > 0),
  request jsonb not null,
  state text not null default 'pendente' check(state in ('pendente','processando','autorizado','rejeitado','cancelado','denegado')),
  result jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp(),
  checked_at timestamptz,
  foreign key (owner,environment) references pontoos_fiscal.profiles(owner,environment) on delete cascade
);
-- A reserva é confirmada antes do envio à Focus. Uma falha de rede não libera a origem.
create unique index documents_one_issue on pontoos_fiscal.documents(owner,environment,source_key)
  where state <> 'rejeitado';
create index documents_history on pontoos_fiscal.documents(owner,environment,created_at desc);
alter table pontoos_fiscal.profiles enable row level security;
alter table pontoos_fiscal.documents enable row level security;
revoke all on all tables in schema pontoos_fiscal from public, anon, authenticated, service_role;

create function pontoos_fiscal.discard_token() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.secret_id is not null and (tg_op='DELETE' or old.secret_id is distinct from new.secret_id) then
    delete from vault.secrets where id=old.secret_id;
  end if;
  return null;
end;
$$;
revoke all on function pontoos_fiscal.discard_token() from public, anon, authenticated, service_role;
create trigger discard_token after delete or update of secret_id on pontoos_fiscal.profiles
  for each row execute function pontoos_fiscal.discard_token();

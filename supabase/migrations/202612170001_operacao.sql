create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create type public.order_status as enum (
  'recebido', 'em_diagnostico', 'aguardando_aprovacao', 'orcamento_aprovado',
  'em_manutencao', 'aguardando_pecas', 'em_testes_finais', 'pronto_para_retirada',
  'entregue', 'orcamento_recusado', 'cancelado'
);
create type public.quote_decision as enum ('aprovado', 'recusado');

create table public.administrators (
  id uuid primary key references auth.users(id),
  name text not null check (length(btrim(name)) between 1 and 120),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.administrators a where a.id = auth.uid() and a.active);
$$;
revoke all on function private.is_admin() from public, anon, authenticated;
grant execute on function private.is_admin() to authenticated;

create function public.mct_is_admin() returns boolean
language sql stable security invoker set search_path = ''
as $$ select private.is_admin(); $$;

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  phone text not null check (length(phone) between 7 and 30),
  email text check (length(email) <= 254),
  notes text check (length(notes) <= 2000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  kind text not null check (length(btrim(kind)) between 1 and 80),
  brand text check (length(brand) <= 100),
  model text check (length(model) <= 100),
  serial_number text check (length(serial_number) <= 150),
  notes text check (length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, customer_id)
);
create index equipment_customer_idx on public.equipment (customer_id);

create sequence private.order_number;
create table public.service_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references public.customers(id),
  equipment_id uuid not null,
  reported_problem text not null check (length(btrim(reported_problem)) between 1 and 3000),
  intake_condition text check (length(intake_condition) <= 2000),
  accessories text check (length(accessories) <= 2000),
  status public.order_status not null default 'recebido',
  diagnosis text check (length(diagnosis) <= 4000),
  tests_performed text check (length(tests_performed) <= 4000),
  internal_notes text check (length(internal_notes) <= 4000),
  public_message text check (length(public_message) <= 1000),
  received_at timestamptz not null default now(),
  expected_date date,
  completed_at timestamptz,
  delivered_at timestamptz,
  responsible_id uuid not null references public.administrators(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (equipment_id, customer_id) references public.equipment(id, customer_id)
);
create index service_orders_status_received_idx on public.service_orders (status, received_at desc);
create index service_orders_received_idx on public.service_orders (received_at desc);
create index service_orders_customer_idx on public.service_orders (customer_id);
create index service_orders_equipment_idx on public.service_orders (equipment_id);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders(id),
  version int not null check (version > 0),
  description text check (length(description) <= 2000),
  total_cents bigint not null check (total_cents between 0 and 100000000000),
  valid_until date,
  issued_at timestamptz not null default now(),
  created_by uuid not null references public.administrators(id),
  unique (order_id, version)
);

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes(id),
  position int not null check (position between 1 and 100),
  kind text not null check (kind in ('servico', 'peca')),
  description text not null check (length(btrim(description)) between 1 and 250),
  quantity int not null check (quantity between 1 and 10000),
  unit_cents int not null check (unit_cents between 0 and 100000000),
  total_cents bigint generated always as (quantity::bigint * unit_cents) stored,
  unique (quote_id, position)
);

create table public.quote_approvals (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null unique references public.quotes(id),
  decision public.quote_decision not null,
  channel text not null check (channel in ('whatsapp', 'email', 'telefone', 'presencial')),
  reference text not null check (length(btrim(reference)) between 1 and 1000),
  decided_at timestamptz not null,
  recorded_at timestamptz not null default now(),
  recorded_by uuid not null references public.administrators(id)
);

create table public.order_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.service_orders(id),
  previous_status public.order_status,
  next_status public.order_status not null,
  public_message text check (length(public_message) <= 1000),
  internal_note text check (length(internal_note) <= 3000),
  actor_id uuid not null references public.administrators(id),
  created_at timestamptz not null default now()
);
create index order_history_order_idx on public.order_history (order_id, id);

create table private.tracking_credentials (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.service_orders(id),
  code_digest bytea not null unique check (octet_length(code_digest) = 32),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);
create unique index one_active_tracking_code on private.tracking_credentials (order_id)
  where revoked_at is null;

create table private.tracking_gateway (
  id boolean primary key default true check (id),
  secret_digest bytea not null check (octet_length(secret_digest) = 32)
);

create table private.rate_limits (
  kind text not null,
  bucket text not null,
  period timestamptz not null,
  attempts int not null,
  primary key (kind, bucket, period)
);
create index rate_limits_period_idx on private.rate_limits (period);

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end $$;

do $$
declare relation text;
begin
  foreach relation in array array['administrators', 'customers', 'equipment', 'service_orders'] loop
    execute format('create trigger update_timestamp before update on public.%I for each row execute function private.set_updated_at()', relation);
  end loop;
  foreach relation in array array['administrators', 'customers', 'equipment', 'service_orders', 'quotes', 'quote_items', 'quote_approvals', 'order_history'] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select on public.%I to authenticated', relation);
    execute format('create policy admin_read on public.%I for select to authenticated using ((select private.is_admin()))', relation);
  end loop;
end $$;

grant insert (name, phone, email, notes), update (name, phone, email, notes, archived_at)
  on public.customers to authenticated;
grant insert (customer_id, kind, brand, model, serial_number, notes),
  update (kind, brand, model, serial_number, notes) on public.equipment to authenticated;
create policy admin_insert on public.customers for insert to authenticated with check ((select private.is_admin()));
create policy admin_update on public.customers for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy admin_insert on public.equipment for insert to authenticated with check (
  (select private.is_admin()) and exists (select from public.customers c where c.id = customer_id and c.archived_at is null)
);
create policy admin_update on public.equipment for update to authenticated using ((select private.is_admin())) with check (
  (select private.is_admin()) and exists (select from public.customers c where c.id = customer_id and c.archived_at is null)
);
revoke all on all tables in schema private from public, anon, authenticated;
revoke all on function public.mct_is_admin() from public, anon, authenticated;
grant execute on function public.mct_is_admin() to authenticated;

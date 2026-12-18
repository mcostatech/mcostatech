alter table public.equipment add column technical_specs text check (length(technical_specs) <= 3000);
alter table public.service_orders
  add column public_problem text check (length(public_problem) <= 3000),
  add column public_diagnosis text check (length(public_diagnosis) <= 3000),
  add column public_intake text check (length(public_intake) <= 2000),
  add column show_equipment_specs boolean not null default false,
  add column show_serial_hint boolean not null default false,
  add column expected_diagnosis date,
  add column diagnosed_on date;

create table public.service_terms (
  id uuid primary key default gen_random_uuid(),
  version int generated always as identity unique,
  title text not null check (length(btrim(title)) between 1 and 120),
  body text not null check (length(btrim(body)) between 1 and 10000),
  published_at timestamptz not null default now(),
  published_by uuid not null references public.administrators(id)
);

alter table public.quotes
  add column terms_id uuid references public.service_terms(id),
  add column discount_cents bigint not null default 0 check (discount_cents >= 0);

alter table public.quote_approvals
  alter column recorded_by drop not null,
  add column origin text not null default 'administrador' check (origin in ('administrador', 'cliente')),
  add column quote_version int,
  add column authorized_cents bigint,
  add column terms_id uuid references public.service_terms(id);
alter table public.quote_approvals drop constraint quote_approvals_channel_check,
  add constraint quote_approvals_channel_check check (channel in ('whatsapp', 'email', 'telefone', 'presencial', 'portal'));

alter table public.order_history alter column actor_id drop not null,
  add column origin text not null default 'administrador' check (origin in ('administrador', 'cliente'));

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 120),
  description text not null check (length(btrim(description)) between 1 and 1500),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  priority int not null default 0 check (priority between 0 and 2),
  placement text not null default 'rastreamento' check (placement in ('rastreamento', 'consulta', 'ordem')),
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger announcement_timestamp before update on public.announcements for each row execute function private.set_updated_at();

create table public.operating_hours (
  weekday int primary key check (weekday between 0 and 6),
  opens_at time not null,
  closes_at time not null check (closes_at > opens_at),
  active boolean not null default true
);

create table public.calendar_closures (
  id uuid primary key default gen_random_uuid(),
  reason text not null check (length(btrim(reason)) between 1 and 150),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  active boolean not null default true
);

do $$
declare relation text;
begin
  foreach relation in array array['service_terms', 'announcements', 'operating_hours', 'calendar_closures'] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select on public.%I to authenticated', relation);
    execute format('create policy admin_read on public.%I for select to authenticated using ((select private.is_admin()))', relation);
    if relation <> 'service_terms' then
      execute format('grant insert, update on public.%I to authenticated', relation);
      execute format('create policy admin_create on public.%I for insert to authenticated with check ((select private.is_admin()))', relation);
      execute format('create policy admin_modify on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', relation);
    end if;
  end loop;
end $$;

grant insert (technical_specs), update (technical_specs) on public.equipment to authenticated;

create function public.mct_publish_terms(p_title text, p_body text) returns int
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  result int;
begin
  insert into public.service_terms (title, body, published_by)
  values (btrim(p_title), btrim(p_body), actor) returning version into result;
  return result;
end $$;

create function public.mct_update_exposure(
  p_order uuid, p_problem text, p_diagnosis text, p_intake text, p_specs boolean, p_serial boolean,
  p_expected_diagnosis date, p_diagnosed_on date
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := private.assert_admin();
  current_status public.order_status;
begin
  select status into strict current_status from public.service_orders where id = p_order for update;
  if current_status in ('entregue', 'cancelado') then raise exception 'Ordem encerrada'; end if;
  update public.service_orders set public_problem = p_problem, public_diagnosis = p_diagnosis,
    public_intake = p_intake, show_equipment_specs = p_specs, show_serial_hint = p_serial,
    expected_diagnosis = p_expected_diagnosis, diagnosed_on = p_diagnosed_on where id = p_order;
  insert into public.order_history (order_id, previous_status, next_status, internal_note, actor_id)
  values (p_order, current_status, current_status, 'Dados visíveis ao cliente revisados.', actor);
end $$;

create function public.mct_issue_quote(
  p_order uuid, p_description text, p_valid_until date, p_items jsonb, p_discount bigint, p_terms uuid
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare result uuid;
begin
  perform private.assert_admin();
  if p_discount is null or p_discount < 0 then raise exception 'Desconto inválido'; end if;
  result := public.mct_create_quote(p_order, p_description, p_valid_until, p_items);
  update public.quotes set total_cents = total_cents - p_discount, discount_cents = p_discount, terms_id = p_terms
    where id = result and total_cents >= p_discount;
  if not found then raise exception 'Desconto acima do orçamento'; end if;
  return result;
end $$;

create function private.approval_snapshot() returns trigger
language plpgsql set search_path = ''
as $$
begin
  select version, total_cents, terms_id into strict new.quote_version, new.authorized_cents, new.terms_id
  from public.quotes where id = new.quote_id;
  return new;
end $$;
create trigger approval_snapshot before insert on public.quote_approvals
  for each row execute function private.approval_snapshot();

update public.quote_approvals a set quote_version = q.version, authorized_cents = q.total_cents, terms_id = q.terms_id
from public.quotes q where q.id = a.quote_id;
alter table public.quote_approvals alter column quote_version set not null, alter column authorized_cents set not null;

revoke all on function public.mct_publish_terms(text, text),
  public.mct_update_exposure(uuid, text, text, text, boolean, boolean, date, date),
  public.mct_issue_quote(uuid, text, date, jsonb, bigint, uuid) from public, anon, authenticated;
grant execute on function public.mct_publish_terms(text, text),
  public.mct_update_exposure(uuid, text, text, text, boolean, boolean, date, date),
  public.mct_issue_quote(uuid, text, date, jsonb, bigint, uuid) to authenticated;

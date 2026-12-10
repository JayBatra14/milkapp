begin;

create function public.ledger_today() returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create table public.agents (
  id uuid primary key default gen_random_uuid(), name text not null, phone text not null, area text not null,
  is_active boolean not null default true, is_archived boolean not null default false,
  created_at date not null default public.ledger_today()
);

create table public.staff_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null, phone text, role text not null check (role in ('owner', 'agent')),
  agent_id uuid unique references public.agents(id),
  check ((role = 'agent') = (agent_id is not null))
);

create table public.customers (
  id uuid primary key default gen_random_uuid(), name text not null, phone text not null, address text not null,
  landmark text, agent_id uuid not null references public.agents(id), status text not null check (status in ('active','stopped')),
  opening_balance_paise bigint not null default 0, opening_balance_date date not null,
  created_at date not null default public.ledger_today()
);

create table public.products (
  id uuid primary key default gen_random_uuid(), name_en text not null, name_hi text not null,
  unit text not null check (unit in ('litre','kg','packet','piece')),
  is_available boolean not null default true, is_archived boolean not null default false
);
create table public.product_prices (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id),
  price_paise bigint not null check (price_paise between 0 and 9007199254740991), effective_from date not null,
  unique (product_id, effective_from)
);
create table public.standing_orders (
  id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.customers(id),
  product_id uuid not null references public.products(id), quantity numeric not null check (quantity > 0 and quantity < 'Infinity'::numeric),
  shift text not null check (shift in ('morning','evening')),
  weekdays integer[] not null default '{}' check (weekdays <@ array[0,1,2,3,4,5,6] and array_position(weekdays,null) is null),
  is_active boolean not null default true
);
create table public.holidays (
  id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.customers(id),
  start_date date not null, end_date date not null, note text, check (start_date <= end_date)
);
create table public.leaves (
  id uuid primary key default gen_random_uuid(), agent_id uuid not null references public.agents(id),
  start_date date not null, end_date date not null, reason text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  substitute_agent_id uuid references public.agents(id), created_at date not null default public.ledger_today(),
  check (start_date <= end_date), check (status <> 'approved' or substitute_agent_id is not null),
  check (substitute_agent_id <> agent_id)
);
create table public.orders (
  id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.customers(id), agent_id uuid not null references public.agents(id),
  date date not null, shift text not null check (shift in ('morning','evening')),
  status text not null check (status in ('pending','delivered','not_delivered')),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  not_delivered_reason text check (not_delivered_reason in ('customer_not_home','customer_on_holiday','refused','other')),
  not_delivered_note text, cash_collected_paise bigint check (cash_collected_paise between 0 and 9007199254740991),
  delivered_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  generated boolean not null default false
);
create unique index orders_generated_key on public.orders (customer_id,date,shift) where generated;
create index orders_customer_date on public.orders (customer_id,date);
create index orders_agent_date on public.orders (agent_id,date);
create table public.bills (
  id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.customers(id),
  period_start date not null, period_end date not null, items jsonb not null check (jsonb_typeof(items) = 'array'),
  subtotal_paise bigint not null, opening_balance_paise bigint not null, payments_during_period_paise bigint not null,
  total_due_paise bigint not null, status text not null check (status in ('draft','issued','paid','partially_paid')),
  issued_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (customer_id,period_start,period_end), check (period_start <= period_end)
);
create table public.payments (
  id uuid primary key default gen_random_uuid(), customer_id uuid not null references public.customers(id),
  amount_paise bigint not null check (amount_paise between 1 and 9007199254740991),
  mode text not null check (mode in ('cash','upi','bank','cheque')), date date not null,
  note text, source_order_id uuid unique references public.orders(id) on delete cascade,
  allocations jsonb not null default '[]' check (jsonb_typeof(allocations) = 'array'), created_at timestamptz not null default now()
);
create index payments_customer_date on public.payments (customer_id,date);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), type text not null check (type in
    ('delivery_not_delivered','leave_request','leave_approved','leave_rejected','bill_generated')),
  title text not null, body text not null, related_id uuid, is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.shop_settings (
  id boolean primary key default true check (id), shop_name text not null default 'Dairy Ledger',
  upi_id text not null default '', address text not null default '', phone text not null default '',
  language text not null default 'en' check (language in ('en','hi')),
  agents_can_change_qty boolean not null default true, delivery_cutoff_time time not null default '12:00'
);
insert into public.shop_settings default values;

create schema if not exists ledger_private;
revoke all on schema ledger_private from public;
grant usage on schema ledger_private to authenticated;

create function ledger_private.staff_role() returns text
language sql stable security definer set search_path = ''
as $$
  select p.role from public.staff_profiles p left join public.agents a on a.id = p.agent_id
  where p.id = (select auth.uid()) and (p.role = 'owner' or (a.is_active and not a.is_archived))
$$;

create function ledger_private.agent_id() returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.agent_id from public.staff_profiles p join public.agents a on a.id = p.agent_id
  where p.id = (select auth.uid()) and p.role = 'agent' and a.is_active and not a.is_archived
$$;

revoke all on all functions in schema ledger_private from public;
grant execute on function ledger_private.staff_role(), ledger_private.agent_id() to authenticated;

do $$
declare relation text;
begin
  foreach relation in array array['agents','staff_profiles','customers','products','product_prices','standing_orders',
    'holidays','leaves','orders','bills','payments','notifications','shop_settings']
  loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select on public.%I to authenticated', relation);
  end loop;
  foreach relation in array array['agents','customers','products','product_prices','standing_orders','holidays','orders','bills','payments','shop_settings']
  loop
    execute format('create policy staff_read on public.%I for select to authenticated using ((select ledger_private.staff_role()) is not null)', relation);
  end loop;
  foreach relation in array array['agents','customers','products','product_prices','standing_orders','holidays','leaves','orders','bills','payments','notifications','shop_settings']
  loop
    execute format('grant insert,update,delete on public.%I to authenticated', relation);
    execute format('create policy owner_manage on public.%I for all to authenticated using ((select ledger_private.staff_role()) = ''owner'') with check ((select ledger_private.staff_role()) = ''owner'')', relation);
  end loop;
end
$$;

create policy profiles_read on public.staff_profiles for select to authenticated
using (
  (select ledger_private.staff_role()) = 'owner'
  or ((select ledger_private.staff_role()) = 'agent' and (id = (select auth.uid()) or role = 'owner'))
);
create policy agent_read_leaves on public.leaves for select to authenticated
using (agent_id = (select ledger_private.agent_id()));
create policy agent_request_leave on public.leaves for insert to authenticated
with check (agent_id = (select ledger_private.agent_id()) and status = 'pending' and substitute_agent_id is null);
create policy agent_create_holiday on public.holidays for insert to authenticated
with check (
  start_date >= public.ledger_today()
  and (exists (select 1 from public.customers c where c.id = holidays.customer_id
      and c.agent_id = (select ledger_private.agent_id()))
    or exists (select 1 from public.orders o where o.customer_id = holidays.customer_id
      and o.date = public.ledger_today() and o.agent_id = (select ledger_private.agent_id())))
);

commit;

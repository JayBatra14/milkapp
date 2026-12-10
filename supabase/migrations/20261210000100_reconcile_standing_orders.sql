begin;

alter table public.orders add column schedule_locked boolean not null default false;

create or replace function public.generate_ledger_orders(for_date date) returns integer
language plpgsql security definer set search_path = ''
as $$
declare changed_count integer;
begin
  if for_date is null then raise exception 'Choose a delivery date' using errcode = '22004'; end if;
  if ledger_private.staff_role() is null or
     (ledger_private.staff_role() <> 'owner' and for_date is distinct from public.ledger_today()) then
    raise exception 'Order generation is not permitted' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(78010);
  perform pg_advisory_xact_lock(78011);

  with scheduled_products as (
    select c.id as customer_id, routed.id as agent_id, s.shift, p.id as product_id,
      sum(s.quantity) as quantity,
      coalesce(snapshot.price, ledger_private.price(p.id, for_date)) as price
    from public.customers c
    join public.standing_orders s on s.customer_id = c.id and s.is_active
    join public.products p on p.id = s.product_id and p.is_available and not p.is_archived
    cross join lateral (select ledger_private.route(c.agent_id, for_date) as id) routed
    join public.agents a on a.id = routed.id and a.is_active and not a.is_archived
    left join public.orders previous on previous.customer_id = c.id
      and previous.date = for_date and previous.shift = s.shift and previous.generated
    left join lateral (
      select (item->>'unitPricePaise')::bigint as price
      from jsonb_array_elements(previous.items) item
      where item->>'productId' = p.id::text
      limit 1
    ) snapshot on true
    where c.status = 'active'
      and (cardinality(s.weekdays) = 0 or extract(dow from for_date)::integer = any(s.weekdays))
      and not exists (
        select 1 from public.holidays h where h.customer_id = c.id
          and for_date between h.start_date and h.end_date
      )
    group by c.id, routed.id, s.shift, p.id, snapshot.price
  ), desired as (
    select customer_id, agent_id, shift,
      jsonb_agg(jsonb_build_object('productId', product_id, 'quantity', quantity, 'unitPricePaise', price)
        order by product_id) as items
    from scheduled_products
    where price is not null
    group by customer_id, agent_id, shift
  ), synced as (
    insert into public.orders as existing(customer_id, agent_id, date, shift, status, items, generated)
    select customer_id, agent_id, for_date, shift, 'pending', items, true
      from desired
    on conflict (customer_id, date, shift) where generated do update
      set agent_id = excluded.agent_id, items = excluded.items, updated_at = now()
      where existing.status = 'pending' and not existing.schedule_locked and for_date >= public.ledger_today()
        and (existing.agent_id, existing.items) is distinct from (excluded.agent_id, excluded.items)
    returning id
  ), removed as (
    delete from public.orders existing
    where existing.date = for_date and for_date >= public.ledger_today()
      and existing.generated and existing.status = 'pending' and not existing.schedule_locked
      and not exists (select 1 from desired
        where desired.customer_id = existing.customer_id and desired.shift = existing.shift)
    returning id
  )
  select (select count(*) from synced) + (select count(*) from removed) into changed_count;
  return changed_count;
end $$;

-- A generated order edited in the delivery calendar becomes a one-off override.
-- The owner can still edit it and its original order identity is retained.
create function ledger_private.lock_manual_schedule_edit() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.generated and (current_user = 'authenticated' or new.status = 'delivered')
    and (new.items, new.shift, new.date, new.customer_id)
      is distinct from (old.items, old.shift, old.date, old.customer_id)
  then
    new.schedule_locked := true;
    -- Moving the delivery frees its old recurring slot without reserving the new one.
    if (new.shift, new.date, new.customer_id) is distinct from (old.shift, old.date, old.customer_id) then
      new.generated := false;
    end if;
  end if;
  return new;
end $$;
revoke all on function ledger_private.lock_manual_schedule_edit() from public, anon, authenticated;
create trigger lock_manual_schedule_edit before update on public.orders
for each row execute function ledger_private.lock_manual_schedule_edit();

commit;

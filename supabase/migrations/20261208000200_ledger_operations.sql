begin;

create function ledger_private.require_owner() returns void language plpgsql stable set search_path = ''
as $$ begin
  if ledger_private.staff_role() is distinct from 'owner' then raise exception 'Owner access required' using errcode = '42501'; end if;
end $$;

create function ledger_private.route(agent uuid, for_date date) returns uuid language sql stable set search_path = ''
as $$
  select coalesce(
    (select l.substitute_agent_id from public.leaves l join public.agents a on a.id = l.substitute_agent_id
     where l.agent_id = agent and l.status = 'approved' and for_date between l.start_date and l.end_date
       and a.is_active and not a.is_archived order by l.created_at, l.id limit 1), agent)
$$;

create function ledger_private.price(product uuid, for_date date) returns bigint language sql stable set search_path = ''
as $$ select p.price_paise from public.product_prices p where p.product_id = product and p.effective_from <= for_date
      order by p.effective_from desc limit 1 $$;

create function public.generate_ledger_orders(for_date date) returns integer
language plpgsql security definer set search_path = ''
as $$
declare count_added integer;
begin
  if ledger_private.staff_role() is null or
     (ledger_private.staff_role() <> 'owner' and for_date is distinct from public.ledger_today()) then
    raise exception 'Order generation is not permitted' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(78010);
  insert into public.orders (customer_id,agent_id,date,shift,status,items,generated)
  select c.id, routed.id, for_date, s.shift, 'pending',
    jsonb_agg(jsonb_build_object('productId',p.id,'quantity',s.quantity,'unitPricePaise',cost.price) order by s.id), true
  from public.customers c
  join public.standing_orders s on s.customer_id = c.id and s.is_active
  join public.products p on p.id = s.product_id and p.is_available and not p.is_archived
  cross join lateral (select ledger_private.route(c.agent_id,for_date) as id) routed
  join public.agents a on a.id = routed.id and a.is_active and not a.is_archived
  cross join lateral (select ledger_private.price(p.id,for_date) as price) cost
  where c.status = 'active' and cost.price is not null
    and (cardinality(s.weekdays) = 0 or extract(dow from for_date)::integer = any(s.weekdays))
    and not exists (select 1 from public.holidays h where h.customer_id = c.id and for_date between h.start_date and h.end_date)
  group by c.id,routed.id,s.shift
  on conflict (customer_id,date,shift) where generated do nothing;
  get diagnostics count_added = row_count;
  return count_added;
end $$;

create function ledger_private.compute_bill(customer uuid, first_day date, last_day date)
returns public.bills language plpgsql set search_path = ''
as $$
declare result public.bills; previous public.bills; baseline date;
begin
  result.customer_id := customer;
  result.period_start := first_day;
  result.period_end := last_day;
  select * into previous from public.bills b where b.customer_id = customer and b.period_end < first_day
    order by b.period_end desc limit 1;
  baseline := previous.period_end;
  select coalesce(previous.total_due_paise, c.opening_balance_paise) into result.opening_balance_paise
    from public.customers c where c.id = customer;
  select result.opening_balance_paise + coalesce(sum(round((i->>'unitPricePaise')::numeric * (i->>'quantity')::numeric)),0)
    into result.opening_balance_paise
    from public.orders o cross join lateral jsonb_array_elements(o.items) i
    where o.customer_id = customer and o.status = 'delivered' and o.date < first_day and (baseline is null or o.date > baseline);
  select result.opening_balance_paise - coalesce(sum(p.amount_paise),0) into result.opening_balance_paise
    from public.payments p where p.customer_id = customer and p.date < first_day and (baseline is null or p.date > baseline);
  select coalesce(jsonb_agg(i || jsonb_build_object('date',o.date,'shift',o.shift,'lineTotalPaise',amount)
      order by o.date,case when o.shift = 'morning' then 0 else 1 end,o.created_at,o.id,ordinal),'[]'),
    coalesce(sum(amount),0)
  into result.items,result.subtotal_paise
  from public.orders o
  cross join lateral jsonb_array_elements(o.items) with ordinality as item(i,ordinal)
  cross join lateral (select round((i->>'unitPricePaise')::numeric * (i->>'quantity')::numeric) amount) value
  where o.customer_id = customer and o.status = 'delivered' and o.date between first_day and last_day;
  select coalesce(sum(p.amount_paise),0) into result.payments_during_period_paise
    from public.payments p where p.customer_id = customer and p.date between first_day and last_day;
  result.total_due_paise := result.subtotal_paise + result.opening_balance_paise - result.payments_during_period_paise;
  result.status := case when result.total_due_paise <= 0 then 'paid'
    when result.payments_during_period_paise > 0 then 'partially_paid' else 'draft' end;
  return result;
end $$;

create function ledger_private.refresh_bills(customer uuid, since_date date) returns void
language plpgsql security definer set search_path = ''
as $$
declare bill public.bills; computed public.bills;
begin
  for bill in select * from public.bills where customer_id = customer and period_end >= since_date order by period_start,period_end
  loop
    computed := ledger_private.compute_bill(customer,bill.period_start,bill.period_end);
    update public.bills set items = computed.items, subtotal_paise = computed.subtotal_paise,
      opening_balance_paise = computed.opening_balance_paise, payments_during_period_paise = computed.payments_during_period_paise,
      total_due_paise = computed.total_due_paise,
      status = case when computed.status = 'draft' and bill.issued_at is not null then 'issued' else computed.status end,
      updated_at = now() where id = bill.id;
  end loop;
end $$;

create function public.issue_ledger_bill(customer uuid, month_date date) returns public.bills
language plpgsql security definer set search_path = ''
as $$
declare first_day date := date_trunc('month',month_date)::date;
  last_day date := (first_day + interval '1 month - 1 day')::date;
  result public.bills;
begin
  perform ledger_private.require_owner();
  perform pg_advisory_xact_lock(78011);
  insert into public.bills (customer_id,period_start,period_end,items,subtotal_paise,opening_balance_paise,
    payments_during_period_paise,total_due_paise,status,issued_at)
  values (customer,first_day,last_day,'[]',0,0,0,0,'issued',now())
  on conflict (customer_id,period_start,period_end) do update
    set issued_at = coalesce(public.bills.issued_at,excluded.issued_at);
  perform ledger_private.refresh_bills(customer,first_day);
  select * into result from public.bills b where b.customer_id = customer and b.period_start = first_day and b.period_end = last_day;
  return result;
end $$;

create function ledger_private.lock_ledger() returns trigger language plpgsql set search_path = ''
as $$ begin perform pg_advisory_xact_lock(78011); return null; end $$;
create trigger orders_lock before insert or update or delete on public.orders for each statement execute function ledger_private.lock_ledger();
create trigger payments_lock before insert or update or delete on public.payments for each statement execute function ledger_private.lock_ledger();

create function ledger_private.payment_changed() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.customer_id = new.customer_id then
    perform ledger_private.refresh_bills(new.customer_id,least(old.date,new.date));
  else
    if tg_op <> 'INSERT' then perform ledger_private.refresh_bills(old.customer_id,old.date); end if;
    if tg_op <> 'DELETE' then perform ledger_private.refresh_bills(new.customer_id,new.date); end if;
  end if;
  return null;
end $$;
create trigger payment_changed after insert or update or delete on public.payments for each row execute function ledger_private.payment_changed();

create function ledger_private.order_changed() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op <> 'DELETE' then
    if new.status = 'delivered' and coalesce(new.cash_collected_paise,0) > 0 then
      insert into public.payments (customer_id,amount_paise,mode,date,note,source_order_id)
        values (new.customer_id,new.cash_collected_paise,'cash',new.date,'Cash collected on delivery',new.id)
        on conflict (source_order_id) do update set amount_paise = excluded.amount_paise, customer_id = excluded.customer_id, date = excluded.date;
    else
      delete from public.payments where source_order_id = new.id;
    end if;
    if new.status = 'not_delivered' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
      insert into public.notifications (type,title,body,related_id)
        values ('delivery_not_delivered','Delivery not completed',(select name from public.customers where id = new.customer_id)
          || ' · ' || new.date || ' · ' || new.shift,new.id);
    end if;
    if new.status = 'delivered' then perform ledger_private.refresh_bills(new.customer_id,new.date); end if;
  end if;
  if tg_op <> 'INSERT' and old.status = 'delivered' then
    perform ledger_private.refresh_bills(old.customer_id,old.date);
  end if;
  return null;
end $$;
create trigger order_changed after insert or update or delete on public.orders for each row execute function ledger_private.order_changed();

create function public.save_agent_order(order_id uuid, data jsonb) returns public.orders
language plpgsql security definer set search_path = ''
as $$
declare me uuid := ledger_private.agent_id(); previous public.orders; result public.orders;
  customer public.customers; requested jsonb; normalized jsonb; item_count integer; allow_quantity boolean;
begin
  if me is null then raise exception 'Active agent access required' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(78010);
  perform pg_advisory_xact_lock(78011);
  if order_id is null then
    select * into customer from public.customers where id = (data->>'customer_id')::uuid;
    if customer.id is null or customer.status <> 'active' or (data->>'date')::date is distinct from public.ledger_today()
      or not exists (select 1 from public.orders o where o.customer_id = customer.id and o.date = public.ledger_today()
        and o.shift = data->>'shift' and o.agent_id = me)
      or exists (select 1 from public.holidays h where h.customer_id = customer.id
        and public.ledger_today() between h.start_date and h.end_date)
    then raise exception 'This customer is not on your current route' using errcode = '42501'; end if;
    requested := data->'items';
    select jsonb_agg(jsonb_build_object('productId',p.id,'quantity',i->'quantity',
      'unitPricePaise',ledger_private.price(p.id,public.ledger_today()))),count(*)
      into normalized,item_count
    from jsonb_array_elements(requested) i join public.products p on p.id = (i->>'productId')::uuid
    where p.is_available and not p.is_archived and ledger_private.price(p.id,public.ledger_today()) is not null
      and jsonb_typeof(i->'quantity') = 'number' and (i->>'quantity')::numeric between 0.000001 and 1000000;
    if item_count = 0 or item_count <> jsonb_array_length(requested) then raise exception 'Invalid products or quantities'; end if;
    insert into public.orders (customer_id,agent_id,date,shift,status,items)
    values (customer.id,me,public.ledger_today(),data->>'shift','pending',normalized) returning * into result;
  else
    select * into previous from public.orders where id = order_id and agent_id = me and date = public.ledger_today() for update;
    if previous.id is null then raise exception 'Only your assigned orders for today can be changed' using errcode = '42501'; end if;
    if data->>'status' not in ('pending','delivered','not_delivered') or data->>'status' is null then raise exception 'Invalid delivery status'; end if;
    if (previous.status = 'delivered') <> (data->>'status' = 'pending') then
      raise exception 'Invalid delivery status change';
    end if;
    normalized := previous.items;
    if data->>'status' = 'delivered' and data ? 'items' then
      requested := data->'items';
      select agents_can_change_qty into allow_quantity from public.shop_settings where id;
      if jsonb_array_length(requested) <> jsonb_array_length(previous.items) then raise exception 'Invalid order items'; end if;
      select jsonb_agg(original.item || jsonb_build_object('quantity',incoming.item->'quantity') order by original.idx),count(*)
        into normalized,item_count
      from jsonb_array_elements(previous.items) with ordinality original(item,idx)
      join jsonb_array_elements(requested) with ordinality incoming(item,idx) using (idx)
      where original.item->>'productId' = incoming.item->>'productId'
        and jsonb_typeof(incoming.item->'quantity') = 'number'
        and (incoming.item->>'quantity')::numeric between 0 and 1000000
        and (allow_quantity or original.item->'quantity' = incoming.item->'quantity');
      if item_count <> jsonb_array_length(previous.items) then raise exception 'Invalid order quantities'; end if;
    end if;
    update public.orders set status = data->>'status', items = normalized,
      cash_collected_paise = case when data->>'status' = 'delivered' then coalesce((data->>'cash_collected_paise')::bigint,0) else 0 end,
      delivered_at = case when data->>'status' = 'delivered' then now() end,
      not_delivered_reason = case when data->>'status' = 'not_delivered' then data->>'not_delivered_reason' end,
      not_delivered_note = case when data->>'status' = 'not_delivered' then data->>'not_delivered_note' end,
      updated_at = now() where id = order_id returning * into result;
  end if;
  return result;
end $$;

alter default privileges in schema ledger_private revoke execute on functions from public;
revoke all on all functions in schema ledger_private from public, anon, authenticated;
grant execute on function ledger_private.staff_role(),ledger_private.agent_id() to authenticated;
revoke all on function public.generate_ledger_orders(date), public.issue_ledger_bill(uuid,date),
  public.save_agent_order(uuid,jsonb) from public, anon, authenticated;
grant execute on function public.generate_ledger_orders(date), public.issue_ledger_bill(uuid,date),
  public.save_agent_order(uuid,jsonb) to authenticated;

commit;

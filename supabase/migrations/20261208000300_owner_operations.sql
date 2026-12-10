begin;

create function public.save_ledger_product(product_id uuid, data jsonb, price jsonb default null) returns public.products
language plpgsql security definer set search_path = ''
as $$
declare previous public.products; incoming public.products; result public.products;
begin
  perform ledger_private.require_owner();
  if product_id is null then
    incoming := jsonb_populate_record(null::public.products,data);
    insert into public.products (name_en,name_hi,unit,is_available)
      values (incoming.name_en,incoming.name_hi,incoming.unit,coalesce(incoming.is_available,true)) returning * into result;
  else
    select * into previous from public.products where id = product_id and not is_archived for update;
    if previous.id is null then raise exception 'Product not found'; end if;
    incoming := jsonb_populate_record(previous,data);
    update public.products set name_en = incoming.name_en,name_hi = incoming.name_hi,
      unit = incoming.unit,is_available = incoming.is_available,is_archived = incoming.is_archived
      where id = product_id returning * into result;
  end if;
  if price is not null then
    insert into public.product_prices as p (product_id,price_paise,effective_from)
      values (result.id,(price->>'price_paise')::bigint,(price->>'effective_from')::date)
      on conflict on constraint product_prices_product_id_effective_from_key
      do update set price_paise = excluded.price_paise;
  end if;
  return result;
end $$;

create function ledger_private.record_leave_request() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin
  insert into public.notifications (type,title,body,related_id)
  values ('leave_request','New leave request',(select name from public.agents where id = new.agent_id)
     || ' · ' || new.start_date || ' to ' || new.end_date,new.id);
  return null;
end $$;
create trigger leave_requested after insert on public.leaves for each row execute function ledger_private.record_leave_request();

create function public.approve_ledger_leave(leave_id uuid, substitute_id uuid) returns public.leaves
language plpgsql security definer set search_path = ''
as $$
declare result public.leaves;
begin
  perform ledger_private.require_owner();
  perform pg_advisory_xact_lock(78010);
  select * into result from public.leaves where id = leave_id for update;
  if result.status = 'approved' and result.substitute_agent_id = substitute_id then return result; end if;
  if result.status is distinct from 'pending' then raise exception 'This leave is unavailable for approval'; end if;
  if substitute_id = result.agent_id or not exists (select 1 from public.agents where id = substitute_id and is_active and not is_archived) then
    raise exception 'Choose another active agent as substitute';
  end if;
  if exists (select 1 from public.leaves l where l.status = 'approved' and l.start_date <= result.end_date and l.end_date >= result.start_date
    and (l.agent_id in (substitute_id,result.agent_id) or l.substitute_agent_id = result.agent_id)) then
    raise exception 'This leave overlaps an existing leave or substitute assignment';
  end if;
  update public.leaves set status = 'approved', substitute_agent_id = substitute_id where id = leave_id returning * into result;
  update public.orders set agent_id = substitute_id, updated_at = now()
    where agent_id = result.agent_id and status = 'pending' and date >= public.ledger_today()
    and date between result.start_date and result.end_date;
  return result;
end $$;

create function public.archive_ledger_agent(agent uuid, replacement uuid default null) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform ledger_private.require_owner();
  perform pg_advisory_xact_lock(78010);
  if exists (select 1 from public.agents where id = agent and is_archived) then return; end if;
  if replacement is not null and (replacement = agent or not exists (select 1 from public.agents where id = replacement and is_active and not is_archived)) then
    raise exception 'Choose another active replacement';
  end if;
  if replacement is null and (
    exists (select 1 from public.customers where agent_id = agent) or
    exists (select 1 from public.orders where agent_id = agent and status = 'pending') or
    exists (select 1 from public.leaves where substitute_agent_id = agent and status = 'approved' and end_date >= public.ledger_today())
  ) then raise exception 'Choose an active replacement for this agent’s assignments'; end if;
  if exists (
    select 1 from public.leaves l where l.substitute_agent_id = agent and l.status = 'approved' and l.end_date >= public.ledger_today()
    and (l.agent_id = replacement or exists (select 1 from public.leaves other where other.agent_id = replacement
      and other.status = 'approved' and other.start_date <= l.end_date and other.end_date >= greatest(public.ledger_today(),l.start_date)))
  ) then raise exception 'Choose a replacement who can cover the approved leave dates'; end if;
  update public.agents set is_active = false, is_archived = true where id = agent;
  if replacement is not null then
    update public.customers set agent_id = replacement where agent_id = agent;
    update public.leaves set substitute_agent_id = replacement
      where substitute_agent_id = agent and status = 'approved' and end_date >= public.ledger_today();
    update public.orders set agent_id = ledger_private.route(replacement,date), updated_at = now()
      where agent_id = agent and status = 'pending';
  end if;
end $$;

create function ledger_private.sync_agent_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin update public.staff_profiles set name = new.name, phone = new.phone where agent_id = new.id; return null; end $$;
create trigger sync_agent_profile after update of name,phone on public.agents for each row execute function ledger_private.sync_agent_profile();

revoke all on function ledger_private.record_leave_request(),ledger_private.sync_agent_profile() from public, anon, authenticated;
revoke all on function public.save_ledger_product(uuid,jsonb,jsonb),public.approve_ledger_leave(uuid,uuid),
  public.archive_ledger_agent(uuid,uuid) from public, anon, authenticated;
grant execute on function public.save_ledger_product(uuid,jsonb,jsonb),public.approve_ledger_leave(uuid,uuid),
  public.archive_ledger_agent(uuid,uuid) to authenticated;

commit;

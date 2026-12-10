-- Run against a disposable migrated database. Fixtures are rolled back.
begin;

insert into auth.users (id,email) values
  ('10000000-0000-0000-0000-000000000001','owner@example.test'),
  ('10000000-0000-0000-0000-000000000002','first@example.test'),
  ('10000000-0000-0000-0000-000000000003','second@example.test'),
  ('10000000-0000-0000-0000-000000000004','visitor@example.test');
insert into public.agents (id,name,phone,area) values
  ('20000000-0000-0000-0000-000000000001','First','111','Test'),
  ('20000000-0000-0000-0000-000000000002','Second','222','Test');
insert into public.staff_profiles (id,name,role,agent_id) values
  ('10000000-0000-0000-0000-000000000001','Owner','owner',null),
  ('10000000-0000-0000-0000-000000000002','First','agent','20000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-000000000003','Second','agent','20000000-0000-0000-0000-000000000002');
insert into public.customers (id,name,phone,address,agent_id,status,opening_balance_paise,opening_balance_date) values
  ('30000000-0000-0000-0000-000000000001','First customer','333','Test','20000000-0000-0000-0000-000000000001','active',250,public.ledger_today()),
  ('30000000-0000-0000-0000-000000000002','On holiday','444','Test','20000000-0000-0000-0000-000000000002','active',0,public.ledger_today()),
  ('30000000-0000-0000-0000-000000000003','Stopped','555','Test','20000000-0000-0000-0000-000000000002','stopped',0,public.ledger_today());
insert into public.products (id,name_en,name_hi,unit) values ('40000000-0000-0000-0000-000000000001','Milk','दूध','litre');
insert into public.product_prices (product_id,price_paise,effective_from) values
  ('40000000-0000-0000-0000-000000000001',6500,public.ledger_today());
insert into public.standing_orders (customer_id,product_id,quantity,shift)
select id,'40000000-0000-0000-0000-000000000001',1.5,'morning' from public.customers where name in ('First customer','On holiday','Stopped');
insert into public.holidays (customer_id,start_date,end_date) values
  ('30000000-0000-0000-0000-000000000002',public.ledger_today(),public.ledger_today());

set local role anon;
do $$ begin
  begin
    perform count(*) from public.customers;
    raise exception 'Anonymous user can read customers';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000004',true);
do $$ begin
  if exists(select 1 from public.customers) then raise exception 'Unlinked user can read customers'; end if;
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
do $$
declare order_id uuid;
begin
  if (select count(*) from public.customers where name in ('First customer','On holiday','Stopped')) <> 3 then
    raise exception 'Agent cannot read all customers';
  end if;
  if public.generate_ledger_orders(public.ledger_today()) <> 1 then raise exception 'Incorrect generated order count'; end if;
  if public.generate_ledger_orders(public.ledger_today()) <> 0 then raise exception 'Generated duplicate order'; end if;
  select id into order_id from public.orders where customer_id = '30000000-0000-0000-0000-000000000001';
  begin
    perform public.issue_ledger_bill('30000000-0000-0000-0000-000000000001',public.ledger_today());
    raise exception 'Agent was able to issue a bill';
  exception when insufficient_privilege then null; end;
  update public.orders set status = 'delivered' where id = order_id;
  if found then raise exception 'Agent directly changed an order'; end if;
  insert into public.leaves (agent_id,start_date,end_date,reason)
  values ('20000000-0000-0000-0000-000000000001',public.ledger_today(),public.ledger_today(),'Test leave');
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
do $$
declare leave_id uuid;
begin
  select id into leave_id from public.leaves where agent_id = '20000000-0000-0000-0000-000000000001';
  perform public.approve_ledger_leave(leave_id,'20000000-0000-0000-0000-000000000002');
  perform public.save_ledger_product('40000000-0000-0000-0000-000000000001','{}',
    jsonb_build_object('price_paise',7100,'effective_from',public.ledger_today()));
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
do $$
declare order_id uuid;
begin
  select id into order_id from public.orders where customer_id = '30000000-0000-0000-0000-000000000001';
  begin
    perform public.save_agent_order(order_id,'{"status":"delivered"}');
    raise exception 'Original agent could change a reassigned order';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
do $$
declare order_id uuid; changed public.orders;
begin
  select id into order_id from public.orders where customer_id = '30000000-0000-0000-0000-000000000001';
  changed := public.save_agent_order(order_id,'{"status":"delivered","cash_collected_paise":2000}');
  if changed.items->0->>'unitPricePaise' <> '6500' then raise exception 'Price snapshot changed'; end if;
  if (select count(*) from public.payments where source_order_id = order_id and amount_paise = 2000) <> 1 then
    raise exception 'Delivery cash did not reconcile'; end if;
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
do $$
declare first public.bills; second public.bills;
begin
  first := public.issue_ledger_bill('30000000-0000-0000-0000-000000000001',public.ledger_today());
  second := public.issue_ledger_bill('30000000-0000-0000-0000-000000000001',public.ledger_today());
  if first.id <> second.id or second.subtotal_paise <> 9750 or second.total_due_paise <> 8000 then
    raise exception 'Incorrect monthly bill totals or identity'; end if;
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true);
do $$
declare order_id uuid;
begin
  select id into order_id from public.orders where customer_id = '30000000-0000-0000-0000-000000000001';
  perform public.save_agent_order(order_id,'{"status":"pending"}');
  if exists (select 1 from public.payments where source_order_id = order_id) then raise exception 'Undo retained cash payment'; end if;
  if (select total_due_paise from public.bills where customer_id = '30000000-0000-0000-0000-000000000001') <> 250 then
    raise exception 'Undo did not refresh the bill'; end if;
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',true);
do $$
declare
  customer uuid := '30000000-0000-0000-0000-000000000001';
  next_date date := public.ledger_today() + 1;
  before_order public.orders;
  after_order public.orders;
begin
  perform public.generate_ledger_orders(next_date);
  select * into before_order from public.orders where customer_id = customer and date = next_date and generated;

  insert into public.products (id,name_en,name_hi,unit) values
    ('40000000-0000-0000-0000-000000000002','Curd','दही','kg'),
    ('40000000-0000-0000-0000-000000000003','Buffalo Milk','भैंस का दूध','litre');
  insert into public.product_prices (product_id,price_paise,effective_from) values
    ('40000000-0000-0000-0000-000000000002',5000,public.ledger_today()),
    ('40000000-0000-0000-0000-000000000003',8000,public.ledger_today());
  insert into public.standing_orders (customer_id,product_id,quantity,shift) values
    (customer,'40000000-0000-0000-0000-000000000002',1,'morning'),
    (customer,'40000000-0000-0000-0000-000000000003',2,'morning');

  if public.generate_ledger_orders(next_date) <> 1 then raise exception 'Pending order not refreshed'; end if;
  select * into after_order from public.orders where customer_id = customer and date = next_date and generated;
  if before_order.id is distinct from after_order.id or jsonb_array_length(after_order.items) is distinct from 3 then
    raise exception 'Standing items were not merged into the original recurring order';
  end if;
  if (select jsonb_array_length(items) from public.orders where customer_id = customer and date = public.ledger_today() and generated) <> 1 then
    raise exception 'Explicit generation changed a different delivery date';
  end if;
  if public.generate_ledger_orders(next_date) <> 0 then raise exception 'Repeat generation changed an up-to-date order'; end if;

  update public.orders set items = before_order.items where id = after_order.id;
  perform public.generate_ledger_orders(next_date);
  if (select jsonb_array_length(items) from public.orders where id = after_order.id) <> 1 then
    raise exception 'Generation replaced a manual order edit';
  end if;
end $$;

rollback;

import AsyncStorage from '@react-native-async-storage/async-storage';
import { agentCustomerRepo, agentPayoutRepo, agentRepo, authRepo, billRepo, bottleRepo, customerRateRepo, customerRepo, deliveryPlanningRepo, demoRepo, holidayRepo, leaveRepo, monthlyEntryRepo, notificationRepo, orderRepo, paymentRepo, productRepo, standingOrderRepo } from '../../src/data';
import { summarizeAgentDeliveries } from '../../src/domain/agentDeliveries';
import { customerBalance } from '../../src/domain/billing';
import { addDays, endOfMonth, prevMonthStart, startOfMonth, today } from '../../src/domain/dates';
import { matchesCustomerSearch, summarizeCustomerMonth, summarizeDeliveries } from '../../src/domain/deliveries';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

beforeEach(async () => {
  await demoRepo.reset();
});

test('the agent and owner share a saved route and the agent cannot change another route', async () => {
  const planning = deliveryPlanningRepo!;
  await authRepo.login('user-ramesh');
  const initial = await planning.getRoute('agent-1');
  expect(initial.length).toBeGreaterThan(1);
  const reordered = [...initial].reverse().map((customer) => customer.id);
  await planning.saveRoute('agent-1', reordered);
  await expect(planning.saveRoute('agent-2', [])).rejects.toThrow('own route');
  await expect(planning.saveRoute('agent-1', [reordered[0], reordered[0]])).rejects.toThrow('route has changed');
  await authRepo.login('user-owner');
  expect((await planning.getRoute('agent-1')).map((customer) => customer.id)).toEqual(reordered);
  await planning.saveRoute('agent-1', initial.map((customer) => customer.id));
  await authRepo.login('user-ramesh');
  expect(await planning.getRoute('agent-1')).toEqual(initial);
});

test('a one-day skip pauses both shifts, prevents regeneration or new orders, and restores pending deliveries', async () => {
  const planning = deliveryPlanningRepo!;
  const date = today();
  const customerId = 'cust-1';
  const regular = await orderRepo.getByCustomer(customerId, date, date);
  const morning = regular.find((order) => order.shift === 'morning')!;
  const evening = regular.find((order) => order.shift === 'evening')!;
  const completed = await orderRepo.update(morning.id, { status: 'delivered' });
  await authRepo.login('user-ramesh');
  await planning.setSkipped(customerId, date, true);
  expect(await planning.getSkips(date)).toContainEqual({ customerId, date });
  expect((await orderRepo.getByAgent('agent-1', date)).filter((order) => order.customerId === customerId)).toEqual([completed]);
  expect(await orderRepo.getById(evening.id)).toBeNull();
  await expect(orderRepo.update(evening.id, { status: 'delivered' })).rejects.toThrow('skipped');
  await expect(orderRepo.create({ customerId, date, agentId: 'agent-1', shift: 'evening', status: 'pending', items: evening.items })).rejects.toThrow('skipped');

  await authRepo.login('user-owner');
  await planning.setSkipped(customerId, date, false);
  expect(await orderRepo.getById(evening.id)).toEqual(evening);
});

test('an agent can skip an assigned customer’s future date before recurring orders are generated', async () => {
  const planning = deliveryPlanningRepo!;
  const customerId = 'cust-1';
  const future = addDays(today(), 6);
  await authRepo.login('user-ramesh');
  await planning.setSkipped(customerId, future, true);
  expect(await planning.getSkips(future)).toEqual([{ customerId, date: future }]);
  await demoRepo.generateOrders(future);
  expect(await orderRepo.getByCustomer(customerId, future, future)).toEqual([]);
});

test('customers added by an agent are assigned to that agent and blank names are numbered', async () => {
  await authRepo.login('user-ramesh');
  const input = { name: '', phone: '', address: 'Agra' };
  const customers = await Promise.all([
    agentCustomerRepo!.createForCurrentAgent(input),
    agentCustomerRepo!.createForCurrentAgent(input),
  ]);
  expect(customers.map((customer) => customer.name).sort()).toEqual(['New customer 1', 'New customer 2']);
  expect(customers.every((customer) => customer.agentId === 'agent-1')).toBe(true);
  expect(await customerRepo.getByAgent('agent-1')).toEqual(expect.arrayContaining(customers));
});

test('agent payment history preserves legacy payouts and keeps same-day receipts separate', async () => {
  const payouts = agentPayoutRepo!;
  const date = today();
  const payout = { agentId: 'agent-1', period: 'daily' as const, periodStart: date, amountPaise: 15000 };
  await authRepo.login('user-owner');
  await payouts.save(payout);
  await payouts.record({ ...payout, paidOn: date, mode: 'cash', note: 'First receipt' });
  await payouts.record({ ...payout, paidOn: date, mode: 'upi', note: 'Second receipt' });

  const before = await payouts.getByAgent(payout.agentId);
  const first = before.find((entry) => entry.note === 'First receipt')!;
  expect(first.id).toBeDefined();
  await payouts.save({ ...first, amountPaise: 20000 });
  const updated = await payouts.getByAgent(payout.agentId);
  expect(updated).toHaveLength(3);
  expect(updated).toContainEqual(payout);
  expect(updated.find((entry) => entry.id === first.id)?.amountPaise).toBe(20000);
  expect(await payouts.getByAgent('agent-2')).toEqual([]);
  await authRepo.login('user-ramesh');
  await expect(payouts.getByAgent(payout.agentId)).rejects.toThrow('Only the owner');
});

test('owner-added approved leave reroutes pending orders and preserves completed deliveries', async () => {
  const date = today();
  const [first, pending] = await orderRepo.getByAgent('agent-1', date);
  const completed = await orderRepo.update(first.id, { status: 'delivered' });
  const request = { agentId: 'agent-1', substituteAgentId: 'agent-2', startDate: date, endDate: date, status: 'approved' as const, reason: '' };
  await authRepo.login('user-ramesh');
  await expect(leaveRepo.create(request)).rejects.toThrow('Only the owner');
  await authRepo.login('user-owner');

  const leave = await leaveRepo.create(request);
  expect(await leaveRepo.getActiveOnDate(date)).toContainEqual(leave);
  expect(await orderRepo.getById(pending.id)).toMatchObject({ agentId: 'agent-2', status: 'pending' });
  expect(await orderRepo.getById(completed.id)).toEqual(completed);
  await expect(leaveRepo.create(request)).rejects.toThrow('overlaps');
});

test('editing a recurring order updates pending deliveries while keeping completed orders intact', async () => {
  const customerId = 'cust-1';
  const date = today();
  const recurring = (await standingOrderRepo.getByCustomer(customerId)).find((order) => order.shift === 'morning')!;
  const eveningRule = (await standingOrderRepo.getByCustomer(customerId)).find((order) => order.shift === 'evening')!;
  const evening = (await orderRepo.getByCustomer(customerId, date, date)).find((order) => order.shift === 'evening')!;
  const completed = await orderRepo.update(evening.id, { status: 'delivered' });

  await standingOrderRepo.update(recurring.id, { quantity: 3.5 });
  await standingOrderRepo.update(eveningRule.id, { quantity: 2.5 });

  const orders = (await orderRepo.getByDate(date)).filter((order) => order.customerId === customerId);
  expect(orders.find((order) => order.shift === 'morning')?.items[0].quantity).toBe(3.5);
  expect(orders.find((order) => order.id === completed.id)).toEqual(completed);
  expect((await standingOrderRepo.getByCustomer(customerId)).find((order) => order.id === recurring.id)).toEqual({ ...recurring, quantity: 3.5 });
});

test('customer profile entries add debt, credit advances and payments, and refresh an issued bill', async () => {
  const date = today();
  const customer = await customerRepo.create({
    name: 'Profile ledger customer', phone: '9000000042', address: 'Agra', agentId: 'agent-1',
    status: 'active', openingBalancePaise: 0, openingBalanceDate: date,
  });
  const data = { customerId: customer.id, date, mode: 'upi' as const, allocations: [] };
  await expect(paymentRepo.create({ ...data, kind: 'payment', amountPaise: 3000 })).rejects.toThrow('Sign in');

  await authRepo.login('user-owner');
  const bill = await billRepo.issueForMonth(customer.id, date);
  await paymentRepo.create({ ...data, kind: 'advance', amountPaise: 2000 });

  await authRepo.login('user-ramesh');
  await paymentRepo.create({ ...data, kind: 'previous_due', amountPaise: 10000, note: 'Earlier balance' });
  await paymentRepo.create({ ...data, kind: 'payment', amountPaise: 3000, mode: 'cash' });

  expect(await billRepo.getById(bill.id)).toMatchObject({
    openingBalancePaise: 10000,
    paymentsDuringPeriodPaise: 5000,
    totalDuePaise: 5000,
  });
  const [bills, payments] = await Promise.all([billRepo.getByCustomer(customer.id), paymentRepo.getByCustomer(customer.id)]);
  expect(payments.map((entry) => entry.kind)).toEqual(['advance', 'previous_due', 'payment']);
  expect(customerBalance({ openingBalancePaise: 0, bills, payments })).toBe(5000);
});

test('customer rates are owner-only, apply to new orders, and preserve existing prices when changed or cleared', async () => {
  const rates = customerRateRepo!;
  const customerId = 'cust-1';
  const productId = 'prod-1';
  const date = today();
  const before = (await orderRepo.getByCustomer(customerId, date, date))[0];
  const standard = (await productRepo.getCurrentPrice(productId, date))!.pricePaise;

  await authRepo.login('user-ramesh');
  await expect(rates.setRate(customerId, productId, 6800)).rejects.toThrow('Only the owner');
  await authRepo.login('user-owner');
  await rates.setRate(customerId, productId, 6800);
  expect(await orderRepo.getById(before.id)).toEqual(before);
  expect((await rates.getEffectivePrices('cust-2', date)).find((price) => price.productId === productId)?.pricePaise).toBe(standard);
  expect((await rates.getEffectivePrices(customerId, addDays(date, -1))).find((price) => price.productId === productId)?.pricePaise).toBe(standard);

  const future = addDays(date, 9);
  await demoRepo.generateOrders(future);
  const scheduled = await orderRepo.getByCustomer(customerId, future, future);
  expect(scheduled.every((order) => order.items[0].unitPricePaise === 6800)).toBe(true);
  expect(scheduled.length).toBeGreaterThan(0);
  const input = { customerId, agentId: before.agentId, date, shift: 'morning' as const, status: 'pending' as const,
    items: [{ productId, quantity: 1, unitPricePaise: standard }] };
  const extra = await orderRepo.create(input);
  expect(extra.items[0].unitPricePaise).toBe(6800);

  await rates.setRate(customerId, productId, null);
  expect((await orderRepo.create(input)).items[0].unitPricePaise).toBe(standard);
  expect((await orderRepo.getById(extra.id))?.items[0].unitPricePaise).toBe(6800);
});

test('bulk edits retain price snapshots, update issued bills, and roll back stale changes', async () => {
  const repo = monthlyEntryRepo!;
  const customerId = 'cust-1';
  const month = prevMonthStart(today());
  await authRepo.login('user-owner');
  const order = (await repo.getOrders(customerId, month)).find((entry) => entry.status === 'delivered')!;
  const item = order.items[0];
  const original = await billRepo.issueForMonth(customerId, month);
  const change = { date: order.date, shift: order.shift, productId: item.productId, previousQuantity: item.quantity, quantity: item.quantity + 1 };
  const added = { ...change, productId: 'prod-4', previousQuantity: 0, quantity: 1 };
  const price = (await productRepo.getCurrentPrice(added.productId, added.date))!;

  await expect(repo.save(customerId, month, [added, { ...change, previousQuantity: 999 }])).rejects.toThrow('changed while');
  expect(await orderRepo.getById(order.id)).toEqual(order);

  await repo.save(customerId, month, [change, added]);
  await repo.save(customerId, month, [change, added]);
  expect((await orderRepo.getById(order.id))?.items).toEqual([
    { ...item, quantity: change.quantity },
    { productId: added.productId, unitPricePaise: price.pricePaise, quantity: 1 },
  ]);
  expect(await billRepo.getById(original.id)).toMatchObject({
    subtotalPaise: original.subtotalPaise + item.unitPricePaise + price.pricePaise,
  });
});

test('clearing a projected entry prevents regeneration and requires an owner session', async () => {
  const repo = monthlyEntryRepo!;
  const date = addDays(today(), 10);
  const month = startOfMonth(date);
  await authRepo.login('user-owner');
  const customerId = 'cust-1';
  const order = (await repo.getOrders(customerId, month)).find((entry) => entry.date === date && entry.shift === 'morning')!;
  const item = order.items[0];
  const change = { date, shift: order.shift, productId: item.productId, previousQuantity: item.quantity, quantity: 0 };
  expect(await orderRepo.getByDateRange(date, date)).toEqual([]);
  await authRepo.login('user-ramesh');
  await expect(repo.save(customerId, month, [change])).rejects.toThrow('Only the owner');
  await authRepo.login('user-owner');
  await repo.save(customerId, month, [change]);
  await demoRepo.generateOrders(date);
  expect((await orderRepo.getByCustomer(customerId, date, date)).map((entry) => entry.shift)).toEqual(['evening']);
});

test('previews a future schedule without saving orders and excludes customers on holiday', async () => {
  const date = addDays(today(), 10);
  await holidayRepo.create({ customerId: 'cust-1', startDate: date, endDate: date });

  const schedule = await orderRepo.getScheduledByDate(date);
  expect(schedule.length).toBeGreaterThan(0);
  expect(schedule.every((order) => order.date === date && order.customerId !== 'cust-1')).toBe(true);
  expect(await orderRepo.getByDateRange(date, date)).toEqual([]);
});

test('summarizes delivered items at their snapshot prices and records daily and monthly agent payouts separately', async () => {
  const date = today();
  const month = startOfMonth(date);
  const [order] = await orderRepo.getByAgent('agent-1', date);
  await orderRepo.update(order.id, { status: 'delivered', items: [{ productId: 'prod-1', quantity: 1.5, unitPricePaise: 6125 }] });
  const summary = summarizeAgentDeliveries(await orderRepo.getByDateRange(date, date)).get('agent-1');
  expect(summary).toMatchObject({ completed: 1, valuePaise: 9188 });
  expect(summary?.products.get('prod-1')).toEqual({ quantity: 1.5, valuePaise: 9188 });

  const payouts = agentPayoutRepo!;
  const daily = { agentId: 'agent-1', period: 'daily' as const, periodStart: date, amountPaise: 20000 };
  const monthly = { ...daily, period: 'monthly' as const, periodStart: month, amountPaise: 60000 };
  await authRepo.login('user-ramesh');
  await expect(payouts.save(daily)).rejects.toThrow('Only the owner');

  await authRepo.login('user-owner');
  await payouts.save(daily);
  await payouts.save(monthly);
  const updatedDaily = { ...daily, amountPaise: 25000 };
  await payouts.save(updatedDaily);
  await expect(payouts.getByMonth(month)).resolves.toEqual(expect.arrayContaining([monthly, updatedDaily]));
  expect(await payouts.getByMonth(month)).toHaveLength(2);
});

test('counts recorded bottles from completed deliveries and restricts pending adjustments to the owner', async () => {
  const bottles = bottleRepo!;
  const customerId = 'cust-1';
  const [morning, evening] = (await orderRepo.getByAgent('agent-1', today()))
    .filter((order) => order.customerId === customerId);
  expect((await bottles.getBalances())[customerId]).toBeUndefined();

  await authRepo.login('user-ramesh');
  await orderRepo.update(morning.id, { status: 'delivered', bottlesGiven: 2 });
  await expect(bottles.setPending(customerId, 1)).rejects.toThrow('Only the owner');
  expect((await bottles.getBalances())[customerId]).toEqual({ given: 2, pending: 2 });

  await authRepo.login('user-owner');
  await expect(bottles.setPending(customerId, 2.5)).rejects.toThrow('whole number');
  await expect(bottles.setPending(customerId, 3)).rejects.toThrow('bottles given');
  await bottles.setPending(customerId, 1);
  expect((await bottles.getBalances())[customerId]).toEqual({ given: 2, pending: 1 });

  await authRepo.login('user-ramesh');
  await orderRepo.update(evening.id, { status: 'delivered', bottlesGiven: 1 });
  expect((await bottles.getBalances())[customerId]).toEqual({ given: 3, pending: 2 });
  await orderRepo.update(evening.id, { status: 'pending' });
  expect((await bottles.getBalances())[customerId]).toEqual({ given: 2, pending: 1 });
});

test('deleting an agent transfers assignments and pending orders while retaining delivery history', async () => {
  const date = today();
  const [completed, pending] = await orderRepo.getByAgent('agent-1', date);
  await orderRepo.update(completed.id, { status: 'delivered' });
  await agentRepo.update('agent-1', { name: 'Updated agent', phone: '9000000101' });
  expect((await authRepo.getUsers()).find((user) => user.agentId === 'agent-1')).toMatchObject({ name: 'Updated agent', phone: '9000000101' });

  await expect(agentRepo.delete('agent-1')).rejects.toThrow('active replacement');
  expect(await customerRepo.getById(pending.customerId)).toMatchObject({ agentId: 'agent-1' });
  await agentRepo.delete('agent-1', 'agent-3');
  expect(await customerRepo.getById(pending.customerId)).toMatchObject({ agentId: 'agent-3' });
  expect(await orderRepo.getById(pending.id)).toMatchObject({ agentId: 'agent-3', status: 'pending' });
  expect(await orderRepo.getById(completed.id)).toMatchObject({ agentId: 'agent-1', status: 'delivered' });
  expect(await agentRepo.getById('agent-1')).toMatchObject({ isArchived: true, name: 'Updated agent' });
  expect((await authRepo.getUsers()).some((user) => user.agentId === 'agent-1')).toBe(false);
});

test('product names and prices save together and deleting a product keeps existing orders and bill details', async () => {
  const date = today();
  const original = (await orderRepo.getByAgent('agent-1', date)).find((order) => order.customerId === 'cust-1' && order.shift === 'morning')!;
  const previousPrice = await productRepo.getCurrentPrice('prod-1', date);
  const price = { pricePaise: 7315, effectiveFrom: date };
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('Storage unavailable'));
  await expect(productRepo.update('prod-1', { nameEn: 'Fresh Cow Milk' }, price)).rejects.toThrow('Storage unavailable');
  expect(await productRepo.getById('prod-1')).toMatchObject({ nameEn: 'Cow Milk' });
  expect(await productRepo.getCurrentPrice('prod-1', date)).toEqual(previousPrice);
  await productRepo.update('prod-1', { nameEn: 'Fresh Cow Milk' }, price);
  expect(await productRepo.getCurrentPrice('prod-1', date)).toMatchObject(price);
  expect(await orderRepo.getById(original.id)).toEqual(original);
  await orderRepo.update(original.id, { status: 'delivered' });
  const bill = await billRepo.issueForMonth(original.customerId, date);

  await productRepo.delete('prod-1');
  expect(await productRepo.getById('prod-1')).toMatchObject({ nameEn: 'Fresh Cow Milk', isAvailable: false, isArchived: true });
  expect(await billRepo.getById(bill.id)).toEqual(bill);
  const tomorrow = addDays(date, 1);
  await demoRepo.generateOrders(tomorrow);
  const orders = await orderRepo.getByDate(tomorrow);
  expect(orders.length).toBeGreaterThan(0);
  expect(orders.flatMap((order) => order.items).some((item) => item.productId === 'prod-1')).toBe(false);
});

test('the owner and agent can retrieve assigned deliveries across a month', async () => {
  const lastMonth = prevMonthStart(today());
  const history = await orderRepo.getByAgentInRange('agent-1', lastMonth, endOfMonth(lastMonth));

  expect(history.length).toBeGreaterThan(0);
  expect(history.every((order) => order.agentId === 'agent-1' && order.date.startsWith(lastMonth.slice(0, 7)))).toBe(true);
  expect(history.some((order) => order.status === 'delivered')).toBe(true);
});

test('customer history spans months while the summary counts completed orders and litre quantities for the current month', async () => {
  const date = today();
  const customerId = 'cust-1';
  const [products, history] = await Promise.all([productRepo.getAll(), orderRepo.getByCustomer(customerId)]);
  const previousOrders = history.filter((order) => order.date < startOfMonth(date));
  expect(previousOrders.some((order) => order.status === 'delivered')).toBe(true);
  expect(history.every((order) => order.customerId === customerId)).toBe(true);
  expect(summarizeCustomerMonth(previousOrders, products, date)).toMatchObject({
    deliveredCount: 0, litres: 0, deliveredTotalPaise: 0,
  });
  const before = summarizeCustomerMonth(history, products, date);
  const items = [
    { productId: 'prod-1', quantity: 0.75, unitPricePaise: 6500 },
    { productId: 'prod-4', quantity: 0.5, unitPricePaise: 35000 },
  ];
  const extra = await orderRepo.create({ customerId, agentId: 'agent-1', date, shift: 'evening', status: 'pending', items });
  expect(summarizeCustomerMonth(await orderRepo.getByCustomer(customerId), products, date)).toEqual(before);

  await orderRepo.update(extra.id, { status: 'delivered' });
  expect(summarizeCustomerMonth(await orderRepo.getByCustomer(customerId), products, date)).toEqual({
    ...before,
    deliveredCount: before.deliveredCount + 1,
    litres: before.litres + 0.75,
    deliveredTotalPaise: before.deliveredTotalPaise + 22375,
  });
});

test('an extra order stays separate, appears in pending quantities, and bills at its snapshot price once delivered', async () => {
  const date = today();
  const before = await orderRepo.getByAgent('agent-1', date);
  const original = before.find((order) => order.customerId === 'cust-1' && order.shift === 'morning')!;
  const customer = (await customerRepo.getById(original.customerId))!;
  expect(matchesCustomerSearch(customer, '  SHARMA  ')).toBe(true);
  expect(matchesCustomerSearch(customer, '98000 00001')).toBe(true);
  expect(matchesCustomerSearch(customer, '98000 00002')).toBe(false);

  const price = (await productRepo.getCurrentPrice('prod-4', date))!;
  const quantity = 0.125;
  const extra = await orderRepo.create({
    customerId: original.customerId,
    agentId: original.agentId,
    date,
    shift: original.shift,
    status: 'pending',
    items: [{ productId: price.productId, quantity, unitPricePaise: price.pricePaise }],
  });
  const baseline = summarizeDeliveries(before);
  const after = await orderRepo.getByAgent(original.agentId, date);
  const pending = summarizeDeliveries(after);
  expect(after).toEqual(expect.arrayContaining([original, extra]));
  expect(extra.id).not.toBe(original.id);
  expect(pending.counts.pending).toBe(baseline.counts.pending + 1);
  expect(pending.quantities.get(price.productId)?.pending).toBe((baseline.quantities.get(price.productId)?.pending ?? 0) + quantity);
  expect(pending.deliveredTotalPaise).toBe(baseline.deliveredTotalPaise);

  const bill = await billRepo.issueForMonth(original.customerId, date);
  await productRepo.setPrice(price.productId, price.pricePaise + 1000, date);
  await orderRepo.update(extra.id, { status: 'delivered' });
  const delivered = summarizeDeliveries(await orderRepo.getByAgent(original.agentId, date));
  const amountPaise = Math.round(price.pricePaise * quantity);
  expect(delivered.counts.delivered).toBe(baseline.counts.delivered + 1);
  expect(delivered.quantities.get(price.productId)?.delivered).toBe((baseline.quantities.get(price.productId)?.delivered ?? 0) + quantity);
  expect(delivered.deliveredTotalPaise).toBe(baseline.deliveredTotalPaise + amountPaise);
  expect(await billRepo.getById(bill.id)).toMatchObject({ subtotalPaise: bill.subtotalPaise + amountPaise });
});

test('a customer vacation is saved and suppresses scheduled orders during the selected dates', async () => {
  const date = today();
  const startDate = addDays(date, 1);
  const endDate = addDays(date, 2);
  const holiday = await holidayRepo.create({ customerId: 'cust-1', startDate, endDate, note: 'Vacation' });

  expect(await holidayRepo.getByCustomer('cust-1')).toContainEqual(holiday);
  for (const day of [startDate, endDate, addDays(endDate, 1)]) await demoRepo.generateOrders(day);
  const orders = await orderRepo.getByCustomer('cust-1', startDate, addDays(endDate, 1));
  expect(orders.length).toBeGreaterThan(0);
  expect(orders.every((order) => order.date > endDate)).toBe(true);
});

test('approving leave moves existing pending orders and preserves completed deliveries', async () => {
  const date = today();
  const assigned = await orderRepo.getByAgent('agent-1', date);
  const [delivered, ...pending] = assigned;
  expect(pending.length).toBeGreaterThan(0);
  await orderRepo.update(delivered.id, { status: 'delivered' });

  const leave = await leaveRepo.create({
    agentId: 'agent-1', startDate: date, endDate: date, status: 'pending', reason: 'Family commitment',
  });
  await leaveRepo.approve(leave.id, 'agent-3');

  const remaining = await orderRepo.getByAgent('agent-1', date);
  const substitutes = await orderRepo.getByAgentInRange('agent-3', date, date);
  expect(remaining.map((order) => order.id)).toEqual([delivered.id]);
  expect(substitutes.map((order) => order.id)).toEqual(expect.arrayContaining(pending.map((order) => order.id)));
  expect(await notificationRepo.getAll()).toEqual(
    expect.arrayContaining([expect.objectContaining({ type: 'leave_request', relatedId: leave.id })]),
  );
});

test('delivery cash credits the ledger once and undo refreshes the original bill', async () => {
  const date = today();
  const order = (await orderRepo.getByAgent('agent-1', date)).find(
    (entry) => entry.customerId === 'cust-1' && entry.shift === 'morning',
  )!;
  const baseline = await billRepo.issueForMonth(order.customerId, date);
  for (let attempt = 0; attempt < 2; attempt++) {
    await orderRepo.update(order.id, { status: 'delivered', cashCollectedPaise: 10000 });
  }

  const payments = await paymentRepo.getByCustomer(order.customerId);
  expect(payments.filter((payment) => payment.sourceOrderId === order.id)).toEqual([
    expect.objectContaining({ amountPaise: 10000, mode: 'cash' }),
  ]);
  const deliveredBill = (await billRepo.getById(baseline.id))!;
  expect(deliveredBill.paymentsDuringPeriodPaise).toBe(baseline.paymentsDuringPeriodPaise + 10000);
  expect(deliveredBill.subtotalPaise).toBeGreaterThan(baseline.subtotalPaise);
  expect(deliveredBill.issuedAt).toBe(baseline.issuedAt);

  await orderRepo.update(order.id, { status: 'pending', cashCollectedPaise: 0 });
  expect((await paymentRepo.getByCustomer(order.customerId)).some((payment) => payment.sourceOrderId === order.id)).toBe(false);
  expect(await billRepo.getById(baseline.id)).toMatchObject({
    subtotalPaise: baseline.subtotalPaise,
    totalDuePaise: baseline.totalDuePaise,
  });
});

test('a past delivery edit updates its issued bill and subsequent carry-forward', async () => {
  const date = today();
  const lastMonth = prevMonthStart(date);
  const earlier = await billRepo.issueForMonth('cust-1', lastMonth);
  const later = await billRepo.issueForMonth('cust-1', date);
  const order = (await orderRepo.getByCustomer('cust-1', lastMonth, endOfMonth(lastMonth)))
    .find((entry) => entry.status === 'delivered')!;
  const [item, ...rest] = order.items;
  await orderRepo.update(order.id, { items: [{ ...item, quantity: item.quantity + 1 }, ...rest] });

  expect(await billRepo.getById(earlier.id)).toMatchObject({
    totalDuePaise: earlier.totalDuePaise + item.unitPricePaise,
    issuedAt: earlier.issuedAt,
  });
  expect(await billRepo.getById(later.id)).toMatchObject({
    openingBalancePaise: later.openingBalancePaise + item.unitPricePaise,
    totalDuePaise: later.totalDuePaise + item.unitPricePaise,
  });
});

test('concurrent bill generation updates the same customer and month', async () => {
  const month = today();
  const issued = await Promise.all([
    billRepo.issueForMonth('cust-2', month),
    billRepo.issueForMonth('cust-2', month),
  ]);
  expect(issued[0].id).toBe(issued[1].id);
  expect(await billRepo.getByCustomer('cust-2')).toHaveLength(1);
});

test('a failed save leaves the delivery, ledger and bill unchanged and can be retried', async () => {
  const date = today();
  const order = (await orderRepo.getByAgent('agent-1', date))[0];
  const bill = await billRepo.issueForMonth(order.customerId, date);
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('Storage unavailable'));

  await expect(orderRepo.update(order.id, { status: 'delivered', cashCollectedPaise: 10000 }))
    .rejects.toThrow('Storage unavailable');
  expect(await orderRepo.getById(order.id)).toMatchObject({ status: 'pending' });
  expect(await billRepo.getById(bill.id)).toEqual(bill);
  expect((await paymentRepo.getByCustomer(order.customerId)).some((payment) => payment.sourceOrderId === order.id)).toBe(false);

  await expect(orderRepo.update(order.id, { status: 'delivered', cashCollectedPaise: 10000 }))
    .resolves.toMatchObject({ status: 'delivered' });
});

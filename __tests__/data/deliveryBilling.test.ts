import AsyncStorage from '@react-native-async-storage/async-storage';
import { billRepo, demoRepo, leaveRepo, notificationRepo, orderRepo, paymentRepo } from '../../src/data';
import { endOfMonth, prevMonthStart, today } from '../../src/domain/dates';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

beforeEach(async () => {
  await demoRepo.reset();
});

test('the owner and agent can retrieve assigned deliveries across a month', async () => {
  const lastMonth = prevMonthStart(today());
  const history = await orderRepo.getByAgentInRange('agent-1', lastMonth, endOfMonth(lastMonth));

  expect(history.length).toBeGreaterThan(0);
  expect(history.every((order) => order.agentId === 'agent-1' && order.date.startsWith(lastMonth.slice(0, 7)))).toBe(true);
  expect(history.some((order) => order.status === 'delivered')).toBe(true);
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

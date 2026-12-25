import { buildSeedData } from '../../src/data/mock/seed';
import { calculateBill } from '../../src/domain/billing';
import { supplierCycle } from '../../src/domain/suppliers';

const date = '2026-12-25';
const seed = buildSeedData(date);

test('the demo has ten customer scenarios and deliveries on all three routes', () => {
  expect(seed.customers).toHaveLength(10);
  expect(seed.agents).toHaveLength(3);
  for (const agent of seed.agents) {
    const orders = seed.orders.filter(({ agentId }) => agentId === agent.id);
    expect(orders.some((order) => order.date === date && order.status === 'pending')).toBe(true);
    expect(orders.some((order) => order.date.startsWith('2026-11') && order.status === 'delivered')).toBe(true);
    expect(orders.some((order) => order.date.startsWith('2026-12') && order.status === 'delivered')).toBe(true);
  }
  expect(seed.orders.some((order) => order.status === 'not_delivered')).toBe(true);
  expect(seed.orders.some((order) => (order.bottlesGiven ?? 0) > 0)).toBe(true);
  expect(seed.orders.some((order) => order.customerId === 'cust-5' && order.date >= '2026-12-01')).toBe(false);
});

test('November includes issued payment statuses and unissued bills that can be generated', () => {
  expect(seed.bills.map(({ status }) => status)).toEqual(['partially_paid', 'issued', 'paid', 'partially_paid']);
  for (const [customerId, status] of [['cust-2', 'paid'], ['cust-3', 'draft']]) {
    const customer = seed.customers.find(({ id }) => id === customerId)!;
    expect(seed.bills.some((bill) => bill.customerId === customerId)).toBe(false);
    const draft = calculateBill({
      customerId, periodStart: '2026-11-01', periodEnd: '2026-11-30', orders: seed.orders,
      payments: seed.payments, openingBalancePaise: customer.openingBalancePaise,
    });
    expect(draft.subtotalPaise).toBeGreaterThan(0);
    expect(draft.status).toBe(status);
  }
});

test('the three suppliers have fixed and FAT/SNF purchases with settled, due, and advance balances', () => {
  expect(seed.suppliers.map((supplier) => supplier.rates[0].kind)).toEqual(['fixed', 'fixed', 'fat_snf']);
  const cycles = seed.suppliers.map(({ id }) => supplierCycle(
    seed.supplierTransactions.filter(({ supplierId }) => supplierId === id), date,
  ));
  expect(cycles[0]).toMatchObject({ owedPaise: 0, creditPaise: 0 });
  expect(cycles[1]).toMatchObject({ owedPaise: 60000, creditPaise: 0 });
  expect(cycles[2]).toMatchObject({ owedPaise: 0, creditPaise: 67000 });
});

import { generateDailyOrders, resolvePrice, resolveAgent, isCustomerOnHoliday } from '../../src/domain/orderGeneration';
import { Customer, StandingOrderLine, AgentLeave, CustomerHoliday, ProductPrice } from '../../src/domain/types';

const price: ProductPrice = { id: 'p1', productId: 'prod-1', pricePaise: 6000, effectiveFrom: '2026-01-01' };
const prices: ProductPrice[] = [price];

const customer: Customer = {
  id: 'cust-1', name: 'Rajesh Sharma', phone: '9800000001', address: '14, Civil Lines',
  agentId: 'agent-1', status: 'active',
  openingBalancePaise: 0, openingBalanceDate: '2026-01-01', createdAt: '2026-01-01',
};

const standingOrder: StandingOrderLine = {
  id: 'so-1', customerId: 'cust-1', productId: 'prod-1',
  quantity: 2, shift: 'morning', weekdays: [], isActive: true,
};

const leave: AgentLeave = {
  id: 'leave-1', agentId: 'agent-1',
  startDate: '2026-11-28', endDate: '2026-11-30',
  reason: 'Out of town', status: 'approved', substituteAgentId: 'agent-2',
  createdAt: '2026-11-25',
};

const holiday: CustomerHoliday = {
  id: 'hol-1', customerId: 'cust-1',
  startDate: '2026-11-28', endDate: '2026-12-02',
};

describe('generateDailyOrders', () => {
  test('generates order for active customer', () => {
    const result = generateDailyOrders({
      date: '2026-11-28',
      customers: [customer],
      standingOrders: [standingOrder],
      leaves: [],
      holidays: [],
      productPrices: prices,
    });
    expect(result).toHaveLength(1);
    expect(result[0].customerId).toBe('cust-1');
    expect(result[0].agentId).toBe('agent-1');
    expect(result[0].shift).toBe('morning');
    expect(result[0].items).toHaveLength(1);
    expect(result[0].items[0].quantity).toBe(2);
    expect(result[0].items[0].unitPricePaise).toBe(6000);
  });

  test('skips stopped customers', () => {
    const stopped: Customer = { ...customer, status: 'stopped' };
    const result = generateDailyOrders({
      date: '2026-11-28', customers: [stopped],
      standingOrders: [standingOrder], leaves: [], holidays: [], productPrices: prices,
    });
    expect(result).toHaveLength(0);
  });

  test('skips customers on holiday', () => {
    const result = generateDailyOrders({
      date: '2026-11-28', customers: [customer],
      standingOrders: [standingOrder], leaves: [], holidays: [holiday], productPrices: prices,
    });
    expect(result).toHaveLength(0);
  });

  test('redirects to substitute when agent is on approved leave', () => {
    const result = generateDailyOrders({
      date: '2026-11-28', customers: [customer],
      standingOrders: [standingOrder], leaves: [leave], holidays: [], productPrices: prices,
    });
    expect(result).toHaveLength(1);
    expect(result[0].agentId).toBe('agent-2'); // substitute
  });

  test('does not redirect for pending or rejected leave', () => {
    const pendingLeave: AgentLeave = { ...leave, status: 'pending' };
    const result = generateDailyOrders({
      date: '2026-11-28', customers: [customer],
      standingOrders: [standingOrder], leaves: [pendingLeave], holidays: [], productPrices: prices,
    });
    expect(result[0].agentId).toBe('agent-1');
  });

  test('applies weekday filter correctly', () => {
    // 2026-11-28 is Saturday (6), 2026-11-30 is Monday (1)
    const monOnly: StandingOrderLine = { ...standingOrder, weekdays: [1] };
    const satResult = generateDailyOrders({
      date: '2026-11-28', customers: [customer],
      standingOrders: [monOnly], leaves: [], holidays: [], productPrices: prices,
    });
    expect(satResult).toHaveLength(0);

    const monResult = generateDailyOrders({
      date: '2026-11-30', customers: [customer],
      standingOrders: [monOnly], leaves: [], holidays: [], productPrices: prices,
    });
    expect(monResult).toHaveLength(1);
  });

  test('skips inactive standing orders', () => {
    const inactive: StandingOrderLine = { ...standingOrder, isActive: false };
    const result = generateDailyOrders({
      date: '2026-11-28', customers: [customer],
      standingOrders: [inactive], leaves: [], holidays: [], productPrices: prices,
    });
    expect(result).toHaveLength(0);
  });

  test('snapshots effective unit price', () => {
    const oldPrice: ProductPrice = { id: 'p0', productId: 'prod-1', pricePaise: 5000, effectiveFrom: '2026-01-01' };
    const newPrice: ProductPrice = { id: 'p1', productId: 'prod-1', pricePaise: 6500, effectiveFrom: '2026-11-01' };
    const result = generateDailyOrders({
      date: '2026-11-28', customers: [customer],
      standingOrders: [standingOrder], leaves: [], holidays: [],
      productPrices: [oldPrice, newPrice],
    });
    expect(result[0].items[0].unitPricePaise).toBe(6500);
  });
});

describe('resolvePrice', () => {
  test('returns 0 when no price exists', () => {
    expect(resolvePrice('prod-unknown', '2026-11-28', [])).toBe(0);
  });
  test('picks correct effective price by date', () => {
    const p1: ProductPrice = { id: 'p1', productId: 'prod-1', pricePaise: 5000, effectiveFrom: '2026-01-01' };
    const p2: ProductPrice = { id: 'p2', productId: 'prod-1', pricePaise: 6000, effectiveFrom: '2026-06-01' };
    const p3: ProductPrice = { id: 'p3', productId: 'prod-1', pricePaise: 6500, effectiveFrom: '2026-12-01' };
    expect(resolvePrice('prod-1', '2026-11-28', [p1, p2, p3])).toBe(6000);
    expect(resolvePrice('prod-1', '2026-01-15', [p1, p2, p3])).toBe(5000);
    expect(resolvePrice('prod-1', '2026-12-05', [p1, p2, p3])).toBe(6500);
  });
});

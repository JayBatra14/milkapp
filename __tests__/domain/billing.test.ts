import { calculateBill, customerBalance, applyPayments } from '../../src/domain/billing';
import { Bill, Order, Payment } from '../../src/domain/types';

const makeOrder = (overrides: Partial<Order> = {}): Order => ({
  id: 'ord-1',
  customerId: 'cust-1',
  agentId: 'agent-1',
  date: '2026-10-15',
  shift: 'morning',
  status: 'delivered',
  items: [{ productId: 'prod-1', quantity: 2, unitPricePaise: 6000 }],
  createdAt: '2026-10-15T06:00:00Z',
  updatedAt: '2026-10-15T07:00:00Z',
  ...overrides,
});

const makePayment = (overrides: Partial<Payment> = {}): Payment => ({
  id: 'pay-1',
  customerId: 'cust-1',
  amountPaise: 100 * 100,
  mode: 'cash',
  date: '2026-10-20',
  allocations: [],
  createdAt: new Date().toISOString(),
  ...overrides,
});

describe('calculateBill', () => {
  const baseParams = {
    customerId: 'cust-1',
    periodStart: '2026-10-01',
    periodEnd: '2026-10-31',
    openingBalancePaise: 0,
  };

  test('calculates subtotal from delivered orders only', () => {
    const delivered = makeOrder({ date: '2026-10-15', status: 'delivered' });
    const notDelivered = makeOrder({ id: 'ord-2', date: '2026-10-16', status: 'not_delivered' });
    const bill = calculateBill({ ...baseParams, orders: [delivered, notDelivered], payments: [] });
    // 2 * 60 = 120 (12000 paise)
    expect(bill.subtotalPaise).toBe(12000);
    expect(bill.items).toHaveLength(1);
  });

  test('carries forward opening balance', () => {
    const order = makeOrder();
    const bill = calculateBill({ ...baseParams, orders: [order], payments: [], openingBalancePaise: 5000 });
    // subtotal 12000 + opening 5000 - payments 0 = 17000
    expect(bill.totalDuePaise).toBe(17000);
    expect(bill.openingBalancePaise).toBe(5000);
  });

  test('subtracts payments during period', () => {
    const order = makeOrder();
    const payment = makePayment({ amountPaise: 5000, date: '2026-10-20' });
    const bill = calculateBill({ ...baseParams, orders: [order], payments: [payment] });
    expect(bill.paymentsDuringPeriodPaise).toBe(5000);
    expect(bill.totalDuePaise).toBe(12000 - 5000);
  });

  test('marks status as paid when totalDue <= 0', () => {
    const order = makeOrder();
    const payment = makePayment({ amountPaise: 20000 });
    const bill = calculateBill({ ...baseParams, orders: [order], payments: [payment] });
    expect(bill.status).toBe('paid');
    expect(bill.totalDuePaise).toBeLessThanOrEqual(0);
  });

  test('marks status as partially_paid when partial payment made', () => {
    const order = makeOrder();
    const payment = makePayment({ amountPaise: 5000 });
    const bill = calculateBill({ ...baseParams, orders: [order], payments: [payment] });
    expect(bill.status).toBe('partially_paid');
  });

  test('marks status as draft when no payments made', () => {
    const order = makeOrder();
    const bill = calculateBill({ ...baseParams, orders: [order], payments: [] });
    expect(bill.status).toBe('draft');
  });

  test('sorts items chronologically and by shift', () => {
    const eve = makeOrder({ id: 'ord-2', date: '2026-10-14', shift: 'evening' });
    const morn = makeOrder({ id: 'ord-3', date: '2026-10-14', shift: 'morning' });
    const later = makeOrder({ id: 'ord-4', date: '2026-10-15', shift: 'morning' });
    const bill = calculateBill({ ...baseParams, orders: [later, eve, morn], payments: [] });
    expect(bill.items[0].date).toBe('2026-10-14');
    expect(bill.items[0].shift).toBe('morning');
    expect(bill.items[1].shift).toBe('evening');
    expect(bill.items[2].date).toBe('2026-10-15');
  });

  test('ignores orders outside billing period', () => {
    const inPeriod = makeOrder({ date: '2026-10-15' });
    const beforePeriod = makeOrder({ id: 'ord-2', date: '2026-09-30' });
    const afterPeriod = makeOrder({ id: 'ord-3', date: '2026-11-01' });
    const bill = calculateBill({ ...baseParams, orders: [inPeriod, beforePeriod, afterPeriod], payments: [] });
    expect(bill.items).toHaveLength(1);
  });
});

describe('customerBalance', () => {
  test('returns opening balance when no bills or payments exist', () => {
    expect(customerBalance({ openingBalancePaise: 5000, bills: [], payments: [] })).toBe(5000);
  });

  test('subtracts payments when no bills exist', () => {
    const pay = makePayment({ amountPaise: 2000 });
    expect(customerBalance({ openingBalancePaise: 5000, bills: [], payments: [pay] })).toBe(3000);
  });

  test('returns latest bill totalDue minus payments made after bill period', () => {
    const bill: Bill = {
      id: 'bill-1', customerId: 'cust-1',
      periodStart: '2026-10-01', periodEnd: '2026-10-31',
      items: [], subtotalPaise: 12000, openingBalancePaise: 0,
      paymentsDuringPeriodPaise: 0, totalDuePaise: 12000,
      status: 'issued', createdAt: '', updatedAt: '',
    };
    const postPay = makePayment({ date: '2026-11-05', amountPaise: 3000 });
    const bal = customerBalance({ openingBalancePaise: 0, bills: [bill], payments: [postPay] });
    expect(bal).toBe(9000); // 12000 - 3000
  });
});

describe('applyPayments', () => {
  test('FIFO allocates payments across bills oldest to newest', () => {
    const bill1: Bill = {
      id: 'bill-1', customerId: 'cust-1',
      periodStart: '2026-09-01', periodEnd: '2026-09-30',
      items: [], subtotalPaise: 10000, openingBalancePaise: 0,
      paymentsDuringPeriodPaise: 0, totalDuePaise: 10000,
      status: 'issued', createdAt: '', updatedAt: '',
    };
    const bill2: Bill = {
      id: 'bill-2', customerId: 'cust-1',
      periodStart: '2026-10-01', periodEnd: '2026-10-31',
      items: [], subtotalPaise: 15000, openingBalancePaise: 0,
      paymentsDuringPeriodPaise: 0, totalDuePaise: 15000,
      status: 'issued', createdAt: '', updatedAt: '',
    };
    const pay = makePayment({ amountPaise: 12000, date: '2026-10-10' });
    const result = applyPayments({ payments: [pay], bills: [bill2, bill1] });
    expect(result.get('bill-1')).toBe(10000); // bill-1 fully paid
    expect(result.get('bill-2')).toBe(2000);  // 2000 applied to bill-2
  });

  test('uses explicit allocations when present', () => {
    const bill1: Bill = { id: 'bill-1', customerId: 'cust-1', periodStart: '2026-09-01', periodEnd: '2026-09-30', items: [], subtotalPaise: 10000, openingBalancePaise: 0, paymentsDuringPeriodPaise: 0, totalDuePaise: 10000, status: 'issued', createdAt: '', updatedAt: '' };
    const bill2: Bill = { id: 'bill-2', customerId: 'cust-1', periodStart: '2026-10-01', periodEnd: '2026-10-31', items: [], subtotalPaise: 15000, openingBalancePaise: 0, paymentsDuringPeriodPaise: 0, totalDuePaise: 15000, status: 'issued', createdAt: '', updatedAt: '' };
    const pay = makePayment({
      amountPaise: 7000,
      allocations: [
        { billId: 'bill-1', amountPaise: 3000 },
        { billId: 'bill-2', amountPaise: 4000 },
      ],
    });
    const result = applyPayments({ payments: [pay], bills: [bill1, bill2] });
    expect(result.get('bill-1')).toBe(3000);
    expect(result.get('bill-2')).toBe(4000);
  });
});

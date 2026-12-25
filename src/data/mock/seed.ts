import {
  Agent, AgentPayout, Bill, Customer, CustomerHoliday, AgentLeave, CustomerRate, DateString,
  Order, Payment, Product, ProductPrice,
  ShopSettings, StandingOrderLine, User, AppNotification,
} from '../../domain/types';
import { today, addDays, startOfMonth, prevMonthStart } from '../../domain/dates';
import { toPaise } from '../../domain/money';
import { generateDailyOrders } from '../../domain/orderGeneration';

import { calculateBill } from '../../domain/billing';
import { deliverySkipKey } from '../../domain/deliveryPlanning';
import { supplierPurchaseAmounts, type Supplier, type SupplierTransaction } from '../../domain/suppliers';
import type { AgentBottleHandoff } from '../../domain/bottles';

function timestamp(date: DateString, time = '12:00:00') {
  return new Date(`${date}T${time}+05:30`).toISOString();
}

export function buildSeedData(T = today()) {
  const yesterday = addDays(T, -1);
  const tomorrow = addDays(T, 1);
  const prevMonStart = prevMonthStart(T);
  const thisMonStart = startOfMonth(T);
  const prevMonEnd = addDays(thisMonStart, -1);

  const settings: ShopSettings = {
    shopName: 'Shree Dairy',
    upiId: 'shreedairy@upi',
    address: 'Shop No. 12, Civil Lines Market, Agra - 282002',
    phone: '9876543210',
    language: 'en',
    agentsCanChangeQty: true,
    deliveryCutoffTime: '12:00',
  };

  const users: User[] = [
    { id: 'user-owner', name: 'Ram Prasad (Owner)', role: 'owner', phone: '9876543210' },
    { id: 'user-ramesh', name: 'Ramesh Kumar', role: 'agent', phone: '9123456781', agentId: 'agent-1' },
    { id: 'user-suresh', name: 'Suresh Singh', role: 'agent', phone: '9123456782', agentId: 'agent-2' },
    { id: 'user-mahesh', name: 'Mahesh Yadav', role: 'agent', phone: '9123456783', agentId: 'agent-3' },
  ];

  const agents: Agent[] = [
    { id: 'agent-1', name: 'Ramesh Kumar', phone: '9123456781', area: 'Civil Lines, Agra', isActive: true, createdAt: addDays(T, -180) },
    { id: 'agent-2', name: 'Suresh Singh', phone: '9123456782', area: 'Tajganj, Agra', isActive: true, createdAt: addDays(T, -180) },
    { id: 'agent-3', name: 'Mahesh Yadav', phone: '9123456783', area: 'Sikandra, Agra', isActive: true, createdAt: addDays(T, -180) },
  ];

  const products: Product[] = [
    { id: 'prod-1', nameHi: 'गाय का दूध', nameEn: 'Cow Milk', unit: 'litre', isAvailable: true },
    { id: 'prod-2', nameHi: 'भैंस का दूध', nameEn: 'Buffalo Milk', unit: 'litre', isAvailable: true },
    { id: 'prod-3', nameHi: 'दही', nameEn: 'Curd', unit: 'kg', isAvailable: true },
    { id: 'prod-4', nameHi: 'पनीर', nameEn: 'Paneer', unit: 'kg', isAvailable: true },
  ];

  const productPrices: ProductPrice[] = [
    { id: 'price-1', productId: 'prod-1', pricePaise: toPaise(60), effectiveFrom: addDays(T, -200) },
    { id: 'price-2', productId: 'prod-2', pricePaise: toPaise(70), effectiveFrom: addDays(T, -200) },
    { id: 'price-3', productId: 'prod-3', pricePaise: toPaise(80), effectiveFrom: addDays(T, -200) },
    { id: 'price-4', productId: 'prod-4', pricePaise: toPaise(350), effectiveFrom: addDays(T, -200) },
    // Price revision for cow milk effective from start of this month
    { id: 'price-1b', productId: 'prod-1', pricePaise: toPaise(65), effectiveFrom: thisMonStart },
  ];

  const customers: Customer[] = [
    // Agent 1: Ramesh (Civil Lines)
    { id: 'cust-1', name: 'Rajesh Sharma', phone: '9800000001', address: '14, Civil Lines', landmark: 'Near SBI Bank', agentId: 'agent-1', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-2', name: 'Meena Gupta', phone: '9800000002', address: '7, Collector Ganj', landmark: 'Behind Post Office', agentId: 'agent-1', status: 'active', openingBalancePaise: toPaise(500), openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-3', name: 'Sunil Verma', phone: '9800000003', address: '23, Rampur Garden', landmark: 'Near Water Tank', agentId: 'agent-1', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-4', name: 'Kavita Agarwal', phone: '9800000004', address: '5, Connaught Place Colony', landmark: 'Red Gate', agentId: 'agent-1', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-5', name: 'Deepak Jain', phone: '9800000005', address: '10, Civil Lines Extension', landmark: 'Corner House', agentId: 'agent-1', status: 'stopped', openingBalancePaise: toPaise(1200), openingBalanceDate: addDays(T, -60), createdAt: addDays(T, -200) },

    // Agent 2: Suresh (Tajganj)
    { id: 'cust-6', name: 'Priya Mishra', phone: '9800000006', address: '8, Taj Nagari Phase 1', landmark: 'Near Taj View Hotel', deliveryLocation: { latitude: 27.1694, longitude: 78.0421 }, agentId: 'agent-2', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-7', name: 'Amit Srivastava', phone: '9800000007', address: '15, Shastripuram', landmark: 'Blue Building', agentId: 'agent-2', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-8', name: 'Sunita Yadav', phone: '9800000008', address: '3, Fatehabad Road', landmark: 'Opposite Hospital', agentId: 'agent-3', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-9', name: 'Rakesh Pandey', phone: '9800000009', address: '21, Tajganj', landmark: 'Near Mosque', agentId: 'agent-3', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-10', name: 'Anjali Tiwari', phone: '9800000010', address: '6, South Gate Colony', landmark: 'Green Park', agentId: 'agent-3', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },

  ];

  const standingOrders: StandingOrderLine[] = [
    // cust-1: 2L cow milk morning daily + 1L evening daily
    { id: 'so-1', customerId: 'cust-1', productId: 'prod-1', quantity: 2, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-2', customerId: 'cust-1', productId: 'prod-1', quantity: 1, shift: 'evening', weekdays: [], isActive: true },
    // cust-2: 1.5L buffalo milk morning daily + 500g curd morning Mon-Fri
    { id: 'so-3', customerId: 'cust-2', productId: 'prod-2', quantity: 1.5, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-4', customerId: 'cust-2', productId: 'prod-3', quantity: 0.5, shift: 'morning', weekdays: [1, 2, 3, 4, 5], isActive: true },
    // cust-3: 1L cow + 1L buffalo morning
    { id: 'so-5', customerId: 'cust-3', productId: 'prod-1', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-6', customerId: 'cust-3', productId: 'prod-2', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    // cust-4: 2L buffalo evening
    { id: 'so-7', customerId: 'cust-4', productId: 'prod-2', quantity: 2, shift: 'evening', weekdays: [], isActive: true },
    { id: 'so-16', customerId: 'cust-5', productId: 'prod-1', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    // cust-6: 1L cow morning daily + 1kg curd on weekends
    { id: 'so-8', customerId: 'cust-6', productId: 'prod-1', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-9', customerId: 'cust-6', productId: 'prod-3', quantity: 1, shift: 'morning', weekdays: [0, 6], isActive: true },
    // cust-7: 2L buffalo morning + 1L evening
    { id: 'so-10', customerId: 'cust-7', productId: 'prod-2', quantity: 2, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-11', customerId: 'cust-7', productId: 'prod-2', quantity: 1, shift: 'evening', weekdays: [], isActive: true },
    // cust-8: 1.5L cow morning
    { id: 'so-12', customerId: 'cust-8', productId: 'prod-1', quantity: 1.5, shift: 'morning', weekdays: [], isActive: true },
    // cust-9: 1L cow daily + 500g paneer morning Mon-Sat
    { id: 'so-13', customerId: 'cust-9', productId: 'prod-1', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-14', customerId: 'cust-9', productId: 'prod-4', quantity: 0.5, shift: 'morning', weekdays: [1, 2, 3, 4, 5, 6], isActive: true },
    // cust-10: 1L buffalo morning
    { id: 'so-15', customerId: 'cust-10', productId: 'prod-2', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
  ];

  const holidays: CustomerHoliday[] = [
    { id: 'hol-1', customerId: 'cust-3', startDate: T, endDate: addDays(T, 3), note: 'Family trip to Mathura' },
    { id: 'hol-2', customerId: 'cust-8', startDate: addDays(T, -1), endDate: addDays(T, 2), note: 'Attending wedding' },
  ];

  // 1 approved tomorrow with substitute Mahesh (agent-3)
  // 1 pending request
  const leaves: AgentLeave[] = [
    {
      id: 'leave-1',
      agentId: 'agent-2', // Suresh
      startDate: tomorrow,
      endDate: addDays(tomorrow, 1),
      reason: 'Family ceremony',
      status: 'approved',
      substituteAgentId: 'agent-3', // Mahesh
      createdAt: addDays(T, -4),
    },
    {
      id: 'leave-2',
      agentId: 'agent-1', // Ramesh
      startDate: addDays(T, 7),
      endDate: addDays(T, 9),
      reason: 'Medical checkup',
      status: 'pending',
      createdAt: addDays(T, -1),
    },
  ];

  const customerRates: CustomerRate[] = [
    { customerId: 'cust-6', productId: 'prod-1', effectiveFrom: thisMonStart, pricePaise: toPaise(62) },
  ];
  const previousCustomers = customers.map((customer) =>
    customer.id === 'cust-5' ? { ...customer, status: 'active' as const } : customer);
  const previousDates = [3, 11, 23].map((offset) => addDays(prevMonStart, offset));
  const currentDates = [1, 8, 15].map((offset) => addDays(thisMonStart, offset)).filter((date) => date < T);
  const seededBottles: Record<string, number> = { 'cust-2': 2, 'cust-6': 3, 'cust-9': 1 };
  const orders: Order[] = [];
  for (const date of [...previousDates, ...currentDates, T]) {
    const inputs = generateDailyOrders({
      date, customers: date < thisMonStart ? previousCustomers : customers,
      standingOrders, leaves, holidays, productPrices, customerRates,
    });
    for (const input of inputs) {
      const cancelled = date === previousDates[1] && input.customerId === 'cust-1' && input.shift === 'morning';
      const delivered = !cancelled && (date < T || (input.customerId === 'cust-6' && input.shift === 'morning'));
      const orderTime = input.shift === 'morning' ? '07:30:00' : '18:30:00';
      orders.push({
        ...input,
        id: `ord-${orders.length + 1}`,
        generated: true,
        status: cancelled ? 'not_delivered' : delivered ? 'delivered' : 'pending',
        notDeliveredReason: cancelled ? 'customer_not_home' : undefined,
        bottlesGiven: delivered && date === previousDates[0] && input.shift === 'morning' ?
          seededBottles[input.customerId] : undefined,
        deliveredAt: delivered ? timestamp(date, orderTime) : undefined,
        createdAt: timestamp(date, '05:00:00'),
        updatedAt: timestamp(date, delivered || cancelled ? orderTime : '05:00:00'),
      });
    }
  }

  const paymentDate = addDays(prevMonEnd, -1);
  const payments: Payment[] = [];
  function recordCustomerEntry(customerId: string, kind: NonNullable<Payment['kind']>, amountPaise: number, date: DateString, mode: Payment['mode'], note: string) {
    payments.push({ id: `pay-${payments.length + 1}`, customerId, kind, amountPaise, date, mode, note, allocations: [], createdAt: timestamp(date) });
  }
  function previousBill(customer: Customer) {
    return calculateBill({
      customerId: customer.id, periodStart: prevMonStart, periodEnd: prevMonEnd,
      orders, payments, openingBalancePaise: customer.openingBalancePaise,
    });
  }
  for (const customer of customers) {
    const amount = previousBill(customer).totalDuePaise;
    if (customer.id === 'cust-2' || customer.id === 'cust-6') {
      recordCustomerEntry(customer.id, 'payment', amount, paymentDate, 'upi', 'Previous month paid in full');
    } else if (customer.id === 'cust-1' || customer.id === 'cust-8') {
      recordCustomerEntry(customer.id, 'payment', Math.floor(amount / 2), paymentDate, 'cash', 'Previous month part payment');
    }
  }
  recordCustomerEntry('cust-7', 'advance', toPaise(2000), thisMonStart, 'bank', 'Advance for upcoming deliveries');
  recordCustomerEntry('cust-9', 'previous_due', toPaise(120), thisMonStart, 'cash', 'Balance brought forward from paper ledger');
  recordCustomerEntry('cust-9', 'payment', toPaise(50), T, 'cash', 'Part payment against previous dues');

  const bills: Bill[] = customers.filter(({ id }) => ['cust-1', 'cust-4', 'cust-6', 'cust-8'].includes(id)).map((customer) => {
    const bill = previousBill(customer);
    const issuedAt = timestamp(prevMonEnd, '19:00:00');
    return {
      ...bill, id: `bill-${customer.id}`, status: bill.status === 'draft' ? 'issued' : bill.status,
      issuedAt, createdAt: issuedAt, updatedAt: issuedAt,
    };
  });

  const suppliers: Supplier[] = [
    { id: 'supplier-1', code: 'DAIRY-01', name: 'Gokul Dairy', phone: '9800000101', address: 'Civil Lines, Agra',
      rates: [{ productId: 'prod-1', kind: 'fixed', unitPaise: toPaise(40) }] },
    { id: 'supplier-2', code: 'DAIRY-02', name: 'Yamuna Dairy', phone: '9800000102', address: 'Tajganj, Agra',
      rates: [{ productId: 'prod-2', kind: 'fixed', unitPaise: toPaise(50) }] },
    { id: 'supplier-3', code: 'DAIRY-03', name: 'Braj Milk Farm', phone: '9800000103', address: 'Sikandra, Agra',
      rates: [{ productId: 'prod-2', kind: 'fat_snf', fatPaise: toPaise(6), snfPaise: toPaise(2) }] },
  ];
  const supplierTransactions: SupplierTransaction[] = [];
  function purchase(supplier: Supplier, date: DateString, quantity: number, fat?: number, snf?: number) {
    const rate = supplier.rates[0];
    const amounts = supplierPurchaseAmounts(rate, quantity, fat, snf);
    supplierTransactions.push({
      id: `supplier-tx-${supplierTransactions.length + 1}`, supplierId: supplier.id, kind: 'purchase',
      date, productId: rate.productId, quantity, fat, snf, rate: { ...rate }, ...amounts,
    });
    return amounts.amountPaise;
  }
  function paySupplier(supplier: Supplier, kind: 'payment' | 'advance', date: DateString, amountPaise: number) {
    supplierTransactions.push({ id: `supplier-tx-${supplierTransactions.length + 1}`, supplierId: supplier.id, kind, date, amountPaise, mode: 'upi' });
  }

  const [gokul, yamuna, braj] = suppliers;
  paySupplier(gokul, 'payment', paymentDate, purchase(gokul, previousDates[0], 10));
  paySupplier(gokul, 'payment', T, purchase(gokul, T, 12));
  purchase(yamuna, previousDates[1], 10);
  paySupplier(yamuna, 'payment', T, toPaise(300));
  purchase(yamuna, T, 8);
  paySupplier(braj, 'advance', previousDates[0], toPaise(1500));
  purchase(braj, previousDates[1], 10, 5.5, 8.5);
  purchase(braj, T, 10, 5.5);

  const agentBottleHandoffs: AgentBottleHandoff[] = [
    { agentId: 'agent-1', date: previousDates[0], given: 8, returned: 5 },
    { agentId: 'agent-2', date: previousDates[0], given: 6, returned: 6 },
    { agentId: 'agent-3', date: previousDates[0], given: 5, returned: 4 },
    { agentId: 'agent-1', date: T, given: 10, returned: 7 },
    { agentId: 'agent-2', date: T, given: 8, returned: 8 },
    { agentId: 'agent-3', date: T, given: 5, returned: 6 },
  ];
  const agentPayouts: AgentPayout[] = [
    { id: 'payout-1', agentId: 'agent-3', period: 'daily', periodStart: previousDates[0], paidOn: previousDates[0], amountPaise: toPaise(150), mode: 'cash' },
    { id: 'payout-2', agentId: 'agent-3', period: 'monthly', periodStart: prevMonStart, paidOn: prevMonEnd, amountPaise: toPaise(3000), mode: 'bank' },
  ];
  const skipped = { customerId: 'cust-10', date: T };
  const cancelled = orders.find((order) => order.status === 'not_delivered');
  const notifications: AppNotification[] = [
    { id: 'notif-1', type: 'delivery_not_delivered', title: 'Delivery not completed',
      body: `Rajesh Sharma was not home on ${previousDates[1]}.`, relatedId: cancelled?.id, isRead: false, createdAt: timestamp(previousDates[1]) },
    { id: 'notif-2', type: 'leave_request', title: 'New leave request',
      body: 'Ramesh Kumar requested leave.', relatedId: 'leave-2', isRead: false, createdAt: timestamp(yesterday) },
  ];

  return {
    settings, users, agents, products, productPrices, customers, standingOrders, holidays, leaves,
    orders, payments, bills, notifications, suppliers, supplierTransactions, customerRates, agentPayouts,
    agentBottleHandoffs,
    returnedBottles: { 'cust-2': 1, 'cust-6': 3 },
    routeSequences: { 'agent-1': ['cust-2', 'cust-1', 'cust-4'] },
    deliverySkips: { [deliverySkipKey(skipped.customerId, skipped.date)]: skipped },
  };
}

export type SeedData = ReturnType<typeof buildSeedData>;

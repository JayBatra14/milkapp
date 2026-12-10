/**
 * Seed data for Dairy Ledger mock implementation.
 * Generated dynamically relative to today's real date.
 */
import {
  Agent, Bill, BillItem, Customer, CustomerHoliday, AgentLeave,
  Order, Payment, Product, ProductPrice,
  ShopSettings, StandingOrderLine, User, AppNotification,
} from '../../domain/types';
import {
  today, addDays, startOfMonth, endOfMonth, eachDayOfPeriod,
  getDayOfWeek, prevMonthStart,
} from '../../domain/dates';
import { multiplyPaise, toPaise } from '../../domain/money';
import { generateDailyOrders } from '../../domain/orderGeneration';

export function buildSeedData() {
  const T = today(); // Current date in IST YYYY-MM-DD
  const yesterday = addDays(T, -1);
  const tomorrow = addDays(T, 1);
  const prevMonStart = prevMonthStart(T);
  const thisMonStart = startOfMonth(T);
  const prevMonEnd = addDays(thisMonStart, -1);

  // ─── Shop Settings ─────────────────────────────────────────────────────
  const settings: ShopSettings = {
    shopName: 'Shree Dairy',
    upiId: 'shreedairy@upi',
    address: 'Shop No. 12, Civil Lines Market, Agra - 282002',
    phone: '9876543210',
    language: 'en',
    agentsCanChangeQty: true,
    deliveryCutoffTime: '12:00',
  };

  // ─── Users ─────────────────────────────────────────────────────────────
  const users: User[] = [
    { id: 'user-owner', name: 'Ram Prasad (Owner)', role: 'owner', phone: '9876543210' },
    { id: 'user-ramesh', name: 'Ramesh Kumar', role: 'agent', phone: '9123456781', agentId: 'agent-1' },
    { id: 'user-suresh', name: 'Suresh Singh', role: 'agent', phone: '9123456782', agentId: 'agent-2' },
    { id: 'user-mahesh', name: 'Mahesh Yadav', role: 'agent', phone: '9123456783', agentId: 'agent-3' },
  ];

  // ─── Agents ────────────────────────────────────────────────────────────
  const agents: Agent[] = [
    { id: 'agent-1', name: 'Ramesh Kumar', phone: '9123456781', area: 'Civil Lines, Agra', isActive: true, createdAt: addDays(T, -180) },
    { id: 'agent-2', name: 'Suresh Singh', phone: '9123456782', area: 'Tajganj, Agra', isActive: true, createdAt: addDays(T, -180) },
    { id: 'agent-3', name: 'Mahesh Yadav', phone: '9123456783', area: 'Sikandra, Agra', isActive: true, createdAt: addDays(T, -180) },
  ];

  // ─── Products (10 products with Hindi names) ───────────────────────────
  const products: Product[] = [
    { id: 'prod-1', nameHi: 'गाय का दूध', nameEn: 'Cow Milk', unit: 'litre', isAvailable: true },
    { id: 'prod-2', nameHi: 'भैंस का दूध', nameEn: 'Buffalo Milk', unit: 'litre', isAvailable: true },
    { id: 'prod-3', nameHi: 'दही', nameEn: 'Curd', unit: 'kg', isAvailable: true },
    { id: 'prod-4', nameHi: 'पनीर', nameEn: 'Paneer', unit: 'kg', isAvailable: true },
    { id: 'prod-5', nameHi: 'घी', nameEn: 'Ghee', unit: 'kg', isAvailable: true },
    { id: 'prod-6', nameHi: 'छाछ', nameEn: 'Buttermilk', unit: 'litre', isAvailable: true },
    { id: 'prod-7', nameHi: 'मक्खन', nameEn: 'Butter', unit: 'kg', isAvailable: true },
    { id: 'prod-8', nameHi: 'श्रीखंड', nameEn: 'Shrikhand', unit: 'kg', isAvailable: true },
    { id: 'prod-9', nameHi: 'लस्सी', nameEn: 'Lassi', unit: 'litre', isAvailable: true },
    { id: 'prod-10', nameHi: 'मिठाई बेस', nameEn: 'Mithai Base', unit: 'kg', isAvailable: true },
  ];

  // ─── Product Prices ────────────────────────────────────────────────────
  const productPrices: ProductPrice[] = [
    { id: 'price-1', productId: 'prod-1', pricePaise: toPaise(60), effectiveFrom: addDays(T, -200) },
    { id: 'price-2', productId: 'prod-2', pricePaise: toPaise(70), effectiveFrom: addDays(T, -200) },
    { id: 'price-3', productId: 'prod-3', pricePaise: toPaise(80), effectiveFrom: addDays(T, -200) },
    { id: 'price-4', productId: 'prod-4', pricePaise: toPaise(350), effectiveFrom: addDays(T, -200) },
    { id: 'price-5', productId: 'prod-5', pricePaise: toPaise(600), effectiveFrom: addDays(T, -200) },
    { id: 'price-6', productId: 'prod-6', pricePaise: toPaise(30), effectiveFrom: addDays(T, -200) },
    { id: 'price-7', productId: 'prod-7', pricePaise: toPaise(500), effectiveFrom: addDays(T, -200) },
    { id: 'price-8', productId: 'prod-8', pricePaise: toPaise(200), effectiveFrom: addDays(T, -200) },
    { id: 'price-9', productId: 'prod-9', pricePaise: toPaise(40), effectiveFrom: addDays(T, -200) },
    { id: 'price-10', productId: 'prod-10', pricePaise: toPaise(300), effectiveFrom: addDays(T, -200) },
    // Price revision for cow milk effective from start of this month
    { id: 'price-1b', productId: 'prod-1', pricePaise: toPaise(65), effectiveFrom: thisMonStart },
  ];

  // ─── Customers (15 customers, 1 stopped, 1 with opening balance) ───────
  const customers: Customer[] = [
    // Agent 1: Ramesh (Civil Lines)
    { id: 'cust-1', name: 'Rajesh Sharma', phone: '9800000001', address: '14, Civil Lines', landmark: 'Near SBI Bank', agentId: 'agent-1', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-2', name: 'Meena Gupta', phone: '9800000002', address: '7, Collector Ganj', landmark: 'Behind Post Office', agentId: 'agent-1', status: 'active', openingBalancePaise: toPaise(500), openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-3', name: 'Sunil Verma', phone: '9800000003', address: '23, Rampur Garden', landmark: 'Near Water Tank', agentId: 'agent-1', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-4', name: 'Kavita Agarwal', phone: '9800000004', address: '5, Connaught Place Colony', landmark: 'Red Gate', agentId: 'agent-1', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-5', name: 'Deepak Jain', phone: '9800000005', address: '10, Civil Lines Extension', landmark: 'Corner House', agentId: 'agent-1', status: 'stopped', openingBalancePaise: toPaise(1200), openingBalanceDate: addDays(T, -60), createdAt: addDays(T, -200) },

    // Agent 2: Suresh (Tajganj)
    { id: 'cust-6', name: 'Priya Mishra', phone: '9800000006', address: '8, Taj Nagari Phase 1', landmark: 'Near Taj View Hotel', agentId: 'agent-2', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-7', name: 'Amit Srivastava', phone: '9800000007', address: '15, Shastripuram', landmark: 'Blue Building', agentId: 'agent-2', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-8', name: 'Sunita Yadav', phone: '9800000008', address: '3, Fatehabad Road', landmark: 'Opposite Hospital', agentId: 'agent-2', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-9', name: 'Rakesh Pandey', phone: '9800000009', address: '21, Tajganj', landmark: 'Near Mosque', agentId: 'agent-2', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-10', name: 'Anjali Tiwari', phone: '9800000010', address: '6, South Gate Colony', landmark: 'Green Park', agentId: 'agent-2', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },

    // Agent 3: Mahesh (Sikandra)
    { id: 'cust-11', name: 'Vikas Dubey', phone: '9800000011', address: '12, Sikandra Road', landmark: 'Ashoka Hospital Road', agentId: 'agent-3', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-12', name: 'Rekha Singh', phone: '9800000012', address: '4, Noori Gate', landmark: 'Behind Temple', agentId: 'agent-3', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-13', name: 'Manoj Tripathi', phone: '9800000013', address: '9, Delhi Gate Colony', landmark: 'Near School', agentId: 'agent-3', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-14', name: 'Pooja Chauhan', phone: '9800000014', address: '17, Sikandra Extn', landmark: 'Behind Petrol Pump', agentId: 'agent-3', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
    { id: 'cust-15', name: 'Ravi Kushwaha', phone: '9800000015', address: '2, Bodla Road', landmark: 'Near Canal', agentId: 'agent-3', status: 'active', openingBalancePaise: 0, openingBalanceDate: addDays(T, -180), createdAt: addDays(T, -180) },
  ];

  // ─── Standing Orders ───────────────────────────────────────────────────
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
    // cust-4: 2L buffalo morning
    { id: 'so-7', customerId: 'cust-4', productId: 'prod-2', quantity: 2, shift: 'morning', weekdays: [], isActive: true },
    // cust-6: 1L cow morning daily + 1kg curd on weekends
    { id: 'so-8', customerId: 'cust-6', productId: 'prod-1', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-9', customerId: 'cust-6', productId: 'prod-3', quantity: 1, shift: 'morning', weekdays: [0, 6], isActive: true },
    // cust-7: 2L buffalo morning + 1L evening
    { id: 'so-10', customerId: 'cust-7', productId: 'prod-2', quantity: 2, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-11', customerId: 'cust-7', productId: 'prod-2', quantity: 1, shift: 'evening', weekdays: [], isActive: true },
    // cust-8: 1.5L cow morning
    { id: 'so-12', customerId: 'cust-8', productId: 'prod-1', quantity: 1.5, shift: 'morning', weekdays: [], isActive: true },
    // cust-9: 1L cow + 500g paneer morning Mon-Sat
    { id: 'so-13', customerId: 'cust-9', productId: 'prod-1', quantity: 1, shift: 'morning', weekdays: [1, 2, 3, 4, 5, 6], isActive: true },
    { id: 'so-14', customerId: 'cust-9', productId: 'prod-4', quantity: 0.5, shift: 'morning', weekdays: [1, 2, 3, 4, 5, 6], isActive: true },
    // cust-10: 1L buffalo morning
    { id: 'so-15', customerId: 'cust-10', productId: 'prod-2', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    // cust-11: 2L cow morning + 1L evening
    { id: 'so-16', customerId: 'cust-11', productId: 'prod-1', quantity: 2, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-17', customerId: 'cust-11', productId: 'prod-1', quantity: 1, shift: 'evening', weekdays: [], isActive: true },
    // cust-12: 1L cow morning
    { id: 'so-18', customerId: 'cust-12', productId: 'prod-1', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    // cust-13: 1L buffalo daily + 1kg ghee on Saturdays
    { id: 'so-19', customerId: 'cust-13', productId: 'prod-2', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-20', customerId: 'cust-13', productId: 'prod-5', quantity: 1, shift: 'morning', weekdays: [6], isActive: true },
    // cust-14: 1L cow morning
    { id: 'so-21', customerId: 'cust-14', productId: 'prod-1', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
    // cust-15: 2L buffalo morning + 1L buttermilk morning
    { id: 'so-22', customerId: 'cust-15', productId: 'prod-2', quantity: 2, shift: 'morning', weekdays: [], isActive: true },
    { id: 'so-23', customerId: 'cust-15', productId: 'prod-6', quantity: 1, shift: 'morning', weekdays: [], isActive: true },
  ];

  // ─── Customer Holidays (2 customers on holiday this week) ──────────────
  const holidays: CustomerHoliday[] = [
    { id: 'hol-1', customerId: 'cust-3', startDate: T, endDate: addDays(T, 3), note: 'Family trip to Mathura' },
    { id: 'hol-2', customerId: 'cust-8', startDate: addDays(T, -1), endDate: addDays(T, 2), note: 'Attending wedding' },
  ];

  // ─── Agent Leaves ──────────────────────────────────────────────────────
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

  // ─── Past Orders ───────────────────────────────────────────────────────
  // Delivered for whole previous month and current month up to yesterday
  const pastDays = eachDayOfPeriod(prevMonStart, yesterday);
  const activeCustomers = customers.filter((c) => c.status === 'active');

  const notDeliveredDates = new Set([addDays(T, -5), addDays(T, -12), addDays(T, -22)]);

  let ordCount = 1;
  const orders: Order[] = [];

  for (const date of pastDays) {
    const inputs = generateDailyOrders({
      date,
      customers: activeCustomers,
      standingOrders,
      leaves,
      holidays: date >= addDays(T, -1) ? holidays : [],
      productPrices,
    });

    for (const inp of inputs) {
      const isNotDelivered = notDeliveredDates.has(date) && inp.customerId === 'cust-1' && inp.shift === 'morning';
      const id = `ord-${ordCount++}`;
      orders.push({
        id,
        customerId: inp.customerId,
        agentId: inp.agentId,
        date: inp.date,
        shift: inp.shift,
        status: isNotDelivered ? 'not_delivered' : 'delivered',
        items: inp.items,
        notDeliveredReason: isNotDelivered ? 'customer_not_home' : undefined,
        cashCollectedPaise: isNotDelivered ? 0 : (date === yesterday && inp.customerId === 'cust-2' ? toPaise(100) : 0),
        deliveredAt: isNotDelivered ? undefined : new Date(`${inp.date}T07:30:00+05:30`).toISOString(),
        createdAt: new Date(`${inp.date}T06:00:00+05:30`).toISOString(),
        updatedAt: new Date(`${inp.date}T07:30:00+05:30`).toISOString(),
      });
    }
  }

  // ─── Today's Orders (Pending) ──────────────────────────────────────────
  const todayInputs = generateDailyOrders({
    date: T,
    customers: activeCustomers,
    standingOrders,
    leaves,
    holidays,
    productPrices,
  });

  for (const inp of todayInputs) {
    const id = `ord-${ordCount++}`;
    orders.push({
      id,
      customerId: inp.customerId,
      agentId: inp.agentId,
      date: inp.date,
      shift: inp.shift,
      status: 'pending',
      generated: true,
      items: inp.items,
      createdAt: new Date(`${T}T05:00:00+05:30`).toISOString(),
      updatedAt: new Date(`${T}T05:00:00+05:30`).toISOString(),
    });
  }

  // ─── Payments ──────────────────────────────────────────────────────────
  const payments: Payment[] = [
    { id: 'pay-1', customerId: 'cust-1', amountPaise: toPaise(3900), mode: 'upi', date: addDays(prevMonEnd, -2), note: 'UPI monthly', allocations: [], createdAt: new Date().toISOString() },
    { id: 'pay-2', customerId: 'cust-2', amountPaise: toPaise(2000), mode: 'cash', date: addDays(prevMonEnd, -5), note: 'Cash partial', allocations: [], createdAt: new Date().toISOString() },
    { id: 'pay-3', customerId: 'cust-6', amountPaise: toPaise(1800), mode: 'cash', date: addDays(prevMonEnd, -1), note: 'Cash payment', allocations: [], createdAt: new Date().toISOString() },
    { id: 'pay-4', customerId: 'cust-7', amountPaise: toPaise(5000), mode: 'upi', date: addDays(T, -10), note: 'UPI settlement', allocations: [], createdAt: new Date().toISOString() },
    { id: 'pay-5', customerId: 'cust-11', amountPaise: toPaise(4500), mode: 'bank', date: addDays(prevMonEnd, -3), note: 'NEFT transfer', allocations: [], createdAt: new Date().toISOString() },
    { id: 'pay-6', customerId: 'cust-13', amountPaise: toPaise(1500), mode: 'cash', date: addDays(T, -7), note: 'Weekly cash', allocations: [], createdAt: new Date().toISOString() },
  ];

  // ─── Issued Bill for Last Month (cust-1) ────────────────────────────────
  const prevMonDeliveredCust1 = orders.filter(
    (o) => o.customerId === 'cust-1' && o.date >= prevMonStart && o.date <= prevMonEnd && o.status === 'delivered',
  );
  const billItems: BillItem[] = [];
  for (const o of prevMonDeliveredCust1) {
    for (const it of o.items) {
      billItems.push({
        date: o.date,
        shift: o.shift,
        productId: it.productId,
        quantity: it.quantity,
        unitPricePaise: it.unitPricePaise,
        lineTotalPaise: multiplyPaise(it.unitPricePaise, it.quantity),
      });
    }
  }
  const billSubtotal = billItems.reduce((acc, it) => acc + it.lineTotalPaise, 0);
  const billPaid = payments
    .filter((p) => p.customerId === 'cust-1' && p.date >= prevMonStart && p.date <= prevMonEnd)
    .reduce((acc, p) => acc + p.amountPaise, 0);
  const billDue = billSubtotal - billPaid;

  const bills: Bill[] = [
    {
      id: 'bill-1',
      customerId: 'cust-1',
      periodStart: prevMonStart,
      periodEnd: prevMonEnd,
      items: billItems,
      subtotalPaise: billSubtotal,
      openingBalancePaise: 0,
      paymentsDuringPeriodPaise: billPaid,
      totalDuePaise: billDue,
      status: billDue <= 0 ? 'paid' : 'partially_paid',
      issuedAt: new Date(`${prevMonEnd}T18:00:00+05:30`).toISOString(),
      createdAt: new Date(`${prevMonEnd}T18:00:00+05:30`).toISOString(),
      updatedAt: new Date(`${prevMonEnd}T18:00:00+05:30`).toISOString(),
    },
  ];

  // ─── In-app Notifications ──────────────────────────────────────────────
  const notifications: AppNotification[] = [
    {
      id: 'notif-1',
      type: 'delivery_not_delivered',
      title: 'Delivery Not Completed',
      body: `Rajesh Sharma's morning delivery was not delivered on ${addDays(T, -5)} (Customer not home).`,
      relatedId: orders.find((o) => o.customerId === 'cust-1' && o.status === 'not_delivered')?.id,
      isRead: false,
      createdAt: new Date(`${addDays(T, -5)}T08:00:00+05:30`).toISOString(),
    },
    {
      id: 'notif-2',
      type: 'leave_request',
      title: 'New Leave Request',
      body: `Ramesh Kumar has requested leave from ${addDays(T, 7)} to ${addDays(T, 9)}.`,
      relatedId: 'leave-2',
      isRead: false,
      createdAt: new Date(`${addDays(T, -1)}T10:00:00+05:30`).toISOString(),
    },
    {
      id: 'notif-3',
      type: 'leave_approved',
      title: 'Leave Approved',
      body: `Suresh Singh's leave tomorrow was approved. Mahesh Yadav assigned as substitute.`,
      relatedId: 'leave-1',
      isRead: true,
      createdAt: new Date(`${addDays(T, -4)}T14:00:00+05:30`).toISOString(),
    },
  ];

  return {
    settings,
    users,
    agents,
    products,
    productPrices,
    customers,
    standingOrders,
    holidays,
    leaves,
    orders,
    payments,
    bills,
    notifications,
  };
}

export type SeedData = ReturnType<typeof buildSeedData>;

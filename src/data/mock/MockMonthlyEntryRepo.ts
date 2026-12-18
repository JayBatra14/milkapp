import { addDays, eachDayOfPeriod, endOfMonth, isBetween, startOfMonth, today } from '../../domain/dates';
import { entryCellKey, entryShifts, entrySlotKey, monthlyEntryQuantities, type MonthlyEntryChange } from '../../domain/monthlyEntries';
import { customerUnitPrice, resolveAgent } from '../../domain/orderGeneration';
import { isDeliverySkipped, visibleDeliveries } from '../../domain/deliveryPlanning';
import type { Customer, DateString, Order } from '../../domain/types';
import type { MonthlyEntryRepo } from '../repositories';
import { refreshBills } from './billingState';
import { delay, genId, getState, reconcileOrdersForDate, setState, type StoreState } from './store';

function requireOwner(state: StoreState, customerId: string) {
  if (!state.users.some((user) => user.id === state.currentUserId && user.role === 'owner')) {
    throw new Error('Only the owner can edit monthly entries.');
  }
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) throw new Error('Customer not found.');
  return customer;
}

function ordersOnDate(state: StoreState, customer: Customer, date: DateString, currentDate: DateString): Order[] {
  const orders = state.orders.filter((order) => order.customerId === customer.id && order.date === date);
  const scheduled = date < currentDate ? orders : reconcileOrdersForDate({ ...state, customers: [customer], orders }, date).orders;
  return visibleDeliveries(scheduled, state.deliverySkips);
}

function applyCell(
  orders: Order[], change: MonthlyEntryChange, current: number,
  state: StoreState, customer: Customer, currentDate: DateString, now: string,
): Order[] {
  const { productId, date, shift, quantity } = change;
  const candidates = orders.filter((order) => order.status !== 'not_delivered').sort((a, b) =>
    Number(b.status === 'pending') - Number(a.status === 'pending') || b.createdAt.localeCompare(a.createdAt));

  if (quantity < current) {
    let remaining = current - quantity;
    const replacements = new Map<string, Order>();
    for (const order of candidates) {
      const items = [...order.items];
      for (let index = items.length - 1; index >= 0 && remaining > 0; index--) {
        const item = items[index];
        if (item.productId !== productId) continue;
        const removed = Math.min(remaining, item.quantity);
        remaining = Number((remaining - removed).toFixed(9));
        const left = Number((item.quantity - removed).toFixed(9));
        if (left > 0) items[index] = { ...item, quantity: left };
        else items.splice(index, 1);
      }
      if (items.length !== order.items.length || items.some((item, index) => item !== order.items[index])) {
        replacements.set(order.id, { ...order, items, scheduleLocked: true, updatedAt: now });
      }
      if (remaining === 0) break;
    }
    return orders.map((order) => replacements.get(order.id) ?? order);
  }

  const existing = candidates.find((order) => order.items.some((item) => item.productId === productId));
  if (existing) {
    const index = existing.items.findIndex((item) => item.productId === productId);
    const items = existing.items.map((item, i) => i === index ? {
      ...item, quantity: Number((item.quantity + quantity - current).toFixed(9)),
    } : item);
    return orders.map((order) => order.id === existing.id ? { ...order, items, scheduleLocked: true, updatedAt: now } : order);
  }

  const unitPricePaise = customerUnitPrice(customer.id, productId, date, state.productPrices, state.customerRates);
  if (unitPricePaise === undefined) throw new Error(`No product price is set for ${date}.`);
  const item = { productId, quantity, unitPricePaise };
  const status = date < currentDate ? 'delivered' : 'pending';
  const target = candidates.find((order) => order.status === status);
  if (target) return orders.map((order) => order.id === target.id ? {
    ...order, items: [...order.items, item], scheduleLocked: true, updatedAt: now,
  } : order);

  return [...orders, {
    id: genId('ord'), customerId: customer.id, agentId: resolveAgent(customer.agentId, date, state.leaves),
    date, shift, status, items: [item], createdAt: now, updatedAt: now,
  }];
}

export const mockMonthlyEntryRepo: MonthlyEntryRepo = {
  async getOrders(customerId, month) {
    await delay();
    const state = await getState();
    const customer = requireOwner(state, customerId);
    const currentDate = today();
    const orders = eachDayOfPeriod(startOfMonth(month), endOfMonth(month))
      .flatMap((date) => ordersOnDate(state, customer, date, currentDate));
    return JSON.parse(JSON.stringify(orders));
  },

  async save(customerId, month, changes) {
    await delay();
    await setState((state) => {
      const customer = requireOwner(state, customerId);
      const start = startOfMonth(month);
      const end = endOfMonth(month);
      const currentDate = today();
      const now = new Date().toISOString();
      const slots = new Map<string, Order[]>();
      const originalDates = new Map<DateString, Order[]>();
      const suppressedOrderSlots = { ...state.suppressedOrderSlots };
      let firstDate: DateString | undefined;

      for (const change of changes) {
        const { date, shift, productId, quantity, previousQuantity } = change;
        if (isDeliverySkipped(state.deliverySkips, customerId, date)) throw new Error('Restore this delivery day before editing its quantities.');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || addDays(date, 0) !== date || !isBetween(date, start, end) ||
          !entryShifts.includes(shift) || !state.products.some((product) => product.id === productId) ||
          !Number.isFinite(quantity) || quantity < 0 || quantity > 1_000_000) {
          throw new Error('One or more entries have an invalid date, product, or quantity.');
        }
        let day = originalDates.get(date);
        if (!day) {
          day = ordersOnDate(state, customer, date, currentDate);
          originalDates.set(date, day);
        }
        const slot = entrySlotKey(customerId, date, shift);
        const orders = slots.get(slot) ?? day.filter((order) => order.shift === shift);
        const current = monthlyEntryQuantities(orders).get(entryCellKey(date, shift, productId)) ?? 0;
        if (current === quantity) continue;
        if (current !== previousQuantity) throw new Error('A delivery changed while you were editing. Reload the month and review your entries.');
        slots.set(slot, applyCell(orders, change, current, state, customer, currentDate, now));
        if (!firstDate || date < firstDate) firstDate = date;
      }
      if (!firstDate) return state;

      const updated: Order[] = [];
      for (const [slot, orders] of slots) {
        for (const order of orders) {
          if (order.items.length || order.status === 'not_delivered') {
            updated.push(order);
            continue;
          }
          if (order.cashCollectedPaise || order.bottlesGiven) {
            throw new Error(`The ${order.date} delivery has recorded cash or bottles and cannot be cleared here.`);
          }
          if (order.date >= currentDate && (order.generated ?? /^ord-\d+$/.test(order.id))) {
            suppressedOrderSlots[slot] = true;
          }
        }
      }
      const orders = state.orders.filter((order) => order.customerId !== customerId ||
        !slots.has(entrySlotKey(customerId, order.date, order.shift)));
      return refreshBills({ ...state, orders: [...orders, ...updated], suppressedOrderSlots }, customerId, firstDate, now);
    }, ['orders:changed', 'bills:changed', 'payments:changed']);
  },
};

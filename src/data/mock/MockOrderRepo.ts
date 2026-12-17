import { getState, setState, delay, genId, fastForwardToDate, reconcileOrdersForDate, type StoreState } from './store';
import { Order, DateString } from '../../domain/types';
import { OrderRepo, StoreEvent } from '../repositories/index';
import { today } from '../../domain/dates';
import { refreshBills } from './billingState';
import { isBottleCount } from '../../domain/bottles';
import { customerUnitPrice, findCustomerRate } from '../../domain/orderGeneration';

const orderEvents: StoreEvent[] = ['orders:changed', 'bills:changed', 'payments:changed'];

function priceNewItems(state: StoreState, order: Order, previous?: Order): Order {
  if (!state.customerRates?.length) return order;
  return { ...order, items: order.items.map((item) => {
    if (previous?.items.some((existing) => existing.productId === item.productId) ||
      !findCustomerRate(order.customerId, item.productId, order.date, state.customerRates ?? [])) return item;
    const rate = customerUnitPrice(order.customerId, item.productId, order.date, state.productPrices, state.customerRates);
    return rate === undefined ? item : { ...item, unitPricePaise: rate };
  }) };
}

export class MockOrderRepo implements OrderRepo {
  async getByDate(date: DateString): Promise<Order[]> {
    await delay();
    if (date === today()) await fastForwardToDate(date);
    const s = await getState();
    return JSON.parse(JSON.stringify(s.orders.filter((o) => o.date === date)));
  }

  async getScheduledByDate(date: DateString): Promise<Order[]> {
    await delay();
    const state = await getState();
    const orders = state.orders.filter((order) => order.date === date);
    const scheduled = date >= today() ? reconcileOrdersForDate({ ...state, orders }, date).orders : orders;
    return JSON.parse(JSON.stringify(scheduled));
  }

  async getByDateRange(start: DateString, end: DateString): Promise<Order[]> {
    await delay();
    const state = await getState();
    return JSON.parse(JSON.stringify(state.orders.filter((order) => order.date >= start && order.date <= end)));
  }

  async getByAgent(agentId: string, date: DateString): Promise<Order[]> {
    await delay();
    if (date === today()) await fastForwardToDate(date);
    const s = await getState();
    return JSON.parse(JSON.stringify(s.orders.filter((o) => o.agentId === agentId && o.date === date)));
  }

  async getByAgentInRange(agentId: string, start: DateString, end: DateString): Promise<Order[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.orders.filter(
      (order) => order.agentId === agentId && order.date >= start && order.date <= end,
    )));
  }

  async getByCustomer(customerId: string, start?: DateString, end?: DateString): Promise<Order[]> {
    await delay();
    const s = await getState();
    return JSON.parse(
      JSON.stringify(s.orders.filter((o) => o.customerId === customerId &&
        (!start || o.date >= start) && (!end || o.date <= end))),
    );
  }

  async getById(id: string): Promise<Order | null> {
    await delay();
    const s = await getState();
    const ord = s.orders.find((o) => o.id === id);
    return JSON.parse(JSON.stringify(ord ?? null));
  }

  async create(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order> {
    await delay();
    const now = new Date().toISOString();
    let order!: Order;
    await setState((state) => {
      order = priceNewItems(state, { ...data, id: genId('ord'), createdAt: now, updatedAt: now });
      return refreshBills({ ...state, orders: [...state.orders, order] }, order.customerId, order.date, now);
    }, orderEvents);
    return JSON.parse(JSON.stringify(order));
  }

  async update(id: string, patch: Partial<Order>): Promise<Order> {
    await delay();
    if (patch.bottlesGiven !== undefined && !isBottleCount(patch.bottlesGiven)) throw new Error('Enter a whole bottle count of zero or more.');
    const now = new Date().toISOString();
    let updated!: Order;
    await setState((state) => {
      const previous = state.orders.find((order) => order.id === id);
      if (!previous) throw new Error(`Order ${id} not found`);
      const moved = (patch.date !== undefined && patch.date !== previous.date) ||
        (patch.shift !== undefined && patch.shift !== previous.shift) ||
        (patch.customerId !== undefined && patch.customerId !== previous.customerId);
      const itemsChanged = patch.items !== undefined && JSON.stringify(patch.items) !== JSON.stringify(previous.items);
      updated = priceNewItems(state, {
        ...previous, ...patch, id, updatedAt: now,
        ...(moved ? { generated: false } : {}),
        ...(itemsChanged ? { scheduleLocked: true } : {}),
      }, previous);
      const next = {
        ...state,
        orders: state.orders.map((order) => order.id === id ? updated : order),
      };

      if (previous.status !== 'not_delivered' && updated.status === 'not_delivered') {
        const customer = state.customers.find((entry) => entry.id === updated.customerId);
        next.notifications = [...state.notifications, {
          id: genId('notif'),
          type: 'delivery_not_delivered',
          title: 'Delivery not completed',
          body: `${customer?.name ?? 'Customer'} · ${updated.date} · ${updated.shift}`,
          relatedId: id,
          isRead: false,
          createdAt: now,
        }];
      }
      if (previous.customerId !== updated.customerId) {
        return refreshBills(
          refreshBills(next, previous.customerId, previous.date, now),
          updated.customerId, updated.date, now,
        );
      }
      return refreshBills(next, updated.customerId, [previous.date, updated.date].sort()[0], now);
    }, [...orderEvents, 'notifications:changed']);
    return JSON.parse(JSON.stringify(updated));
  }

  async bulkCreate(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<Order[]> {
    await delay();
    const now = new Date().toISOString();
    let orders!: Order[];
    await setState((state) => {
      orders = data.map((entry) => priceNewItems(state, { ...entry, id: genId('ord'), createdAt: now, updatedAt: now }));
      return orders.reduce(
        (next, order) => refreshBills(next, order.customerId, order.date, now),
        { ...state, orders: [...state.orders, ...orders] },
      );
    }, orderEvents);
    return JSON.parse(JSON.stringify(orders));
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState((state) => {
      const removed = state.orders.find((order) => order.id === id);
      if (!removed) return state;
      return refreshBills(
        { ...state, orders: state.orders.filter((order) => order.id !== id) },
        removed.customerId, removed.date, new Date().toISOString(),
      );
    }, orderEvents);
  }
}

export const mockOrderRepo = new MockOrderRepo();

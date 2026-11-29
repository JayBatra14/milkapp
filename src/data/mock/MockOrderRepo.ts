import { getState, setState, delay, genId } from './store';
import { Order, DateString } from '../../domain/types';
import { OrderRepo } from '../repositories/index';

export class MockOrderRepo implements OrderRepo {
  async getByDate(date: DateString): Promise<Order[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.orders.filter((o) => o.date === date)));
  }

  async getByAgent(agentId: string, date: DateString): Promise<Order[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.orders.filter((o) => o.agentId === agentId && o.date === date)));
  }

  async getByCustomer(customerId: string, start: DateString, end: DateString): Promise<Order[]> {
    await delay();
    const s = await getState();
    return JSON.parse(
      JSON.stringify(s.orders.filter((o) => o.customerId === customerId && o.date >= start && o.date <= end)),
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
    const order: Order = { ...data, id: genId('ord'), createdAt: now, updatedAt: now };
    await setState((prev) => ({ ...prev, orders: [...prev.orders, order] }), 'orders:changed');
    return JSON.parse(JSON.stringify(order));
  }

  async update(id: string, patch: Partial<Order>): Promise<Order> {
    await delay();
    const now = new Date().toISOString();
    let updated: Order | undefined;
    await setState((prev) => {
      const orders = prev.orders.map((o) => {
        if (o.id !== id) return o;
        updated = { ...o, ...patch, id, updatedAt: now };
        return updated;
      });
      return { ...prev, orders };
    }, 'orders:changed');
    if (!updated) throw new Error(`Order ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async bulkCreate(data: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<Order[]> {
    await delay();
    const now = new Date().toISOString();
    const orders: Order[] = data.map((d) => ({ ...d, id: genId('ord'), createdAt: now, updatedAt: now }));
    await setState((prev) => ({ ...prev, orders: [...prev.orders, ...orders] }), 'orders:changed');
    return JSON.parse(JSON.stringify(orders));
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState((prev) => ({ ...prev, orders: prev.orders.filter((o) => o.id !== id) }), 'orders:changed');
  }
}

export const mockOrderRepo = new MockOrderRepo();

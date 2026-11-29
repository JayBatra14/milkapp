import { getState, setState, delay, genId } from './store';
import { Bill, DateString } from '../../domain/types';
import { BillRepo } from '../repositories/index';

export class MockBillRepo implements BillRepo {
  async getAll(): Promise<Bill[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.bills));
  }

  async getByCustomer(customerId: string): Promise<Bill[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.bills.filter((b) => b.customerId === customerId)));
  }

  async getById(id: string): Promise<Bill | null> {
    await delay();
    const s = await getState();
    const bill = s.bills.find((b) => b.id === id);
    return JSON.parse(JSON.stringify(bill ?? null));
  }

  async getByPeriod(customerId: string, periodStart: DateString, periodEnd: DateString): Promise<Bill | null> {
    await delay();
    const s = await getState();
    const bill = s.bills.find(
      (b) => b.customerId === customerId && b.periodStart === periodStart && b.periodEnd === periodEnd,
    );
    return JSON.parse(JSON.stringify(bill ?? null));
  }

  async create(data: Omit<Bill, 'id' | 'createdAt' | 'updatedAt'>): Promise<Bill> {
    await delay();
    const now = new Date().toISOString();
    const bill: Bill = { ...data, id: genId('bill'), createdAt: now, updatedAt: now };
    await setState((prev) => ({ ...prev, bills: [...prev.bills, bill] }), 'bills:changed');
    return JSON.parse(JSON.stringify(bill));
  }

  async update(id: string, patch: Partial<Bill>): Promise<Bill> {
    await delay();
    const now = new Date().toISOString();
    let updated: Bill | undefined;
    await setState((prev) => {
      const bills = prev.bills.map((b) => {
        if (b.id !== id) return b;
        updated = { ...b, ...patch, id, updatedAt: now };
        return updated;
      });
      return { ...prev, bills };
    }, 'bills:changed');
    if (!updated) throw new Error(`Bill ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async upsertForPeriod(data: Omit<Bill, 'id' | 'createdAt' | 'updatedAt'>): Promise<Bill> {
    const existing = await this.getByPeriod(data.customerId, data.periodStart, data.periodEnd);
    if (existing) {
      return this.update(existing.id, data);
    }
    return this.create(data);
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState((prev) => ({ ...prev, bills: prev.bills.filter((b) => b.id !== id) }), 'bills:changed');
  }
}

export const mockBillRepo = new MockBillRepo();

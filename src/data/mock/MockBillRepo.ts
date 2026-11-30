import { getState, setState, delay, genId } from './store';
import { Bill, DateString } from '../../domain/types';
import { BillRepo } from '../repositories/index';
import { endOfMonth, startOfMonth } from '../../domain/dates';
import { billForPeriod, refreshBills } from './billingState';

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

  async issueForMonth(customerId: string, monthDate: DateString): Promise<Bill> {
    await delay();
    const now = new Date().toISOString();
    const start = startOfMonth(monthDate);
    const end = endOfMonth(monthDate);
    let issued!: Bill;
    await setState((state) => {
      const customer = state.customers.find((entry) => entry.id === customerId);
      if (!customer) throw new Error('Customer not found');
      const draft = billForPeriod(state, customer, start, end);
      const existing = state.bills.find(
        (bill) => bill.customerId === customerId && bill.periodStart === start && bill.periodEnd === end,
      );
      issued = {
        ...draft,
        id: existing?.id ?? genId('bill'),
        createdAt: existing?.createdAt ?? now,
        issuedAt: existing?.issuedAt ?? now,
        updatedAt: now,
        status: draft.status === 'draft' ? 'issued' : draft.status,
      };
      return refreshBills({
        ...state,
        bills: [...state.bills.filter((bill) => bill !== existing), issued],
      }, customerId, start, now);
    }, 'bills:changed');
    return JSON.parse(JSON.stringify(issued));
  }

  async upsertForPeriod(data: Omit<Bill, 'id' | 'createdAt' | 'updatedAt'>): Promise<Bill> {
    await delay();
    const now = new Date().toISOString();
    let saved!: Bill;
    await setState((state) => {
      const existing = state.bills.find((bill) =>
        bill.customerId === data.customerId &&
        bill.periodStart === data.periodStart && bill.periodEnd === data.periodEnd);
      saved = {
        ...data,
        id: existing?.id ?? genId('bill'),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      return { ...state, bills: [...state.bills.filter((bill) => bill !== existing), saved] };
    }, 'bills:changed');
    return JSON.parse(JSON.stringify(saved));
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState((prev) => ({ ...prev, bills: prev.bills.filter((b) => b.id !== id) }), 'bills:changed');
  }
}

export const mockBillRepo = new MockBillRepo();

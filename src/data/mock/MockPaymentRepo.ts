import { getState, setState, delay, genId } from './store';
import { Payment, DateString } from '../../domain/types';
import { PaymentRepo } from '../repositories/index';

export class MockPaymentRepo implements PaymentRepo {
  async getAll(): Promise<Payment[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.payments));
  }

  async getByCustomer(customerId: string): Promise<Payment[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.payments.filter((p) => p.customerId === customerId)));
  }

  async getById(id: string): Promise<Payment | null> {
    await delay();
    const s = await getState();
    const pay = s.payments.find((p) => p.id === id);
    return JSON.parse(JSON.stringify(pay ?? null));
  }

  async getByDateRange(start: DateString, end: DateString): Promise<Payment[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.payments.filter((p) => p.date >= start && p.date <= end)));
  }

  async create(data: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
    await delay();
    const payment: Payment = { ...data, id: genId('pay'), createdAt: new Date().toISOString() };
    await setState((prev) => ({ ...prev, payments: [...prev.payments, payment] }), 'payments:changed');
    return JSON.parse(JSON.stringify(payment));
  }

  async update(id: string, patch: Partial<Payment>): Promise<Payment> {
    await delay();
    let updated: Payment | undefined;
    await setState((prev) => {
      const payments = prev.payments.map((p) => {
        if (p.id !== id) return p;
        updated = { ...p, ...patch, id };
        return updated;
      });
      return { ...prev, payments };
    }, 'payments:changed');
    if (!updated) throw new Error(`Payment ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState((prev) => ({ ...prev, payments: prev.payments.filter((p) => p.id !== id) }), 'payments:changed');
  }
}

export const mockPaymentRepo = new MockPaymentRepo();

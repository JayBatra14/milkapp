import { getState, setState, delay, genId } from './store';
import { Payment, DateString } from '../../domain/types';
import { PaymentRepo } from '../repositories/index';

import { ledgerPayments, refreshBills } from './billingState';
import type { StoreEvent } from '../repositories';
import { addDays, today } from '../../domain/dates';

const paymentEvents: StoreEvent[] = ['payments:changed', 'bills:changed'];

export class MockPaymentRepo implements PaymentRepo {
  async getAll(): Promise<Payment[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(ledgerPayments(s)));
  }

  async getByCustomer(customerId: string): Promise<Payment[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(ledgerPayments(s).filter((p) => p.customerId === customerId)));
  }

  async getById(id: string): Promise<Payment | null> {
    await delay();
    const s = await getState();
    const pay = ledgerPayments(s).find((p) => p.id === id);
    return JSON.parse(JSON.stringify(pay ?? null));
  }

  async getByDateRange(start: DateString, end: DateString): Promise<Payment[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(ledgerPayments(s).filter((p) => p.date >= start && p.date <= end)));
  }

  async create(data: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
    await delay();
    const payment: Payment = { ...data, id: genId('pay'), createdAt: new Date().toISOString() };
    await setState((state) => {
      if (payment.kind) {
        const user = state.users.find((entry) => entry.id === state.currentUserId);
        if (!user || (user.role !== 'owner' && !state.agents.some((agent) =>
          agent.id === user.agentId && agent.isActive && !agent.isArchived))) {
          throw new Error('Sign in as an owner or active delivery agent.');
        }
        if (!state.customers.some((customer) => customer.id === payment.customerId)) throw new Error('Customer not found.');
        if (!Number.isSafeInteger(payment.amountPaise) || payment.amountPaise <= 0 ||
          !/^\d{4}-\d{2}-\d{2}$/.test(payment.date) || addDays(payment.date, 0) !== payment.date || payment.date > today()) {
          throw new Error('Enter a valid amount and date.');
        }
      }
      return refreshBills({ ...state, payments: [...state.payments, payment] }, payment.customerId, payment.date, payment.createdAt);
    }, paymentEvents);
    return JSON.parse(JSON.stringify(payment));
  }

  async update(id: string, patch: Partial<Payment>): Promise<Payment> {
    await delay();
    let updated!: Payment;
    await setState((state) => {
      const previous = state.payments.find((payment) => payment.id === id);
      if (!previous) throw new Error(`Payment ${id} cannot be edited in the ledger`);
      updated = { ...previous, ...patch, id };
      const next = { ...state, payments: state.payments.map((payment) => payment.id === id ? updated : payment) };
      const now = new Date().toISOString();
      if (previous.customerId !== updated.customerId) {
        return refreshBills(
          refreshBills(next, previous.customerId, previous.date, now),
          updated.customerId, updated.date, now,
        );
      }
      return refreshBills(next, previous.customerId, [previous.date, updated.date].sort()[0], now);
    }, paymentEvents);
    return JSON.parse(JSON.stringify(updated));
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState((state) => {
      const removed = state.payments.find((payment) => payment.id === id);
      if (!removed) throw new Error(`Payment ${id} cannot be deleted from the ledger`);
      return refreshBills(
        { ...state, payments: state.payments.filter((payment) => payment.id !== id) },
        removed.customerId, removed.date, new Date().toISOString(),
      );
    }, paymentEvents);
  }
}

export const mockPaymentRepo = new MockPaymentRepo();

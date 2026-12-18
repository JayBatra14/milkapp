import { calculateBill, customerEntryCredit, BillDraft } from '../../domain/billing';
import { multiplyPaise } from '../../domain/money';
import { Bill, Customer, DateString, Payment } from '../../domain/types';
import type { StoreState } from './store';

export function ledgerPayments(state: StoreState): Payment[] {
  const deliveryPayments = state.orders.flatMap((order): Payment[] => {
    const amountPaise = order.cashCollectedPaise ?? 0;
    if (order.status !== 'delivered' || !Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
      return [];
    }
    return [{
      id: `delivery-cash-${order.id}`,
      sourceOrderId: order.id,
      customerId: order.customerId,
      amountPaise,
      mode: 'cash',
      date: order.date,
      note: 'Cash collected on delivery',
      allocations: [],
      createdAt: order.deliveredAt ?? order.updatedAt,
    }];
  });
  return [...state.payments, ...deliveryPayments];
}

export function billForPeriod(
  state: StoreState,
  customer: Customer,
  periodStart: DateString,
  periodEnd: DateString,
): BillDraft {
  const previous = state.bills
    .filter((bill) => bill.customerId === customer.id && bill.periodEnd < periodStart)
    .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))[0];
  const orders = state.orders.filter((order) => order.customerId === customer.id);
  const payments = ledgerPayments(state).filter((payment) => payment.customerId === customer.id);
  const sincePreviousBill = (date: DateString) => date < periodStart && (!previous || date > previous.periodEnd);

  const unbilledSubtotal = orders
    .filter((order) => order.status === 'delivered' && sincePreviousBill(order.date))
    .reduce((total, order) => total + order.items.reduce(
      (subtotal, item) => subtotal + multiplyPaise(item.unitPricePaise, item.quantity),
      0,
    ), 0);
  const unbilledPayments = payments
    .filter((payment) => sincePreviousBill(payment.date))
    .reduce((total, payment) => total + customerEntryCredit(payment), 0);

  return calculateBill({
    customerId: customer.id,
    periodStart,
    periodEnd,
    orders,
    payments,
    openingBalancePaise: (previous?.totalDuePaise ?? customer.openingBalancePaise) +
      unbilledSubtotal - unbilledPayments,
  });
}

export function refreshBills(state: StoreState, customerId: string, from: DateString, now: string): StoreState {
  const customer = state.customers.find((entry) => entry.id === customerId);
  if (!customer) return state;

  const bills = [...state.bills];
  const updatedState = { ...state, bills };
  const affected = bills
    .filter((bill) => bill.customerId === customerId && bill.periodEnd >= from)
    .sort((a, b) => a.periodStart.localeCompare(b.periodStart));

  for (const bill of affected) {
    const draft = billForPeriod(updatedState, customer, bill.periodStart, bill.periodEnd);
    const updated: Bill = {
      ...bill,
      ...draft,
      status: draft.status === 'draft' && bill.issuedAt ? 'issued' : draft.status,
      updatedAt: now,
    };
    bills[bills.indexOf(bill)] = updated;
  }
  return updatedState;
}

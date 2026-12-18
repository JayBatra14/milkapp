import {
  Bill,
  BillItem,
  BillStatus,
  DateString,
  Order,
  Paise,
  Payment,
} from './types';
import { sumPaise, multiplyPaise } from './money';
import { isBetween } from './dates';

export function customerEntryCredit(entry: Payment): Paise {
  return entry.kind === 'previous_due' ? -entry.amountPaise : entry.amountPaise;
}

export interface CalculateBillParams {
  customerId: string;
  periodStart: DateString;
  periodEnd: DateString;
  orders: Order[];
  payments: Payment[];
  openingBalancePaise: Paise;
}

export interface BillDraft
  extends Omit<Bill, 'id' | 'createdAt' | 'updatedAt' | 'issuedAt'> {}

/**
 * Calculates a bill for a customer over a period.
 * Rules:
 * - Only 'delivered' orders are counted
 * - Uses snapshot unitPricePaise on each order item
 * - Groups and sorts items by date, then shift
 * - Carries forward previous balance
 * - Subtracts payments made during the period
 */
export function calculateBill(params: CalculateBillParams): BillDraft {
  const {
    customerId,
    periodStart,
    periodEnd,
    orders,
    payments,
    openingBalancePaise,
  } = params;

  // Filter delivered orders in period
  const deliveredOrders = orders.filter(
    (o) =>
      o.customerId === customerId &&
      o.status === 'delivered' &&
      isBetween(o.date, periodStart, periodEnd),
  );

  const items: BillItem[] = [];
  for (const order of deliveredOrders) {
    for (const item of order.items) {
      items.push({
        date: order.date,
        shift: order.shift,
        productId: item.productId,
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        lineTotalPaise: multiplyPaise(item.unitPricePaise, item.quantity),
      });
    }
  }

  // Sort chronologically, then morning before evening
  items.sort((a, b) => a.date.localeCompare(b.date) || Number(a.shift === 'evening') - Number(b.shift === 'evening'));

  const subtotalPaise = sumPaise(items.map((i) => i.lineTotalPaise));

  const periodPayments = payments.filter(
    (p) =>
      p.customerId === customerId &&
      isBetween(p.date, periodStart, periodEnd),
  );
  const paymentsDuringPeriodPaise = sumPaise(periodPayments
    .filter((payment) => payment.kind !== 'previous_due').map((payment) => payment.amountPaise));
  const previousDuePaise = sumPaise(periodPayments
    .filter((payment) => payment.kind === 'previous_due').map((payment) => payment.amountPaise));
  const carryForwardPaise = openingBalancePaise + previousDuePaise;

  const totalDuePaise =
    subtotalPaise + carryForwardPaise - paymentsDuringPeriodPaise;

  let status: BillStatus = 'draft';
  if (totalDuePaise <= 0) {
    status = 'paid';
  } else if (paymentsDuringPeriodPaise > 0) {
    status = 'partially_paid';
  }

  return {
    customerId,
    periodStart,
    periodEnd,
    items,
    subtotalPaise,
    openingBalancePaise: carryForwardPaise,
    paymentsDuringPeriodPaise,
    totalDuePaise,
    status,
  };
}

/**
 * Calculate the current running balance for a customer.
 * Positive = customer owes money; negative = customer in credit.
 */
export function customerBalance(params: {
  openingBalancePaise: Paise;
  bills: Bill[];
  payments: Payment[];
}): Paise {
  const { openingBalancePaise, bills, payments } = params;

  if (bills.length === 0) {
    const totalPaid = sumPaise(payments.map(customerEntryCredit));
    return openingBalancePaise - totalPaid;
  }

  // Sort bills by periodEnd descending to get the latest
  const sorted = [...bills].sort((a, b) => (a.periodEnd < b.periodEnd ? 1 : -1));
  const latest = sorted[0];

  // Payments received after latest bill's period
  const postBillPayments = payments.filter((p) => p.date > latest.periodEnd);
  const paidAfter = sumPaise(postBillPayments.map(customerEntryCredit));

  return latest.totalDuePaise - paidAfter;
}

/**
 * Applies payments across bills using FIFO or explicit allocations.
 * Returns Map<billId, allocatedPaise>.
 */
export function applyPayments(params: {
  payments: Payment[];
  bills: Bill[];
}): Map<string, Paise> {
  const { payments, bills } = params;

  const sortedBills = [...bills].sort((a, b) =>
    a.periodStart < b.periodStart ? -1 : 1,
  );
  const sortedPayments = [...payments].sort((a, b) =>
    a.date < b.date ? -1 : 1,
  );

  const result = new Map<string, Paise>();
  for (const bill of sortedBills) {
    result.set(bill.id, 0);
  }

  for (const payment of sortedPayments) {
    if (payment.kind === 'previous_due') continue;
    if (payment.allocations && payment.allocations.length > 0) {
      for (const alloc of payment.allocations) {
        const cur = result.get(alloc.billId) ?? 0;
        result.set(alloc.billId, cur + alloc.amountPaise);
      }
    } else {
      let remaining = payment.amountPaise;
      for (const bill of sortedBills) {
        if (remaining <= 0) break;
        const currentPaid = result.get(bill.id) ?? 0;
        const owed = Math.max(0, bill.totalDuePaise - currentPaid);
        const apply = Math.min(remaining, owed);
        result.set(bill.id, currentPaid + apply);
        remaining -= apply;
      }
    }
  }

  return result;
}

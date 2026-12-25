import { isBetween } from './dates';
import type { SupplierTransaction } from './suppliers';
import type { AgentPayout, DateString, Payment } from './types';

export function summarizeCashFlow(
  start: DateString,
  end: DateString,
  payments: readonly Payment[],
  payouts: readonly AgentPayout[],
  supplierTransactions: readonly SupplierTransaction[],
) {
  const received = payments.reduce((sum, payment) =>
    payment.kind !== 'previous_due' && isBetween(payment.date, start, end) ? sum + payment.amountPaise : sum, 0);
  const agentSpent = payouts.reduce((sum, payout) =>
    isBetween(payout.paidOn ?? payout.periodStart, start, end) ? sum + payout.amountPaise : sum, 0);
  const supplierSpent = supplierTransactions.reduce((sum, entry) =>
    entry.kind !== 'purchase' && isBetween(entry.date, start, end) ? sum + entry.amountPaise : sum, 0);
  const spent = agentSpent + supplierSpent;
  return { received, spent, profit: received - spent };
}

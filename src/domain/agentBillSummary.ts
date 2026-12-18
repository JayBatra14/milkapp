import type { Bill, Customer, DateString, Payment } from './types';
import { customerEntryCredit } from './billing';

export function buildAgentBillSummary(agentId: string, cutoff: DateString, customers: Customer[], bills: Bill[], payments: Payment[]) {
  const latestBills = new Map<string, Bill>();
  for (const bill of bills) {
    if (bill.periodStart > cutoff) continue;
    const previous = latestBills.get(bill.customerId);
    if (!previous || bill.periodStart > previous.periodStart) latestBills.set(bill.customerId, bill);
  }
  const customerPayments = new Map<string, Payment[]>();
  for (const payment of payments) {
    if (payment.date > cutoff) continue;
    const entries = customerPayments.get(payment.customerId) ?? [];
    entries.push(payment);
    customerPayments.set(payment.customerId, entries);
  }
  const rows = customers.filter((customer) => customer.agentId === agentId)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((customer) => {
      const bill = latestBills.get(customer.id);
      const entries = customerPayments.get(customer.id) ?? [];
      const receipts = entries.filter((entry) => entry.kind !== 'previous_due');
      const lastPayment = receipts.reduce<DateString | undefined>((latest, payment) =>
        !latest || payment.date > latest ? payment.date : latest, undefined);
      const laterEntries = bill ? entries.filter((entry) => entry.date > bill.periodEnd) : [];
      const pendingPaise = bill ? Math.max(0, bill.totalDuePaise -
        laterEntries.reduce((sum, payment) => sum + customerEntryCredit(payment), 0)) : 0;
      const days = bill ? new Set(bill.items.filter((item) => item.quantity > 0).map((item) => item.date)).size : 0;
      const status = !bill ? 'missing' : pendingPaise === 0 ? 'paid' :
        (bill.paymentsDuringPeriodPaise > 0 || laterEntries.some((entry) => entry.kind !== 'previous_due')) ? 'partial' : 'pending';
      return { customer, bill, lastPayment, pendingPaise, days, status } as const;
    });
  return {
    rows,
    count: rows.filter((row) => row.bill).length,
    pendingPaise: rows.reduce((sum, row) => sum + row.pendingPaise, 0),
  };
}

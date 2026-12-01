import { multiplyPaise } from './money';
import { Customer, Order, OrderItem } from './types';

export function orderTotalPaise(items: readonly OrderItem[]): number {
  return items.reduce((total, item) => total + multiplyPaise(item.unitPricePaise, item.quantity), 0);
}

export function summarizeDeliveries(orders: readonly Order[]) {
  const counts = { pending: 0, delivered: 0, not_delivered: 0 };
  const quantities = new Map<string, { pending: number; delivered: number }>();
  let deliveredTotalPaise = 0;

  for (const order of orders) {
    const { status } = order;
    counts[status]++;
    if (status === 'not_delivered') continue;
    if (status === 'delivered') deliveredTotalPaise += orderTotalPaise(order.items);

    for (const item of order.items) {
      if (item.quantity <= 0) continue;
      const totals = quantities.get(item.productId) ?? { pending: 0, delivered: 0 };
      totals[status] += item.quantity;
      quantities.set(item.productId, totals);
    }
  }

  return { counts, quantities, deliveredTotalPaise };
}

export function matchesCustomerSearch(customer: Customer | undefined, search: string): boolean {
  const term = search.trim().toLowerCase();
  if (!term) return true;
  if (!customer) return false;
  if (customer.name.toLowerCase().includes(term)) return true;

  const phoneTerm = term.replace(/[\s()+.-]/g, '');
  return /^\d+$/.test(phoneTerm) && customer.phone.replace(/\D/g, '').includes(phoneTerm);
}

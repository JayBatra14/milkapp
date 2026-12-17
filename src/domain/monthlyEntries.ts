import type { DateString, Order, Shift } from './types';

export const entryShifts: readonly Shift[] = ['morning', 'evening'];

export interface MonthlyEntryChange {
  date: DateString;
  shift: Shift;
  productId: string;
  previousQuantity: number;
  quantity: number;
}

export function entrySlotKey(customerId: string, date: DateString, shift: Shift) {
  return JSON.stringify([customerId, date, shift]);
}

export function entryCellKey(date: DateString, shift: Shift, productId: string) {
  return JSON.stringify([date, shift, productId]);
}

export function monthlyEntryQuantities(orders: readonly Order[]) {
  const quantities = new Map<string, number>();
  for (const order of orders) {
    if (order.status === 'not_delivered') continue;
    for (const item of order.items) {
      const key = entryCellKey(order.date, order.shift, item.productId);
      quantities.set(key, Number(((quantities.get(key) ?? 0) + item.quantity).toFixed(9)));
    }
  }
  return quantities;
}

export function parseEntryQuantity(text: string): number | undefined {
  const value = text.trim();
  if (!value) return 0;
  if (!/^(?:\d+(?:[.,]\d{0,9})?|[.,]\d{1,9})$/.test(value)) return undefined;
  const quantity = Number(value.replace(',', '.'));
  return quantity <= 1_000_000 ? quantity : undefined;
}

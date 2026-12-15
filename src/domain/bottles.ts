import type { Order } from './types';

export interface BottleBalance {
  given: number;
  pending: number;
}

export const emptyBottleBalance: BottleBalance = { given: 0, pending: 0 };

export function isBottleCount(count: number): boolean {
  return Number.isSafeInteger(count) && count >= 0;
}

export function parseBottleCount(text: string): number | undefined {
  const value = text.trim();
  const count = Number(value);
  return /^\d+$/.test(value) && isBottleCount(count) ? count : undefined;
}

export function bottleBalances(orders: readonly Order[], returned: Readonly<Record<string, number>>): Record<string, BottleBalance> {
  const totals: Record<string, BottleBalance> = {};
  for (const order of orders) {
    const count = order.bottlesGiven ?? 0;
    if (order.status !== 'delivered' || !isBottleCount(count) || count === 0) continue;
    const given = (totals[order.customerId]?.given ?? 0) + count;
    totals[order.customerId] = { given, pending: Math.max(0, given - (returned[order.customerId] ?? 0)) };
  }
  return totals;
}

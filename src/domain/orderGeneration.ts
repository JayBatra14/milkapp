import {
  AgentLeave,
  Customer,
  CustomerRate,
  CustomerHoliday,
  DateString,
  OrderItem,
  ProductPrice,
  Shift,
  StandingOrderLine,
} from './types';
import { getDayOfWeek, isBetween } from './dates';

export interface GenerateOrdersInput {
  date: DateString;
  customers: Customer[];
  standingOrders: StandingOrderLine[];
  leaves: AgentLeave[];
  holidays: CustomerHoliday[];
  productPrices: ProductPrice[];
  customerRates?: CustomerRate[];
}

export interface OrderInput {
  customerId: string;
  agentId: string; // Substitute agent if original is on approved leave
  date: DateString;
  shift: Shift;
  items: OrderItem[];
}

/** Resolve unit price for a product on a specific date */
export function resolvePrice(
  productId: string,
  date: DateString,
  prices: ProductPrice[],
): number {
  return findEffectivePrice(productId, date, prices)?.pricePaise ?? 0;
}

export function findEffectivePrice(productId: string, date: DateString, prices: ProductPrice[]): ProductPrice | undefined {
  let current: ProductPrice | undefined;
  for (const price of prices) {
    if (price.productId === productId && price.effectiveFrom <= date &&
      (!current || price.effectiveFrom >= current.effectiveFrom)) current = price;
  }
  return current;
}

export function findCustomerRate(customerId: string, productId: string, date: DateString, rates: readonly CustomerRate[]): CustomerRate | undefined {
  let current: CustomerRate | undefined;
  for (const rate of rates) {
    if (rate.customerId === customerId && rate.productId === productId && rate.effectiveFrom <= date &&
      (!current || rate.effectiveFrom >= current.effectiveFrom)) current = rate;
  }
  return current;
}

export function customerUnitPrice(customerId: string, productId: string, date: DateString, prices: ProductPrice[], rates: readonly CustomerRate[] = []) {
  return findCustomerRate(customerId, productId, date, rates)?.pricePaise ??
    findEffectivePrice(productId, date, prices)?.pricePaise;
}

/** Resolve effective agent for customer; redirects to substitute if on approved leave */
export function resolveAgent(
  originalAgentId: string,
  date: DateString,
  leaves: AgentLeave[],
): string {
  const leave = leaves.find(
    (l) =>
      l.agentId === originalAgentId &&
      l.status === 'approved' &&
      isBetween(date, l.startDate, l.endDate) &&
      l.substituteAgentId,
  );
  return leave?.substituteAgentId ?? originalAgentId;
}

/** Check if customer is on holiday on date */
export function isCustomerOnHoliday(
  customerId: string,
  date: DateString,
  holidays: CustomerHoliday[],
): boolean {
  return holidays.some(
    (h) => h.customerId === customerId && isBetween(date, h.startDate, h.endDate),
  );
}

/**
 * Pure domain logic to generate orders for a specific date.
 * Rules:
 * 1. Stopped customers are skipped
 * 2. Customers on holiday are skipped
 * 3. Approved leave redirects orders to the substitute agent
 * 4. Standing orders filter by weekday (empty weekdays means daily)
 * 5. Unit price is snapshotted from ProductPrice
 */
export function generateDailyOrders(input: GenerateOrdersInput): OrderInput[] {
  const { date, customers, standingOrders, leaves, holidays, productPrices } = input;
  const dow = getDayOfWeek(date);

  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const result: OrderInput[] = [];

  // Group standing orders by customer + shift
  const groups = new Map<string, StandingOrderLine[]>();
  for (const sol of standingOrders) {
    if (!sol.isActive) continue;
    const key = `${sol.customerId}|${sol.shift}`;
    const arr = groups.get(key) ?? [];
    arr.push(sol);
    groups.set(key, arr);
  }

  for (const [key, lines] of groups) {
    const [customerId, shift] = key.split('|') as [string, Shift];
    const customer = customerMap.get(customerId);
    if (!customer) continue;
    if (customer.status === 'stopped') continue;
    if (isCustomerOnHoliday(customerId, date, holidays)) continue;

    // Filter lines active on this weekday
    const activeLines = lines.filter(
      (l) => l.weekdays.length === 0 || l.weekdays.includes(dow),
    );
    if (activeLines.length === 0) continue;

    const items: OrderItem[] = activeLines.map((l) => ({
      productId: l.productId,
      quantity: l.quantity,
      unitPricePaise: customerUnitPrice(customerId, l.productId, date, productPrices, input.customerRates) ?? 0,
    }));

    const agentId = resolveAgent(customer.agentId, date, leaves);

    result.push({ customerId, agentId, date, shift, items });
  }

  return result;
}

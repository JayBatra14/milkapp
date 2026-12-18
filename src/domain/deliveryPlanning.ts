import type { DateString, DeliverySkip, Order } from './types';

export function deliverySkipKey(customerId: string, date: DateString) {
  return JSON.stringify([customerId, date]);
}

export function isDeliverySkipped(skips: Readonly<Record<string, DeliverySkip>> | undefined, customerId: string, date: DateString) {
  return !!skips?.[deliverySkipKey(customerId, date)];
}

export function visibleDeliveries(orders: Order[], skips?: Readonly<Record<string, DeliverySkip>>) {
  return orders.filter((order) => order.status !== 'pending' || !isDeliverySkipped(skips, order.customerId, order.date));
}

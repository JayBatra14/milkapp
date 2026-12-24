import type { Customer, DeliveryLocation } from './types';

export function isDeliveryLocation(value: DeliveryLocation | null | undefined): value is DeliveryLocation {
  return !!value && Number.isFinite(value.latitude) && Math.abs(value.latitude) <= 90 &&
    Number.isFinite(value.longitude) && Math.abs(value.longitude) <= 180;
}

export function customerMapQuery(customer: Pick<Customer, 'address' | 'landmark' | 'deliveryLocation'>): string | undefined {
  if (isDeliveryLocation(customer.deliveryLocation)) {
    return `${customer.deliveryLocation.latitude},${customer.deliveryLocation.longitude}`;
  }
  if (!customer.address.trim()) return undefined;
  return [customer.address, customer.landmark, 'Agra, India'].filter(Boolean).join(', ');
}

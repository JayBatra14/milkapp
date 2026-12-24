import * as Linking from 'expo-linking';
import { customerMapQuery } from '../domain/customerLocation';
import type { Customer } from '../domain/types';

export function getWhatsAppNumber(phone: string): string | undefined {
  const value = phone.trim();
  if (!/^\+?[\d\s().-]+$/.test(value)) return undefined;
  const digits = value.replace(/\D/g, '');
  if (!value.startsWith('+') && !digits.startsWith('00') && /^0?\d{10}$/.test(digits)) {
    return `91${digits.slice(-10)}`;
  }
  const international = digits.replace(/^00/, '');
  return /^[1-9]\d{7,14}$/.test(international) ? international : undefined;
}

export async function openWhatsAppChat(phone: string, message?: string): Promise<void> {
  const phoneParam = getWhatsAppNumber(phone);
  if (!phoneParam) throw new Error('A valid phone number is required.');
  const text = message ? `text=${encodeURIComponent(message)}` : '';

  try {
    await Linking.openURL(`whatsapp://send?phone=${phoneParam}${text ? `&${text}` : ''}`);
  } catch {
    await Linking.openURL(`https://wa.me/${phoneParam}${text ? `?${text}` : ''}`);
  }
}

export function openDialer(phone: string): void {
  Linking.openURL(`tel:${phone}`);
}

export function openCustomerMap(customer: Pick<Customer, 'address' | 'landmark' | 'deliveryLocation'>): Promise<void> {
  const query = customerMapQuery(customer);
  return query ? openMapSearch(query) : Promise.resolve();
}

export async function openMapSearch(query: string): Promise<void> {
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  await Linking.openURL(url);
}

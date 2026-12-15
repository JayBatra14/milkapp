import * as Linking from 'expo-linking';
import { Bill, Customer, ShopSettings } from '../domain/types';
import { formatINR } from '../domain/money';
import { formatDate } from '../domain/dates';

export async function shareBillViaWhatsApp({
  bill,
  customer,
  settings,
}: {
  bill: Bill;
  customer: Customer;
  settings: ShopSettings;
}): Promise<void> {
  const message = `*${settings.shopName}* - Milk Bill
Customer: *${customer.name}*
Period: ${formatDate(bill.periodStart)} to ${formatDate(bill.periodEnd)}

Current Bill: ${formatINR(bill.subtotalPaise)}
Previous Due: ${formatINR(bill.openingBalancePaise)}
Payments Made: ${formatINR(bill.paymentsDuringPeriodPaise)}
*Total Due: ${formatINR(bill.totalDuePaise)}*

Pay via UPI: *${settings.upiId}*
Thank you for your patronage!`;

  await openWhatsAppChat(customer.phone, message);
}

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

export function openMapAddress(address: string, landmark?: string): void {
  const query = landmark ? `${address}, ${landmark}, Agra, India` : `${address}, Agra, India`;
  openMapSearch(query);
}

export function openMapSearch(query: string): void {
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  Linking.openURL(url);
}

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

  const cleanPhone = customer.phone.replace(/[^0-9]/g, '');
  const phoneParam = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const url = `whatsapp://send?phone=${phoneParam}&text=${encodeURIComponent(message)}`;

  try {
    await Linking.openURL(url);
  } catch {
    await Linking.openURL(`https://wa.me/${phoneParam}?text=${encodeURIComponent(message)}`);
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

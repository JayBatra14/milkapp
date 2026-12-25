import { eachDayOfPeriod, formatDate, formatMonthYear, toISTDateString } from '../domain/dates';
import type { Bill, Customer, Product, Shift, ShopSettings } from '../domain/types';
import { en } from '../i18n/en';
import { hi } from '../i18n/hi';
import { localizeDemoText } from '../i18n/demoText';

export interface InvoiceInput {
  bill: Bill;
  customer: Customer;
  settings: ShopSettings;
  products: readonly Product[];
  language: 'en' | 'hi';
  agentName?: string;
}

const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 6 });
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const formatMoney = (paise: number) => money.format(paise / 100);

export function buildInvoice({ bill, customer, settings, products, language, agentName }: InvoiceInput) {
  const copy = language === 'hi' ? hi : en;
  const dates = eachDayOfPeriod(bill.periodStart, bill.periodEnd);
  const productMap = new Map(products.map((product) => [product.id, product]));
  const groups = new Map<string, Bill['items']>();
  const deliveryDays = new Set<string>();
  const deliveryShifts = new Set<Shift>();
  for (const item of bill.items) {
    if (!item.quantity && !item.lineTotalPaise) continue;
    const group = groups.get(item.productId) ?? [];
    group.push(item);
    groups.set(item.productId, group);
    deliveryDays.add(item.date);
    deliveryShifts.add(item.shift);
  }
  const shifts = (['morning', 'evening'] as const).filter((shift) => deliveryShifts.has(shift));
  const unitTotals = new Map<string, number>();
  const sections = [...groups].map(([id, items]) => {
    const product = productMap.get(id);
    const name = (language === 'hi' ? product?.nameHi : product?.nameEn) ?? id;
    const unit = product ? copy[`unit_${product.unit}`] : '';
    const rowMap = new Map<string, { quantities: Record<Shift, number>; amount: number }>();
    let quantity = 0;
    let amount = 0;
    let minRate = Infinity;
    let maxRate = -Infinity;
    for (const item of items) {
      const row = rowMap.get(item.date) ?? { quantities: { morning: 0, evening: 0 }, amount: 0 };
      row.quantities[item.shift] += item.quantity;
      row.amount += item.lineTotalPaise;
      rowMap.set(item.date, row);
      quantity += item.quantity;
      amount += item.lineTotalPaise;
      minRate = Math.min(minRate, item.unitPricePaise);
      maxRate = Math.max(maxRate, item.unitPricePaise);
    }
    const unitKey = unit || name;
    unitTotals.set(unitKey, (unitTotals.get(unitKey) ?? 0) + quantity);
    return {
      id,
      name,
      rate: formatMoney(minRate) + (minRate === maxRate ? '' : `–${formatMoney(maxRate)}`) + (unit ? ` / ${unit}` : ''),
      columns: [
        copy.entry_date,
        ...shifts.map((shift) => copy[`shift_${shift}`]),
        copy.invoice_amount,
      ],
      rows: dates.map((date) => {
        const row = rowMap.get(date);
        return {
          date,
          cells: [
            date.slice(-2),
            ...shifts.map((shift) => row?.quantities[shift] ? whole.format(row.quantities[shift]) : '-'),
            row ? formatMoney(row.amount) : '-',
          ],
        };
      }),
      totalQuantity: [whole.format(quantity), unit].filter(Boolean).join(' '),
      totalAmount: formatMoney(amount),
    };
  });

  const due = bill.totalDuePaise;
  const paymentStatus = due <= 0 ? copy.bill_status_paid :
    bill.paymentsDuringPeriodPaise > 0 ? copy.bill_status_partially_paid : copy.status_pending;
  const upiId = settings.upiId.trim();
  const upiUri = upiId && due > 0
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(settings.shopName)}&am=${(due / 100).toFixed(2)}&cu=INR`
    : '';
  const issuedAt = new Date(bill.issuedAt ?? bill.createdAt);
  const issuedDate = Number.isNaN(issuedAt.getTime()) ? '' : formatDate(toISTDateString(issuedAt));
  return {
    copy,
    billId: bill.id,
    shop: localizeDemoText(language, settings.shopName),
    shopContact: [settings.address, settings.phone].filter(Boolean).join(' · '),
    customer: localizeDemoText(language, customer.name),
    customerContact: [localizeDemoText(language, customer.address), localizeDemoText(language, customer.landmark), customer.phone].filter(Boolean).join(' · '),
    period: formatMonthYear(bill.periodStart),
    periodDates: `${formatDate(bill.periodStart)} – ${formatDate(bill.periodEnd)}`,
    issuedDate,
    agentName: agentName ? localizeDemoText(language, agentName) : undefined,
    upiId: upiUri ? upiId : '',
    upiUri,
    qrUrl: upiUri ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiUri)}` : '',
    sections,
    totals: [
      [copy.invoice_delivery_days, whole.format(deliveryDays.size)],
      ...(unitTotals.size ? [[copy.invoice_total_quantity, [...unitTotals]
        .map(([unit, qty]) => `${whole.format(qty)} ${unit}`).join(' · ')]] : []),
      [copy.bill_subtotal, formatMoney(bill.subtotalPaise)],
      [copy.bill_opening, formatMoney(bill.openingBalancePaise)],
      [copy.bill_payments, formatMoney(bill.paymentsDuringPeriodPaise)],
      [copy.invoice_payment_status, paymentStatus],
    ],
    balanceLabel: due < 0 ? copy.invoice_credit : copy.bill_total,
    balance: formatMoney(Math.abs(due)),
  };
}

export type Invoice = ReturnType<typeof buildInvoice>;

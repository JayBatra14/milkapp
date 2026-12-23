import { endOfMonth, startOfMonth } from './dates';
import { multiplyPaise } from './money';
import type { DateString, Paise, PaymentMode } from './types';

export type SupplierRate = { productId: string } & (
  { kind: 'fixed'; unitPaise: Paise } | { kind: 'fat_snf'; fatPaise: Paise; snfPaise?: Paise }
);

export interface SupplierDetails {
  code: string;
  name: string;
  phone: string;
  address: string;
  note?: string;
  rates: SupplierRate[];
}

export interface Supplier extends SupplierDetails {
  id: string;
  archived?: boolean;
}

type TransactionDetails = { date: DateString; note?: string };
type Purchase = { kind: 'purchase'; productId: string; quantity: number; fat?: number; snf?: number };
type Payment = { kind: 'payment' | 'advance'; amountPaise: Paise; mode: PaymentMode };
export type SupplierTransactionInput = TransactionDetails & (Purchase | Payment);
export type SupplierTransaction = TransactionDetails & { id: string; supplierId: string } &
  ((Purchase & { rate: SupplierRate; unitPaise: Paise; amountPaise: Paise }) | Payment);
export type SupplierPurchase = Extract<SupplierTransaction, { kind: 'purchase' }>;

export function supplierPurchaseAmounts(rate: SupplierRate, quantity: number, fat?: number, snf?: number) {
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error('Enter a positive quantity.');
  let unitPaise: Paise;
  if (rate.kind === 'fixed') {
    unitPaise = rate.unitPaise;
  } else {
    if (fat === undefined || !Number.isFinite(fat) || fat < 0 || fat > 100) throw new Error('Enter a FAT value between 0 and 100.');
    if (snf !== undefined && (!Number.isFinite(snf) || snf < 0 || snf > 100)) {
      throw new Error('Enter an SNF value between 0 and 100.');
    }
    unitPaise = Math.round(fat * rate.fatPaise + (rate.snfPaise === undefined ? 0 : (snf ?? 0) * rate.snfPaise));
  }
  const amountPaise = multiplyPaise(unitPaise, quantity);
  if (!Number.isSafeInteger(unitPaise) || !Number.isSafeInteger(amountPaise) || amountPaise < 0) {
    throw new Error('The calculated purchase amount is out of range.');
  }
  return { unitPaise, amountPaise };
}

export function supplierCycle(transactions: readonly SupplierTransaction[], month: DateString) {
  const start = startOfMonth(month);
  const end = endOfMonth(month);
  let openingPaise = 0;
  let purchasesPaise = 0;
  let paidPaise = 0;
  let advancesPaise = 0;
  for (const transaction of transactions) {
    if (transaction.date < start) {
      openingPaise += transaction.kind === 'purchase' ? transaction.amountPaise : -transaction.amountPaise;
    } else if (transaction.date <= end) {
      if (transaction.kind === 'purchase') purchasesPaise += transaction.amountPaise;
      else {
        paidPaise += transaction.amountPaise;
        if (transaction.kind === 'advance') advancesPaise += transaction.amountPaise;
      }
    }
  }
  const balance = openingPaise + purchasesPaise - paidPaise;
  return { start, end, openingPaise, purchasesPaise, paidPaise, advancesPaise, owedPaise: Math.max(0, balance), creditPaise: Math.max(0, -balance) };
}

import { Paise } from './types';

/** Multiply paise by quantity, rounding to nearest whole paise */
export function multiplyPaise(paise: Paise, qty: number): Paise {
  return Math.round(paise * qty);
}

/** Add two paise values */
export function addPaise(a: Paise, b: Paise): Paise {
  return a + b;
}

/** Sum an array of paise values */
export function sumPaise(values: Paise[]): Paise {
  return values.reduce((acc, v) => acc + v, 0);
}

/** Convert rupees to integer paise (e.g. 12.50 -> 1250) */
export function toPaise(rupees: number): Paise {
  return Math.round(rupees * 100);
}

/** Convert integer paise to decimal rupees (e.g. 1250 -> 12.50) */
export function fromPaise(paise: Paise): number {
  return paise / 100;
}

/** Format paise as INR currency: "Rs 1,234.50" or "-Rs 1,234.50" */
export function formatINR(paise: Paise): string {
  const isNegative = paise < 0;
  const absPaise = Math.abs(paise);
  const rupees = fromPaise(absPaise);
  const formatted = rupees.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return isNegative ? `-Rs ${formatted}` : `Rs ${formatted}`;
}

/** Format paise as compact INR: "Rs 1.2k" or "Rs 1.5L" */
export function formatINRCompact(paise: Paise): string {
  const isNegative = paise < 0;
  const absRupees = fromPaise(Math.abs(paise));
  let str: string;
  if (absRupees >= 100000) {
    str = (absRupees / 100000).toFixed(1) + 'L';
  } else if (absRupees >= 1000) {
    str = (absRupees / 1000).toFixed(1) + 'k';
  } else {
    str = absRupees.toFixed(0);
  }
  return isNegative ? `-Rs ${str}` : `Rs ${str}`;
}

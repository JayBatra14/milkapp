import { addDays, today } from '../../domain/dates';
import { supplierPurchaseAmounts, type SupplierRate, type SupplierTransaction } from '../../domain/suppliers';
import type { SupplierRepo } from '../repositories';
import { delay, genId, getState, setState, type StoreState } from './store';

function requireOwner(state: StoreState) {
  if (!state.users.some((user) => user.id === state.currentUserId && user.role === 'owner')) {
    throw new Error('Only the owner can manage suppliers.');
  }
}

function requireSupplier(state: StoreState, id: string) {
  const supplier = state.suppliers?.find((entry) => entry.id === id && !entry.archived);
  if (!supplier) throw new Error('Supplier unavailable.');
  return supplier;
}

function validRate(rate: SupplierRate) {
  const valid = (value: number) => Number.isSafeInteger(value) && value >= 0;
  return rate.kind === 'fixed' ? valid(rate.unitPaise) :
    valid(rate.fatPaise) && (rate.snfPaise === undefined || valid(rate.snfPaise));
}

export const mockSupplierRepo: SupplierRepo = {
  async getAll() {
    await delay();
    const state = await getState();
    requireOwner(state);
    return JSON.parse(JSON.stringify({ suppliers: state.suppliers ?? [], transactions: state.supplierTransactions ?? [] }));
  },

  async saveSupplier(details, id) {
    await delay();
    await setState((state) => {
      requireOwner(state);
      const existing = id ? requireSupplier(state, id) : undefined;
      const suppliers = state.suppliers ?? [];
      const code = details.code.trim();
      const name = details.name.trim();
      if (!code || !name || !details.rates.length) throw new Error('Enter a supplier name, ID, and at least one product rate.');
      if (suppliers.some((supplier) => supplier.id !== id && supplier.code.toLowerCase() === code.toLowerCase())) {
        throw new Error('This supplier ID is already in use.');
      }
      if (new Set(details.rates.map((rate) => rate.productId)).size !== details.rates.length ||
        details.rates.some((rate) => !validRate(rate) || !state.products.some((product) => product.id === rate.productId &&
          (!product.isArchived || existing?.rates.some((previous) => previous.productId === rate.productId))))) {
        throw new Error('Choose catalog products and enter valid rates.');
      }
      const supplier = { ...details, id: id ?? genId('supplier'), code, name, rates: details.rates.map((rate) => ({ ...rate })) };
      return { ...state, suppliers: id ? suppliers.map((entry) => entry.id === id ? supplier : entry) : [...suppliers, supplier] };
    }, 'suppliers:changed');
  },

  async archiveSupplier(id) {
    await delay();
    await setState((state) => {
      requireOwner(state);
      requireSupplier(state, id);
      return { ...state, suppliers: state.suppliers?.map((supplier) => supplier.id === id ? { ...supplier, archived: true } : supplier) };
    }, 'suppliers:changed');
  },

  async saveTransaction(supplierId, details, id) {
    await delay();
    await setState((state) => {
      requireOwner(state);
      const supplier = requireSupplier(state, supplierId);
      const transactions = state.supplierTransactions ?? [];
      const earlier = id ? transactions.find((entry) => entry.id === id) : undefined;
      if (id && !earlier) throw new Error('Transaction unavailable.');
      if (earlier) {
        if ((earlier.kind === 'purchase') !== (details.kind === 'purchase')) throw new Error('Transaction unavailable.');
        if (earlier.supplierId !== supplierId) {
          if (earlier.kind !== 'purchase') throw new Error('Transaction unavailable.');
          requireSupplier(state, earlier.supplierId);
        }
      }
      const date = details.date;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || addDays(date, 0) !== date || date > today()) throw new Error('Choose a valid transaction date.');
      const identity = { id: id ?? genId('supplier-tx'), supplierId };
      let transaction: SupplierTransaction;
      if (details.kind === 'purchase') {
        const rate = earlier?.kind === 'purchase' && earlier.supplierId === supplierId && earlier.productId === details.productId ? earlier.rate :
          supplier.rates.find((entry) => entry.productId === details.productId);
        if (!rate) throw new Error('Set a supplier rate for this product first.');
        transaction = { ...details, ...identity, rate: { ...rate }, ...supplierPurchaseAmounts(rate, details.quantity, details.fat, details.snf) };
      } else {
        if (!Number.isSafeInteger(details.amountPaise) || details.amountPaise <= 0) throw new Error('Enter a valid payment amount.');
        transaction = { ...details, ...identity };
      }
      return { ...state, supplierTransactions: id ? transactions.map((entry) => entry.id === id ? transaction : entry) : [...transactions, transaction] };
    }, 'suppliers:changed');
  },

  async deleteTransaction(supplierId, id) {
    await delay();
    await setState((state) => {
      requireOwner(state);
      requireSupplier(state, supplierId);
      return { ...state, supplierTransactions: state.supplierTransactions?.filter((entry) => entry.id !== id || entry.supplierId !== supplierId) };
    }, 'suppliers:changed');
  },
};

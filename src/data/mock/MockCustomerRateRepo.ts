import { today } from '../../domain/dates';
import { findCustomerRate, findEffectivePrice } from '../../domain/orderGeneration';
import type { CustomerRateRepo } from '../repositories';
import { delay, getState, setState } from './store';

export const mockCustomerRateRepo: CustomerRateRepo = {
  async getCurrentRates(customerId, date) {
    await delay();
    const state = await getState();
    return state.products.flatMap((product) => {
      const rate = findCustomerRate(customerId, product.id, date, state.customerRates ?? []);
      return rate && rate.pricePaise !== null ? [{ ...rate }] : [];
    });
  },

  async getEffectivePrices(customerId, date) {
    await delay();
    const state = await getState();
    return state.products.flatMap((product) => {
      const rate = findCustomerRate(customerId, product.id, date, state.customerRates ?? []);
      if (rate && rate.pricePaise !== null) {
        return [{ id: `${customerId}:${product.id}`, productId: product.id, effectiveFrom: rate.effectiveFrom, pricePaise: rate.pricePaise }];
      }
      const catalog = findEffectivePrice(product.id, date, state.productPrices);
      return catalog ? [{ ...catalog }] : [];
    });
  },

  async setRate(customerId, productId, pricePaise) {
    await delay();
    await setState((state) => {
      if (!state.users.some((user) => user.id === state.currentUserId && user.role === 'owner')) {
        throw new Error('Only the owner can change customer rates.');
      }
      if (!state.customers.some((customer) => customer.id === customerId) ||
        !state.products.some((product) => product.id === productId && !product.isArchived)) {
        throw new Error('Customer or product not found.');
      }
      if (pricePaise !== null && (!Number.isSafeInteger(pricePaise) || pricePaise < 0)) {
        throw new Error('Enter a valid rate.');
      }
      const effectiveFrom = today();
      const previous = state.customerRates ?? [];
      return {
        ...state,
        customerRates: [...previous.filter((rate) => rate.customerId !== customerId ||
          rate.productId !== productId || rate.effectiveFrom !== effectiveFrom), { customerId, productId, effectiveFrom, pricePaise }],
      };
    }, 'customer-rates:changed');
  },
};

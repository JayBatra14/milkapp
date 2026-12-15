import { bottleBalances, isBottleCount } from '../../domain/bottles';
import type { BottleRepo } from '../repositories';
import { delay, getState, setState } from './store';

export const mockBottleRepo: BottleRepo = {
  async getBalances() {
    await delay();
    const state = await getState();
    return bottleBalances(state.orders, state.returnedBottles ?? {});
  },

  async setPending(customerId, count) {
    await delay();
    await setState((state) => {
      if (!state.users.some((user) => user.id === state.currentUserId && user.role === 'owner')) {
        throw new Error('Only the owner can adjust pending bottles.');
      }
      if (!state.customers.some((customer) => customer.id === customerId)) throw new Error('Customer not found.');
      const given = bottleBalances(state.orders, {})[customerId]?.given ?? 0;
      if (!isBottleCount(count) || count > given) throw new Error('Enter a whole number between zero and bottles given.');
      return { ...state, returnedBottles: { ...state.returnedBottles, [customerId]: given - count } };
    }, 'bottles:changed');
  },
};

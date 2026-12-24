import { bottleBalances, isBottleCount } from '../../domain/bottles';
import { addDays, today } from '../../domain/dates';
import type { BottleRepo } from '../repositories';
import { delay, getState, setState, type StoreState } from './store';

function requireOwner(state: StoreState) {
  if (!state.users.some((user) => user.id === state.currentUserId && user.role === 'owner')) {
    throw new Error('Only the owner can manage agent bottle handoffs.');
  }
}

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

  async getAgentHandoffs() {
    await delay();
    const state = await getState();
    requireOwner(state);
    return (state.agentBottleHandoffs ?? []).map((entry) => ({ ...entry }));
  },

  async saveAgentHandoff(entry) {
    await delay();
    await setState((state) => {
      requireOwner(state);
      if (!state.agents.some((agent) => agent.id === entry.agentId)) throw new Error('Agent not found.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date) || addDays(entry.date, 0) !== entry.date || entry.date > today()) {
        throw new Error('Choose a valid handoff date.');
      }
      if (!isBottleCount(entry.given) || !isBottleCount(entry.returned)) throw new Error('Enter whole bottle counts.');
      const others = (state.agentBottleHandoffs ?? []).filter((previous) =>
        previous.agentId !== entry.agentId || previous.date !== entry.date);
      return { ...state, agentBottleHandoffs: [...others, { ...entry }] };
    }, 'agent-bottles:changed');
  },
};

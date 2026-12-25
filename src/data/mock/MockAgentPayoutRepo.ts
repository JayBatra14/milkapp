import { addDays, isBetween, startOfMonth, endOfMonth, today } from '../../domain/dates';
import type { AgentPayoutRepo } from '../repositories';
import { delay, genId, getState, setState } from './store';

function validDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && addDays(date, 0) === date && date <= today();
}

function requireOwner(state: Awaited<ReturnType<typeof getState>>) {
  if (!state.users.some((user) => user.id === state.currentUserId && user.role === 'owner')) {
    throw new Error('Only the owner can manage agent payouts.');
  }
}

export const mockAgentPayoutRepo: AgentPayoutRepo = {
  async getByAgent(agentId) {
    await delay();
    const state = await getState();
    requireOwner(state);
    return (state.agentPayouts ?? []).filter((payment) => payment.agentId === agentId).map((payment) => ({ ...payment }));
  },

  async getByMonth(monthStart) {
    await delay();
    const state = await getState();
    requireOwner(state);
    return (state.agentPayouts ?? []).filter((payment) =>
      isBetween(payment.periodStart, monthStart, endOfMonth(monthStart))).map((payment) => ({ ...payment }));
  },

  async getByPaymentDateRange(start, end) {
    await delay();
    const state = await getState();
    requireOwner(state);
    return (state.agentPayouts ?? []).filter((payout) =>
      isBetween(payout.paidOn ?? payout.periodStart, start, end)).map((payout) => ({ ...payout }));
  },

  record(payout) {
    return this.save({ ...payout, id: genId('agent-pay') });
  },

  async save(payout) {
    await delay();
    await setState((state) => {
      requireOwner(state);
      if (!state.agents.some((agent) => agent.id === payout.agentId)) throw new Error('Agent not found.');
      if (!Number.isSafeInteger(payout.amountPaise) || payout.amountPaise <= 0) throw new Error('Enter a valid payout amount.');
      const date = payout.periodStart;
      if (!validDate(date) || (payout.paidOn !== undefined && !validDate(payout.paidOn)) ||
        (payout.period === 'monthly' && startOfMonth(date) !== date)) {
        throw new Error('Choose a valid payout period.');
      }
      const payments = state.agentPayouts ?? [];
      return {
        ...state,
        agentPayouts: [
          ...payments.filter((payment) => {
            if (payout.id) return payment.id !== payout.id;
            return !!payment.id || payment.agentId !== payout.agentId || payment.period !== payout.period || payment.periodStart !== date;
          }),
          { ...payout },
        ],
      };
    }, 'agent-payouts:changed');
  },
};

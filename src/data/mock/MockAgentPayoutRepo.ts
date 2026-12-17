import { addDays, isBetween, startOfMonth, endOfMonth, today } from '../../domain/dates';
import type { AgentPayoutRepo } from '../repositories';
import { delay, getState, setState } from './store';

function requireOwner(state: Awaited<ReturnType<typeof getState>>) {
  if (!state.users.some((user) => user.id === state.currentUserId && user.role === 'owner')) {
    throw new Error('Only the owner can manage agent payouts.');
  }
}

export const mockAgentPayoutRepo: AgentPayoutRepo = {
  async getByMonth(monthStart) {
    await delay();
    const state = await getState();
    requireOwner(state);
    return (state.agentPayouts ?? []).filter((payment) =>
      isBetween(payment.periodStart, monthStart, endOfMonth(monthStart))).map((payment) => ({ ...payment }));
  },

  async save(payout) {
    await delay();
    await setState((state) => {
      requireOwner(state);
      if (!state.agents.some((agent) => agent.id === payout.agentId)) throw new Error('Agent not found.');
      if (!Number.isSafeInteger(payout.amountPaise) || payout.amountPaise <= 0) throw new Error('Enter a valid payout amount.');
      const date = payout.periodStart;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || addDays(date, 0) !== date || date > today() ||
        (payout.period === 'monthly' && startOfMonth(date) !== date)) {
        throw new Error('Choose a valid payout period.');
      }
      const payments = state.agentPayouts ?? [];
      return {
        ...state,
        agentPayouts: [
          ...payments.filter((payment) => payment.agentId !== payout.agentId ||
            payment.period !== payout.period || payment.periodStart !== date),
          { ...payout },
        ],
      };
    }, 'agent-payouts:changed');
  },
};

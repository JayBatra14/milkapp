import { getState, setState, delay, genId } from './store';
import { Agent, User } from '../../domain/types';
import { AgentRepo } from '../repositories/index';
import { today } from '../../domain/dates';
import { resolveAgent } from '../../domain/orderGeneration';

export class MockAgentRepo implements AgentRepo {
  async getAll(): Promise<Agent[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.agents));
  }

  async getById(id: string): Promise<Agent | null> {
    await delay();
    const s = await getState();
    const ag = s.agents.find((a) => a.id === id);
    return JSON.parse(JSON.stringify(ag ?? null));
  }

  async create(data: Omit<Agent, 'id' | 'createdAt'>): Promise<Agent> {
    await delay();
    const agent: Agent = { ...data, id: genId('agent'), createdAt: today() };
    const user: User = { id: genId('user'), role: 'agent', agentId: agent.id, name: agent.name, phone: agent.phone };
    await setState((prev) => ({ ...prev, agents: [...prev.agents, agent], users: [...prev.users, user] }), 'agents:changed');
    return JSON.parse(JSON.stringify(agent));
  }

  async update(id: string, patch: Partial<Agent>): Promise<Agent> {
    await delay();
    let updated: Agent | undefined;
    await setState((prev) => {
      const agents = prev.agents.map((a) => {
        if (a.id !== id) return a;
        if (a.isArchived) throw new Error('This agent has been deleted.');
        updated = { ...a, ...patch, id };
        return updated;
      });
      if (!updated) throw new Error('Agent not found.');
      const { name, phone } = updated;
      return { ...prev, agents, users: prev.users.map((user) => user.agentId === id ? { ...user, name, phone } : user) };
    }, 'agents:changed');
    if (!updated) throw new Error(`Agent ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async deactivate(id: string): Promise<Agent> {
    return this.update(id, { isActive: false });
  }

  async delete(id: string, replacementId?: string): Promise<void> {
    await delay();
    await setState((state) => {
      const agent = state.agents.find((entry) => entry.id === id);
      if (!agent || agent.isArchived) return state;
      const currentDate = today();
      const coverage = state.leaves.filter((leave) => leave.status === 'approved' && leave.endDate >= currentDate && leave.substituteAgentId === id);
      const replacement = state.agents.find((entry) => entry.id !== id && entry.id === replacementId && entry.isActive && !entry.isArchived);
      if (!replacement && (coverage.length > 0 || state.customers.some((customer) => customer.agentId === id) ||
        state.orders.some((order) => order.agentId === id && order.status === 'pending'))) {
        throw new Error('Choose an active replacement for this agent’s customers, pending deliveries, or substitute assignments.');
      }
      if (replacement && coverage.some((leave) => leave.agentId === replacement.id || state.leaves.some((other) =>
        other.agentId === replacement.id && other.status === 'approved' && other.startDate <= leave.endDate &&
        other.endDate >= currentDate && other.endDate >= leave.startDate))) {
        throw new Error('Choose a replacement who can cover the existing approved leave dates.');
      }
      const leaves = state.leaves.map((leave) => replacement && coverage.includes(leave)
        ? { ...leave, substituteAgentId: replacement.id } : leave);
      const deletedUserIds = new Set(state.users.filter((user) => user.agentId === id).map((user) => user.id));
      const updatedAt = new Date().toISOString();
      return {
        ...state,
        agents: state.agents.map((entry) => entry.id === id ? { ...entry, isActive: false, isArchived: true } : entry),
        users: state.users.filter((user) => !deletedUserIds.has(user.id)),
        currentUserId: state.currentUserId && deletedUserIds.has(state.currentUserId) ? null : state.currentUserId,
        customers: state.customers.map((customer) => replacement && customer.agentId === id ? { ...customer, agentId: replacement.id } : customer),
        orders: state.orders.map((order) => replacement && order.agentId === id && order.status === 'pending'
          ? { ...order, agentId: resolveAgent(replacement.id, order.date, leaves), updatedAt } : order),
        leaves,
      };
    }, ['agents:changed', 'customers:changed', 'orders:changed', 'leaves:changed']);
  }
}

export const mockAgentRepo = new MockAgentRepo();

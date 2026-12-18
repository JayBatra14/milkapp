import { getState, setState, delay, genId, type StoreState } from './store';
import { AgentLeave, DateString } from '../../domain/types';
import { LeaveRepo } from '../repositories/index';
import { isBetween, today } from '../../domain/dates';

function ordersForApprovedLeave(state: StoreState, leave: AgentLeave, substituteAgentId: string) {
  if (leave.agentId === substituteAgentId ||
    !state.agents.some((agent) => agent.id === substituteAgentId && agent.isActive && !agent.isArchived)) {
    throw new Error('Choose another active agent as substitute.');
  }
  const overlap = state.leaves.filter((entry) => entry.status === 'approved' &&
    entry.startDate <= leave.endDate && entry.endDate >= leave.startDate);
  if (overlap.some((entry) => entry.agentId === substituteAgentId)) {
    throw new Error('The substitute is already on leave during this period.');
  }
  if (overlap.some((entry) => entry.agentId === leave.agentId || entry.substituteAgentId === leave.agentId)) {
    throw new Error('This leave overlaps an approved leave or substitute assignment for the requesting agent.');
  }
  const currentDate = today();
  const now = new Date().toISOString();
  return state.orders.map((order) =>
    order.agentId === leave.agentId && order.status === 'pending' &&
    order.date >= currentDate && isBetween(order.date, leave.startDate, leave.endDate)
      ? { ...order, agentId: substituteAgentId, updatedAt: now } : order);
}

export class MockLeaveRepo implements LeaveRepo {
  async getAll(): Promise<AgentLeave[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.leaves));
  }

  async getByAgent(agentId: string): Promise<AgentLeave[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.leaves.filter((l) => l.agentId === agentId)));
  }

  async getActiveOnDate(date: DateString): Promise<AgentLeave[]> {
    await delay();
    const s = await getState();
    return JSON.parse(
      JSON.stringify(s.leaves.filter((l) => l.status === 'approved' && isBetween(date, l.startDate, l.endDate))),
    );
  }

  async create(data: Omit<AgentLeave, 'id' | 'createdAt'>): Promise<AgentLeave> {
    await delay();
    const leave: AgentLeave = { ...data, id: genId('leave'), createdAt: today() };
    if (leave.endDate < leave.startDate) throw new Error('Leave end date must be on or after the start date.');
    if (leave.status === 'approved') {
      await setState((state) => {
        if (!state.users.some((user) => user.id === state.currentUserId && user.role === 'owner')) {
          throw new Error('Only the owner can add approved leave.');
        }
        if (!state.agents.some((agent) => agent.id === leave.agentId && agent.isActive && !agent.isArchived)) {
          throw new Error('Choose an active agent.');
        }
        return {
          ...state,
          orders: ordersForApprovedLeave(state, leave, leave.substituteAgentId ?? ''),
          leaves: [...state.leaves, leave],
        };
      }, ['leaves:changed', 'orders:changed']);
      return JSON.parse(JSON.stringify(leave));
    }
    await setState((state) => ({
      ...state,
      leaves: [...state.leaves, leave],
      notifications: [...state.notifications, {
        id: genId('notif'),
        type: 'leave_request',
        title: 'New leave request',
        body: `${state.agents.find((agent) => agent.id === leave.agentId)?.name ?? 'Agent'} · ${leave.startDate} to ${leave.endDate}`,
        relatedId: leave.id,
        isRead: false,
        createdAt: new Date().toISOString(),
      }],
    }), ['leaves:changed', 'notifications:changed']);
    return JSON.parse(JSON.stringify(leave));
  }

  async approve(id: string, substituteAgentId: string): Promise<AgentLeave> {
    await delay();
    let approved!: AgentLeave;
    await setState((state) => {
      const leave = state.leaves.find((entry) => entry.id === id);
      if (!leave) throw new Error('Leave request not found.');
      if (leave.status === 'approved' && leave.substituteAgentId === substituteAgentId) {
        approved = leave;
        return state;
      }
      if (leave.status !== 'pending') throw new Error('This leave request has already been reviewed.');
      approved = { ...leave, status: 'approved', substituteAgentId };
      return {
        ...state,
        leaves: state.leaves.map((entry) => entry.id === id ? approved : entry),
        orders: ordersForApprovedLeave(state, leave, substituteAgentId),
      };
    }, ['leaves:changed', 'orders:changed']);
    return JSON.parse(JSON.stringify(approved));
  }

  async reject(id: string): Promise<AgentLeave> {
    return this.update(id, { status: 'rejected' });
  }

  async update(id: string, patch: Partial<AgentLeave>): Promise<AgentLeave> {
    await delay();
    let updated: AgentLeave | undefined;
    await setState((prev) => {
      const leaves = prev.leaves.map((l) => {
        if (l.id !== id) return l;
        updated = { ...l, ...patch, id };
        return updated;
      });
      return { ...prev, leaves };
    }, 'leaves:changed');
    if (!updated) throw new Error(`Leave ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }
}

export const mockLeaveRepo = new MockLeaveRepo();

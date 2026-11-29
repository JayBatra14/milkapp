import { getState, setState, delay, genId } from './store';
import { AgentLeave, DateString } from '../../domain/types';
import { LeaveRepo } from '../repositories/index';
import { isBetween, today } from '../../domain/dates';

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
    await setState((prev) => ({ ...prev, leaves: [...prev.leaves, leave] }), 'leaves:changed');
    return JSON.parse(JSON.stringify(leave));
  }

  async approve(id: string, substituteAgentId: string): Promise<AgentLeave> {
    return this.update(id, { status: 'approved', substituteAgentId });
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

import { getState, setState, delay, genId } from './store';
import { Agent } from '../../domain/types';
import { AgentRepo } from '../repositories/index';
import { today } from '../../domain/dates';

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
    await setState((prev) => ({ ...prev, agents: [...prev.agents, agent] }), 'agents:changed');
    return JSON.parse(JSON.stringify(agent));
  }

  async update(id: string, patch: Partial<Agent>): Promise<Agent> {
    await delay();
    let updated: Agent | undefined;
    await setState((prev) => {
      const agents = prev.agents.map((a) => {
        if (a.id !== id) return a;
        updated = { ...a, ...patch, id };
        return updated;
      });
      return { ...prev, agents };
    }, 'agents:changed');
    if (!updated) throw new Error(`Agent ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async deactivate(id: string): Promise<Agent> {
    return this.update(id, { isActive: false });
  }
}

export const mockAgentRepo = new MockAgentRepo();

import { getState, setState, delay, genId } from './store';
import { Customer } from '../../domain/types';
import { CustomerRepo } from '../repositories/index';
import { today } from '../../domain/dates';

export class MockCustomerRepo implements CustomerRepo {
  async getAll(): Promise<Customer[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.customers));
  }

  async getByAgent(agentId: string): Promise<Customer[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.customers.filter((c) => c.agentId === agentId)));
  }

  async getById(id: string): Promise<Customer | null> {
    await delay();
    const s = await getState();
    const c = s.customers.find((cust) => cust.id === id);
    return JSON.parse(JSON.stringify(c ?? null));
  }

  async create(data: Omit<Customer, 'id' | 'createdAt'>): Promise<Customer> {
    await delay();
    const customer: Customer = { ...data, id: genId('cust'), createdAt: today() };
    await setState((prev) => {
      if (!prev.agents.some((agent) => agent.id === customer.agentId && !agent.isArchived)) throw new Error('Choose an available agent.');
      return { ...prev, customers: [...prev.customers, customer] };
    }, 'customers:changed');
    return JSON.parse(JSON.stringify(customer));
  }

  async update(id: string, patch: Partial<Customer>): Promise<Customer> {
    await delay();
    let updated: Customer | undefined;
    await setState((prev) => {
      const customers = prev.customers.map((c) => {
        if (c.id !== id) return c;
        updated = { ...c, ...patch, id };
        return updated;
      });
      return { ...prev, customers };
    }, 'customers:changed');
    if (!updated) throw new Error(`Customer ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async stop(id: string): Promise<Customer> {
    return this.update(id, { status: 'stopped' });
  }

  async restart(id: string): Promise<Customer> {
    return this.update(id, { status: 'active' });
  }

  async bulkAssignAgent(customerIds: string[], agentId: string): Promise<Customer[]> {
    await delay();
    const updated: Customer[] = [];
    await setState((prev) => {
      if (!prev.agents.some((agent) => agent.id === agentId && !agent.isArchived)) throw new Error('Choose an available agent.');
      const customers = prev.customers.map((c) => {
        if (!customerIds.includes(c.id)) return c;
        const u = { ...c, agentId };
        updated.push(u);
        return u;
      });
      return { ...prev, customers };
    }, 'customers:changed');
    return JSON.parse(JSON.stringify(updated));
  }
}

export const mockCustomerRepo = new MockCustomerRepo();

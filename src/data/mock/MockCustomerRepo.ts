import { getState, setState, delay, genId } from './store';
import { Customer } from '../../domain/types';
import { AgentCustomerInput, CustomerRepo } from '../repositories/index';
import { today } from '../../domain/dates';
import { isDeliveryLocation } from '../../domain/customerLocation';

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

  async createForCurrentAgent(data: AgentCustomerInput): Promise<Customer> {
    await delay();
    let customer!: Customer;
    await setState((state) => {
      const user = state.users.find((entry) => entry.id === state.currentUserId && entry.role === 'agent');
      const agent = state.agents.find((entry) => entry.id === user?.agentId && entry.isActive && !entry.isArchived);
      if (!agent) throw new Error('Sign in as an active delivery agent.');
      const address = data.address.trim();
      if (!address) throw new Error('Enter the delivery address.');
      if (data.deliveryLocation !== undefined && !isDeliveryLocation(data.deliveryLocation)) {
        throw new Error('Invalid customer location.');
      }
      let nextNumber = state.nextUnnamedCustomerNumber ?? 1;
      let name = data.name.trim();
      if (!name) {
        const names = new Set(state.customers.map((entry) => entry.name.toLowerCase()));
        while (names.has(`new customer ${nextNumber}`)) nextNumber++;
        name = `New customer ${nextNumber++}`;
      }
      const date = today();
      customer = {
        id: genId('cust'), name, address, phone: data.phone.trim(), landmark: data.landmark?.trim() || undefined,
        deliveryLocation: data.deliveryLocation && { ...data.deliveryLocation },
        agentId: agent.id, status: 'active', openingBalancePaise: 0, openingBalanceDate: date, createdAt: date,
      };
      return { ...state, customers: [...state.customers, customer], nextUnnamedCustomerNumber: nextNumber };
    }, 'customers:changed');
    return { ...customer };
  }

  async update(id: string, patch: Partial<Customer>): Promise<Customer> {
    await delay();
    let updated: Customer | undefined;
    await setState((prev) => {
      const customers = prev.customers.map((c) => {
        if (c.id !== id) return c;
        if ('deliveryLocation' in patch) {
          const user = prev.users.find((entry) => entry.id === prev.currentUserId);
          const assignedAgent = user?.role === 'agent' && user.agentId === c.agentId &&
            prev.agents.some((agent) => agent.id === user.agentId && agent.isActive && !agent.isArchived);
          if (user?.role !== 'owner' && (!assignedAgent || Object.keys(patch).length !== 1)) {
            throw new Error('Only the owner or the assigned agent can edit this location.');
          }
          if (!isDeliveryLocation(patch.deliveryLocation)) throw new Error('Invalid customer location.');
          updated = { ...c, ...patch, id, deliveryLocation: { ...patch.deliveryLocation } };
          return updated;
        }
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

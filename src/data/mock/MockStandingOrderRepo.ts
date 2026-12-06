import { getState, setState, delay, genId } from './store';
import { StandingOrderLine } from '../../domain/types';
import { StandingOrderRepo } from '../repositories/index';

export class MockStandingOrderRepo implements StandingOrderRepo {
  async getByCustomer(customerId: string): Promise<StandingOrderLine[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.standingOrders.filter((so) => so.customerId === customerId)));
  }

  async getAll(): Promise<StandingOrderLine[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.standingOrders));
  }

  async create(data: Omit<StandingOrderLine, 'id'>): Promise<StandingOrderLine> {
    await delay();
    const so: StandingOrderLine = { ...data, id: genId('so') };
    await setState((prev) => {
      if (!prev.products.some((product) => product.id === so.productId && !product.isArchived)) throw new Error('Choose an available product.');
      return { ...prev, standingOrders: [...prev.standingOrders, so] };
    }, 'customers:changed');
    return JSON.parse(JSON.stringify(so));
  }

  async update(id: string, patch: Partial<StandingOrderLine>): Promise<StandingOrderLine> {
    await delay();
    let updated: StandingOrderLine | undefined;
    await setState((prev) => {
      const standingOrders = prev.standingOrders.map((so) => {
        if (so.id !== id) return so;
        updated = { ...so, ...patch, id };
        return updated;
      });
      return { ...prev, standingOrders };
    }, 'customers:changed');
    if (!updated) throw new Error(`StandingOrder ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState(
      (prev) => ({ ...prev, standingOrders: prev.standingOrders.filter((so) => so.id !== id) }),
      'customers:changed',
    );
  }
}

export const mockStandingOrderRepo = new MockStandingOrderRepo();

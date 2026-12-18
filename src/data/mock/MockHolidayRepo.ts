import { getState, setState, delay, genId } from './store';
import { CustomerHoliday, DateString } from '../../domain/types';
import { HolidayRepo } from '../repositories/index';
import { isBetween } from '../../domain/dates';

export class MockHolidayRepo implements HolidayRepo {
  async getAll(): Promise<CustomerHoliday[]> {
    await delay();
    return JSON.parse(JSON.stringify((await getState()).holidays));
  }

  async getByCustomer(customerId: string): Promise<CustomerHoliday[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.holidays.filter((h) => h.customerId === customerId)));
  }

  async getActiveOnDate(date: DateString): Promise<CustomerHoliday[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.holidays.filter((h) => isBetween(date, h.startDate, h.endDate))));
  }

  async create(data: Omit<CustomerHoliday, 'id'>): Promise<CustomerHoliday> {
    await delay();
    const holiday: CustomerHoliday = { ...data, id: genId('hol') };
    await setState((prev) => ({ ...prev, holidays: [...prev.holidays, holiday] }), 'holidays:changed');
    return JSON.parse(JSON.stringify(holiday));
  }

  async update(id: string, patch: Partial<CustomerHoliday>): Promise<CustomerHoliday> {
    await delay();
    let updated: CustomerHoliday | undefined;
    await setState((prev) => {
      const holidays = prev.holidays.map((h) => {
        if (h.id !== id) return h;
        updated = { ...h, ...patch, id };
        return updated;
      });
      return { ...prev, holidays };
    }, 'holidays:changed');
    if (!updated) throw new Error(`Holiday ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState((prev) => ({ ...prev, holidays: prev.holidays.filter((h) => h.id !== id) }), 'holidays:changed');
  }
}

export const mockHolidayRepo = new MockHolidayRepo();

import { getState, setState, delay } from './store';
import { ShopSettings } from '../../domain/types';
import { SettingsRepo } from '../repositories/index';

export class MockSettingsRepo implements SettingsRepo {
  async get(): Promise<ShopSettings> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.settings));
  }

  async update(patch: Partial<ShopSettings>): Promise<ShopSettings> {
    await delay();
    let updated: ShopSettings | undefined;
    await setState((prev) => {
      updated = { ...prev.settings, ...patch };
      return { ...prev, settings: updated! };
    }, 'settings:changed');
    return JSON.parse(JSON.stringify(updated!));
  }
}

export const mockSettingsRepo = new MockSettingsRepo();

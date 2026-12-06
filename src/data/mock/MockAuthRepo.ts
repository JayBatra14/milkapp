import { getState, setState, delay } from './store';
import { User } from '../../domain/types';
import { AuthRepo } from '../repositories/index';

export class MockAuthRepo implements AuthRepo {
  async getUsers(): Promise<User[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.users));
  }

  async getCurrentSession(): Promise<{ user: User } | null> {
    await delay();
    const s = await getState();
    if (!s.currentUserId) return null;
    const user = s.users.find((u) => u.id === s.currentUserId);
    if (!user) return null;
    return { user: JSON.parse(JSON.stringify(user)) };
  }

  async login(userId: string): Promise<{ user: User }> {
    await delay();
    let user!: User;
    await setState((prev) => {
      const account = prev.users.find((entry) => entry.id === userId);
      if (!account) throw new Error(`User ${userId} not found`);
      user = account;
      return { ...prev, currentUserId: userId };
    });
    return { user: JSON.parse(JSON.stringify(user)) };
  }

  async logout(): Promise<void> {
    await delay();
    await setState((prev) => ({ ...prev, currentUserId: null }));
  }
}

export const mockAuthRepo = new MockAuthRepo();

import { getState, setState, delay, genId } from './store';
import { AppNotification } from '../../domain/types';
import { NotificationRepo } from '../repositories/index';

export class MockNotificationRepo implements NotificationRepo {
  async getAll(): Promise<AppNotification[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify([...s.notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt))));
  }

  async getUnread(): Promise<AppNotification[]> {
    await delay();
    const s = await getState();
    return JSON.parse(JSON.stringify(s.notifications.filter((n) => !n.isRead)));
  }

  async create(data: Omit<AppNotification, 'id' | 'createdAt'>): Promise<AppNotification> {
    await delay();
    const notif: AppNotification = { ...data, id: genId('notif'), createdAt: new Date().toISOString() };
    await setState((prev) => ({ ...prev, notifications: [notif, ...prev.notifications] }), 'notifications:changed');
    return JSON.parse(JSON.stringify(notif));
  }

  async markRead(id: string): Promise<AppNotification> {
    await delay();
    let updated: AppNotification | undefined;
    await setState((prev) => {
      const notifications = prev.notifications.map((n) => {
        if (n.id !== id) return n;
        updated = { ...n, isRead: true };
        return updated;
      });
      return { ...prev, notifications };
    }, 'notifications:changed');
    if (!updated) throw new Error(`Notification ${id} not found`);
    return JSON.parse(JSON.stringify(updated));
  }

  async markAllRead(): Promise<void> {
    await delay();
    await setState(
      (prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
      }),
      'notifications:changed',
    );
  }

  async delete(id: string): Promise<void> {
    await delay();
    await setState(
      (prev) => ({ ...prev, notifications: prev.notifications.filter((n) => n.id !== id) }),
      'notifications:changed',
    );
  }
}

export const mockNotificationRepo = new MockNotificationRepo();

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationRepo, subscribeToChanges } from '../data/index';
import { useUIStore } from '../store/uiStore';
import { useEffect } from 'react';

export function useNotifications() {
  const qc = useQueryClient();
  const setUnread = useUIStore((s) => s.setUnreadNotifCount);

  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['notifications'] });
    return subscribeToChanges('notifications:changed', handler);
  }, [qc]);

  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationRepo.getAll(),
  });

  useEffect(() => {
    if (query.data) {
      setUnread(query.data.filter((n) => !n.isRead).length);
    }
  }, [query.data, setUnread]);

  return query;
}

export function useMarkNotifRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationRepo.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useMarkAllNotifsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => notificationRepo.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

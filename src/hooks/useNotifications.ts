import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { useUIStore } from '../store/uiStore';
import { useEffect } from 'react';

export function useNotifications() {
  const qc = useQueryClient();
  const setUnread = useUIStore((s) => s.setUnreadNotifCount);

  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['notifications'] });
    emitter.on('notifications:changed', handler);
    return () => { emitter.off('notifications:changed', handler); };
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

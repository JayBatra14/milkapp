import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { monthlyEntryRepo, subscribeToChanges } from '../data';
import type { MonthlyEntryChange } from '../domain/monthlyEntries';
import type { DateString } from '../domain/types';
import { useAuthStore } from '../store/authStore';

export const monthlyEntriesEnabled = monthlyEntryRepo !== null;

export function useMonthlyEntries(customerId: string, month: DateString) {
  const client = useQueryClient();
  const ownerId = useAuthStore((state) => state.user?.role === 'owner' ? state.user.id : undefined);
  useEffect(() => {
    if (!monthlyEntriesEnabled || !ownerId) return;
    return subscribeToChanges(
      ['orders:changed', 'customers:changed', 'products:changed', 'customer-rates:changed', 'agents:changed', 'holidays:changed', 'leaves:changed'],
      () => client.invalidateQueries({ queryKey: ['orders', 'monthly-entry', ownerId, customerId] }),
    );
  }, [client, ownerId, customerId]);
  return useQuery({
    queryKey: ['orders', 'monthly-entry', ownerId, customerId, month],
    queryFn: () => monthlyEntryRepo?.getOrders(customerId, month) ?? [],
    enabled: !!customerId && !!ownerId && monthlyEntriesEnabled,
  });
}

export function useSaveMonthlyEntries(customerId: string, month: DateString) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (changes: readonly MonthlyEntryChange[]) => {
      if (!monthlyEntryRepo) throw new Error('Monthly entry is unavailable.');
      return monthlyEntryRepo.save(customerId, month, changes);
    },
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['orders'] }),
        client.invalidateQueries({ queryKey: ['bills'] }),
        client.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}

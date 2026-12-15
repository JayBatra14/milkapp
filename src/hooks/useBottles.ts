import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bottleRepo, subscribeToChanges } from '../data/index';
import type { BottleBalance } from '../domain/bottles';

const balanceKey = ['bottle-balances'];
export const bottleTrackingEnabled = bottleRepo !== null;

export function useBottleBalances() {
  const client = useQueryClient();
  useEffect(() => {
    if (!bottleTrackingEnabled) return;
    return subscribeToChanges(['orders:changed', 'bottles:changed'], () => client.invalidateQueries({ queryKey: balanceKey }));
  }, [client]);

  return useQuery<Record<string, BottleBalance>>({
    queryKey: balanceKey,
    queryFn: () => bottleRepo?.getBalances() ?? {},
    enabled: bottleTrackingEnabled,
  });
}

export function useSetPendingBottles() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ customerId, count }: { customerId: string; count: number }) => {
      if (!bottleRepo) throw new Error('Bottle tracking is unavailable.');
      return bottleRepo.setPending(customerId, count);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: balanceKey }),
  });
}

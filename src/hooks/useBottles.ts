import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bottleRepo, subscribeToChanges } from '../data/index';
import type { AgentBottleHandoff, BottleBalance } from '../domain/bottles';
import { useAuthStore } from '../store/authStore';

const balanceKey = ['bottle-balances'];
const handoffKey = ['agent-bottle-handoffs'];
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

export function useAgentBottleHandoffs() {
  const client = useQueryClient();
  const ownerId = useAuthStore((state) => state.user?.role === 'owner' ? state.user.id : undefined);
  useEffect(() => {
    if (bottleTrackingEnabled && ownerId) {
      return subscribeToChanges('agent-bottles:changed', () => client.invalidateQueries({ queryKey: handoffKey }));
    }
  }, [client, ownerId]);
  return useQuery({
    queryKey: [...handoffKey, ownerId],
    queryFn: () => bottleRepo?.getAgentHandoffs() ?? [],
    enabled: bottleTrackingEnabled && !!ownerId,
  });
}

export function useSaveAgentBottleHandoff() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (entry: AgentBottleHandoff) => {
      if (!bottleRepo) throw new Error('Bottle tracking is unavailable.');
      return bottleRepo.saveAgentHandoff(entry);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: handoffKey }),
  });
}

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { agentPayoutRepo, subscribeToChanges } from '../data';
import type { AgentPayout, DateString } from '../domain/types';
import { useAuthStore } from '../store/authStore';

const key = ['agent-payouts'];
export const agentPayoutsEnabled = agentPayoutRepo !== null;

export function useAgentPayouts(monthStart: DateString) {
  const client = useQueryClient();
  const ownerId = useAuthStore((state) => state.user?.role === 'owner' ? state.user.id : undefined);
  useEffect(() => {
    if (!agentPayoutsEnabled || !ownerId) return;
    return subscribeToChanges('agent-payouts:changed', () => client.invalidateQueries({ queryKey: key }));
  }, [client, ownerId]);
  return useQuery({
    queryKey: [...key, ownerId, monthStart],
    queryFn: () => agentPayoutRepo?.getByMonth(monthStart) ?? [],
    enabled: agentPayoutsEnabled && !!ownerId,
  });
}

export function useSaveAgentPayout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (payout: AgentPayout) => {
      if (!agentPayoutRepo) throw new Error('Agent payouts are unavailable.');
      return agentPayoutRepo.save(payout);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
}

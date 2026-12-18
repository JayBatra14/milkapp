import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { IS_MOCK, leaveRepo, subscribeToChanges } from '../data/index';
import { AgentLeave, DateString } from '../domain/types';
import { useEffect } from 'react';

export const ownerLeavesCanApproveOnCreate = IS_MOCK;

export function useLeaves() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['leaves'] });
    return subscribeToChanges('leaves:changed', handler);
  }, [qc]);

  return useQuery({
    queryKey: ['leaves'],
    queryFn: () => leaveRepo.getAll(),
  });
}

export function useLeavesByAgent(agentId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['leaves', 'agent', agentId] });
    return subscribeToChanges('leaves:changed', handler);
  }, [agentId, qc]);

  return useQuery({
    queryKey: ['leaves', 'agent', agentId],
    queryFn: () => leaveRepo.getByAgent(agentId),
    enabled: !!agentId,
  });
}

export function useLeavesOnDate(date: DateString) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['leaves', 'date', date] });
    return subscribeToChanges('leaves:changed', handler);
  }, [date, qc]);

  return useQuery({
    queryKey: ['leaves', 'date', date],
    queryFn: () => leaveRepo.getActiveOnDate(date),
  });
}

export function useRequestLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<AgentLeave, 'id' | 'createdAt'>) => leaveRepo.create(data),
    onSuccess: async (leave) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['leaves'] }),
        ...(leave.status === 'approved' ? [qc.invalidateQueries({ queryKey: ['orders'] })] : []),
      ]);
    },
  });
}

export function useApproveLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, substituteAgentId }: { id: string; substituteAgentId: string }) =>
      leaveRepo.approve(id, substituteAgentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['leaves'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useRejectLeave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => leaveRepo.reject(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leaves'] }),
  });
}

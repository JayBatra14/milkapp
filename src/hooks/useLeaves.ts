import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { leaveRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { AgentLeave, DateString } from '../domain/types';
import { useEffect } from 'react';

export function useLeaves() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['leaves'] });
    emitter.on('leaves:changed', handler);
    return () => { emitter.off('leaves:changed', handler); };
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
    emitter.on('leaves:changed', handler);
    return () => { emitter.off('leaves:changed', handler); };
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
    emitter.on('leaves:changed', handler);
    return () => { emitter.off('leaves:changed', handler); };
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
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leaves'] }),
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

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { agentRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { Agent } from '../domain/types';
import { useEffect } from 'react';

export function useAgents() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['agents'] });
    emitter.on('agents:changed', handler);
    return () => { emitter.off('agents:changed', handler); };
  }, [qc]);

  return useQuery({
    queryKey: ['agents'],
    queryFn: () => agentRepo.getAll(),
  });
}

export function useAgent(id: string) {
  return useQuery({
    queryKey: ['agents', id],
    queryFn: () => agentRepo.getById(id),
    enabled: !!id,
  });
}

export function useCreateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<Agent, 'id' | 'createdAt'>) => agentRepo.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agents'] }),
  });
}

export function useUpdateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Agent> }) => agentRepo.update(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agents'] }),
  });
}

export function useDeactivateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => agentRepo.deactivate(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agents'] }),
  });
}

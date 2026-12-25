import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { agentRepo, subscribeToChanges } from '../data/index';
import { Agent } from '../domain/types';
import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';

export { agentProfileEditingEnabled } from '../data/index';

export function useAgents() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['agents'] });
    return subscribeToChanges('agents:changed', handler);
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
    onSuccess: (agent) => {
      const { user, setUser } = useAuthStore.getState();
      if (user?.role === 'agent' && user.agentId === agent.id) setUser({ ...user, name: agent.name, phone: agent.phone });
      qc.setQueryData(['agents', agent.id], agent);
      return qc.invalidateQueries({ queryKey: ['agents'] });
    },
  });
}

export function useDeactivateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => agentRepo.deactivate(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['agents'] }),
  });
}

export function useDeleteAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, replacementId }: { id: string; replacementId?: string }) => agentRepo.delete(id, replacementId),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['agents'] }), qc.invalidateQueries({ queryKey: ['customers'] })]),
  });
}

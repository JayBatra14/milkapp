import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customerRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { Customer } from '../domain/types';
import { useEffect } from 'react';

export function useCustomers() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['customers'] });
    emitter.on('customers:changed', handler);
    return () => { emitter.off('customers:changed', handler); };
  }, [qc]);

  return useQuery({
    queryKey: ['customers'],
    queryFn: () => customerRepo.getAll(),
  });
}

export function useCustomersByAgent(agentId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['customers', 'agent', agentId] });
    emitter.on('customers:changed', handler);
    return () => { emitter.off('customers:changed', handler); };
  }, [agentId, qc]);

  return useQuery({
    queryKey: ['customers', 'agent', agentId],
    queryFn: () => customerRepo.getByAgent(agentId),
    enabled: !!agentId,
  });
}

export function useCustomer(id: string) {
  return useQuery({
    queryKey: ['customers', id],
    queryFn: () => customerRepo.getById(id),
    enabled: !!id,
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<Customer, 'id' | 'createdAt'>) => customerRepo.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  });
}

export function useUpdateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Customer> }) => customerRepo.update(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  });
}

export function useStopCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => customerRepo.stop(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  });
}

export function useRestartCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => customerRepo.restart(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  });
}

export function useBulkAssignAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ customerIds, agentId }: { customerIds: string[]; agentId: string }) =>
      customerRepo.bulkAssignAgent(customerIds, agentId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  });
}

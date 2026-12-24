import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { agentCustomerRepo, customerRepo, subscribeToChanges } from '../data/index';
import type { AgentCustomerInput } from '../data/repositories';
import { Customer } from '../domain/types';
import { useEffect } from 'react';

export { customerLocationsEnabled } from '../data/index';
export const agentCustomerCreationEnabled = agentCustomerRepo !== null;

export function useCreateAgentCustomer() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (data: AgentCustomerInput) => {
      if (!agentCustomerRepo) throw new Error('Agent customer creation is unavailable.');
      return agentCustomerRepo.createForCurrentAgent(data);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['customers'] }),
  });
}

export function useCustomers() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['customers'] });
    return subscribeToChanges('customers:changed', handler);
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
    return subscribeToChanges('customers:changed', handler);
  }, [agentId, qc]);

  return useQuery({
    queryKey: ['customers', 'agent', agentId],
    queryFn: () => customerRepo.getByAgent(agentId),
    enabled: !!agentId,
  });
}

export function useCustomer(id: string) {
  const qc = useQueryClient();
  useEffect(() => subscribeToChanges('customers:changed', () => {
    if (id) void qc.invalidateQueries({ queryKey: ['customers', id], exact: true });
  }), [id, qc]);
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
    onSuccess: (customer) => {
      qc.setQueryData(['customers', customer.id], customer);
      return Promise.all([
        qc.invalidateQueries({ queryKey: ['customers'] }),
        qc.invalidateQueries({ queryKey: ['orders'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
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

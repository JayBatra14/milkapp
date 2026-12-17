import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { orderRepo, subscribeToChanges } from '../data/index';
import { Order, DateString } from '../domain/types';
import { useEffect } from 'react';

export function useScheduledOrders(date: DateString) {
  const client = useQueryClient();
  const key = ['orders', 'schedule', date];
  useEffect(() => subscribeToChanges(
    ['orders:changed', 'customers:changed', 'products:changed', 'customer-rates:changed', 'holidays:changed', 'leaves:changed', 'agents:changed'],
    () => client.invalidateQueries({ queryKey: ['orders', 'schedule'] }),
  ), [client]);
  return useQuery({ queryKey: key, queryFn: () => orderRepo.getScheduledByDate(date) });
}

export function useOrdersInRange(start: DateString, end: DateString) {
  const client = useQueryClient();
  useEffect(() => subscribeToChanges('orders:changed', () => client.invalidateQueries({ queryKey: ['orders', 'range'] })), [client]);
  return useQuery({
    queryKey: ['orders', 'range', start, end],
    queryFn: () => orderRepo.getByDateRange(start, end),
  });
}

export function useOrdersByDate(date: DateString) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['orders', 'date', date] });
    return subscribeToChanges('orders:changed', handler);
  }, [date, qc]);

  return useQuery({
    queryKey: ['orders', 'date', date],
    queryFn: () => orderRepo.getByDate(date),
  });
}

export function useOrdersByAgent(agentId: string, date: DateString) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['orders', 'agent', agentId, date] });
    return subscribeToChanges('orders:changed', handler);
  }, [agentId, date, qc]);

  return useQuery({
    queryKey: ['orders', 'agent', agentId, date],
    queryFn: () => orderRepo.getByAgent(agentId, date),
    enabled: !!agentId,
  });
}

export function useOrdersByAgentInRange(agentId: string, start: DateString, end: DateString) {
  const qc = useQueryClient();
  useEffect(() => {
    return subscribeToChanges('orders:changed', () => qc.invalidateQueries({ queryKey: ['orders', 'agent-range', agentId, start, end] }));
  }, [qc, agentId, start, end]);

  return useQuery({
    queryKey: ['orders', 'agent-range', agentId, start, end],
    queryFn: () => orderRepo.getByAgentInRange(agentId, start, end),
    enabled: !!agentId,
  });
}

export function useOrdersByCustomer(customerId: string, start?: DateString, end?: DateString) {
  const qc = useQueryClient();
  useEffect(() => {
    return subscribeToChanges('orders:changed', () => qc.invalidateQueries({ queryKey: ['orders', 'customer', customerId, start, end] }));
  }, [qc, customerId, start, end]);

  return useQuery({
    queryKey: ['orders', 'customer', customerId, start, end],
    queryFn: () => orderRepo.getByCustomer(customerId, start, end),
    enabled: !!customerId,
  });
}

export function useOrderById(id: string) {
  return useQuery({
    queryKey: ['orders', id],
    queryFn: () => orderRepo.getById(id),
    enabled: !!id,
  });
}

export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof orderRepo.create>[0]) => orderRepo.create(data),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['orders'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}

export function useUpdateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Order> }) =>
      orderRepo.update(id, patch),
    onSuccess: async () => {
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      await qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useBulkCreateOrders() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof orderRepo.bulkCreate>[0]) =>
      orderRepo.bulkCreate(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

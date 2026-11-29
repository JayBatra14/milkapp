import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { standingOrderRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { StandingOrderLine } from '../domain/types';
import { useEffect } from 'react';

export function useStandingOrdersByCustomer(customerId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['standing-orders', customerId] });
    emitter.on('customers:changed', handler);
    return () => { emitter.off('customers:changed', handler); };
  }, [customerId, qc]);

  return useQuery({
    queryKey: ['standing-orders', customerId],
    queryFn: () => standingOrderRepo.getByCustomer(customerId),
    enabled: !!customerId,
  });
}

export function useAllStandingOrders() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['standing-orders'] });
    emitter.on('customers:changed', handler);
    return () => { emitter.off('customers:changed', handler); };
  }, [qc]);

  return useQuery({
    queryKey: ['standing-orders'],
    queryFn: () => standingOrderRepo.getAll(),
  });
}

export function useCreateStandingOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<StandingOrderLine, 'id'>) => standingOrderRepo.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['standing-orders'] }),
  });
}

export function useUpdateStandingOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<StandingOrderLine> }) =>
      standingOrderRepo.update(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['standing-orders'] }),
  });
}

export function useDeleteStandingOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => standingOrderRepo.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['standing-orders'] }),
  });
}

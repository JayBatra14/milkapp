import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { IS_MOCK, paymentRepo, subscribeToChanges } from '../data/index';
import { Payment, DateString } from '../domain/types';
import { useEffect } from 'react';

export const customerEntriesEnabled = IS_MOCK;

export function useAllPayments() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['payments'] });
    return subscribeToChanges('payments:changed', handler);
  }, [qc]);

  return useQuery({
    queryKey: ['payments'],
    queryFn: () => paymentRepo.getAll(),
  });
}

export function usePaymentsByCustomer(customerId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['payments', 'customer', customerId] });
    return subscribeToChanges('payments:changed', handler);
  }, [customerId, qc]);

  return useQuery({
    queryKey: ['payments', 'customer', customerId],
    queryFn: () => paymentRepo.getByCustomer(customerId),
    enabled: !!customerId,
  });
}

export function usePaymentsByDateRange(start: DateString, end: DateString) {
  return useQuery({
    queryKey: ['payments', 'range', start, end],
    queryFn: () => paymentRepo.getByDateRange(start, end),
  });
}

export function useCreatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<Payment, 'id' | 'createdAt'>) => paymentRepo.create(data),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['payments'] }),
        qc.invalidateQueries({ queryKey: ['bills'] }),
        qc.invalidateQueries({ queryKey: ['balance'] }),
        qc.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
  });
}

export function useUpdatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Payment> }) => paymentRepo.update(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['balance'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useDeletePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => paymentRepo.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['balance'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

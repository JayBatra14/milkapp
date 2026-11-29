import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { paymentRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { Payment, DateString } from '../domain/types';
import { useEffect } from 'react';

export function useAllPayments() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['payments'] });
    emitter.on('payments:changed', handler);
    return () => { emitter.off('payments:changed', handler); };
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
    emitter.on('payments:changed', handler);
    return () => { emitter.off('payments:changed', handler); };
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
      qc.invalidateQueries({ queryKey: ['balance'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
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

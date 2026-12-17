import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { billRepo, paymentRepo, customerRepo, subscribeToChanges } from '../data/index';
import { DateString } from '../domain/types';
import { customerBalance } from '../domain/billing';
import { useEffect } from 'react';

export function useBills() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['bills'] });
    return subscribeToChanges('bills:changed', handler);
  }, [qc]);

  return useQuery({
    queryKey: ['bills'],
    queryFn: () => billRepo.getAll(),
  });
}

export function useBillsByCustomer(customerId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['bills', 'customer', customerId] });
    return subscribeToChanges('bills:changed', handler);
  }, [customerId, qc]);

  return useQuery({
    queryKey: ['bills', 'customer', customerId],
    queryFn: () => billRepo.getByCustomer(customerId),
    enabled: !!customerId,
  });
}

export function useBill(id: string) {
  const qc = useQueryClient();
  useEffect(() => {
    return subscribeToChanges('bills:changed', () => qc.invalidateQueries({ queryKey: ['bills', id] }));
  }, [id, qc]);

  return useQuery({
    queryKey: ['bills', id],
    queryFn: () => billRepo.getById(id),
    enabled: !!id,
  });
}

export function useGenerateBill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ customerId, monthDate }: { customerId: string; monthDate: DateString }) =>
      billRepo.issueForMonth(customerId, monthDate),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['balance'] });
    },
  });
}

export function useGenerateAllBills() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ monthDate, customerIds }: { monthDate: DateString; customerIds?: string[] }) => {
      const customers = await customerRepo.getAll();
      const selected = customerIds ? new Set(customerIds) : undefined;
      const results = [];
      for (const customer of customers.filter((entry) => entry.status === 'active' && (!selected || selected.has(entry.id)))) {
        results.push(await billRepo.issueForMonth(customer.id, monthDate));
      }
      return results;
    },
    onSettled: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['bills'] }),
        qc.invalidateQueries({ queryKey: ['balance'] }),
      ]);
    },
  });
}

export function useCustomerBalance(customerId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['balance', customerId] });
    return subscribeToChanges(['payments:changed', 'bills:changed'], handler);
  }, [customerId, qc]);

  return useQuery({
    queryKey: ['balance', customerId],
    queryFn: async () => {
      const [customer, bills, payments] = await Promise.all([
        customerRepo.getById(customerId),
        billRepo.getByCustomer(customerId),
        paymentRepo.getByCustomer(customerId),
      ]);
      if (!customer) return 0;
      return customerBalance({
        openingBalancePaise: customer.openingBalancePaise,
        bills,
        payments,
      });
    },
    enabled: !!customerId,
  });
}

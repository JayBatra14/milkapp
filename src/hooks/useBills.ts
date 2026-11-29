import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { billRepo, orderRepo, paymentRepo, customerRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { DateString, Bill } from '../domain/types';
import { calculateBill, customerBalance } from '../domain/billing';
import { startOfMonth, endOfMonth } from '../domain/dates';
import { useEffect } from 'react';

export function useBills() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['bills'] });
    emitter.on('bills:changed', handler);
    return () => { emitter.off('bills:changed', handler); };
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
    emitter.on('bills:changed', handler);
    return () => { emitter.off('bills:changed', handler); };
  }, [customerId, qc]);

  return useQuery({
    queryKey: ['bills', 'customer', customerId],
    queryFn: () => billRepo.getByCustomer(customerId),
    enabled: !!customerId,
  });
}

export function useBill(id: string) {
  return useQuery({
    queryKey: ['bills', id],
    queryFn: () => billRepo.getById(id),
    enabled: !!id,
  });
}

export function useGenerateBill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ customerId, monthDate }: { customerId: string; monthDate: DateString }) => {
      const periodStart = startOfMonth(monthDate);
      const periodEnd = endOfMonth(monthDate);

      const [customer, orders, payments, bills] = await Promise.all([
        customerRepo.getById(customerId),
        orderRepo.getByCustomer(customerId, periodStart, periodEnd),
        paymentRepo.getByCustomer(customerId),
        billRepo.getByCustomer(customerId),
      ]);

      if (!customer) throw new Error('Customer not found');

      // Carry forward previous balance before this period
      const prevBills = bills.filter((b) => b.periodEnd < periodStart);
      const prevPayments = payments.filter((p) => p.date < periodStart);
      const opening = customerBalance({
        openingBalancePaise: customer.openingBalancePaise,
        bills: prevBills,
        payments: prevPayments,
      });

      const draft = calculateBill({
        customerId,
        periodStart,
        periodEnd,
        orders,
        payments: payments.filter((p) => p.date >= periodStart && p.date <= periodEnd),
        openingBalancePaise: opening,
      });

      return billRepo.upsertForPeriod({
        ...draft,
        status: draft.totalDuePaise <= 0 ? 'paid' : (draft.paymentsDuringPeriodPaise > 0 ? 'partially_paid' : 'issued'),
        issuedAt: new Date().toISOString(),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['balance'] });
    },
  });
}

export function useGenerateAllBills() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ monthDate }: { monthDate: DateString }) => {
      const periodStart = startOfMonth(monthDate);
      const periodEnd = endOfMonth(monthDate);

      const [allCustomers, allOrders, allPayments, allBills] = await Promise.all([
        customerRepo.getAll(),
        orderRepo.getByDate(periodStart), // to check
        paymentRepo.getAll(),
        billRepo.getAll(),
      ]);

      const activeCustomers = allCustomers.filter((c) => c.status === 'active');
      const results: Bill[] = [];

      for (const customer of activeCustomers) {
        const custOrders = await orderRepo.getByCustomer(customer.id, periodStart, periodEnd);
        const custPayments = allPayments.filter((p) => p.customerId === customer.id);
        const custBills = allBills.filter((b) => b.customerId === customer.id);

        const prevBills = custBills.filter((b) => b.periodEnd < periodStart);
        const prevPayments = custPayments.filter((p) => p.date < periodStart);
        const opening = customerBalance({
          openingBalancePaise: customer.openingBalancePaise,
          bills: prevBills,
          payments: prevPayments,
        });

        const draft = calculateBill({
          customerId: customer.id,
          periodStart,
          periodEnd,
          orders: custOrders,
          payments: custPayments.filter((p) => p.date >= periodStart && p.date <= periodEnd),
          openingBalancePaise: opening,
        });

        // Generating a bill twice updates it rather than duplicating
        const saved = await billRepo.upsertForPeriod({
          ...draft,
          status: draft.totalDuePaise <= 0 ? 'paid' : (draft.paymentsDuringPeriodPaise > 0 ? 'partially_paid' : 'issued'),
          issuedAt: new Date().toISOString(),
        });
        results.push(saved);
      }

      return results;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['balance'] });
    },
  });
}

export function useCustomerBalance(customerId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['balance', customerId] });
    emitter.on('payments:changed', handler);
    emitter.on('bills:changed', handler);
    return () => {
      emitter.off('payments:changed', handler);
      emitter.off('bills:changed', handler);
    };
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

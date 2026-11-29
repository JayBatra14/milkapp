import { useQuery, useQueryClient } from '@tanstack/react-query';
import { orderRepo, customerRepo, paymentRepo, billRepo, leaveRepo, holidayRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { customerBalance } from '../domain/billing';
import { DateString, DashboardStats } from '../domain/types';
import { useEffect } from 'react';

export function useDashboard(date: DateString) {
  const qc = useQueryClient();

  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['dashboard', date] });
    emitter.on('orders:changed', handler);
    emitter.on('leaves:changed', handler);
    emitter.on('holidays:changed', handler);
    emitter.on('payments:changed', handler);
    emitter.on('customers:changed', handler);
    return () => {
      emitter.off('orders:changed', handler);
      emitter.off('leaves:changed', handler);
      emitter.off('holidays:changed', handler);
      emitter.off('payments:changed', handler);
      emitter.off('customers:changed', handler);
    };
  }, [date, qc]);

  return useQuery<DashboardStats>({
    queryKey: ['dashboard', date],
    queryFn: async () => {
      const [orders, leaves, holidaysList, customers, allBills, allPayments] = await Promise.all([
        orderRepo.getByDate(date),
        leaveRepo.getActiveOnDate(date),
        holidayRepo.getActiveOnDate(date),
        customerRepo.getAll(),
        billRepo.getAll(),
        paymentRepo.getAll(),
      ]);

      const totalOrders = orders.length;
      const deliveredOrders = orders.filter((o) => o.status === 'delivered').length;
      const pendingOrders = orders.filter((o) => o.status === 'pending').length;
      const notDeliveredOrders = orders.filter((o) => o.status === 'not_delivered').length;
      const cashCollectedPaise = orders.reduce((s, o) => s + (o.cashCollectedPaise ?? 0), 0);

      // Quantities per product for non-refused orders
      const productTotals: Record<string, number> = {};
      for (const o of orders.filter((o) => o.status !== 'not_delivered')) {
        for (const item of o.items) {
          productTotals[item.productId] = (productTotals[item.productId] ?? 0) + item.quantity;
        }
      }

      // Per-agent stats
      const agentIds = Array.from(new Set(orders.map((o) => o.agentId)));
      const perAgent = agentIds.map((agentId) => {
        const ag = orders.filter((o) => o.agentId === agentId);
        return {
          agentId,
          total: ag.length,
          delivered: ag.filter((o) => o.status === 'delivered').length,
          pending: ag.filter((o) => o.status === 'pending').length,
          notDelivered: ag.filter((o) => o.status === 'not_delivered').length,
        };
      });

      // Total outstanding balance across active customers
      const activeCustomers = customers.filter((c) => c.status === 'active');
      let totalOutstandingPaise = 0;
      for (const c of activeCustomers) {
        const bills = allBills.filter((b) => b.customerId === c.id);
        const payments = allPayments.filter((p) => p.customerId === c.id);
        const bal = customerBalance({ openingBalancePaise: c.openingBalancePaise, bills, payments });
        if (bal > 0) totalOutstandingPaise += bal;
      }

      return {
        date,
        totalOrders,
        deliveredOrders,
        pendingOrders,
        notDeliveredOrders,
        cashCollectedPaise,
        totalOutstandingPaise,
        productTotals,
        perAgent,
      };
    },
  });
}

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { orderRepo, customerRepo, paymentRepo, billRepo, subscribeToChanges } from '../data/index';
import { customerBalance } from '../domain/billing';
import { DateString, DashboardStats } from '../domain/types';
import { useEffect } from 'react';

export function useDashboard(date: DateString) {
  const qc = useQueryClient();

  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['dashboard', date] });
    return subscribeToChanges(['orders:changed', 'leaves:changed', 'holidays:changed', 'payments:changed', 'customers:changed', 'bills:changed'], handler);
  }, [date, qc]);

  return useQuery<DashboardStats>({
    queryKey: ['dashboard', date],
    queryFn: async () => {
      const [orders, customers, allBills, allPayments] = await Promise.all([
        orderRepo.getByDate(date),
        customerRepo.getAll(),
        billRepo.getAll(),
        paymentRepo.getAll(),
      ]);

      const totalOrders = orders.length;
      const deliveredOrders = orders.filter((o) => o.status === 'delivered').length;
      const pendingOrders = orders.filter((o) => o.status === 'pending').length;
      const notDeliveredOrders = orders.filter((o) => o.status === 'not_delivered').length;
      const cashCollectedPaise = allPayments
        .filter((payment) => payment.date === date && payment.mode === 'cash' && payment.kind !== 'previous_due')
        .reduce((sum, payment) => sum + payment.amountPaise, 0);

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

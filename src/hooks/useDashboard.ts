import { useQuery, useQueryClient } from '@tanstack/react-query';
import { orderRepo, subscribeToChanges } from '../data/index';
import { DateString, DashboardStats } from '../domain/types';
import { useEffect } from 'react';

export function useDashboard(date: DateString) {
  const qc = useQueryClient();

  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['dashboard', date] });
    return subscribeToChanges(['orders:changed', 'leaves:changed', 'holidays:changed'], handler);
  }, [date, qc]);

  return useQuery<DashboardStats>({
    queryKey: ['dashboard', date],
    queryFn: async () => {
      const orders = await orderRepo.getByDate(date);

      const totalOrders = orders.length;
      const deliveredOrders = orders.filter((o) => o.status === 'delivered').length;
      const pendingOrders = orders.filter((o) => o.status === 'pending').length;
      const notDeliveredOrders = orders.filter((o) => o.status === 'not_delivered').length;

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

      return {
        date,
        totalOrders,
        deliveredOrders,
        pendingOrders,
        notDeliveredOrders,
        productTotals,
        perAgent,
      };
    },
  });
}

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deliveryPlanningRepo, subscribeToChanges } from '../data';
import type { DateString } from '../domain/types';
import { useAuthStore } from '../store/authStore';

export const deliveryPlanningEnabled = !!deliveryPlanningRepo;

export function useDeliveryRoute(agentId: string) {
  const client = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  useEffect(() => {
    if (!deliveryPlanningEnabled || !userId) return;
    return subscribeToChanges(['delivery-planning:changed', 'customers:changed', 'leaves:changed', 'orders:changed'], () =>
      client.invalidateQueries({ queryKey: ['delivery-route'] }));
  }, [client, userId]);
  return useQuery({
    queryKey: ['delivery-route', userId, agentId],
    queryFn: () => deliveryPlanningRepo?.getRoute(agentId) ?? [],
    enabled: deliveryPlanningEnabled && !!userId && !!agentId,
  });
}

export function useSaveDeliveryRoute(agentId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      if (!deliveryPlanningRepo) throw new Error('Delivery planning is unavailable.');
      await deliveryPlanningRepo.saveRoute(agentId, ids);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['delivery-route'] }),
  });
}

export function useDeliverySkips(date: DateString) {
  const client = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  useEffect(() => {
    if (!deliveryPlanningEnabled || !userId) return;
    return subscribeToChanges(['delivery-planning:changed', 'customers:changed', 'leaves:changed'], () =>
      client.invalidateQueries({ queryKey: ['delivery-skips'] }));
  }, [client, userId]);
  return useQuery({
    queryKey: ['delivery-skips', userId, date],
    queryFn: () => deliveryPlanningRepo?.getSkips(date) ?? [],
    enabled: deliveryPlanningEnabled && !!userId,
  });
}

export function useSetDeliverySkip() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ customerId, date, skipped }: { customerId: string; date: DateString; skipped: boolean }) => {
      if (!deliveryPlanningRepo) throw new Error('Delivery planning is unavailable.');
      await deliveryPlanningRepo.setSkipped(customerId, date, skipped);
    },
    onSuccess: () => Promise.all([
      client.invalidateQueries({ queryKey: ['delivery-skips'] }),
      client.invalidateQueries({ queryKey: ['orders'] }),
      client.invalidateQueries({ queryKey: ['dashboard'] }),
    ]),
  });
}

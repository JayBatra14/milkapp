import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerRateRepo, subscribeToChanges } from '../data';
import { today } from '../domain/dates';

export const customerRatesEnabled = customerRateRepo !== null;

export function useCustomerRates(customerId: string) {
  const client = useQueryClient();
  const date = today();
  useEffect(() => subscribeToChanges('customer-rates:changed', () =>
    client.invalidateQueries({ queryKey: ['customer-rates'] })), [client]);
  return useQuery({
    queryKey: ['customer-rates', customerId, date],
    queryFn: () => customerRateRepo?.getCurrentRates(customerId, date) ?? [],
    enabled: customerRatesEnabled && !!customerId,
  });
}

export function useSetCustomerRate(customerId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, pricePaise }: { productId: string; pricePaise: number | null }) => {
      if (!customerRateRepo) throw new Error('Customer rates are unavailable.');
      return customerRateRepo.setRate(customerId, productId, pricePaise);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['customer-rates'] }),
  });
}

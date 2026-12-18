import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { holidayRepo, subscribeToChanges } from '../data/index';
import { CustomerHoliday, DateString } from '../domain/types';
import { useEffect } from 'react';

export function useHolidays() {
  const client = useQueryClient();
  useEffect(() => subscribeToChanges('holidays:changed', () =>
    client.invalidateQueries({ queryKey: ['holidays'] })), [client]);
  return useQuery({ queryKey: ['holidays', 'all'], queryFn: () => holidayRepo.getAll() });
}

export function useHolidaysByCustomer(customerId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['holidays', customerId] });
    return subscribeToChanges('holidays:changed', handler);
  }, [customerId, qc]);

  return useQuery({
    queryKey: ['holidays', customerId],
    queryFn: () => holidayRepo.getByCustomer(customerId),
    enabled: !!customerId,
  });
}

export function useHolidaysOnDate(date: DateString) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['holidays', 'date', date] });
    return subscribeToChanges('holidays:changed', handler);
  }, [date, qc]);

  return useQuery({
    queryKey: ['holidays', 'date', date],
    queryFn: () => holidayRepo.getActiveOnDate(date),
  });
}

export function useCreateHoliday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Omit<CustomerHoliday, 'id'>) => holidayRepo.create(data),
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['holidays'] }),
      qc.invalidateQueries({ queryKey: ['orders'] }),
    ]),
  });
}

export function useDeleteHoliday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => holidayRepo.delete(id),
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['holidays'] }),
      qc.invalidateQueries({ queryKey: ['orders'] }),
    ]),
  });
}

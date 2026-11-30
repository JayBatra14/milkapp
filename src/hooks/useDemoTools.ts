import { useMutation } from '@tanstack/react-query';
import { demoRepo } from '../data';
import { addDays } from '../domain/dates';
import { DateString } from '../domain/types';

export function useDemoTools() {
  const resetDemo = useMutation({ mutationFn: () => demoRepo.reset() });
  const generateOrders = useMutation({
    mutationFn: (date: DateString) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || addDays(date, 0) !== date) {
        throw new Error('Enter a valid date in YYYY-MM-DD format.');
      }
      return demoRepo.generateOrders(date);
    },
  });

  return { resetDemo, generateOrders };
}

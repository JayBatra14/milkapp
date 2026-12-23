import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { subscribeToChanges, supplierRepo } from '../data';
import type { SupplierDetails, SupplierTransactionInput } from '../domain/suppliers';
import { useAuthStore } from '../store/authStore';

const key = ['suppliers'];
export const suppliersEnabled = !!supplierRepo;

export function useSuppliers() {
  const client = useQueryClient();
  const ownerId = useAuthStore((state) => state.user?.role === 'owner' ? state.user.id : undefined);
  useEffect(() => {
    if (!ownerId || !suppliersEnabled) return;
    return subscribeToChanges('suppliers:changed', () => client.invalidateQueries({ queryKey: key }));
  }, [client, ownerId]);
  return useQuery({
    queryKey: [...key, ownerId],
    queryFn: () => supplierRepo?.getAll() ?? { suppliers: [], transactions: [] },
    enabled: suppliersEnabled && !!ownerId,
  });
}

type Change = { action: 'saveSupplier'; details: SupplierDetails; id?: string } |
  { action: 'archiveSupplier'; id: string } |
  { action: 'saveTransaction'; supplierId: string; details: SupplierTransactionInput; id?: string } |
  { action: 'deleteTransaction'; supplierId: string; id: string };

export function useSupplierChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: Change) => {
      if (!supplierRepo) throw new Error('Suppliers are unavailable.');
      switch (change.action) {
        case 'saveSupplier': return supplierRepo.saveSupplier(change.details, change.id);
        case 'archiveSupplier': return supplierRepo.archiveSupplier(change.id);
        case 'saveTransaction': return supplierRepo.saveTransaction(change.supplierId, change.details, change.id);
        case 'deleteTransaction': return supplierRepo.deleteTransaction(change.supplierId, change.id);
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
}

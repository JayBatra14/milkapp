import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customerRateRepo, productRepo, subscribeToChanges } from '../data/index';
import { Product, ProductPrice, DateString } from '../domain/types';
import { today } from '../domain/dates';
import { useEffect } from 'react';

export function useProducts() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['products'] });
    return subscribeToChanges('products:changed', handler);
  }, [qc]);

  return useQuery({
    queryKey: ['products'],
    queryFn: () => productRepo.getAll(),
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: ['products', id],
    queryFn: () => productRepo.getById(id),
    enabled: !!id,
  });
}

export function useCurrentPrices(date: DateString = today(), customerId?: string) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['prices'] });
    return subscribeToChanges(['products:changed', 'customer-rates:changed'], handler);
  }, [qc]);

  return useQuery({
    queryKey: ['prices', date, customerId],
    queryFn: () => customerId && customerRateRepo
      ? customerRateRepo.getEffectivePrices(customerId, date) : productRepo.getAllCurrentPrices(date),
  });
}

export function useProductPrices(productId: string) {
  return useQuery({
    queryKey: ['prices', 'product', productId],
    queryFn: () => productRepo.getPrices(productId),
    enabled: !!productId,
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ data, price }: { data: Omit<Product, 'id'>; price?: Parameters<typeof productRepo.create>[1] }) => productRepo.create(data, price),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch, price }: { id: string; patch: Partial<Product>; price?: Parameters<typeof productRepo.update>[2] }) => productRepo.update(id, patch, price),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => productRepo.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useSetProductPrice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, pricePaise, effectiveFrom }: { productId: string; pricePaise: number; effectiveFrom: DateString }) =>
      productRepo.setPrice(productId, pricePaise, effectiveFrom),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['prices'] }),
  });
}

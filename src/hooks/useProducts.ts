import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { Product, ProductPrice, DateString } from '../domain/types';
import { today } from '../domain/dates';
import { useEffect } from 'react';

export function useProducts() {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['products'] });
    emitter.on('products:changed', handler);
    return () => { emitter.off('products:changed', handler); };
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

export function useCurrentPrices(date: DateString = today()) {
  const qc = useQueryClient();
  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['prices'] });
    emitter.on('products:changed', handler);
    return () => { emitter.off('products:changed', handler); };
  }, [qc]);

  return useQuery({
    queryKey: ['prices', date],
    queryFn: () => productRepo.getAllCurrentPrices(date),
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
    mutationFn: (data: Omit<Product, 'id'>) => productRepo.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Product> }) => productRepo.update(id, patch),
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

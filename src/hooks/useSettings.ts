import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsRepo } from '../data/index';
import { emitter } from '../data/mock/store';
import { ShopSettings } from '../domain/types';
import { useUIStore } from '../store/uiStore';
import { useEffect } from 'react';

export function useSettings() {
  const setLanguage = useUIStore((s) => s.setLanguage);
  const qc = useQueryClient();

  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['settings'] });
    emitter.on('settings:changed', handler);
    return () => { emitter.off('settings:changed', handler); };
  }, [qc]);

  const query = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsRepo.get(),
  });

  useEffect(() => {
    if (query.data) {
      setLanguage(query.data.language);
    }
  }, [query.data, setLanguage]);

  return query;
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  const setLanguage = useUIStore((s) => s.setLanguage);
  return useMutation({
    mutationFn: (patch: Partial<ShopSettings>) => settingsRepo.update(patch),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      setLanguage(data.language);
    },
  });
}

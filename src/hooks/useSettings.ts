import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsRepo, IS_MOCK, subscribeToChanges } from '../data/index';
import { ShopSettings } from '../domain/types';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import { useEffect } from 'react';

export function useSettings() {
  const setLanguage = useUIStore((s) => s.setLanguage);
  const signedIn = useAuthStore((state) => !!state.user);
  const qc = useQueryClient();

  useEffect(() => {
    const handler = () => qc.invalidateQueries({ queryKey: ['settings'] });
    return subscribeToChanges('settings:changed', handler);
  }, [qc]);

  const query = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsRepo.get(),
    enabled: IS_MOCK || signedIn,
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

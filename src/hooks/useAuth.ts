import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authRepo, IS_MOCK, subscribeToChanges } from '../data/index';
import { useAuthStore } from '../store/authStore';
import { useEffect } from 'react';

export function useCurrentSession() {
  const setUser = useAuthStore((s) => s.setUser);
  const queryClient = useQueryClient();
  const setLoading = useAuthStore((s) => s.setLoading);

  const query = useQuery({
    queryKey: ['session'],
    queryFn: () => authRepo.getCurrentSession(),
    staleTime: Infinity,
    refetchInterval: IS_MOCK ? false : 60_000,
  });

  useEffect(() => {
    setLoading(query.isLoading);
    if (query.data === null && !IS_MOCK) {
      for (const entry of queryClient.getQueryCache().getAll()) {
        if (entry.queryKey[0] !== 'session') queryClient.removeQueries({ queryKey: entry.queryKey, exact: true });
      }
    }
    if (query.data !== undefined) {
      setUser(query.data?.user ?? null);
    }
  }, [query.data, query.isLoading, setLoading, setUser]);

  return query;
}

export function useUsers() {
  const qc = useQueryClient();
  useEffect(() => subscribeToChanges('agents:changed', () => qc.invalidateQueries({ queryKey: ['users'] })), [qc]);
  return useQuery({
    queryKey: ['users'],
    queryFn: () => authRepo.getUsers(),
  });
}

export function useLogin() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  return useMutation({
    mutationFn: (input: string | { email: string; password: string }) => typeof input === 'string'
      ? authRepo.login(input) : authRepo.login(input.email, input.password),
    onSuccess: (data) => {
      setUser(data.user);
      qc.setQueryData(['session'], data);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  return useMutation({
    mutationFn: () => authRepo.logout(),
    onSuccess: () => {
      setUser(null);
      qc.setQueryData(['session'], null);
    },
  });
}

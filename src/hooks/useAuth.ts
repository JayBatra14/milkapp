import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authRepo } from '../data/index';
import { useAuthStore } from '../store/authStore';
import { useEffect } from 'react';

export function useCurrentSession() {
  const setUser = useAuthStore((s) => s.setUser);
  const setLoading = useAuthStore((s) => s.setLoading);

  const query = useQuery({
    queryKey: ['session'],
    queryFn: () => authRepo.getCurrentSession(),
    staleTime: Infinity,
  });

  useEffect(() => {
    setLoading(query.isLoading);
    if (query.data !== undefined) {
      setUser(query.data?.user ?? null);
    }
  }, [query.data, query.isLoading, setLoading, setUser]);

  return query;
}

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: () => authRepo.getUsers(),
  });
}

export function useLogin() {
  const qc = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  return useMutation({
    mutationFn: (userId: string) => authRepo.login(userId),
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

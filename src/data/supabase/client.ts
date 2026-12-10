import AsyncStorage from '@react-native-async-storage/async-storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
const apiKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const storageKey = 'dairy-ledger-supabase-session';

type Session = { access_token: string; refresh_token: string; expires_at?: number; expires_in: number; user: { id: string } };
type StoredSession = Session & { expires_at: number };

let session: StoredSession | null | undefined;
let loading: Promise<StoredSession | null> | undefined;
let refreshing: Promise<StoredSession | null> | undefined;

export class SupabaseError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  if (!url || !apiKey) throw new Error('Configure the Supabase URL and publishable key.');
  const response = await fetch(url + path, {
    ...init,
    headers: {
      apikey: apiKey,
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const body = await response.text();
  let data;
  try {
    data = body ? JSON.parse(body) : undefined;
  } catch {
    throw new SupabaseError(`Unexpected Supabase response (${response.status})`, response.status);
  }
  if (!response.ok) {
    throw new SupabaseError(data?.message ?? data?.msg ?? data?.error_description ?? `Supabase request failed (${response.status})`, response.status);
  }
  return data as T;
}

async function saveSession(value: Session): Promise<StoredSession> {
  const next = { ...value, expires_at: value.expires_at ?? Math.floor(Date.now() / 1000) + value.expires_in };
  await AsyncStorage.setItem(storageKey, JSON.stringify(next));
  session = next;
  return next;
}

async function clearSession() {
  session = null;
  await AsyncStorage.removeItem(storageKey);
}

async function readSession() {
  if (session !== undefined) return session;
  loading ??= AsyncStorage.getItem(storageKey).then((raw) => {
    if (session !== undefined) return session;
    try {
      const value = raw ? JSON.parse(raw) : null;
      session = value?.access_token && value?.refresh_token && value?.user?.id && Number.isFinite(value.expires_at) ? value : null;
    } catch {
      session = null;
    }
    return session ?? null;
  }).finally(() => { loading = undefined; });
  return loading;
}

export async function currentSession(): Promise<StoredSession | null> {
  const current = await readSession();
  if (!current || current.expires_at > Date.now() / 1000 + 60) return current;
  refreshing ??= (async () => {
    try {
      const next = await request<Session>('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', body: JSON.stringify({ refresh_token: current.refresh_token }),
      });
      return session === current ? await saveSession(next) : session ?? null;
    } catch (error) {
      if (!(error instanceof SupabaseError) || ![400, 401, 403].includes(error.status)) throw error;
      if (session === current) await clearSession();
      return null;
    }
  })().finally(() => { refreshing = undefined; });
  return refreshing;
}

export async function signIn(email: string, password: string) {
  await refreshing;
  return saveSession(await request<Session>('/auth/v1/token?grant_type=password', {
    method: 'POST', body: JSON.stringify({ email, password }),
  }));
}

export async function signOut() {
  await refreshing?.catch(() => undefined);
  const previous = await readSession();
  await clearSession();
  if (previous) {
    await request('/auth/v1/logout?scope=local', { method: 'POST' }, previous.access_token).catch(() => undefined);
  }
}

export async function dataRequest<T>(path: string, init?: RequestInit) {
  const current = await currentSession();
  if (!current) throw new SupabaseError('Sign in to continue.', 401);
  return request<T>('/rest/v1/' + path, init, current.access_token);
}

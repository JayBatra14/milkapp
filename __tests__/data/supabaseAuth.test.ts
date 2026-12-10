import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
  removeItem: jest.fn().mockResolvedValue(undefined),
}));

function jsonResponse(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) } as Response;
}

test('email sign-in uses the Auth token for the staff profile and clears an unlinked session', async () => {
  const previousUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const previousKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  const fetch = jest.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(jsonResponse({
      access_token: 'user-access-token', refresh_token: 'refresh-token', expires_in: 3600, user: { id: 'auth-id' },
    }))
    .mockResolvedValueOnce(jsonResponse([]))
    .mockResolvedValueOnce(jsonResponse({}));
  try {
    const { auth } = require('../../src/data/supabase/repositories') as typeof import('../../src/data/supabase/repositories');
    await expect(auth.login('owner@example.test', 'test-password')).rejects.toThrow('active Dairy Ledger staff profile');
    expect(fetch).toHaveBeenNthCalledWith(1, 'https://example.supabase.co/auth/v1/token?grant_type=password', expect.objectContaining({
      headers: expect.objectContaining({ apikey: 'sb_publishable_test' }),
      body: JSON.stringify({ email: 'owner@example.test', password: 'test-password' }),
    }));
    expect(fetch).toHaveBeenNthCalledWith(2, expect.stringContaining('/rest/v1/staff_profiles?'), expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer user-access-token' }),
    }));
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith('dairy-ledger-supabase-session');
    expect(await auth.getCurrentSession()).toBeNull();
  } finally {
    fetch.mockRestore();
    if (previousUrl === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    else process.env.EXPO_PUBLIC_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    else process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});

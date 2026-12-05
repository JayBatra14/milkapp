import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAgentLanguageStore, useUIStore } from '../../src/store/uiStore';

jest.mock('@react-native-async-storage/async-storage', () => {
  const entries = new Map<string, string>();
  return {
    getItem: jest.fn(async (key: string) => entries.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => { entries.set(key, value); }),
  };
});

test('stores each agent language independently and restores the preferences from local storage', async () => {
  const { setPreference } = useAgentLanguageStore.getState();
  setPreference('user-ramesh', 'hi');
  setPreference('user-suresh', 'en');
  expect(useUIStore.getState().language).toBe('en');

  const [key, saved] = jest.mocked(AsyncStorage.setItem).mock.calls.at(-1)!;
  expect(JSON.parse(saved).state.preferences).toEqual({ 'user-ramesh': 'hi', 'user-suresh': 'en' });

  useAgentLanguageStore.setState({ preferences: {} });
  await AsyncStorage.setItem(key, saved);
  await useAgentLanguageStore.persist.rehydrate();

  expect(useAgentLanguageStore.getState().preferences).toEqual({ 'user-ramesh': 'hi', 'user-suresh': 'en' });
});

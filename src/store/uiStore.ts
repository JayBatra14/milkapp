import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface UIState {
  language: 'en' | 'hi';
  unreadNotifCount: number;
  setLanguage: (lang: 'en' | 'hi') => void;
  setUnreadNotifCount: (n: number) => void;
}

export const useUIStore = create<UIState>((set) => ({
  language: 'en',
  unreadNotifCount: 0,
  setLanguage: (language) => set({ language }),
  setUnreadNotifCount: (unreadNotifCount) => set({ unreadNotifCount }),
}));

interface AgentLanguageState {
  preferences: Partial<Record<string, UIState['language']>>;
  setPreference: (userId: string, language: UIState['language']) => void;
}

export const useAgentLanguageStore = create<AgentLanguageState>()(persist((set) => ({
  preferences: {},
  setPreference: (userId, language) => set((state) => ({
    preferences: { ...state.preferences, [userId]: language },
  })),
}), {
  name: 'dairy-ledger-agent-languages',
  storage: createJSONStorage(() => AsyncStorage),
  partialize: ({ preferences }) => ({ preferences }),
}));

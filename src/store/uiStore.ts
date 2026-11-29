import { create } from 'zustand';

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

// T032: App store with MMKV persistence
// Tracks model download status and onboarding completion.

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { MMKV } from 'react-native-mmkv';
import type { AppStore } from '../types/store.types';

const mmkv = new MMKV({ id: 'app-store' });

/**
 * MMKV storage adapter for Zustand's persist middleware.
 */
const mmkvStorage = {
  getItem: (name: string): string | null => {
    const value = mmkv.getString(name);
    return value ?? null;
  },
  setItem: (name: string, value: string): void => {
    mmkv.set(name, value);
  },
  removeItem: (name: string): void => {
    mmkv.delete(name);
  },
};

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      // State
      isModelDownloaded: false,
      hasCompletedOnboarding: false,

      // Actions
      setModelDownloaded: (downloaded: boolean) =>
        set({ isModelDownloaded: downloaded }),

      setOnboardingCompleted: (completed: boolean) =>
        set({ hasCompletedOnboarding: completed }),
    }),
    {
      name: 'app-storage',
      storage: createJSONStorage(() => mmkvStorage),
    }
  )
);

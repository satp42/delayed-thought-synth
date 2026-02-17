// T030: Settings store with MMKV persistence
// Manages processing threshold and quantization preference.
// Persisted via react-native-mmkv so settings survive app restarts.

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { MMKV } from 'react-native-mmkv';
import type { SettingsStore } from '../types/store.types';
import { PROCESSING_THRESHOLD_DEFAULT } from '../constants/config';

const mmkv = new MMKV({ id: 'settings-store' });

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

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      // State
      processingThreshold: PROCESSING_THRESHOLD_DEFAULT,
      quantizationPref: 'auto',

      // Actions
      setThreshold: (threshold: number) =>
        set({ processingThreshold: threshold }),

      setQuantization: (pref) =>
        set({ quantizationPref: pref }),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => mmkvStorage),
    }
  )
);

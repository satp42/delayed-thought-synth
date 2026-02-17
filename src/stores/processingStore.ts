// T031: Processing store (transient, no persistence)
// Tracks pending entry count, last processed time, errors, and processing state.

import { create } from 'zustand';
import type { ProcessingStore } from '../types/store.types';

export const useProcessingStore = create<ProcessingStore>((set) => ({
  // State
  pendingCount: 0,
  lastProcessedAt: null,
  lastError: null,
  isProcessing: false,

  // Actions
  setPendingCount: (count: number) =>
    set({ pendingCount: count }),

  setLastProcessed: (timestamp: string) =>
    set({ lastProcessedAt: timestamp }),

  setError: (error: string | null) =>
    set({ lastError: error }),

  setProcessing: (isProcessing: boolean) =>
    set({ isProcessing }),
}));

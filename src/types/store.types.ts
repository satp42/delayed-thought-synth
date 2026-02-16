// T006: Zustand store state and action types
// Matches design.pragmatic.md store definitions

import type { SaveStatus } from './service.types';
import type { QuantizationPref } from './database.types';

// Editor store: transient state (not persisted)
export interface EditorState {
  text: string;
  wordCount: number;
  charCount: number;
  saveStatus: SaveStatus;
  currentEntryId: string | null;
  cursorPosition: number;
}

export interface EditorActions {
  setText: (text: string) => void;
  setSaveStatus: (status: SaveStatus) => void;
  loadEntry: (entryId: string, text: string, cursorPosition?: number) => void;
  reset: () => void;
}

export type EditorStore = EditorState & EditorActions;

// Settings store: persisted via MMKV
export interface SettingsState {
  processingThreshold: number;
  quantizationPref: QuantizationPref;
}

export interface SettingsActions {
  setThreshold: (threshold: number) => void;
  setQuantization: (pref: QuantizationPref) => void;
}

export type SettingsStore = SettingsState & SettingsActions;

// Processing store: transient state
export interface ProcessingState {
  pendingCount: number;
  lastProcessedAt: string | null;
  lastError: string | null;
  isProcessing: boolean;
}

export interface ProcessingActions {
  setPendingCount: (count: number) => void;
  setLastProcessed: (timestamp: string) => void;
  setError: (error: string | null) => void;
  setProcessing: (isProcessing: boolean) => void;
}

export type ProcessingStore = ProcessingState & ProcessingActions;

// App store: persisted via MMKV
export interface AppState {
  isModelDownloaded: boolean;
  hasCompletedOnboarding: boolean;
}

export interface AppActions {
  setModelDownloaded: (downloaded: boolean) => void;
  setOnboardingCompleted: (completed: boolean) => void;
}

export type AppStore = AppState & AppActions;

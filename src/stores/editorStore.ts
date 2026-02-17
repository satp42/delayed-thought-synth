// T029: Editor store (transient, no persistence)
// Manages the journal editor UI state: text, word/char counts, save status, cursor position.

import { create } from 'zustand';
import type { EditorStore } from '../types/store.types';
import { countWords, countChars } from '../utils/text';

export const useEditorStore = create<EditorStore>((set) => ({
  // State
  text: '',
  wordCount: 0,
  charCount: 0,
  saveStatus: 'not_saved',
  currentEntryId: null,
  cursorPosition: 0,

  // Actions
  setText: (text: string) =>
    set({
      text,
      wordCount: countWords(text),
      charCount: countChars(text),
      saveStatus: 'not_saved',
    }),

  setSaveStatus: (status) =>
    set({ saveStatus: status }),

  loadEntry: (entryId: string, text: string, cursorPosition?: number) =>
    set({
      currentEntryId: entryId,
      text,
      wordCount: countWords(text),
      charCount: countChars(text),
      saveStatus: 'saved',
      cursorPosition: cursorPosition ?? text.length,
    }),

  reset: () =>
    set({
      text: '',
      wordCount: 0,
      charCount: 0,
      saveStatus: 'not_saved',
      currentEntryId: null,
      cursorPosition: 0,
    }),
}));

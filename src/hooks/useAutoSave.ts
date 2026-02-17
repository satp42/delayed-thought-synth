// T036: useAutoSave hook
// Debounces text changes and saves to JournalRepository.
// Manages save status transitions: not_saved -> saving -> saved.
// Cancels pending save on unmount. Skips save if text unchanged.

import { useEffect, useRef, useCallback } from 'react';
import { AUTO_SAVE_DEBOUNCE_MS } from '../constants/config';
import { useEditorStore } from '../stores/editorStore';
import { countWords, countChars } from '../utils/text';
import type { JournalRepository } from '../repositories/JournalRepository';

interface UseAutoSaveParams {
  text: string;
  entryId: string | null;
  repository: JournalRepository;
}

/**
 * Hook that auto-saves journal entry text after a debounce period.
 *
 * - Debounces using setTimeout at AUTO_SAVE_DEBOUNCE_MS (2000ms)
 * - Calls JournalRepository.upsertEntry on fire
 * - Manages save status transitions in editorStore
 * - Cancels pending save on unmount
 * - Skips save if text is unchanged from last saved value
 */
export const useAutoSave = ({ text, entryId, repository }: UseAutoSaveParams): void => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedTextRef = useRef<string>('');
  const setSaveStatus = useEditorStore((state) => state.setSaveStatus);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // Debounced save effect
  useEffect(() => {
    // Skip if no entry or empty text
    if (!entryId || text === '') {
      return;
    }

    // Skip if text hasn't changed since last save
    if (text === lastSavedTextRef.current) {
      return;
    }

    // Clear any existing timer (debounce reset)
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }

    // Set new timer
    timerRef.current = setTimeout(() => {
      // Transition: saving
      setSaveStatus('saving');

      try {
        repository.upsertEntry(entryId, {
          body: text,
          wordCount: countWords(text),
          charCount: countChars(text),
        });

        // Track the text we just saved
        lastSavedTextRef.current = text;

        // Transition: saved
        setSaveStatus('saved');
      } catch (error) {
        // On error, revert to not_saved
        setSaveStatus('not_saved');
        console.error('useAutoSave: Failed to save entry', error);
      }

      timerRef.current = null;
    }, AUTO_SAVE_DEBOUNCE_MS);

    // Cleanup on re-render or unmount
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [text, entryId, repository, setSaveStatus]);
};

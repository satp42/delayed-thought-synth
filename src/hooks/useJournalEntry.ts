// T037: useJournalEntry hook
// Orchestrates entry loading, text changes, word/char counting.
// Integrates useAutoSave for persistence.
// On mount: loads today's latest entry or creates a new one.

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useEditorStore } from '../stores/editorStore';
import { useAutoSave } from './useAutoSave';
import { JournalRepository } from '../repositories/JournalRepository';
import { getTimezone } from '../utils/date';
import { createExpoSQLiteAdapter } from '../utils/createExpoSQLiteAdapter';
import type { SaveStatus } from '../types/service.types';

interface UseJournalEntryReturn {
  text: string;
  setText: (text: string) => void;
  wordCount: number;
  charCount: number;
  saveStatus: SaveStatus;
  entryId: string | null;
}

/**
 * Hook that manages the journal entry editing lifecycle.
 *
 * On mount:
 * - Loads today's latest entry from the database (if one exists)
 * - Or creates a new empty entry
 *
 * Exposes:
 * - text / setText for the editor
 * - word/char counts (computed by editorStore on setText)
 * - saveStatus for the save indicator
 * - entryId for reference
 */
export const useJournalEntry = (): UseJournalEntryReturn => {
  const db = useSQLiteContext();
  const [isLoading, setIsLoading] = useState(true);

  // Create repository instance with the SQLite adapter
  const adapter = useMemo(() => createExpoSQLiteAdapter(db), [db]);
  const repository = useMemo(
    () => new JournalRepository(adapter),
    [adapter]
  );

  // Subscribe to editor store state
  const text = useEditorStore((state) => state.text);
  const wordCount = useEditorStore((state) => state.wordCount);
  const charCount = useEditorStore((state) => state.charCount);
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const currentEntryId = useEditorStore((state) => state.currentEntryId);
  const storeSetText = useEditorStore((state) => state.setText);
  const loadEntry = useEditorStore((state) => state.loadEntry);

  // Integrate auto-save
  useAutoSave({
    text,
    entryId: currentEntryId,
    repository,
  });

  // Load or create today's entry on mount
  useEffect(() => {
    const initializeEntry = () => {
      try {
        // Try to load today's latest entry
        const existing = repository.getLatestTodayEntry();

        if (existing) {
          // Load existing entry into store
          loadEntry(existing.id, existing.body, existing.body.length);
        } else {
          // Create a new empty entry
          const timezone = getTimezone();
          const newEntry = repository.create('', timezone);
          loadEntry(newEntry.id, newEntry.body, 0);
        }
      } catch (error) {
        console.error('useJournalEntry: Failed to initialize entry', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeEntry();
  }, [repository, loadEntry]);

  // Stable setText callback that updates the editor store
  const setText = useCallback(
    (newText: string) => {
      storeSetText(newText);
    },
    [storeSetText]
  );

  return {
    text,
    setText,
    wordCount,
    charCount,
    saveStatus,
    entryId: currentEntryId,
  };
};

// T059: useReflections hook
// Manages unread reflections loading, marking as read, and pull-to-refresh.
// Wraps ReflectionRepository for React components.

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { ReflectionRepository } from '../repositories/ReflectionRepository';
import type { ReflectionWithEntryDate } from '../repositories/ReflectionRepository';
import { createExpoSQLiteAdapter } from '../utils/createExpoSQLiteAdapter';

export interface UseReflectionsReturn {
  /** List of unread reflections with entry dates */
  reflections: ReflectionWithEntryDate[];
  /** Number of unread reflections */
  unreadCount: number;
  /** Mark a single reflection as read */
  markAsRead: (id: string) => void;
  /** Get a single reflection by ID */
  getById: (id: string) => ReflectionWithEntryDate | null;
  /** Refresh the reflections list (for pull-to-refresh) */
  refresh: () => void;
  /** Whether data is currently loading */
  isLoading: boolean;
}

/**
 * Hook that manages unread reflections for display.
 *
 * On mount:
 * - Loads all unread reflections via ReflectionRepository.getUnread()
 * - Computes unread count
 *
 * Exposes:
 * - reflections: unread reflections with entry date info
 * - unreadCount: count of unread reflections
 * - markAsRead(id): marks a reflection as read and updates local state
 * - refresh(): reloads from database (pull-to-refresh)
 * - isLoading: whether the initial load or a refresh is in progress
 */
export const useReflections = (): UseReflectionsReturn => {
  const db = useSQLiteContext();

  const adapter = useMemo(() => createExpoSQLiteAdapter(db), [db]);
  const repository = useMemo(
    () => new ReflectionRepository(adapter),
    [adapter]
  );

  const [reflections, setReflections] = useState<ReflectionWithEntryDate[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const loadUnread = useCallback(() => {
    setIsLoading(true);
    try {
      const unread = repository.getUnread();
      const count = repository.countUnread();
      setReflections(unread);
      setUnreadCount(count);
    } catch (error) {
      console.error('useReflections: Failed to load unread reflections', error);
    } finally {
      setIsLoading(false);
    }
  }, [repository]);

  // Load on mount
  useEffect(() => {
    loadUnread();
  }, [loadUnread]);

  const markAsRead = useCallback(
    (id: string) => {
      try {
        repository.markAsRead(id);
        // Update local state optimistically
        setReflections((prev) => prev.filter((r) => r.id !== id));
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch (error) {
        console.error('useReflections: Failed to mark as read', error);
        // Reload from database on error
        loadUnread();
      }
    },
    [repository, loadUnread]
  );

  const getById = useCallback(
    (id: string): ReflectionWithEntryDate | null => {
      try {
        return repository.getById(id);
      } catch (error) {
        console.error('useReflections: Failed to get reflection by id', error);
        return null;
      }
    },
    [repository]
  );

  const refresh = useCallback(() => {
    loadUnread();
  }, [loadUnread]);

  return {
    reflections,
    unreadCount,
    markAsRead,
    getById,
    refresh,
    isLoading,
  };
};

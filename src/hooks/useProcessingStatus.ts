// T060: useProcessingStatus hook
// Derives status message from battery state, processingStore, and ReflectionRepository.
// Returns { statusMessage, statusType, isVisible } per FR-049 five states.
//
// FR-049 states:
// 1. "Ready to process tonight" - charging + entries pending (sageGreen)
// 2. "Processing... N of M" - active processing job (warmPink/action)
// 3. "Complete -- N reflections ready" - done, unread reflections exist (sageGreen)
// 4. "Will process when charging tonight" - not charging + entries pending (warmGray/neutral)
// 5. Hidden - no pending entries, no unread reflections

import { useMemo } from 'react';
import * as Battery from 'expo-battery';
import { useSQLiteContext } from 'expo-sqlite';
import { useProcessingStore } from '../stores/processingStore';
import { ReflectionRepository } from '../repositories/ReflectionRepository';
import { createExpoSQLiteAdapter } from '../utils/createExpoSQLiteAdapter';

export type StatusType = 'ready' | 'processing' | 'complete' | 'waiting' | 'hidden';

export interface UseProcessingStatusReturn {
  /** The status message to display */
  statusMessage: string;
  /** The type of status for styling */
  statusType: StatusType;
  /** Whether the status indicator should be visible */
  isVisible: boolean;
}

/**
 * Hook that derives the contextual processing status for the StatusIndicator.
 *
 * Priority order:
 * 1. Processing (active job) - highest priority
 * 2. Complete (unread reflections exist)
 * 3. Ready (charging + pending entries)
 * 4. Waiting (not charging + pending entries)
 * 5. Hidden (nothing to show)
 */
export const useProcessingStatus = (): UseProcessingStatusReturn => {
  const db = useSQLiteContext();
  const batteryState = Battery.useBatteryState();
  const isProcessing = useProcessingStore((state) => state.isProcessing);
  const pendingCount = useProcessingStore((state) => state.pendingCount);

  const adapter = useMemo(() => createExpoSQLiteAdapter(db), [db]);
  const repository = useMemo(
    () => new ReflectionRepository(adapter),
    [adapter]
  );

  const unreadCount = useMemo(() => {
    try {
      return repository.countUnread();
    } catch {
      return 0;
    }
  }, [repository, isProcessing, pendingCount]);

  const isCharging =
    batteryState === Battery.BatteryState.CHARGING ||
    batteryState === Battery.BatteryState.FULL;

  // Priority 1: Active processing
  if (isProcessing) {
    return {
      statusMessage: `Processing... ${pendingCount} remaining`,
      statusType: 'processing',
      isVisible: true,
    };
  }

  // Priority 2: Unread reflections (processing complete)
  if (unreadCount > 0) {
    const reflectionWord = unreadCount === 1 ? 'reflection' : 'reflections';
    return {
      statusMessage: `Complete -- ${unreadCount} ${reflectionWord} ready`,
      statusType: 'complete',
      isVisible: true,
    };
  }

  // Priority 3: Charging with pending entries
  if (isCharging && pendingCount > 0) {
    return {
      statusMessage: 'Ready to process tonight',
      statusType: 'ready',
      isVisible: true,
    };
  }

  // Priority 4: Not charging with pending entries
  if (!isCharging && pendingCount > 0) {
    return {
      statusMessage: 'Will process when charging tonight',
      statusType: 'waiting',
      isVisible: true,
    };
  }

  // Priority 5: Nothing to show
  return {
    statusMessage: '',
    statusType: 'hidden',
    isVisible: false,
  };
};

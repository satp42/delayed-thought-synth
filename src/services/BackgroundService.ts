// T054: BackgroundService
// Manages background task scheduling via expo-background-task.
// Handles schedule, unschedule, isScheduled, and chain scheduling.
// This is a plain TypeScript class (NOT a React component).

import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { BACKGROUND_TASK_NAME } from '../constants/config';

/**
 * BackgroundService manages the scheduling of overnight processing tasks
 * via expo-background-task (iOS BGProcessingTask).
 *
 * Key responsibilities:
 * - Schedule processing to run when device is charging
 * - Unschedule processing when no longer needed
 * - Check scheduling status
 * - Chain-schedule next entry after one completes
 *
 * One entry is processed per BGProcessingTask invocation.
 * Chain scheduling requests a new task immediately after completion
 * to process the next pending entry.
 */
export class BackgroundService {
  /**
   * Registers a background processing task to run when the device is charging.
   * Uses expo-background-task which wraps iOS BGProcessingTask.
   *
   * The task will only execute when:
   * - Device is plugged in and charging
   * - iOS scheduler determines it's a good time (usually overnight)
   */
  async scheduleProcessing(): Promise<void> {
    try {
      await BackgroundTask.registerTaskAsync(BACKGROUND_TASK_NAME, {
        minimumInterval: 60, // Minimum 60 seconds between invocations
      });
    } catch (error) {
      // Scheduling failures are non-critical -- iOS will retry
    }
  }

  /**
   * Removes the scheduled background processing task.
   * Safe to call when no task is scheduled (no-op).
   */
  async unscheduleProcessing(): Promise<void> {
    try {
      await BackgroundTask.unregisterTaskAsync(BACKGROUND_TASK_NAME);
    } catch {
      // Ignore errors when unscheduling -- task may not be registered
    }
  }

  /**
   * Checks if a background processing task is currently registered.
   */
  async isScheduled(): Promise<boolean> {
    try {
      return await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME);
    } catch {
      return false;
    }
  }

  /**
   * Chain-schedules the next entry processing after one completes.
   * Re-registers the background task so iOS will grant another execution slot.
   * This enables processing multiple entries one at a time overnight.
   */
  async scheduleNextEntry(): Promise<void> {
    await this.scheduleProcessing();
  }
}

/**
 * Singleton BackgroundService instance.
 */
let _backgroundService: BackgroundService | null = null;

/**
 * Returns the singleton BackgroundService instance.
 * Creates it on first call.
 */
export const getBackgroundService = (): BackgroundService => {
  if (!_backgroundService) {
    _backgroundService = new BackgroundService();
  }
  return _backgroundService;
};

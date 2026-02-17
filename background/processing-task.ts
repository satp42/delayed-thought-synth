// T055: Background task handler
// Defines the background processing task via TaskManager.defineTask.
// This file is imported at module level in app/_layout.tsx to register the task.
//
// The task:
// 1. Creates pipeline dependencies from the database
// 2. Calls ProcessingPipeline.processNextEntry()
// 3. On success, chain-schedules next entry if more pending
// 4. Registers expiration handler for iOS BGProcessingTask time limits

import * as TaskManager from 'expo-task-manager';
import * as BackgroundTask from 'expo-background-task';
import { BACKGROUND_TASK_NAME } from '../src/constants/config';
import { ProcessingPipeline, type PipelineDependencies } from '../src/services/ProcessingPipeline';
import { InferenceService } from '../src/services/InferenceService';
import { BackgroundService } from '../src/services/BackgroundService';
import { JournalRepository } from '../src/repositories/JournalRepository';
import { ReflectionRepository } from '../src/repositories/ReflectionRepository';
import { ThemeRepository } from '../src/repositories/ThemeRepository';
import { ProcessingJobRepository } from '../src/repositories/ProcessingJobRepository';
import { ModelConfigRepository } from '../src/repositories/ModelConfigRepository';
import { getModelManager } from '../src/services/ModelManager';
import { useSettingsStore } from '../src/stores/settingsStore';

/**
 * Creates a DatabaseAdapter from an expo-sqlite synchronous database.
 * Background tasks use synchronous SQLite access for simplicity.
 */
const createBackgroundDatabaseAdapter = async () => {
  const { openDatabaseSync } = await import('expo-sqlite');
  const { createExpoSQLiteAdapter } = await import('../src/utils/createExpoSQLiteAdapter');
  const { DATABASE_NAME } = await import('../src/constants/config');

  const db = openDatabaseSync(DATABASE_NAME);
  return createExpoSQLiteAdapter(db);
};

/**
 * Defines the background processing task.
 * This registration happens at module load time (before any React rendering).
 * iOS requires task definitions to happen early in the app lifecycle.
 */
TaskManager.defineTask(BACKGROUND_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.error('[ProcessingTask] Task error:', error);
    return;
  }

  let pipeline: ProcessingPipeline | null = null;

  try {
    // Create database adapter for background context
    const dbAdapter = await createBackgroundDatabaseAdapter();

    // Create all repository instances
    const journalRepo = new JournalRepository(dbAdapter);
    const reflectionRepo = new ReflectionRepository(dbAdapter);
    const themeRepo = new ThemeRepository(dbAdapter);
    const processingJobRepo = new ProcessingJobRepository(dbAdapter);
    const modelConfigRepo = new ModelConfigRepository(dbAdapter);

    // Create services
    const inferenceService = new InferenceService();
    const backgroundService = new BackgroundService();
    const modelManager = getModelManager();

    // Get processing threshold from MMKV-backed settings store
    const getProcessingThreshold = () => {
      return useSettingsStore.getState().processingThreshold;
    };

    // Assemble pipeline dependencies
    const deps: PipelineDependencies = {
      inferenceService,
      journalRepo,
      reflectionRepo,
      themeRepo,
      processingJobRepo,
      modelConfigRepo,
      backgroundService,
      modelManager,
      getProcessingThreshold,
    };

    pipeline = new ProcessingPipeline(deps);

    // Register iOS BGProcessingTask expiration handler.
    // When iOS decides to reclaim resources, this listener fires
    // and we gracefully save progress, release the model, and re-queue.
    const expirationSubscription = BackgroundTask.addExpirationListener(() => {
      if (pipeline) {
        pipeline.onExpiration().catch(() => {
          // Best effort cleanup during expiration
        });
      }
    });

    try {
      // Process the next entry
      const result = await pipeline.processNextEntry();

      // Result logged via processing job status in database
    } finally {
      // Clean up the expiration listener
      expirationSubscription.remove();
    }
  } catch (taskError) {
    console.error('[ProcessingTask] Unexpected error:', taskError);

    // Attempt to release model if pipeline exists
    if (pipeline) {
      try {
        await pipeline.onExpiration();
      } catch {
        // Best effort cleanup
      }
    }
  }
});

/**
 * Export a flag so app/_layout.tsx can verify the task was registered.
 */
export const PROCESSING_TASK_REGISTERED = true;

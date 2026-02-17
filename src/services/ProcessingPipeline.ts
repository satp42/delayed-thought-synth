// T053: ProcessingPipeline
// Orchestrates the full overnight processing flow per design.pragmatic.md Section 5.2:
// (1) check preconditions, (2) get oldest pending entry, (3) skip if too short,
// (4) create ProcessingJob, (5) load model with fallback chain, (6) build prompt,
// (7) run inference, (8) parse output, (9) save reflection + update entry + upsert themes,
// (10) unload model, (11) complete job, (12) return ProcessingResult.
//
// This is a plain TypeScript class (NOT a React component).
// Background tasks call this directly without the React tree.

import * as Battery from 'expo-battery';
import type { ProcessingResult } from '../types/service.types';
import type { JournalEntryRow } from '../types/database.types';
import type { JournalRepository } from '../repositories/JournalRepository';
import type { ReflectionRepository } from '../repositories/ReflectionRepository';
import type { ThemeRepository } from '../repositories/ThemeRepository';
import type { ProcessingJobRepository } from '../repositories/ProcessingJobRepository';
import type { ModelConfigRepository } from '../repositories/ModelConfigRepository';
import type { InferenceService } from './InferenceService';
import type { BackgroundService } from './BackgroundService';
import type { ModelManager } from './ModelManager';
import { isAfterThreshold } from '../utils/date';
import { isTooShortForProcessing } from '../utils/text';
import { buildReflectionPrompt, parseReflectionOutput } from '../utils/promptTemplates';
import { formatDate } from '../utils/date';
import { BATTERY_MIN_THRESHOLD } from '../constants/config';
import { getPrimaryModel, getFallbackModel } from '../constants/models';

/**
 * Dependencies required by the ProcessingPipeline.
 * All injected via constructor for testability.
 */
export interface PipelineDependencies {
  inferenceService: InferenceService;
  journalRepo: JournalRepository;
  reflectionRepo: ReflectionRepository;
  themeRepo: ThemeRepository;
  processingJobRepo: ProcessingJobRepository;
  modelConfigRepo: ModelConfigRepository;
  backgroundService: BackgroundService;
  modelManager: ModelManager;
  getProcessingThreshold: () => number;
}

/**
 * ProcessingPipeline orchestrates the overnight batch processing of journal entries.
 *
 * It handles:
 * - Precondition checks (charging, threshold time, battery level, pending entries)
 * - Model loading with a fallback chain (primary -> reduced GPU -> fallback model)
 * - Prompt building and inference execution
 * - Output parsing and persistence (reflections, themes, entry status)
 * - Model unloading after processing
 * - Job lifecycle management
 * - Chain scheduling for subsequent entries
 * - Task expiration handling (save progress, release model, re-queue)
 */
export class ProcessingPipeline {
  private currentEntryId: string | null = null;
  private currentJobId: string | null = null;

  constructor(private readonly deps: PipelineDependencies) {}

  /**
   * Processes the next pending journal entry through the full pipeline.
   *
   * Flow:
   * 1. Check preconditions (charging, time threshold, battery, pending count)
   * 2. Get oldest pending entry
   * 3. Skip if entry is too short (< MIN_WORDS_FOR_PROCESSING)
   * 4. Create ProcessingJob record
   * 5. Load model with fallback chain
   * 6. Build prompt from entry
   * 7. Run inference with timeout
   * 8. Parse model output
   * 9. Save reflection, update entry status, upsert themes
   * 10. Unload model
   * 11. Complete job
   * 12. Chain schedule if more entries pending
   *
   * @returns ProcessingResult indicating success, failure, or skip
   */
  async processNextEntry(): Promise<ProcessingResult> {
    // Step 1: Check preconditions
    const preconditionResult = await this.checkPreconditions();
    if (preconditionResult) {
      return preconditionResult;
    }

    // Step 2: Get oldest pending entry
    const entry = this.deps.journalRepo.getOldestPendingEntry();
    if (!entry) {
      return { status: 'no_pending', reason: 'No pending entries found' };
    }

    this.currentEntryId = entry.id;

    // Step 3: Skip if too short
    if (isTooShortForProcessing(entry.body)) {
      this.deps.journalRepo.updateStatus(entry.id, 'skipped');
      this.currentEntryId = null;

      // Chain schedule if more entries exist
      const remaining = this.deps.journalRepo.countPending();
      if (remaining > 0) {
        await this.deps.backgroundService.scheduleNextEntry();
      }

      return {
        status: 'skipped',
        entryId: entry.id,
        reason: 'Entry too short for processing',
      };
    }

    // Step 4: Create ProcessingJob
    let batteryLevel: number | null = null;
    try {
      batteryLevel = await Battery.getBatteryLevelAsync();
    } catch {
      // Battery level unavailable
    }

    const pendingCount = this.deps.journalRepo.countPending();
    const primaryModel = getPrimaryModel();

    const job = this.deps.processingJobRepo.create({
      entriesQueued: pendingCount,
      modelUsed: primaryModel.name,
      quantization: 'q4_k_m',
      batteryStart: batteryLevel,
    });

    this.currentJobId = job.id;

    try {
      // Step 5: Load model with fallback chain
      const modelInfo = await this.loadModelWithFallback();

      // Step 6: Build prompt
      const entryDate = formatDate(entry.created_at);
      const promptPair = buildReflectionPrompt(entry.body, entryDate);

      // Step 7: Run inference
      const startTime = Date.now();
      const rawOutput = await this.deps.inferenceService.complete(
        promptPair.system,
        promptPair.user,
        {
          maxTokens: modelInfo.inferenceParams.maxTokens,
          temperature: modelInfo.inferenceParams.temperature,
          topP: modelInfo.inferenceParams.topP,
          stopSequences: modelInfo.inferenceParams.stopSequences,
        }
      );
      const inferenceTimeMs = Date.now() - startTime;

      // Step 8: Parse output
      const parsed = parseReflectionOutput(rawOutput);

      // Step 9: Save reflection + update entry status + upsert themes
      const reflection = this.deps.reflectionRepo.create({
        entryId: entry.id,
        summary: parsed.summary,
        themesJson: JSON.stringify(parsed.themes),
        questionsJson: JSON.stringify(parsed.questions),
        modelUsed: modelInfo.name,
        quantization: 'q4_k_m',
      });

      this.deps.journalRepo.updateStatus(entry.id, 'processed');

      if (parsed.themes.length > 0) {
        this.deps.themeRepo.upsertThemes(parsed.themes, entry.id);
      }

      // Step 10: Unload model
      await this.deps.inferenceService.release();

      // Step 11: Complete job
      let batteryEnd: number | null = null;
      try {
        batteryEnd = await Battery.getBatteryLevelAsync();
      } catch {
        // Battery level unavailable
      }

      this.deps.processingJobRepo.incrementCompleted(job.id);
      this.deps.processingJobRepo.complete(job.id, batteryEnd);

      // Step 12: Chain schedule if more entries pending
      const remainingAfter = this.deps.journalRepo.countPending();
      if (remainingAfter > 0) {
        await this.deps.backgroundService.scheduleNextEntry();
      }

      this.currentEntryId = null;
      this.currentJobId = null;

      return {
        status: 'success',
        entryId: entry.id,
        reflectionId: reflection.id,
      };
    } catch (error) {
      // Handle all processing failures
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Ensure model is released on failure
      try {
        await this.deps.inferenceService.release();
      } catch {
        // Ignore release errors during failure handling
      }

      // Mark job as failed
      if (this.currentJobId) {
        this.deps.processingJobRepo.fail(this.currentJobId, errorMessage);
      }

      this.currentEntryId = null;
      this.currentJobId = null;

      return {
        status: 'failed',
        entryId: entry.id,
        reason: errorMessage,
      };
    }
  }

  /**
   * Handles task expiration from iOS BGProcessingTask.
   * Saves any completed work, releases the model, and re-queues the current entry.
   */
  async onExpiration(): Promise<void> {
    // Release the model to free memory immediately
    try {
      await this.deps.inferenceService.release();
    } catch {
      // Ignore release errors during expiration
    }

    // Suspend the current job if one exists
    if (this.currentJobId) {
      try {
        this.deps.processingJobRepo.suspend(this.currentJobId, 'task_expired');
      } catch {
        // Best effort
      }
    }

    // The current entry remains in 'pending' status since processing didn't complete,
    // so it will be picked up on the next task invocation

    this.currentEntryId = null;
    this.currentJobId = null;

    // Re-schedule for another attempt
    try {
      await this.deps.backgroundService.scheduleNextEntry();
    } catch {
      // Best effort
    }
  }

  /**
   * Checks all preconditions for processing.
   * Returns a ProcessingResult if any precondition fails, null if all pass.
   */
  private async checkPreconditions(): Promise<ProcessingResult | null> {
    // Check charging state
    let isCharging = false;
    try {
      const batteryState = await Battery.getBatteryStateAsync();
      isCharging = batteryState === Battery.BatteryState.CHARGING ||
                   batteryState === Battery.BatteryState.FULL;
    } catch {
      return {
        status: 'precondition_failed',
        reason: 'Unable to determine charging state',
      };
    }

    if (!isCharging) {
      return {
        status: 'precondition_failed',
        reason: 'Device is not charging',
      };
    }

    // Check time threshold
    const threshold = this.deps.getProcessingThreshold();
    if (!isAfterThreshold(threshold)) {
      return {
        status: 'precondition_failed',
        reason: 'Current time is before processing threshold',
      };
    }

    // Check battery level
    try {
      const level = await Battery.getBatteryLevelAsync();
      if (level < BATTERY_MIN_THRESHOLD) {
        return {
          status: 'precondition_failed',
          reason: `Battery level ${(level * 100).toFixed(0)}% is below minimum threshold ${(BATTERY_MIN_THRESHOLD * 100).toFixed(0)}%`,
        };
      }
    } catch {
      return {
        status: 'precondition_failed',
        reason: 'Unable to determine battery level',
      };
    }

    // Check pending entries
    const pendingCount = this.deps.journalRepo.countPending();
    if (pendingCount === 0) {
      return {
        status: 'no_pending',
        reason: 'No pending entries to process',
      };
    }

    return null; // All preconditions pass
  }

  /**
   * Loads a model with a fallback chain:
   * 1. Try primary model with full GPU layers
   * 2. Try primary model with reduced GPU layers (half)
   * 3. Try fallback model (SmolLM3-3B) with full GPU layers
   * 4. Fail if all attempts fail
   *
   * @returns The model definition that was successfully loaded
   * @throws Error if all loading attempts fail
   */
  private async loadModelWithFallback(): Promise<{
    name: string;
    inferenceParams: {
      maxTokens: number;
      temperature: number;
      topP: number;
      stopSequences: string[];
    };
  }> {
    const primaryModel = getPrimaryModel();
    const fallbackModel = getFallbackModel();

    // Attempt 1: Primary model with full GPU layers
    try {
      const modelPath = this.deps.modelManager.getModelPath(primaryModel.filename);
      await this.deps.inferenceService.loadModel(modelPath, {
        nGpuLayers: primaryModel.inferenceParams.nGpuLayers,
        nCtx: primaryModel.inferenceParams.nCtx,
        useMlock: true,
      });
      return {
        name: primaryModel.name,
        inferenceParams: primaryModel.inferenceParams,
      };
    } catch {
      // Primary with full GPU failed, try with reduced layers
    }

    // Attempt 2: Primary model with reduced GPU layers
    try {
      const modelPath = this.deps.modelManager.getModelPath(primaryModel.filename);
      const reducedLayers = Math.floor(primaryModel.inferenceParams.nGpuLayers / 2);
      await this.deps.inferenceService.loadModel(modelPath, {
        nGpuLayers: reducedLayers,
        nCtx: primaryModel.inferenceParams.nCtx,
        useMlock: false,
      });
      return {
        name: primaryModel.name,
        inferenceParams: primaryModel.inferenceParams,
      };
    } catch {
      // Primary with reduced GPU failed, try fallback model
    }

    // Attempt 3: Fallback model (SmolLM3-3B)
    try {
      const modelPath = this.deps.modelManager.getModelPath(fallbackModel.filename);
      await this.deps.inferenceService.loadModel(modelPath, {
        nGpuLayers: fallbackModel.inferenceParams.nGpuLayers,
        nCtx: fallbackModel.inferenceParams.nCtx,
        useMlock: true,
      });
      return {
        name: fallbackModel.name,
        inferenceParams: fallbackModel.inferenceParams,
      };
    } catch (error) {
      // All attempts failed
      throw new Error(
        `All model loading attempts failed. Last error: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}

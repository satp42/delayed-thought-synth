// T069: Failure recovery testing
// Tests for failure scenarios and recovery:
// - Model load failure with fallback to SmolLM3-3B
// - Inference timeout at 180s (entry re-queued, model unloaded)
// - Pipeline error recovery (model released, job marked failed)
// - Expiration handler behavior (save progress, release, re-queue)

import { ProcessingPipeline, type PipelineDependencies } from '../../src/services/ProcessingPipeline';
import type { JournalEntryRow, ProcessingJobRow, ReflectionRow } from '../../src/types/database.types';
import type { InferenceService } from '../../src/services/InferenceService';
import type { JournalRepository } from '../../src/repositories/JournalRepository';
import type { ReflectionRepository } from '../../src/repositories/ReflectionRepository';
import type { ThemeRepository } from '../../src/repositories/ThemeRepository';
import type { ProcessingJobRepository } from '../../src/repositories/ProcessingJobRepository';
import type { ModelConfigRepository } from '../../src/repositories/ModelConfigRepository';
import type { BackgroundService } from '../../src/services/BackgroundService';
import type { ModelManager } from '../../src/services/ModelManager';
import { wellFormedRawOutput } from '../fixtures/sample-reflections';

// --- Mock expo-battery ---
const mockGetBatteryLevelAsync = jest.fn();
const mockGetBatteryStateAsync = jest.fn();

jest.mock('expo-battery', () => ({
  getBatteryLevelAsync: (...args: unknown[]) => mockGetBatteryLevelAsync(...args),
  getBatteryStateAsync: (...args: unknown[]) => mockGetBatteryStateAsync(...args),
  BatteryState: {
    CHARGING: 2,
    FULL: 5,
    UNPLUGGED: 1,
    UNKNOWN: 0,
  },
}));

// --- Mock date utils ---
jest.mock('../../src/utils/date', () => ({
  ...jest.requireActual('../../src/utils/date'),
  isAfterThreshold: jest.fn().mockReturnValue(true),
}));

import { isAfterThreshold } from '../../src/utils/date';
const mockIsAfterThreshold = isAfterThreshold as jest.MockedFunction<typeof isAfterThreshold>;

// --- Mock model constants ---
jest.mock('../../src/constants/models', () => ({
  getPrimaryModel: () => ({
    id: 'qwen3-4b',
    name: 'Qwen3-4B',
    filename: 'qwen3-4b-q4_k_m.gguf',
    inferenceParams: {
      maxTokens: 1024,
      temperature: 0.7,
      topP: 0.9,
      stopSequences: ['<|endoftext|>'],
      nGpuLayers: 99,
      nCtx: 4096,
    },
  }),
  getFallbackModel: () => ({
    id: 'smollm3-3b',
    name: 'SmolLM3-3B',
    filename: 'smollm3-3b-q4_k_m.gguf',
    inferenceParams: {
      maxTokens: 1024,
      temperature: 0.7,
      topP: 0.9,
      stopSequences: ['<|endoftext|>'],
      nGpuLayers: 99,
      nCtx: 4096,
    },
  }),
}));

// --- Helpers ---

const generateWords = (count: number): string => {
  const words = ['the', 'quick', 'brown', 'fox', 'jumps', 'over', 'lazy', 'dog',
    'today', 'feeling', 'grateful', 'thinking', 'about', 'life', 'morning', 'coffee'];
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(words[i % words.length]);
  }
  return result.join(' ');
};

const createMockEntry = (overrides?: Partial<JournalEntryRow>): JournalEntryRow => ({
  id: 'entry-test-001',
  body: generateWords(200),
  word_count: 200,
  char_count: 1000,
  processing_status: 'pending',
  created_at: '2026-02-15T10:00:00.000',
  updated_at: '2026-02-15T10:00:00.000',
  deleted_at: null,
  timezone: 'America/New_York',
  ...overrides,
});

const createMockJob = (overrides?: Partial<ProcessingJobRow>): ProcessingJobRow => ({
  id: 'job-test-001',
  started_at: '2026-02-16T01:00:00.000',
  completed_at: null,
  entries_queued: 1,
  entries_done: 0,
  entries_failed: 0,
  model_used: 'Qwen3-4B',
  quantization: 'q4_k_m',
  battery_start: 0.85,
  battery_end: null,
  termination: 'completed',
  error_message: null,
  created_at: '2026-02-16T01:00:00.000',
  updated_at: '2026-02-16T01:00:00.000',
  ...overrides,
});

const createMockReflection = (overrides?: Partial<ReflectionRow>): ReflectionRow => ({
  id: 'reflection-test-001',
  entry_id: 'entry-test-001',
  summary: 'Test summary',
  themes_json: JSON.stringify(['gratitude', 'nature']),
  questions_json: JSON.stringify(['What brought you peace?']),
  model_used: 'Qwen3-4B',
  quantization: 'q4_k_m',
  is_read: 0,
  processed_at: '2026-02-16T01:05:00.000',
  created_at: '2026-02-16T01:05:00.000',
  updated_at: '2026-02-16T01:05:00.000',
  deleted_at: null,
  ...overrides,
});

const createMockDeps = () => {
  const inferenceService = {
    loadModel: jest.fn().mockResolvedValue(undefined),
    complete: jest.fn().mockResolvedValue(wellFormedRawOutput),
    release: jest.fn().mockResolvedValue(undefined),
    isLoaded: jest.fn().mockReturnValue(false),
    getLoadedModelPath: jest.fn().mockReturnValue(null),
  } as unknown as jest.Mocked<InferenceService>;

  const journalRepo = {
    getOldestPendingEntry: jest.fn().mockReturnValue(createMockEntry()),
    countPending: jest.fn().mockReturnValue(1),
    updateStatus: jest.fn(),
    getById: jest.fn(),
    create: jest.fn(),
    upsertEntry: jest.fn(),
    getLatestTodayEntry: jest.fn(),
    markDeleted: jest.fn(),
  } as unknown as jest.Mocked<JournalRepository>;

  const reflectionRepo = {
    create: jest.fn().mockReturnValue(createMockReflection()),
    getByEntryId: jest.fn(),
    getUnread: jest.fn(),
    countUnread: jest.fn(),
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
  } as unknown as jest.Mocked<ReflectionRepository>;

  const themeRepo = {
    upsertThemes: jest.fn(),
    getByEntryId: jest.fn(),
    getAll: jest.fn(),
    getTopN: jest.fn(),
  } as unknown as jest.Mocked<ThemeRepository>;

  const processingJobRepo = {
    create: jest.fn().mockReturnValue(createMockJob()),
    getActive: jest.fn(),
    incrementCompleted: jest.fn(),
    complete: jest.fn(),
    suspend: jest.fn(),
    fail: jest.fn(),
    getLatest: jest.fn(),
  } as unknown as jest.Mocked<ProcessingJobRepository>;

  const modelConfigRepo = {
    getPrimary: jest.fn(),
    getFallback: jest.fn(),
    updateDownloadState: jest.fn(),
    updateLocalPath: jest.fn(),
    getById: jest.fn(),
  } as unknown as jest.Mocked<ModelConfigRepository>;

  const backgroundService = {
    scheduleProcessing: jest.fn().mockResolvedValue(undefined),
    unscheduleProcessing: jest.fn().mockResolvedValue(undefined),
    isScheduled: jest.fn().mockResolvedValue(false),
    scheduleNextEntry: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<BackgroundService>;

  const modelManager = {
    getModelPath: jest.fn().mockReturnValue('/mock/models/qwen3-4b-q4_k_m.gguf'),
    verifyModel: jest.fn().mockResolvedValue(true),
    getAvailableStorage: jest.fn().mockResolvedValue(10_000_000_000),
    downloadModel: jest.fn().mockResolvedValue(undefined),
    cancelDownload: jest.fn().mockResolvedValue(undefined),
    resumeDownload: jest.fn().mockResolvedValue(undefined),
    isDownloading: jest.fn().mockReturnValue(false),
  } as unknown as jest.Mocked<ModelManager>;

  const deps: PipelineDependencies = {
    inferenceService,
    journalRepo,
    reflectionRepo,
    themeRepo,
    processingJobRepo,
    modelConfigRepo,
    backgroundService,
    modelManager,
    getProcessingThreshold: () => 23,
  };

  return {
    deps,
    mocks: {
      inferenceService,
      journalRepo,
      reflectionRepo,
      themeRepo,
      processingJobRepo,
      modelConfigRepo,
      backgroundService,
      modelManager,
    },
  };
};

describe('Failure Recovery Testing (T069)', () => {
  let pipeline: ProcessingPipeline;
  let mocks: ReturnType<typeof createMockDeps>['mocks'];

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetBatteryStateAsync.mockResolvedValue(2); // CHARGING
    mockGetBatteryLevelAsync.mockResolvedValue(0.85);
    mockIsAfterThreshold.mockReturnValue(true);

    const result = createMockDeps();
    pipeline = new ProcessingPipeline(result.deps);
    mocks = result.mocks;
  });

  describe('model load failure with SmolLM3-3B fallback', () => {
    it('should successfully fall back to SmolLM3-3B when primary model fails', async () => {
      // Primary fails twice (full GPU + reduced GPU), fallback succeeds
      mocks.inferenceService.loadModel
        .mockRejectedValueOnce(new Error('Qwen3-4B: out of memory'))
        .mockRejectedValueOnce(new Error('Qwen3-4B reduced: still too large'))
        .mockResolvedValueOnce(undefined);

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
      expect(mocks.inferenceService.loadModel).toHaveBeenCalledTimes(3);
    });

    it('should use SmolLM3-3B model path for fallback', async () => {
      mocks.inferenceService.loadModel
        .mockRejectedValueOnce(new Error('Primary failed'))
        .mockRejectedValueOnce(new Error('Primary reduced failed'))
        .mockResolvedValueOnce(undefined);

      await pipeline.processNextEntry();

      // Third call should request the fallback model path
      expect(mocks.modelManager.getModelPath).toHaveBeenCalledWith('smollm3-3b-q4_k_m.gguf');
    });

    it('should fail gracefully when both primary and fallback fail', async () => {
      mocks.inferenceService.loadModel
        .mockRejectedValueOnce(new Error('Primary OOM'))
        .mockRejectedValueOnce(new Error('Primary reduced OOM'))
        .mockRejectedValueOnce(new Error('SmolLM3-3B also OOM'));

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('failed');
      expect(result.reason).toContain('All model loading attempts failed');
    });

    it('should release model even when all load attempts fail', async () => {
      mocks.inferenceService.loadModel
        .mockRejectedValueOnce(new Error('fail 1'))
        .mockRejectedValueOnce(new Error('fail 2'))
        .mockRejectedValueOnce(new Error('fail 3'));

      await pipeline.processNextEntry();

      // Release should be called in the error handler
      expect(mocks.inferenceService.release).toHaveBeenCalled();
    });

    it('should mark job as failed when all load attempts fail', async () => {
      mocks.inferenceService.loadModel
        .mockRejectedValueOnce(new Error('fail'))
        .mockRejectedValueOnce(new Error('fail'))
        .mockRejectedValueOnce(new Error('fail'));

      await pipeline.processNextEntry();

      expect(mocks.processingJobRepo.fail).toHaveBeenCalledWith(
        'job-test-001',
        expect.stringContaining('All model loading attempts failed')
      );
    });
  });

  describe('inference timeout at 180s', () => {
    it('should handle INFERENCE_TIMEOUT error and return failed status', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('INFERENCE_TIMEOUT')
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('failed');
      expect(result.reason).toBe('INFERENCE_TIMEOUT');
      expect(result.entryId).toBe('entry-test-001');
    });

    it('should release model after inference timeout', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('INFERENCE_TIMEOUT')
      );

      await pipeline.processNextEntry();

      expect(mocks.inferenceService.release).toHaveBeenCalled();
    });

    it('should mark processing job as failed after timeout', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('INFERENCE_TIMEOUT')
      );

      await pipeline.processNextEntry();

      expect(mocks.processingJobRepo.fail).toHaveBeenCalledWith(
        'job-test-001',
        'INFERENCE_TIMEOUT'
      );
    });

    it('should not update entry status on timeout (stays pending for re-queue)', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('INFERENCE_TIMEOUT')
      );

      await pipeline.processNextEntry();

      // updateStatus should NOT be called with 'processed' on timeout
      expect(mocks.journalRepo.updateStatus).not.toHaveBeenCalledWith(
        'entry-test-001',
        'processed'
      );
    });

    it('should not create a reflection on timeout', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('INFERENCE_TIMEOUT')
      );

      await pipeline.processNextEntry();

      expect(mocks.reflectionRepo.create).not.toHaveBeenCalled();
    });
  });

  describe('expiration handler', () => {
    it('should release model on task expiration', async () => {
      await pipeline.onExpiration();

      expect(mocks.inferenceService.release).toHaveBeenCalled();
    });

    it('should re-schedule for another attempt on expiration', async () => {
      await pipeline.onExpiration();

      expect(mocks.backgroundService.scheduleNextEntry).toHaveBeenCalled();
    });

    it('should handle model release failure gracefully during expiration', async () => {
      mocks.inferenceService.release.mockRejectedValue(new Error('Context already released'));

      await expect(pipeline.onExpiration()).resolves.toBeUndefined();
    });

    it('should handle schedule failure gracefully during expiration', async () => {
      mocks.backgroundService.scheduleNextEntry.mockRejectedValue(new Error('Schedule failed'));

      await expect(pipeline.onExpiration()).resolves.toBeUndefined();
    });
  });

  describe('model crash during inference', () => {
    it('should recover from unexpected model crash', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('llama.rn: context corrupted')
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('failed');
      expect(result.reason).toContain('context corrupted');
      expect(mocks.inferenceService.release).toHaveBeenCalled();
    });

    it('should handle release failure after crash gracefully', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('Segfault in native code')
      );
      mocks.inferenceService.release.mockRejectedValue(
        new Error('Cannot release: context already destroyed')
      );

      const result = await pipeline.processNextEntry();

      // Should still return failed result without throwing
      expect(result.status).toBe('failed');
    });
  });

  describe('battery state changes during processing', () => {
    it('should fail precondition if device unplugged', async () => {
      mockGetBatteryStateAsync.mockResolvedValue(1); // UNPLUGGED

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('precondition_failed');
      expect(result.reason).toContain('not charging');
    });

    it('should fail precondition if battery too low', async () => {
      mockGetBatteryLevelAsync.mockResolvedValue(0.15); // 15% below 20% threshold

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('precondition_failed');
      expect(result.reason?.toLowerCase()).toContain('battery');
    });

    it('should fail precondition if battery state cannot be determined', async () => {
      mockGetBatteryStateAsync.mockRejectedValue(new Error('Battery API unavailable'));

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('precondition_failed');
      expect(result.reason).toContain('charging state');
    });
  });

  describe('consecutive processing resilience', () => {
    it('should be able to process after a previous failure', async () => {
      // First run: inference fails
      mocks.inferenceService.complete.mockRejectedValueOnce(
        new Error('First run failed')
      );

      const result1 = await pipeline.processNextEntry();
      expect(result1.status).toBe('failed');

      // Reset mocks for second run
      jest.clearAllMocks();
      mockGetBatteryStateAsync.mockResolvedValue(2);
      mockGetBatteryLevelAsync.mockResolvedValue(0.85);
      mockIsAfterThreshold.mockReturnValue(true);

      // Create fresh pipeline and deps
      const result2Setup = createMockDeps();
      const pipeline2 = new ProcessingPipeline(result2Setup.deps);

      const result2 = await pipeline2.processNextEntry();
      expect(result2.status).toBe('success');
    });
  });
});

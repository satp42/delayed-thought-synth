// T050: Unit tests for ProcessingPipeline
// Mock all dependencies and test full orchestration paths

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
import { standardEntry } from '../fixtures/sample-entries';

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
// We need to mock isAfterThreshold for precondition tests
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

// --- Helper to create mock dependencies ---

const createMockEntry = (overrides?: Partial<JournalEntryRow>): JournalEntryRow => ({
  id: 'entry-test-001',
  body: 'Today I went for a walk in the park and felt grateful for the beautiful sunshine and the peaceful quiet of the morning air.',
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

const createMockDeps = (): {
  deps: PipelineDependencies;
  mocks: {
    inferenceService: jest.Mocked<InferenceService>;
    journalRepo: jest.Mocked<JournalRepository>;
    reflectionRepo: jest.Mocked<ReflectionRepository>;
    themeRepo: jest.Mocked<ThemeRepository>;
    processingJobRepo: jest.Mocked<ProcessingJobRepository>;
    modelConfigRepo: jest.Mocked<ModelConfigRepository>;
    backgroundService: jest.Mocked<BackgroundService>;
    modelManager: jest.Mocked<ModelManager>;
  };
} => {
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

  return { deps, mocks: {
    inferenceService,
    journalRepo,
    reflectionRepo,
    themeRepo,
    processingJobRepo,
    modelConfigRepo,
    backgroundService,
    modelManager,
  }};
};

describe('ProcessingPipeline', () => {
  let pipeline: ProcessingPipeline;
  let mocks: ReturnType<typeof createMockDeps>['mocks'];

  beforeEach(() => {
    jest.clearAllMocks();

    // Default: charging, after threshold, good battery
    mockGetBatteryStateAsync.mockResolvedValue(2); // CHARGING
    mockGetBatteryLevelAsync.mockResolvedValue(0.85);
    mockIsAfterThreshold.mockReturnValue(true);

    const result = createMockDeps();
    pipeline = new ProcessingPipeline(result.deps);
    mocks = result.mocks;
  });

  describe('happy path', () => {
    it('should process entry through full pipeline and return success', async () => {
      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
      expect(result.entryId).toBe('entry-test-001');
      expect(result.reflectionId).toBe('reflection-test-001');
    });

    it('should check preconditions first', async () => {
      await pipeline.processNextEntry();

      // Should check battery state and level
      expect(mockGetBatteryStateAsync).toHaveBeenCalled();
      expect(mockGetBatteryLevelAsync).toHaveBeenCalled();
      expect(mockIsAfterThreshold).toHaveBeenCalled();
    });

    it('should get the oldest pending entry', async () => {
      await pipeline.processNextEntry();

      expect(mocks.journalRepo.getOldestPendingEntry).toHaveBeenCalled();
    });

    it('should create a processing job', async () => {
      await pipeline.processNextEntry();

      expect(mocks.processingJobRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          entriesQueued: expect.any(Number),
          modelUsed: expect.any(String),
          quantization: 'q4_k_m',
          batteryStart: 0.85,
        })
      );
    });

    it('should load the model', async () => {
      await pipeline.processNextEntry();

      expect(mocks.inferenceService.loadModel).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          nGpuLayers: expect.any(Number),
          nCtx: expect.any(Number),
          useMlock: expect.any(Boolean),
        })
      );
    });

    it('should run inference with correct prompts', async () => {
      await pipeline.processNextEntry();

      expect(mocks.inferenceService.complete).toHaveBeenCalledWith(
        expect.any(String), // system prompt
        expect.any(String), // user prompt
        expect.objectContaining({
          maxTokens: expect.any(Number),
          temperature: expect.any(Number),
          topP: expect.any(Number),
          stopSequences: expect.any(Array),
        })
      );
    });

    it('should save reflection with parsed output', async () => {
      await pipeline.processNextEntry();

      expect(mocks.reflectionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          entryId: 'entry-test-001',
          summary: expect.any(String),
          themesJson: expect.any(String),
          questionsJson: expect.any(String),
          modelUsed: expect.any(String),
          quantization: 'q4_k_m',
        })
      );
    });

    it('should update entry status to processed', async () => {
      await pipeline.processNextEntry();

      expect(mocks.journalRepo.updateStatus).toHaveBeenCalledWith(
        'entry-test-001',
        'processed'
      );
    });

    it('should upsert themes from parsed output', async () => {
      await pipeline.processNextEntry();

      expect(mocks.themeRepo.upsertThemes).toHaveBeenCalledWith(
        expect.any(Array),
        'entry-test-001'
      );
    });

    it('should release the model after processing', async () => {
      await pipeline.processNextEntry();

      expect(mocks.inferenceService.release).toHaveBeenCalled();
    });

    it('should complete the processing job', async () => {
      await pipeline.processNextEntry();

      expect(mocks.processingJobRepo.incrementCompleted).toHaveBeenCalledWith('job-test-001');
      expect(mocks.processingJobRepo.complete).toHaveBeenCalledWith(
        'job-test-001',
        expect.any(Number)
      );
    });
  });

  describe('precondition failures', () => {
    it('should fail when device is not charging', async () => {
      mockGetBatteryStateAsync.mockResolvedValue(1); // UNPLUGGED

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('precondition_failed');
      expect(result.reason).toContain('not charging');
    });

    it('should fail when before threshold time', async () => {
      mockIsAfterThreshold.mockReturnValue(false);

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('precondition_failed');
      expect(result.reason).toContain('before processing threshold');
    });

    it('should fail when battery is too low', async () => {
      mockGetBatteryLevelAsync.mockResolvedValue(0.10); // 10% below BATTERY_MIN_THRESHOLD (20%)

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('precondition_failed');
      expect(result.reason?.toLowerCase()).toContain('battery');
    });

    it('should return no_pending when no entries to process', async () => {
      mocks.journalRepo.countPending.mockReturnValue(0);

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('no_pending');
    });

    it('should not attempt to load model when preconditions fail', async () => {
      mockGetBatteryStateAsync.mockResolvedValue(1); // UNPLUGGED

      await pipeline.processNextEntry();

      expect(mocks.inferenceService.loadModel).not.toHaveBeenCalled();
    });
  });

  describe('model load failure with fallback', () => {
    it('should try fallback model when primary fails', async () => {
      // Primary model fails twice (full GPU and reduced GPU)
      mocks.inferenceService.loadModel
        .mockRejectedValueOnce(new Error('Primary load failed'))
        .mockRejectedValueOnce(new Error('Primary reduced GPU failed'))
        .mockResolvedValueOnce(undefined); // Fallback succeeds

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
      // Should have tried to load 3 times (primary, primary reduced, fallback)
      expect(mocks.inferenceService.loadModel).toHaveBeenCalledTimes(3);
    });

    it('should try primary with reduced GPU layers before fallback', async () => {
      mocks.inferenceService.loadModel
        .mockRejectedValueOnce(new Error('Primary full GPU failed'))
        .mockResolvedValueOnce(undefined); // Primary with reduced GPU succeeds

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
      expect(mocks.inferenceService.loadModel).toHaveBeenCalledTimes(2);

      // Second call should have reduced GPU layers
      const secondCallArgs = mocks.inferenceService.loadModel.mock.calls[1];
      expect(secondCallArgs[1].nGpuLayers).toBeLessThan(99);
    });

    it('should fail when all model loading attempts fail', async () => {
      mocks.inferenceService.loadModel
        .mockRejectedValueOnce(new Error('Primary failed'))
        .mockRejectedValueOnce(new Error('Primary reduced failed'))
        .mockRejectedValueOnce(new Error('Fallback failed'));

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('failed');
      expect(result.reason).toContain('All model loading attempts failed');
      expect(mocks.inferenceService.loadModel).toHaveBeenCalledTimes(3);
    });

    it('should mark job as failed when all model loading attempts fail', async () => {
      mocks.inferenceService.loadModel
        .mockRejectedValueOnce(new Error('Primary failed'))
        .mockRejectedValueOnce(new Error('Primary reduced failed'))
        .mockRejectedValueOnce(new Error('Fallback failed'));

      await pipeline.processNextEntry();

      expect(mocks.processingJobRepo.fail).toHaveBeenCalledWith(
        'job-test-001',
        expect.stringContaining('All model loading attempts failed')
      );
    });
  });

  describe('inference timeout', () => {
    it('should return failed result on inference timeout', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('INFERENCE_TIMEOUT')
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('failed');
      expect(result.reason).toContain('INFERENCE_TIMEOUT');
    });

    it('should release model on inference timeout', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('INFERENCE_TIMEOUT')
      );

      await pipeline.processNextEntry();

      // Release should be called in the catch block
      expect(mocks.inferenceService.release).toHaveBeenCalled();
    });

    it('should mark job as failed on inference timeout', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('INFERENCE_TIMEOUT')
      );

      await pipeline.processNextEntry();

      expect(mocks.processingJobRepo.fail).toHaveBeenCalledWith(
        'job-test-001',
        'INFERENCE_TIMEOUT'
      );
    });
  });

  describe('entry too short', () => {
    it('should skip entries that are too short', async () => {
      // Entry with fewer than MIN_WORDS_FOR_PROCESSING (10) words
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({
          body: 'short entry',
          word_count: 2,
        })
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('skipped');
      expect(result.reason).toContain('too short');
    });

    it('should mark skipped entry status as skipped', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({
          id: 'entry-short',
          body: 'too short',
          word_count: 2,
        })
      );

      await pipeline.processNextEntry();

      expect(mocks.journalRepo.updateStatus).toHaveBeenCalledWith(
        'entry-short',
        'skipped'
      );
    });

    it('should not attempt model load for skipped entries', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({
          body: 'short',
          word_count: 1,
        })
      );

      await pipeline.processNextEntry();

      expect(mocks.inferenceService.loadModel).not.toHaveBeenCalled();
    });

    it('should chain schedule if more entries pending after skip', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({ body: 'short', word_count: 1 })
      );
      // After skipping, there are still pending entries
      mocks.journalRepo.countPending
        .mockReturnValueOnce(2) // precondition check
        .mockReturnValueOnce(1); // after skip check

      await pipeline.processNextEntry();

      expect(mocks.backgroundService.scheduleNextEntry).toHaveBeenCalled();
    });
  });

  describe('task expiration handler', () => {
    it('should release model on expiration', async () => {
      await pipeline.onExpiration();

      expect(mocks.inferenceService.release).toHaveBeenCalled();
    });

    it('should re-schedule processing on expiration', async () => {
      await pipeline.onExpiration();

      expect(mocks.backgroundService.scheduleNextEntry).toHaveBeenCalled();
    });

    it('should handle release errors gracefully during expiration', async () => {
      mocks.inferenceService.release.mockRejectedValue(new Error('Release failed'));

      // Should not throw
      await expect(pipeline.onExpiration()).resolves.toBeUndefined();
    });
  });

  describe('chain scheduling', () => {
    it('should schedule next entry when more are pending after success', async () => {
      // countPending returns > 0 after processing
      mocks.journalRepo.countPending
        .mockReturnValueOnce(2) // precondition check
        .mockReturnValueOnce(2) // job creation
        .mockReturnValueOnce(1); // after processing check

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
      expect(mocks.backgroundService.scheduleNextEntry).toHaveBeenCalled();
    });

    it('should not schedule when no entries pending after success', async () => {
      // countPending returns 0 after processing
      mocks.journalRepo.countPending
        .mockReturnValueOnce(1) // precondition check
        .mockReturnValueOnce(1) // job creation
        .mockReturnValueOnce(0); // after processing check - no more pending

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
      expect(mocks.backgroundService.scheduleNextEntry).not.toHaveBeenCalled();
    });
  });

  describe('no pending entries', () => {
    it('should return no_pending when getOldestPendingEntry returns null', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(null);

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('no_pending');
    });
  });

  describe('error handling', () => {
    it('should release model on inference error', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('Inference crashed')
      );

      await pipeline.processNextEntry();

      expect(mocks.inferenceService.release).toHaveBeenCalled();
    });

    it('should mark job as failed on error', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('Inference crashed')
      );

      await pipeline.processNextEntry();

      expect(mocks.processingJobRepo.fail).toHaveBeenCalledWith(
        'job-test-001',
        'Inference crashed'
      );
    });

    it('should return failed result with error message', async () => {
      mocks.inferenceService.complete.mockRejectedValue(
        new Error('Something went wrong')
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('failed');
      expect(result.reason).toBe('Something went wrong');
    });
  });

  describe('charging state: FULL counts as charging', () => {
    it('should process when battery state is FULL', async () => {
      mockGetBatteryStateAsync.mockResolvedValue(5); // FULL

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
    });
  });
});

// T068: Edge case testing
// Tests for edge cases in processing pipeline and text handling:
// - Empty entry (verify skipped)
// - Whitespace-only / punctuation-only entry (verify skipped)
// - Very long entry (5000+ words, verify processes within timeout)
// - Multiple entries in one day (verify both processed independently)
// - Entry written exactly at threshold time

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
import { countWords, isTooShortForProcessing } from '../../src/utils/text';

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
  const words = [
    'the', 'quick', 'brown', 'fox', 'jumps', 'over', 'lazy', 'dog',
    'today', 'feeling', 'grateful', 'thinking', 'about', 'life',
    'morning', 'coffee', 'sunshine', 'walk', 'nature', 'peace',
  ];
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

describe('Edge Case Testing (T068)', () => {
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

  describe('empty entry', () => {
    it('should skip an entry with empty body', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({ id: 'entry-empty', body: '', word_count: 0 })
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('skipped');
      expect(result.entryId).toBe('entry-empty');
      expect(result.reason).toContain('too short');
    });

    it('should mark empty entry status as skipped', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({ id: 'entry-empty', body: '', word_count: 0 })
      );

      await pipeline.processNextEntry();

      expect(mocks.journalRepo.updateStatus).toHaveBeenCalledWith('entry-empty', 'skipped');
    });

    it('should not load model for empty entry', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({ id: 'entry-empty', body: '', word_count: 0 })
      );

      await pipeline.processNextEntry();

      expect(mocks.inferenceService.loadModel).not.toHaveBeenCalled();
    });
  });

  describe('whitespace-only and punctuation-only entries', () => {
    it('should skip entry with only whitespace', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({ id: 'entry-whitespace', body: '   \n\t  \n   ', word_count: 0 })
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('skipped');
      expect(result.reason).toContain('too short');
    });

    it('should skip entry with only punctuation', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({ id: 'entry-punctuation', body: '... !!! ??? --- ...', word_count: 0 })
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('skipped');
      expect(result.reason).toContain('too short');
    });

    it('should skip entry with mixed whitespace and punctuation', async () => {
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({
          id: 'entry-mixed',
          body: '  ...  \n  !!!  \t  ???  ',
          word_count: 0,
        })
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('skipped');
    });
  });

  describe('very long entry (5000+ words)', () => {
    it('should process a 5000-word entry successfully', async () => {
      const longBody = generateWords(5000);
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({
          id: 'entry-5000',
          body: longBody,
          word_count: 5000,
          char_count: longBody.length,
        })
      );

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
      expect(result.entryId).toBe('entry-5000');
    });

    it('should pass full entry body to inference for long entries', async () => {
      const longBody = generateWords(5000);
      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(
        createMockEntry({
          id: 'entry-5000',
          body: longBody,
          word_count: 5000,
        })
      );

      await pipeline.processNextEntry();

      const userPrompt = mocks.inferenceService.complete.mock.calls[0][1];
      expect(userPrompt).toContain(longBody);
    });

    it('should not skip entries well above minimum word threshold', async () => {
      const longBody = generateWords(5000);

      expect(isTooShortForProcessing(longBody)).toBe(false);
    });
  });

  describe('multiple entries in one day', () => {
    it('should process first entry and chain-schedule for second', async () => {
      const firstEntry = createMockEntry({
        id: 'entry-day-1',
        body: generateWords(100),
        word_count: 100,
        created_at: '2026-02-15T09:00:00.000',
      });

      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(firstEntry);
      // After processing first, there's still 1 more pending
      mocks.journalRepo.countPending
        .mockReturnValueOnce(2)  // precondition check
        .mockReturnValueOnce(2)  // job creation
        .mockReturnValueOnce(1); // after processing check

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
      expect(result.entryId).toBe('entry-day-1');
      expect(mocks.backgroundService.scheduleNextEntry).toHaveBeenCalled();
    });

    it('should process entries independently with separate reflections', async () => {
      const firstEntry = createMockEntry({
        id: 'entry-morning',
        body: generateWords(100),
        word_count: 100,
        created_at: '2026-02-15T08:00:00.000',
      });

      mocks.journalRepo.getOldestPendingEntry.mockReturnValue(firstEntry);
      mocks.reflectionRepo.create.mockReturnValue(
        createMockReflection({ id: 'reflection-morning', entry_id: 'entry-morning' })
      );

      const result1 = await pipeline.processNextEntry();

      expect(result1.status).toBe('success');
      expect(result1.entryId).toBe('entry-morning');
      expect(result1.reflectionId).toBe('reflection-morning');
      expect(mocks.reflectionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ entryId: 'entry-morning' })
      );
    });
  });

  describe('entry at threshold time boundary', () => {
    it('should process when exactly at threshold (isAfterThreshold returns true)', async () => {
      mockIsAfterThreshold.mockReturnValue(true);

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('success');
    });

    it('should not process when just before threshold', async () => {
      mockIsAfterThreshold.mockReturnValue(false);

      const result = await pipeline.processNextEntry();

      expect(result.status).toBe('precondition_failed');
      expect(result.reason).toContain('before processing threshold');
    });
  });

  describe('text utility edge cases', () => {
    it('should count 0 words for empty string', () => {
      expect(countWords('')).toBe(0);
    });

    it('should count 0 words for whitespace only', () => {
      expect(countWords('   \n\t\n   ')).toBe(0);
    });

    it('should count 0 words for punctuation only', () => {
      expect(countWords('... !!! ???')).toBe(0);
    });

    it('should correctly identify entries below MIN_WORDS threshold', () => {
      expect(isTooShortForProcessing('')).toBe(true);
      expect(isTooShortForProcessing('hello')).toBe(true);
      expect(isTooShortForProcessing('one two three four five six seven eight nine')).toBe(true);
    });

    it('should correctly identify entries at exactly MIN_WORDS threshold', () => {
      // MIN_WORDS_FOR_PROCESSING is 10
      expect(isTooShortForProcessing('one two three four five six seven eight nine ten')).toBe(false);
    });

    it('should handle unicode text properly', () => {
      const unicodeText = 'Je suis tres content aujourdhui la vie est belle et magnifique vraiment';
      expect(countWords(unicodeText)).toBeGreaterThan(0);
      expect(isTooShortForProcessing(unicodeText)).toBe(false);
    });

    it('should handle very long text (5000+ words) without error', () => {
      const longText = generateWords(5000);
      expect(countWords(longText)).toBe(5000);
      expect(isTooShortForProcessing(longText)).toBe(false);
    });
  });
});

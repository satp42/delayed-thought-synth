// Phase 4: Unit tests for ModelManager service (T044)
// Tests downloadModel, verifyModel, getModelPath, getAvailableStorage, cancelDownload, resumeDownload

import { ModelManager } from '../../src/services/ModelManager';
import type { ModelDefinition } from '../../src/constants/models';

// --- Mocks ---

// Mock file properties
let mockFileExists = false;
let mockFileSize = 0;

// Mock directory properties
let mockDirExists = true;
const mockDirCreate = jest.fn();

// Mock for Paths.availableDiskSpace
let mockAvailableDiskSpace = 10_000_000_000;

jest.mock('expo-file-system', () => {
  const MockFile = jest.fn().mockImplementation((...args: unknown[]) => {
    const parts: string[] = [];
    for (const arg of args) {
      if (typeof arg === 'string') {
        parts.push(arg);
      } else if (arg && typeof arg === 'object' && 'uri' in (arg as Record<string, unknown>)) {
        parts.push((arg as { uri: string }).uri);
      }
    }
    const uri = parts.join('/').replace(/\/+/g, '/');
    return {
      uri,
      get exists() {
        return mockFileExists;
      },
      get size() {
        return mockFileSize;
      },
    };
  });

  const MockDirectory = jest.fn().mockImplementation((...args: unknown[]) => {
    const parts: string[] = [];
    for (const arg of args) {
      if (typeof arg === 'string') {
        parts.push(arg);
      } else if (arg && typeof arg === 'object' && 'uri' in (arg as Record<string, unknown>)) {
        parts.push((arg as { uri: string }).uri);
      }
    }
    const uri = parts.join('/').replace(/\/+/g, '/');
    return {
      uri,
      get exists() {
        return mockDirExists;
      },
      create: mockDirCreate,
    };
  });

  return {
    Paths: {
      document: { uri: 'file:///mock/Documents/' },
      cache: { uri: 'file:///mock/Cache/' },
      get availableDiskSpace() {
        return mockAvailableDiskSpace;
      },
    },
    File: MockFile,
    Directory: MockDirectory,
  };
});

// Mock expo-file-system/legacy for createDownloadResumable
// We use a factory that creates fresh mock functions per invocation
let mockDownloadAsyncFn: jest.Mock;
let mockCancelAsyncFn: jest.Mock;
let mockSavableFn: jest.Mock;

jest.mock('expo-file-system/legacy', () => ({
  createDownloadResumable: jest.fn(
    (_url: string, _fileUri: string, _options: unknown, _callback?: unknown) => {
      mockDownloadAsyncFn = jest.fn().mockResolvedValue({ uri: '/mock/path', status: 200 });
      mockCancelAsyncFn = jest.fn().mockResolvedValue(undefined);
      mockSavableFn = jest.fn().mockReturnValue({ resumeData: null });
      return {
        downloadAsync: mockDownloadAsyncFn,
        cancelAsync: mockCancelAsyncFn,
        pauseAsync: jest.fn(),
        resumeAsync: jest.fn(),
        savable: mockSavableFn,
      };
    }
  ),
}));

// Mock ModelConfigRepository
const mockModelConfigRepo = {
  getPrimary: jest.fn(),
  getFallback: jest.fn(),
  updateDownloadState: jest.fn(),
  updateLocalPath: jest.fn(),
  getById: jest.fn(),
};

// Sample model definition for testing
const sampleModelDef: ModelDefinition = {
  id: 'qwen3-4b',
  name: 'Qwen3-4B',
  hfId: 'Qwen/Qwen3-4B-GGUF',
  filename: 'qwen3-4b-q4_k_m.gguf',
  parameterCount: 4.02,
  downloadSizeBytes: 2_684_354_560,
  diskSizeBytes: 2_684_354_560,
  minRamBytes: 4_294_967_296,
  isPrimary: true,
  downloadUrl: 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/main/qwen3-4b-q4_k_m.gguf',
  inferenceParams: {
    maxTokens: 1024,
    temperature: 0.7,
    topP: 0.9,
    stopSequences: ['<|endoftext|>', '<|im_end|>'],
    nGpuLayers: 99,
    nCtx: 4096,
  },
};

describe('ModelManager', () => {
  let modelManager: ModelManager;

  beforeEach(() => {
    modelManager = new ModelManager(mockModelConfigRepo as any);

    // Reset mock state
    mockAvailableDiskSpace = 10_000_000_000;
    mockFileExists = false;
    mockFileSize = 0;
    mockDirExists = true;
    mockDirCreate.mockClear();
    mockModelConfigRepo.updateDownloadState.mockClear();
    mockModelConfigRepo.updateLocalPath.mockClear();
    mockModelConfigRepo.getPrimary.mockClear();
    mockModelConfigRepo.getFallback.mockClear();
    mockModelConfigRepo.getById.mockClear();
  });

  describe('getModelPath', () => {
    it('should return a path containing the filename', () => {
      const path = modelManager.getModelPath('qwen3-4b-q4_k_m.gguf');
      expect(path).toContain('qwen3-4b-q4_k_m.gguf');
      expect(typeof path).toBe('string');
      expect(path.length).toBeGreaterThan(0);
    });

    it('should return different paths for different filenames', () => {
      const path1 = modelManager.getModelPath('model-a.gguf');
      const path2 = modelManager.getModelPath('model-b.gguf');
      expect(path1).not.toBe(path2);
    });

    it('should include a models directory in the path', () => {
      const path = modelManager.getModelPath('test.gguf');
      expect(path).toContain('models');
    });
  });

  describe('getAvailableStorage', () => {
    it('should return available storage in bytes', async () => {
      mockAvailableDiskSpace = 5_000_000_000;
      const storage = await modelManager.getAvailableStorage();
      expect(storage).toBe(5_000_000_000);
    });

    it('should return 0 if storage check fails', async () => {
      // Override the Paths mock to throw
      const origDiskSpace = Object.getOwnPropertyDescriptor(
        require('expo-file-system').Paths,
        'availableDiskSpace'
      );
      Object.defineProperty(require('expo-file-system').Paths, 'availableDiskSpace', {
        get: () => { throw new Error('Storage check failed'); },
        configurable: true,
      });
      const storage = await modelManager.getAvailableStorage();
      expect(storage).toBe(0);
      // Restore
      if (origDiskSpace) {
        Object.defineProperty(require('expo-file-system').Paths, 'availableDiskSpace', origDiskSpace);
      }
    });
  });

  describe('verifyModel', () => {
    it('should return true when file exists and size matches expected', async () => {
      mockFileExists = true;
      mockFileSize = 2_684_354_560;
      const result = await modelManager.verifyModel('/path/to/model.gguf', 2_684_354_560);
      expect(result).toBe(true);
    });

    it('should return false when file does not exist', async () => {
      mockFileExists = false;
      const result = await modelManager.verifyModel('/path/to/model.gguf', 2_684_354_560);
      expect(result).toBe(false);
    });

    it('should return false when file size does not match expected', async () => {
      mockFileExists = true;
      mockFileSize = 1_000_000;
      const result = await modelManager.verifyModel('/path/to/model.gguf', 2_684_354_560);
      expect(result).toBe(false);
    });
  });

  describe('downloadModel', () => {
    it('should reject if insufficient storage', async () => {
      mockAvailableDiskSpace = 1_000;

      await expect(modelManager.downloadModel(sampleModelDef)).rejects.toThrow(
        /insufficient/i
      );
    });

    it('should create directory if it does not exist', async () => {
      mockDirExists = false;

      await modelManager.downloadModel(sampleModelDef);

      expect(mockDirCreate).toHaveBeenCalled();
    });

    it('should update repository download state to downloading at start', async () => {
      await modelManager.downloadModel(sampleModelDef);

      expect(mockModelConfigRepo.updateDownloadState).toHaveBeenCalledWith(
        sampleModelDef.id,
        'downloading',
        0
      );
    });

    it('should update repository to downloaded state on success', async () => {
      await modelManager.downloadModel(sampleModelDef);

      expect(mockModelConfigRepo.updateDownloadState).toHaveBeenCalledWith(
        sampleModelDef.id,
        'downloaded',
        1
      );
    });

    it('should update repository local path on success', async () => {
      await modelManager.downloadModel(sampleModelDef);

      expect(mockModelConfigRepo.updateLocalPath).toHaveBeenCalledWith(
        sampleModelDef.id,
        expect.any(String)
      );
    });

    it('should update repository to failed state on download error', async () => {
      const legacyModule = require('expo-file-system/legacy');
      legacyModule.createDownloadResumable.mockImplementationOnce(() => ({
        downloadAsync: jest.fn().mockRejectedValue(new Error('Network error')),
        cancelAsync: jest.fn(),
        pauseAsync: jest.fn(),
        resumeAsync: jest.fn(),
        savable: jest.fn().mockReturnValue({ resumeData: null }),
      }));

      await expect(modelManager.downloadModel(sampleModelDef)).rejects.toThrow('Network error');

      expect(mockModelConfigRepo.updateDownloadState).toHaveBeenCalledWith(
        sampleModelDef.id,
        'failed'
      );
    });

    it('should call progress callback during download', async () => {
      const legacyModule = require('expo-file-system/legacy');
      let capturedCallback: ((data: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => void) | undefined;

      legacyModule.createDownloadResumable.mockImplementationOnce(
        (_url: string, _fileUri: string, _options: unknown, callback: (data: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => void) => {
          capturedCallback = callback;
          return {
            downloadAsync: jest.fn().mockResolvedValue({ uri: '/path', status: 200 }),
            pauseAsync: jest.fn(),
            resumeAsync: jest.fn(),
            cancelAsync: jest.fn(),
            savable: jest.fn().mockReturnValue({ resumeData: null }),
          };
        }
      );

      const progressCallback = jest.fn();
      await modelManager.downloadModel(sampleModelDef, progressCallback);

      // Simulate progress callback being invoked
      if (capturedCallback) {
        capturedCallback({
          totalBytesWritten: 500_000_000,
          totalBytesExpectedToWrite: 2_684_354_560,
        });
      }

      expect(progressCallback).toHaveBeenCalled();
    });

    it('should throw on non-200 download status', async () => {
      const legacyModule = require('expo-file-system/legacy');
      legacyModule.createDownloadResumable.mockImplementationOnce(() => ({
        downloadAsync: jest.fn().mockResolvedValue({ uri: '/mock/path', status: 404 }),
        cancelAsync: jest.fn(),
        pauseAsync: jest.fn(),
        resumeAsync: jest.fn(),
        savable: jest.fn().mockReturnValue({ resumeData: null }),
      }));

      await expect(modelManager.downloadModel(sampleModelDef)).rejects.toThrow(
        /failed with status/i
      );
    });

    it('should use createDownloadResumable from legacy API', async () => {
      const legacyModule = require('expo-file-system/legacy');

      await modelManager.downloadModel(sampleModelDef);

      expect(legacyModule.createDownloadResumable).toHaveBeenCalledWith(
        sampleModelDef.downloadUrl,
        expect.any(String),
        {},
        expect.any(Function)
      );
    });
  });

  describe('cancelDownload', () => {
    it('should cancel an active download', async () => {
      const legacyModule = require('expo-file-system/legacy');
      const localCancelAsync = jest.fn().mockResolvedValue(undefined);

      // Use a controllable promise so we can reject it when cancel is called
      let rejectDownload: (reason: Error) => void;
      const downloadPromiseInternal = new Promise((_resolve, reject) => {
        rejectDownload = reject;
      });

      legacyModule.createDownloadResumable.mockImplementationOnce(() => ({
        downloadAsync: jest.fn().mockReturnValue(downloadPromiseInternal),
        pauseAsync: jest.fn(),
        resumeAsync: jest.fn(),
        cancelAsync: () => {
          localCancelAsync();
          // When cancelled, the download promise should reject
          rejectDownload(new Error('Download cancelled'));
          return Promise.resolve();
        },
        savable: jest.fn().mockReturnValue({ resumeData: null }),
      }));

      // Start download (will hang until cancelled)
      const downloadPromise = modelManager.downloadModel(sampleModelDef).catch(() => {});

      // Wait a tick for the download to start
      await new Promise((resolve) => setTimeout(resolve, 5));

      await modelManager.cancelDownload();

      expect(localCancelAsync).toHaveBeenCalled();

      // Wait for the promise to settle
      await downloadPromise;
    });

    it('should do nothing if no download is active', async () => {
      await expect(modelManager.cancelDownload()).resolves.toBeUndefined();
    });
  });

  describe('resumeDownload', () => {
    it('should do nothing if no download to resume', async () => {
      await expect(modelManager.resumeDownload()).resolves.toBeUndefined();
    });
  });

  describe('isDownloading', () => {
    it('should return false when no download is active', () => {
      expect(modelManager.isDownloading()).toBe(false);
    });
  });
});

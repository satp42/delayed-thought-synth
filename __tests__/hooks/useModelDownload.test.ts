// Phase 4: Unit tests for useModelDownload hook (T045)
// Tests React state wrapping of ModelManager

import { renderHook, act } from '@testing-library/react-native';
import { useModelDownload } from '../../src/hooks/useModelDownload';

// Mock ModelManager
const mockDownloadModel = jest.fn();
const mockCancelDownload = jest.fn();
const mockResumeDownload = jest.fn();
const mockGetAvailableStorage = jest.fn();
const mockVerifyModel = jest.fn();
const mockGetModelPath = jest.fn();

jest.mock('../../src/services/ModelManager', () => ({
  modelManager: {
    downloadModel: (...args: unknown[]) => mockDownloadModel(...args),
    cancelDownload: (...args: unknown[]) => mockCancelDownload(...args),
    resumeDownload: (...args: unknown[]) => mockResumeDownload(...args),
    getAvailableStorage: (...args: unknown[]) => mockGetAvailableStorage(...args),
    verifyModel: (...args: unknown[]) => mockVerifyModel(...args),
    getModelPath: (...args: unknown[]) => mockGetModelPath(...args),
  },
}));

// Mock appStore
const mockSetModelDownloaded = jest.fn();
jest.mock('../../src/stores/appStore', () => ({
  useAppStore: Object.assign(
    jest.fn((selector: (state: { isModelDownloaded: boolean; setModelDownloaded: (v: boolean) => void }) => unknown) =>
      selector({
        isModelDownloaded: false,
        setModelDownloaded: mockSetModelDownloaded,
      })
    ),
    {
      getState: jest.fn().mockReturnValue({
        isModelDownloaded: false,
        setModelDownloaded: mockSetModelDownloaded,
      }),
    }
  ),
}));

// Mock models constants
jest.mock('../../src/constants/models', () => ({
  getPrimaryModel: () => ({
    id: 'qwen3-4b',
    name: 'Qwen3-4B',
    filename: 'qwen3-4b-q4_k_m.gguf',
    downloadSizeBytes: 2_684_354_560,
    downloadUrl: 'https://example.com/model.gguf',
  }),
}));

describe('useModelDownload', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetAvailableStorage.mockResolvedValue(10_000_000_000);
    mockDownloadModel.mockResolvedValue(undefined);
    mockCancelDownload.mockResolvedValue(undefined);
    mockResumeDownload.mockResolvedValue(undefined);
    mockVerifyModel.mockResolvedValue(true);
    mockGetModelPath.mockReturnValue('/mock/path/model.gguf');
  });

  it('should initialize with not_started state', () => {
    const { result } = renderHook(() => useModelDownload());

    expect(result.current.downloadState).toBe('not_started');
    expect(result.current.progress).toBe(0);
    expect(result.current.error).toBeNull();
  });

  it('should expose model name and download size', () => {
    const { result } = renderHook(() => useModelDownload());

    expect(result.current.modelName).toBe('Qwen3-4B');
    expect(result.current.downloadSizeMB).toBeGreaterThan(0);
  });

  it('should transition to downloading state on startDownload', async () => {
    // Make downloadModel hang so we can observe the downloading state
    mockDownloadModel.mockImplementation(
      () => new Promise(() => {}) // never resolves
    );

    const { result } = renderHook(() => useModelDownload());

    await act(async () => {
      result.current.startDownload();
      // Give it a tick
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    expect(result.current.downloadState).toBe('downloading');
  });

  it('should transition to completed state on successful download', async () => {
    mockDownloadModel.mockResolvedValue(undefined);

    const { result } = renderHook(() => useModelDownload());

    await act(async () => {
      await result.current.startDownload();
    });

    expect(result.current.downloadState).toBe('completed');
    expect(result.current.progress).toBe(1);
  });

  it('should call appStore.setModelDownloaded(true) on completion', async () => {
    mockDownloadModel.mockResolvedValue(undefined);

    const { result } = renderHook(() => useModelDownload());

    await act(async () => {
      await result.current.startDownload();
    });

    expect(mockSetModelDownloaded).toHaveBeenCalledWith(true);
  });

  it('should transition to failed state on download error', async () => {
    mockDownloadModel.mockRejectedValue(new Error('Network failure'));

    const { result } = renderHook(() => useModelDownload());

    await act(async () => {
      await result.current.startDownload();
    });

    expect(result.current.downloadState).toBe('failed');
    expect(result.current.error).toBe('Network failure');
  });

  it('should allow retry after failure', async () => {
    mockDownloadModel
      .mockRejectedValueOnce(new Error('Network failure'))
      .mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useModelDownload());

    // First attempt fails
    await act(async () => {
      await result.current.startDownload();
    });

    expect(result.current.downloadState).toBe('failed');

    // Retry succeeds
    await act(async () => {
      await result.current.retryDownload();
    });

    expect(result.current.downloadState).toBe('completed');
  });

  it('should call cancelDownload on ModelManager', async () => {
    mockDownloadModel.mockImplementation(
      () => new Promise(() => {}) // never resolves
    );

    const { result } = renderHook(() => useModelDownload());

    await act(async () => {
      result.current.startDownload();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    await act(async () => {
      await result.current.cancelDownload();
    });

    expect(mockCancelDownload).toHaveBeenCalled();
  });

  it('should calculate downloadSizeMB from model definition', () => {
    const { result } = renderHook(() => useModelDownload());

    // 2_684_354_560 bytes = ~2560 MB
    expect(result.current.downloadSizeMB).toBeCloseTo(2560, -1);
  });
});

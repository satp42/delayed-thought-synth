// T045: useModelDownload hook
// Wraps ModelManager with React state for the model download screen.
// Tracks progress, download state, errors, and exposes start/retry/cancel actions.

import { useState, useCallback, useRef } from 'react';
import { modelManager } from '../services/ModelManager';
import { useAppStore } from '../stores/appStore';
import { getPrimaryModel } from '../constants/models';
import type { ModelDownloadProgress, DownloadStatus } from '../types/service.types';

export interface UseModelDownloadResult {
  /** Download progress from 0 to 1 */
  progress: number;
  /** Current download state */
  downloadState: DownloadStatus;
  /** Error message if download failed, null otherwise */
  error: string | null;
  /** Total download size in megabytes */
  downloadSizeMB: number;
  /** Human-readable model name */
  modelName: string;
  /** Downloaded bytes so far */
  downloadedBytes: number;
  /** Total bytes to download */
  totalBytes: number;
  /** Start the model download */
  startDownload: () => Promise<void>;
  /** Retry after a failed download */
  retryDownload: () => Promise<void>;
  /** Cancel an active download */
  cancelDownload: () => Promise<void>;
}

/**
 * React hook that wraps ModelManager for use in the download screen.
 *
 * Manages:
 * - Download progress (0-1) with real-time updates
 * - Download state transitions (not_started -> downloading -> completed/failed)
 * - Error messages for display
 * - Model name and size for UI display
 *
 * On completion:
 * - Updates appStore.setModelDownloaded(true)
 * - Updates ModelConfigRepository via ModelManager
 */
export const useModelDownload = (): UseModelDownloadResult => {
  const model = getPrimaryModel();
  const setModelDownloaded = useAppStore((state) => state.setModelDownloaded);

  const [progress, setProgress] = useState(0);
  const [downloadState, setDownloadState] = useState<DownloadStatus>('not_started');
  const [error, setError] = useState<string | null>(null);
  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState(model.downloadSizeBytes);

  // Track if download is in-flight to prevent double-starts
  const isDownloadingRef = useRef(false);

  const handleProgress = useCallback((progressData: ModelDownloadProgress) => {
    setProgress(progressData.progress);
    setDownloadedBytes(progressData.downloadedBytes);
    setTotalBytes(progressData.totalBytes > 0 ? progressData.totalBytes : model.downloadSizeBytes);
  }, [model.downloadSizeBytes]);

  const startDownload = useCallback(async () => {
    if (isDownloadingRef.current) {
      return;
    }

    isDownloadingRef.current = true;
    setDownloadState('downloading');
    setError(null);
    setProgress(0);
    setDownloadedBytes(0);

    try {
      await modelManager.downloadModel(model, handleProgress);

      setProgress(1);
      setDownloadState('completed');
      setModelDownloaded(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Download failed';
      setError(message);
      setDownloadState('failed');
    } finally {
      isDownloadingRef.current = false;
    }
  }, [model, handleProgress, setModelDownloaded]);

  const retryDownload = useCallback(async () => {
    setError(null);
    setDownloadState('not_started');
    setProgress(0);
    setDownloadedBytes(0);
    await startDownload();
  }, [startDownload]);

  const cancelDownload = useCallback(async () => {
    await modelManager.cancelDownload();
    isDownloadingRef.current = false;
    setDownloadState('not_started');
    setProgress(0);
    setDownloadedBytes(0);
  }, []);

  return {
    progress,
    downloadState,
    error,
    downloadSizeMB: Math.round(model.downloadSizeBytes / (1024 * 1024)),
    modelName: model.name,
    downloadedBytes,
    totalBytes,
    startDownload,
    retryDownload,
    cancelDownload,
  };
};

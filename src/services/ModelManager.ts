// T044: ModelManager service
// Manages model file downloads, verification, and storage.
// Uses expo-file-system for resumable downloads with progress tracking.
// This is a plain TypeScript class (NOT a React component).
// Background tasks and hooks both use this directly.

import { Paths, File, Directory } from 'expo-file-system';
import {
  createDownloadResumable,
  type DownloadResumable,
} from 'expo-file-system/legacy';
import type { ModelDefinition } from '../constants/models';
import type { ModelDownloadProgress } from '../types/service.types';
import type { ModelConfigRepository } from '../repositories/ModelConfigRepository';

/**
 * ModelManager handles downloading, verifying, and locating GGUF model files.
 *
 * Key responsibilities:
 * - Download model from HuggingFace with resumable download support
 * - Track download progress via callback and persist state in ModelConfigRepository
 * - Verify downloaded model file integrity (existence + size check)
 * - Manage model storage in Application Support directory
 * - Check available device storage before download
 * - Support cancel and resume operations
 */
export class ModelManager {
  private currentDownload: DownloadResumable | null = null;
  private resumeData: string | null = null;

  constructor(private readonly modelConfigRepo: ModelConfigRepository) {}

  /**
   * Returns the full file path for a model in the models subdirectory.
   * Models are stored in the document directory under a 'models' subfolder.
   */
  getModelPath(filename: string): string {
    const modelsDir = new Directory(Paths.document, 'models');
    const modelFile = new File(modelsDir, filename);
    return modelFile.uri;
  }

  /**
   * Returns the model directory.
   */
  private getModelDirectory(): Directory {
    return new Directory(Paths.document, 'models');
  }

  /**
   * Returns available free storage on the device in bytes.
   * Returns 0 if the check fails.
   */
  async getAvailableStorage(): Promise<number> {
    try {
      return Paths.availableDiskSpace;
    } catch {
      return 0;
    }
  }

  /**
   * Verifies that a model file exists at the given path and its size matches expected.
   * Returns true if the file is valid, false otherwise.
   */
  async verifyModel(path: string, expectedSizeBytes: number): Promise<boolean> {
    try {
      const file = new File(path);
      if (!file.exists) {
        return false;
      }
      // file.size returns 0 if the file does not exist or cannot be read
      return file.size === expectedSizeBytes;
    } catch {
      return false;
    }
  }

  /**
   * Downloads a model file from HuggingFace with progress tracking.
   *
   * Flow:
   * 1. Check available storage (need model size + 500MB buffer)
   * 2. Ensure model directory exists
   * 3. Create resumable download with progress callback
   * 4. Update ModelConfigRepository with download state changes
   * 5. On success, update local path and mark as downloaded
   * 6. On failure, mark as failed in repository
   *
   * @param modelDef - Model definition from constants/models.ts
   * @param onProgress - Optional callback for download progress updates
   * @throws Error if insufficient storage or download fails
   */
  async downloadModel(
    modelDef: ModelDefinition,
    onProgress?: (progress: ModelDownloadProgress) => void
  ): Promise<void> {
    // Step 1: Check available storage
    const availableBytes = await this.getAvailableStorage();
    const requiredBytes = modelDef.downloadSizeBytes + 500_000_000; // 500MB buffer

    if (availableBytes < requiredBytes) {
      throw new Error(
        `Insufficient storage. Need ${this.formatBytes(requiredBytes)} but only ${this.formatBytes(availableBytes)} available.`
      );
    }

    // Step 2: Ensure model directory exists
    const modelDir = this.getModelDirectory();
    try {
      if (!modelDir.exists) {
        modelDir.create({ intermediates: true });
      }
    } catch {
      try {
        modelDir.create({ intermediates: true });
      } catch {
        // Directory might already exist, proceed
      }
    }

    // Step 3: Determine download destination
    const destPath = this.getModelPath(modelDef.filename);

    // Step 4: Update repository to downloading state
    this.modelConfigRepo.updateDownloadState(modelDef.id, 'downloading', 0);

    try {
      // Step 5: Create resumable download using legacy API
      const progressCallback = (downloadProgress: {
        totalBytesWritten: number;
        totalBytesExpectedToWrite: number;
      }) => {
        const progress =
          downloadProgress.totalBytesExpectedToWrite > 0
            ? downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite
            : 0;

        // Update repository with progress
        this.modelConfigRepo.updateDownloadState(modelDef.id, 'downloading', progress);

        // Call external progress callback
        if (onProgress) {
          onProgress({
            totalBytes: downloadProgress.totalBytesExpectedToWrite,
            downloadedBytes: downloadProgress.totalBytesWritten,
            progress,
            isResumable: true,
          });
        }
      };

      this.currentDownload = createDownloadResumable(
        modelDef.downloadUrl,
        destPath,
        {},
        progressCallback
      );

      // Step 6: Start download
      const result = await this.currentDownload.downloadAsync();

      if (!result || result.status !== 200) {
        throw new Error(`Download failed with status: ${result?.status ?? 'unknown'}`);
      }

      // Step 7: Mark as downloaded
      this.modelConfigRepo.updateDownloadState(modelDef.id, 'downloaded', 1);
      this.modelConfigRepo.updateLocalPath(modelDef.id, destPath);

      // Clear current download reference
      this.currentDownload = null;
      this.resumeData = null;
    } catch (error) {
      // Save resume data if possible
      if (this.currentDownload) {
        try {
          const savable = this.currentDownload.savable();
          this.resumeData = savable?.resumeData ?? null;
        } catch {
          // Ignore save errors during failure
        }
      }

      // Update repository to failed state
      this.modelConfigRepo.updateDownloadState(modelDef.id, 'failed');

      // Re-throw the original error
      throw error;
    }
  }

  /**
   * Cancels the current active download.
   * Safe to call when no download is active (no-op).
   */
  async cancelDownload(): Promise<void> {
    if (!this.currentDownload) {
      return;
    }

    try {
      // Save resume data before canceling
      const savable = this.currentDownload.savable();
      this.resumeData = savable?.resumeData ?? null;
      await this.currentDownload.cancelAsync();
    } catch {
      // Ignore cancel errors
    } finally {
      this.currentDownload = null;
    }
  }

  /**
   * Resumes a previously interrupted download.
   * Requires that a download was previously started and has resume data.
   */
  async resumeDownload(): Promise<void> {
    if (!this.currentDownload) {
      return;
    }

    try {
      await this.currentDownload.resumeAsync();
    } catch {
      // Resume failed - caller should retry with a fresh download
      this.currentDownload = null;
      this.resumeData = null;
    }
  }

  /**
   * Checks if a download is currently active.
   */
  isDownloading(): boolean {
    return this.currentDownload !== null;
  }

  /**
   * Formats bytes into a human-readable string (e.g., "2.5 GB").
   */
  private formatBytes(bytes: number): string {
    if (bytes >= 1_000_000_000) {
      return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
    }
    if (bytes >= 1_000_000) {
      return `${(bytes / 1_000_000).toFixed(1)} MB`;
    }
    return `${(bytes / 1_000).toFixed(1)} KB`;
  }
}

/**
 * Lazy-initialized singleton ModelManager instance.
 * The ModelManager requires a ModelConfigRepository which depends on the database.
 */
let _modelManager: ModelManager | null = null;

/**
 * Initializes the singleton ModelManager with a repository.
 * Call this after DatabaseService is initialized and ModelConfigRepository is created.
 */
export const initModelManager = (repo: ModelConfigRepository): ModelManager => {
  _modelManager = new ModelManager(repo);
  return _modelManager;
};

/**
 * Returns the singleton ModelManager instance.
 * Throws if initModelManager() has not been called yet.
 */
export const getModelManager = (): ModelManager => {
  if (!_modelManager) {
    throw new Error(
      'ModelManager not initialized. Call initModelManager() after database setup.'
    );
  }
  return _modelManager;
};

// For convenience in hooks and components that import directly.
// This is a proxy object that delegates to the singleton.
export const modelManager: ModelManager = new Proxy({} as ModelManager, {
  get(_target, prop) {
    const instance = getModelManager();
    const value = instance[prop as keyof ModelManager];
    if (typeof value === 'function') {
      return value.bind(instance);
    }
    return value;
  },
});

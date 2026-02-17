// T046: DownloadProgress component
// Displays model download progress with bar, percentage, size, estimated time,
// error state with retry, and storage warning.
// Uses warmPink accent for progress bar fill, sageGreen for completion.

import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors } from '../constants/theme';
import { fontFamilies, fontSizes, textStyles } from '../constants/typography';
import type { DownloadStatus } from '../types/service.types';

interface DownloadProgressProps {
  /** Model name to display as heading */
  modelName: string;
  /** Download progress from 0 to 1 */
  progress: number;
  /** Current download state */
  downloadState: DownloadStatus;
  /** Downloaded bytes so far */
  downloadedBytes: number;
  /** Total bytes to download */
  totalBytes: number;
  /** Error message to display in failed state */
  error: string | null;
  /** Whether device has insufficient storage */
  insufficientStorage?: boolean;
  /** Callback for retry button in error state */
  onRetry?: () => void;
  /** Download start timestamp for ETA calculation */
  downloadStartTime?: number;
}

/**
 * Formats bytes into a human-readable string (e.g., "1.2 GB").
 */
const formatBytes = (bytes: number): string => {
  if (bytes >= 1_000_000_000) {
    return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
  }
  if (bytes >= 1_000_000) {
    return `${(bytes / 1_000_000).toFixed(1)} MB`;
  }
  if (bytes >= 1_000) {
    return `${(bytes / 1_000).toFixed(1)} KB`;
  }
  return `${bytes} B`;
};

/**
 * Calculates estimated time remaining based on progress and elapsed time.
 */
const getEstimatedTimeRemaining = (
  progress: number,
  startTime: number | undefined
): string | null => {
  if (!startTime || progress <= 0 || progress >= 1) {
    return null;
  }

  const elapsed = Date.now() - startTime;
  const totalEstimated = elapsed / progress;
  const remaining = totalEstimated - elapsed;

  if (remaining < 60_000) {
    return 'Less than a minute remaining';
  }
  if (remaining < 3_600_000) {
    const minutes = Math.ceil(remaining / 60_000);
    return `About ${minutes} minute${minutes !== 1 ? 's' : ''} remaining`;
  }
  const hours = Math.ceil(remaining / 3_600_000);
  return `About ${hours} hour${hours !== 1 ? 's' : ''} remaining`;
};

/**
 * DownloadProgress displays model download progress with:
 * - Model name heading (DM Serif Display)
 * - Progress bar (warmPink fill, sageGreen on completion)
 * - Percentage text
 * - Downloaded/total size display (e.g., "1.2 GB / 2.5 GB")
 * - Estimated time remaining
 * - Error state with retry button
 * - Storage warning if insufficient space
 */
export const DownloadProgress: React.FC<DownloadProgressProps> = ({
  modelName,
  progress,
  downloadState,
  downloadedBytes,
  totalBytes,
  error,
  insufficientStorage = false,
  onRetry,
  downloadStartTime,
}) => {
  const percentage = Math.round(progress * 100);
  const isCompleted = downloadState === 'completed';
  const isFailed = downloadState === 'failed';
  const isDownloading = downloadState === 'downloading';

  // Progress bar fill color: sageGreen when complete, warmPink during download
  const progressBarColor = isCompleted ? colors.sageGreen : colors.warmPink;

  // Estimated time remaining
  const eta = useMemo(
    () => getEstimatedTimeRemaining(progress, downloadStartTime),
    [progress, downloadStartTime]
  );

  return (
    <View
      style={styles.container}
      accessibilityRole="summary"
      accessibilityLabel={`Downloading ${modelName}. ${percentage}% complete. ${formatBytes(downloadedBytes)} of ${formatBytes(totalBytes)}`}
    >
      {/* Model name heading */}
      <Text style={styles.modelName} accessibilityRole="header">{modelName}</Text>

      {/* Storage warning */}
      {insufficientStorage && (
        <View
          style={styles.warningContainer}
          accessibilityRole="alert"
          accessibilityLabel="Storage warning: Not enough storage space on your device. Please free up space and try again."
        >
          <Text style={styles.warningText}>
            Not enough storage space on your device. Please free up space and try again.
          </Text>
        </View>
      )}

      {/* Progress bar */}
      <View
        style={styles.progressBarContainer}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percentage }}
        accessibilityLabel={`Download progress: ${percentage}%`}
      >
        <View
          style={[
            styles.progressBarFill,
            {
              width: `${percentage}%`,
              backgroundColor: progressBarColor,
            },
          ]}
        />
      </View>

      {/* Percentage text */}
      <Text style={styles.percentageText}>
        {isCompleted ? 'Download complete' : `${percentage}%`}
      </Text>

      {/* Size display */}
      {(isDownloading || isCompleted) && (
        <Text style={styles.sizeText}>
          {formatBytes(downloadedBytes)} / {formatBytes(totalBytes)}
        </Text>
      )}

      {/* Estimated time remaining */}
      {isDownloading && eta && (
        <Text style={styles.etaText}>{eta}</Text>
      )}

      {/* Error state */}
      {isFailed && (
        <View style={styles.errorContainer} accessibilityRole="alert">
          <Text style={styles.errorText}>
            {error ?? 'Download failed. Please try again.'}
          </Text>
          {onRetry && (
            <TouchableOpacity
              style={styles.retryButton}
              onPress={onRetry}
              accessibilityRole="button"
              accessibilityLabel="Retry download"
              accessibilityHint="Attempts to download the model again"
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modelName: {
    ...textStyles.subheading,
    color: colors.text,
    marginBottom: 24,
    textAlign: 'center',
  },
  progressBarContainer: {
    width: '100%',
    height: 12,
    backgroundColor: colors.warmGray,
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 6,
    minWidth: 0,
  },
  percentageText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSizes.md,
    color: colors.text,
    marginBottom: 4,
  },
  sizeText: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  etaText: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginTop: 4,
  },
  warningContainer: {
    backgroundColor: colors.warmPink,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    width: '100%',
  },
  warningText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: fontSizes.sm,
    color: colors.text,
    textAlign: 'center',
  },
  errorContainer: {
    alignItems: 'center',
    marginTop: 16,
  },
  errorText: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.sm,
    color: colors.error,
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: colors.warmPink,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
    minWidth: 120,
    minHeight: 44, // Minimum touch target per NFR-012
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryButtonText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSizes.base,
    color: colors.text,
  },
});

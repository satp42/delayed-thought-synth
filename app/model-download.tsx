// T047: Model download screen
// Full-screen view for first-launch model download.
// Shows app title, privacy message, DownloadProgress component,
// "Download Model" button, and redirects to (tabs) on completion.
// Prevents back navigation during active download.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  BackHandler,
  SafeAreaView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { colors } from '../src/constants/theme';
import { fontFamilies, fontSizes, textStyles } from '../src/constants/typography';
import { DownloadProgress } from '../src/components/DownloadProgress';
import { useModelDownload } from '../src/hooks/useModelDownload';

/**
 * ModelDownloadScreen is the first-launch gate screen.
 *
 * Flow:
 * 1. User sees app title + privacy message
 * 2. User taps "Download Model" to start
 * 3. Progress bar shows download progress
 * 4. On completion, auto-redirect to main (tabs) navigation
 *
 * Back navigation is prevented during active download to avoid
 * leaving the download in an inconsistent state.
 */
export default function ModelDownloadScreen() {
  const router = useRouter();
  const {
    progress,
    downloadState,
    error,
    downloadSizeMB,
    modelName,
    downloadedBytes,
    totalBytes,
    startDownload,
    retryDownload,
    cancelDownload,
  } = useModelDownload();

  const [downloadStartTime, setDownloadStartTime] = useState<number | undefined>(
    undefined
  );

  const isDownloading = downloadState === 'downloading';
  const isCompleted = downloadState === 'completed';
  const isFailed = downloadState === 'failed';
  const isNotStarted = downloadState === 'not_started';

  // Prevent back navigation during active download
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isDownloading) {
        return true; // Prevent back navigation
      }
      return false;
    });

    return () => backHandler.remove();
  }, [isDownloading]);

  // Auto-redirect to tabs on completion
  const hasRedirected = useRef(false);
  useEffect(() => {
    if (isCompleted && !hasRedirected.current) {
      hasRedirected.current = true;
      // Small delay to show the completion state before navigating
      const timer = setTimeout(() => {
        router.replace('/(tabs)');
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isCompleted, router]);

  const handleStartDownload = useCallback(async () => {
    setDownloadStartTime(Date.now());
    await startDownload();
  }, [startDownload]);

  const handleRetry = useCallback(async () => {
    setDownloadStartTime(Date.now());
    await retryDownload();
  }, [retryDownload]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* App title */}
        <View style={styles.headerSection} accessibilityRole="header">
          <Text style={styles.appTitle}>NightSynth</Text>
          <Text style={styles.appSubtitle}>Journal</Text>
        </View>

        {/* Privacy message */}
        <View style={styles.privacySection}>
          <Text style={styles.privacyText}>
            Your journal stays on your device
          </Text>
          <Text style={styles.privacySubtext}>
            We use an on-device AI model to generate reflections. No data
            leaves your phone.
          </Text>
        </View>

        {/* Download section */}
        <View style={styles.downloadSection}>
          {isNotStarted && (
            <>
              <Text style={styles.downloadInfo}>
                {modelName} ({downloadSizeMB} MB)
              </Text>
              <Text style={styles.downloadDescription}>
                Download the AI model to get started. This is a one-time
                download.
              </Text>
              <TouchableOpacity
                style={styles.downloadButton}
                onPress={handleStartDownload}
                accessibilityRole="button"
                accessibilityLabel={`Download ${modelName} model`}
                accessibilityHint="Starts downloading the AI model for on-device processing"
              >
                <Text style={styles.downloadButtonText}>Download Model</Text>
              </TouchableOpacity>
            </>
          )}

          {(isDownloading || isCompleted || isFailed) && (
            <DownloadProgress
              modelName={modelName}
              progress={progress}
              downloadState={downloadState}
              downloadedBytes={downloadedBytes}
              totalBytes={totalBytes}
              error={error}
              onRetry={handleRetry}
              downloadStartTime={downloadStartTime}
            />
          )}
        </View>

        {/* Completion message */}
        {isCompleted && (
          <View style={styles.completionSection}>
            <Text style={styles.completionText}>
              You're all set! Redirecting...
            </Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 40,
  },
  appTitle: {
    ...textStyles.heading,
    color: colors.text,
    fontSize: fontSizes.xxxl,
  },
  appSubtitle: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.lg,
    color: colors.textSecondary,
    marginTop: 4,
  },
  privacySection: {
    alignItems: 'center',
    marginBottom: 48,
    paddingHorizontal: 16,
  },
  privacyText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSizes.md,
    color: colors.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  privacySubtext: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: fontSizes.sm * 1.5,
  },
  downloadSection: {
    width: '100%',
    alignItems: 'center',
  },
  downloadInfo: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: fontSizes.base,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  downloadDescription: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: fontSizes.sm * 1.5,
  },
  downloadButton: {
    backgroundColor: colors.warmPink,
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 12,
    minWidth: 200, // Well above 44pt minimum touch target
    minHeight: 44, // Minimum touch target per NFR-012
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.darkCharcoal,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  downloadButtonText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  completionSection: {
    marginTop: 24,
  },
  completionText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: fontSizes.base,
    color: colors.sageGreen,
    textAlign: 'center',
  },
});

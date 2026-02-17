// T013 + T043 + T048 + T056: Root layout
// - Font loading via expo-font (DM Serif Display, Inter)
// - SQLiteProvider wrapping app for database context
// - DatabaseService initialization via onInit callback
// - SplashScreen management (hide after fonts + DB ready)
// - Expo Router Slot for navigation
// - T048: Model gate -- check appStore.isModelDownloaded on launch,
//   if false render model-download screen, if true render (tabs)
// - T056: Background task registration (imported at module level)

// T056: Register background processing task at module level.
// This MUST happen before any React rendering so iOS can recognize the task.
import '../background/processing-task';

import { useEffect } from 'react';
import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  DMSerifDisplay_400Regular,
} from '@expo-google-fonts/dm-serif-display';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import * as SecureStore from 'expo-secure-store';
import { DATABASE_NAME, ENCRYPTION_KEY_ALIAS } from '../src/constants/config';
import { useAppStore } from '../src/stores/appStore';
import { BackgroundService } from '../src/services/BackgroundService';
import ModelDownloadScreen from './model-download';

// Prevent auto-hide so we control when splash screen disappears
SplashScreen.preventAutoHideAsync();

/**
 * Generates a cryptographically secure random 64-character hex string.
 * Used as fallback when no encryption key exists yet.
 */
const generateEncryptionKey = (): string => {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

/**
 * Database initialization callback for SQLiteProvider.
 * Applies the SAME encryption and migration steps as DatabaseService
 * to ensure foreground and background use the same encrypted database.
 *
 * Steps:
 * 1. Retrieve or generate encryption key from SecureStore
 * 2. Apply PRAGMA key (MUST be first statement after open for SQLCipher)
 * 3. Enable WAL mode and foreign keys
 * 4. Run migrations
 */
const initializeDatabase = async (db: SQLiteDatabase): Promise<void> => {
  // Step 1: Get or generate encryption key (same as DatabaseService)
  let encryptionKey = await SecureStore.getItemAsync(ENCRYPTION_KEY_ALIAS);
  if (!encryptionKey) {
    encryptionKey = generateEncryptionKey();
    await SecureStore.setItemAsync(ENCRYPTION_KEY_ALIAS, encryptionKey);
  }

  // Step 2: PRAGMA key MUST be the first statement after open (SQLCipher requirement)
  await db.execAsync(`PRAGMA key = '${encryptionKey}'`);

  // Step 3: Enable WAL mode and foreign keys
  await db.execAsync('PRAGMA journal_mode = WAL');
  await db.execAsync('PRAGMA foreign_keys = ON');

  // Step 4: Import and run migration SQL
  const { MIGRATION_001_TABLES, MIGRATION_001_INDEXES, MIGRATION_001_TRIGGERS, MIGRATION_001_SEED } = await import('../src/services/migrations');

  await db.execAsync(MIGRATION_001_TABLES);
  await db.execAsync(MIGRATION_001_INDEXES);
  await db.execAsync(MIGRATION_001_TRIGGERS);
  await db.execAsync(MIGRATION_001_SEED);

  // FTS5 is optional -- may not be available in all environments
  try {
    const { MIGRATION_001_FTS5, MIGRATION_001_FTS_TRIGGERS } = await import('../src/services/migrations');
    await db.execAsync(MIGRATION_001_FTS5);
    await db.execAsync(MIGRATION_001_FTS_TRIGGERS);
  } catch {
    // FTS5 setup is non-critical
  }
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    DMSerifDisplay_400Regular,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // T048: Model gate -- check if model is downloaded
  const isModelDownloaded = useAppStore((state) => state.isModelDownloaded);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // T056: Schedule background processing when model is downloaded
  useEffect(() => {
    if (isModelDownloaded) {
      const backgroundService = new BackgroundService();
      backgroundService.scheduleProcessing().catch(() => {
        // Scheduling failures are non-critical
      });
    }
  }, [isModelDownloaded]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
      <StatusBar style="dark" />
      {isModelDownloaded ? (
        <Slot />
      ) : (
        <ModelDownloadScreen />
      )}
    </SQLiteProvider>
  );
}

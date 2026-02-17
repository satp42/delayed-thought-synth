// T022 + T023: DatabaseService
// Initializes SQLCipher with encryption key from expo-secure-store,
// runs migration, and provides database accessor.
// This service is a plain TypeScript class (NOT a React component).

import * as SQLite from 'expo-sqlite';
import * as SecureStore from 'expo-secure-store';
import { DATABASE_NAME, ENCRYPTION_KEY_ALIAS } from '../constants/config';
import {
  MIGRATION_001_TABLES,
  MIGRATION_001_INDEXES,
  MIGRATION_001_FTS5,
  MIGRATION_001_TRIGGERS,
  MIGRATION_001_FTS_TRIGGERS,
  MIGRATION_001_SEED,
} from './migrations';

/**
 * Generates a cryptographically secure random 64-character hex string
 * for use as SQLCipher encryption key.
 * Uses crypto.getRandomValues() which is available in React Native's Hermes engine.
 */
const generateEncryptionKey = (): string => {
  const bytes = new Uint8Array(32); // 32 bytes = 64 hex chars
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

/**
 * DatabaseService manages the SQLCipher-encrypted SQLite database lifecycle.
 *
 * Key responsibilities:
 * - Generate/retrieve encryption key from iOS Keychain (expo-secure-store)
 * - Initialize database with PRAGMA key (must be first statement after open)
 * - Run migration to create full schema
 * - Provide getDatabase() accessor for repositories
 *
 * Architecture: This is a plain class, not a React component.
 * Background tasks call this directly without the React tree.
 */
export class DatabaseService {
  private db: SQLite.SQLiteDatabase | null = null;
  private initialized = false;

  /**
   * Initializes the database with encryption and runs migrations.
   * Safe to call multiple times (idempotent).
   */
  async initialize(): Promise<void> {
    if (this.initialized && this.db) {
      return;
    }

    try {
      // Step 1: Get or generate encryption key
      const encryptionKey = await this.getOrCreateEncryptionKey();

      // Step 2: Open database
      this.db = SQLite.openDatabaseSync(DATABASE_NAME);

      // Step 3: PRAGMA key MUST be the first statement after open
      // This is critical for SQLCipher - without this, the database is unreadable
      this.db.execSync(`PRAGMA key = '${encryptionKey}'`);

      // Step 4: Enable WAL mode and foreign keys
      this.db.execSync('PRAGMA journal_mode = WAL');
      this.db.execSync('PRAGMA foreign_keys = ON');

      // Step 5: Run migration
      await this.runMigration();

      this.initialized = true;
    } catch (error) {
      console.error('DatabaseService: Failed to initialize database', error);
      throw error;
    }
  }

  /**
   * Returns the initialized database instance.
   * Throws if initialize() has not been called.
   */
  getDatabase(): SQLite.SQLiteDatabase {
    if (!this.db || !this.initialized) {
      throw new Error(
        'DatabaseService: Database not initialized. Call initialize() first.'
      );
    }
    return this.db;
  }

  /**
   * Retrieves the encryption key from SecureStore, or generates and stores a new one.
   */
  private async getOrCreateEncryptionKey(): Promise<string> {
    let key = await SecureStore.getItemAsync(ENCRYPTION_KEY_ALIAS);
    if (!key) {
      key = generateEncryptionKey();
      await SecureStore.setItemAsync(ENCRYPTION_KEY_ALIAS, key);
    }
    return key;
  }

  /**
   * Runs Migration 001: Full schema creation.
   * Uses IF NOT EXISTS clauses so it's safe to run multiple times.
   */
  private async runMigration(): Promise<void> {
    if (!this.db) {
      throw new Error('DatabaseService: Database not available for migration');
    }

    // Tables
    this.db.execSync(MIGRATION_001_TABLES);

    // Indexes
    this.db.execSync(MIGRATION_001_INDEXES);

    // FTS5 virtual tables (expo-sqlite supports FTS5)
    try {
      this.db.execSync(MIGRATION_001_FTS5);
      this.db.execSync(MIGRATION_001_FTS_TRIGGERS);
    } catch (error) {
      // FTS5 may not be available in all environments
      // FTS5 setup is non-critical -- search will use fallback queries
    }

    // Triggers (auto-update updated_at)
    this.db.execSync(MIGRATION_001_TRIGGERS);

    // Seed data
    this.db.execSync(MIGRATION_001_SEED);
  }
}

// Singleton instance for the app
export const databaseService = new DatabaseService();

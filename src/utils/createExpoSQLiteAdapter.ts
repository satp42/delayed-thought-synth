// Shared adapter that wraps expo-sqlite's SQLiteDatabase to match the DatabaseAdapter interface.
// This resolves the API mismatch: expo-sqlite uses prepareSync/executeSync,
// while repositories expect prepare/get/all/run.
//
// Used by both foreground (React hooks via useSQLiteContext) and
// background (processing-task.ts via openDatabaseSync).

import type { SQLiteDatabase } from 'expo-sqlite';
import type { DatabaseAdapter } from '../types/database.types';

/**
 * Creates a DatabaseAdapter from an expo-sqlite SQLiteDatabase instance.
 *
 * expo-sqlite's SQLiteDatabase has `prepareSync()`, not `prepare()`.
 * Statement results come from `executeSync()` which returns a result object
 * with `getFirstSync()`, `getAllSync()`, and `.changes`/`.lastInsertRowId`.
 *
 * This adapter translates between the two APIs so repositories work
 * in both production (expo-sqlite) and tests (better-sqlite3).
 */
export const createExpoSQLiteAdapter = (db: SQLiteDatabase): DatabaseAdapter => {
  return {
    prepare(sql: string) {
      const stmt = db.prepareSync(sql);
      return {
        get(...params: unknown[]) {
          try {
            return stmt.executeSync(params as (string | number | null)[]).getFirstSync();
          } finally {
            stmt.finalizeSync();
          }
        },
        all(...params: unknown[]) {
          try {
            return stmt.executeSync(params as (string | number | null)[]).getAllSync();
          } finally {
            stmt.finalizeSync();
          }
        },
        run(...params: unknown[]) {
          try {
            const result = stmt.executeSync(params as (string | number | null)[]);
            return { changes: result.changes, lastInsertRowid: result.lastInsertRowId };
          } finally {
            stmt.finalizeSync();
          }
        },
      };
    },
  };
};

// T024: JournalRepository
// CRUD operations for journal_entries table.
// Takes a database reference in constructor (dependency injection).
// This is a plain TypeScript class, NOT a React component.
// Background tasks call this directly without the React tree.

import type { JournalEntryRow, ProcessingStatus } from '../types/database.types';
import type { DatabaseAdapter } from '../types/database.types';
import { nowTimestamp, generateId } from '../utils/date';

export class JournalRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  /**
   * Creates a new journal entry with the given body and timezone.
   * Returns the created entry row.
   */
  create(body: string, timezone: string): JournalEntryRow {
    const id = generateId();
    const now = nowTimestamp();

    this.db
      .prepare(
        `INSERT INTO journal_entries (id, body, word_count, char_count, timezone, created_at, updated_at)
         VALUES (?, ?, 0, 0, ?, ?, ?)`
      )
      .run(id, body, timezone, now, now);

    return this.getByIdIncludeDeleted(id)!;
  }

  /**
   * Upserts a journal entry: updates if exists, creates if not.
   * Used by auto-save to update body, word_count, and char_count.
   */
  upsertEntry(
    id: string,
    data: { body: string; wordCount: number; charCount: number }
  ): JournalEntryRow | null {
    const existing = this.getByIdIncludeDeleted(id);

    if (existing) {
      this.db
        .prepare(
          `UPDATE journal_entries
           SET body = ?, word_count = ?, char_count = ?
           WHERE id = ?`
        )
        .run(data.body, data.wordCount, data.charCount, id);
    } else {
      const now = nowTimestamp();
      this.db
        .prepare(
          `INSERT INTO journal_entries (id, body, word_count, char_count, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(id, data.body, data.wordCount, data.charCount, now, now);
    }

    return this.getByIdIncludeDeleted(id);
  }

  /**
   * Returns a journal entry by ID, or null if not found or soft-deleted.
   */
  getById(id: string): JournalEntryRow | null {
    const row = this.db
      .prepare(
        `SELECT * FROM journal_entries WHERE id = ? AND deleted_at IS NULL`
      )
      .get(id) as JournalEntryRow | undefined;

    return row ?? null;
  }

  /**
   * Returns the most recently created entry for today (local time),
   * excluding soft-deleted entries.
   */
  getLatestTodayEntry(): JournalEntryRow | null {
    const todayPrefix = this.getTodayPrefix();
    const row = this.db
      .prepare(
        `SELECT * FROM journal_entries
         WHERE created_at LIKE ? AND deleted_at IS NULL
         ORDER BY created_at DESC, rowid DESC
         LIMIT 1`
      )
      .get(`${todayPrefix}%`) as JournalEntryRow | undefined;

    return row ?? null;
  }

  /**
   * Returns the oldest entry with 'pending' processing status,
   * excluding soft-deleted entries.
   */
  getOldestPendingEntry(): JournalEntryRow | null {
    const row = this.db
      .prepare(
        `SELECT * FROM journal_entries
         WHERE processing_status = 'pending' AND deleted_at IS NULL
         ORDER BY created_at ASC
         LIMIT 1`
      )
      .get() as JournalEntryRow | undefined;

    return row ?? null;
  }

  /**
   * Returns the count of entries with 'pending' processing status,
   * excluding soft-deleted entries.
   */
  countPending(): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) as count FROM journal_entries
         WHERE processing_status = 'pending' AND deleted_at IS NULL`
      )
      .get() as { count: number };

    return row.count;
  }

  /**
   * Updates the processing status of a journal entry.
   */
  updateStatus(id: string, status: ProcessingStatus): void {
    this.db
      .prepare(
        `UPDATE journal_entries SET processing_status = ? WHERE id = ?`
      )
      .run(status, id);
  }

  /**
   * Soft-deletes a journal entry by setting deleted_at to the current timestamp.
   */
  markDeleted(id: string): void {
    const now = nowTimestamp();
    this.db
      .prepare(
        `UPDATE journal_entries SET deleted_at = ? WHERE id = ?`
      )
      .run(now, id);
  }

  // --- Private helpers ---

  /**
   * Gets a row by ID including soft-deleted entries (used internally by upsert).
   */
  private getByIdIncludeDeleted(id: string): JournalEntryRow | null {
    const row = this.db
      .prepare(`SELECT * FROM journal_entries WHERE id = ?`)
      .get(id) as JournalEntryRow | undefined;

    return row ?? null;
  }

  /**
   * Returns today's date as YYYY-MM-DD prefix for LIKE queries.
   */
  private getTodayPrefix(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}

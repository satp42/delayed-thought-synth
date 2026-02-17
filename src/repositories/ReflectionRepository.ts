// T025: ReflectionRepository
// CRUD operations for reflections table.
// Takes a database reference in constructor (dependency injection).

import type { ReflectionRow } from '../types/database.types';
import type { DatabaseAdapter } from '../types/database.types';
import { nowTimestamp, generateId } from '../utils/date';

export interface CreateReflectionParams {
  entryId: string;
  summary: string;
  themesJson: string;
  questionsJson: string;
  modelUsed: string;
  quantization: string;
}

/**
 * Extended reflection row that includes entry date from a JOIN query.
 */
export interface ReflectionWithEntryDate extends ReflectionRow {
  entry_created_at: string;
}

export class ReflectionRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  /**
   * Creates a new reflection linked to a journal entry.
   * Throws if entry_id does not reference a valid journal_entries row (FK constraint).
   */
  create(params: CreateReflectionParams): ReflectionRow {
    const id = generateId();
    const now = nowTimestamp();

    this.db
      .prepare(
        `INSERT INTO reflections (id, entry_id, summary, themes_json, questions_json, model_used, quantization, processed_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        params.entryId,
        params.summary,
        params.themesJson,
        params.questionsJson,
        params.modelUsed,
        params.quantization,
        now,
        now,
        now
      );

    return this.db
      .prepare('SELECT * FROM reflections WHERE id = ?')
      .get(id) as ReflectionRow;
  }

  /**
   * Returns all reflections for a given entry ID.
   */
  getByEntryId(entryId: string): ReflectionRow[] {
    return this.db
      .prepare('SELECT * FROM reflections WHERE entry_id = ? AND deleted_at IS NULL')
      .all(entryId) as ReflectionRow[];
  }

  /**
   * Returns all unread reflections with entry date for display.
   * Joins with journal_entries to include the entry's created_at.
   */
  getUnread(): ReflectionWithEntryDate[] {
    return this.db
      .prepare(
        `SELECT r.*, je.created_at as entry_created_at
         FROM reflections r
         INNER JOIN journal_entries je ON r.entry_id = je.id
         WHERE r.is_read = 0 AND r.deleted_at IS NULL
         ORDER BY r.processed_at DESC`
      )
      .all() as ReflectionWithEntryDate[];
  }

  /**
   * Returns the count of unread reflections.
   */
  countUnread(): number {
    const row = this.db
      .prepare(
        `SELECT COUNT(*) as count FROM reflections WHERE is_read = 0 AND deleted_at IS NULL`
      )
      .get() as { count: number };

    return row.count;
  }

  /**
   * Marks a single reflection as read.
   */
  markAsRead(id: string): void {
    this.db
      .prepare('UPDATE reflections SET is_read = 1 WHERE id = ?')
      .run(id);
  }

  /**
   * Marks all reflections as read.
   */
  markAllAsRead(): void {
    this.db
      .prepare('UPDATE reflections SET is_read = 1 WHERE is_read = 0')
      .run();
  }

  /**
   * Returns a single reflection by ID with its entry date.
   * Returns null if not found or soft-deleted.
   */
  getById(id: string): ReflectionWithEntryDate | null {
    const row = this.db
      .prepare(
        `SELECT r.*, je.created_at as entry_created_at
         FROM reflections r
         INNER JOIN journal_entries je ON r.entry_id = je.id
         WHERE r.id = ? AND r.deleted_at IS NULL`
      )
      .get(id) as ReflectionWithEntryDate | undefined;

    return row ?? null;
  }
}

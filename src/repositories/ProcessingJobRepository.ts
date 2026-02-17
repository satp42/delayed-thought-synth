// T027: ProcessingJobRepository
// Manages processing_jobs table lifecycle:
// create, getActive, incrementCompleted, complete, suspend, fail, getLatest

import type { ProcessingJobRow, JobTermination } from '../types/database.types';
import type { DatabaseAdapter } from '../types/database.types';
import { nowTimestamp, generateId } from '../utils/date';

export interface CreateJobParams {
  entriesQueued: number;
  modelUsed: string;
  quantization: string;
  batteryStart: number | null;
}

export class ProcessingJobRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  /**
   * Creates a new processing job record.
   */
  create(params: CreateJobParams): ProcessingJobRow {
    const id = generateId();
    const now = nowTimestamp();

    this.db
      .prepare(
        `INSERT INTO processing_jobs (id, entries_queued, model_used, quantization, battery_start, started_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        params.entriesQueued,
        params.modelUsed,
        params.quantization,
        params.batteryStart,
        now,
        now,
        now
      );

    return this.db
      .prepare('SELECT * FROM processing_jobs WHERE id = ?')
      .get(id) as ProcessingJobRow;
  }

  /**
   * Returns the currently active (not completed/failed/suspended) processing job.
   * Active means: completed_at IS NULL and termination = 'completed' (default value).
   */
  getActive(): ProcessingJobRow | null {
    const row = this.db
      .prepare(
        `SELECT * FROM processing_jobs
         WHERE completed_at IS NULL AND termination = 'completed'
         ORDER BY started_at DESC
         LIMIT 1`
      )
      .get() as ProcessingJobRow | undefined;

    return row ?? null;
  }

  /**
   * Increments the entries_done counter for a job.
   */
  incrementCompleted(id: string): void {
    this.db
      .prepare(
        'UPDATE processing_jobs SET entries_done = entries_done + 1 WHERE id = ?'
      )
      .run(id);
  }

  /**
   * Marks a job as successfully completed.
   */
  complete(id: string, batteryEnd: number | null): void {
    const now = nowTimestamp();
    this.db
      .prepare(
        `UPDATE processing_jobs
         SET completed_at = ?, battery_end = ?, termination = 'completed'
         WHERE id = ?`
      )
      .run(now, batteryEnd, id);
  }

  /**
   * Suspends a job with the given reason.
   * Used when processing is interrupted (unplug, memory pressure, low battery, task expired).
   */
  suspend(id: string, reason: JobTermination): void {
    const now = nowTimestamp();
    this.db
      .prepare(
        `UPDATE processing_jobs
         SET completed_at = ?, termination = ?
         WHERE id = ?`
      )
      .run(now, reason, id);
  }

  /**
   * Marks a job as failed with an error message.
   */
  fail(id: string, errorMessage: string): void {
    const now = nowTimestamp();
    this.db
      .prepare(
        `UPDATE processing_jobs
         SET completed_at = ?, termination = 'error', error_message = ?
         WHERE id = ?`
      )
      .run(now, errorMessage, id);
  }

  /**
   * Returns the most recently created processing job.
   */
  getLatest(): ProcessingJobRow | null {
    const row = this.db
      .prepare(
        'SELECT * FROM processing_jobs ORDER BY started_at DESC LIMIT 1'
      )
      .get() as ProcessingJobRow | undefined;

    return row ?? null;
  }

}

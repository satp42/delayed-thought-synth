// T028: ModelConfigRepository
// Manages model_configs table for model download state tracking.

import type { ModelConfigRow, DownloadState } from '../types/database.types';
import type { DatabaseAdapter } from '../types/database.types';

export class ModelConfigRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  /**
   * Returns the primary model configuration (is_primary = 1).
   */
  getPrimary(): ModelConfigRow | null {
    const row = this.db
      .prepare('SELECT * FROM model_configs WHERE is_primary = 1 LIMIT 1')
      .get() as ModelConfigRow | undefined;

    return row ?? null;
  }

  /**
   * Returns the fallback model configuration (is_primary = 0).
   */
  getFallback(): ModelConfigRow | null {
    const row = this.db
      .prepare('SELECT * FROM model_configs WHERE is_primary = 0 LIMIT 1')
      .get() as ModelConfigRow | undefined;

    return row ?? null;
  }

  /**
   * Updates the download state and optionally the download progress for a model.
   */
  updateDownloadState(
    id: string,
    state: DownloadState,
    progress?: number
  ): void {
    if (progress !== undefined) {
      this.db
        .prepare(
          'UPDATE model_configs SET download_state = ?, download_progress = ? WHERE id = ?'
        )
        .run(state, progress, id);
    } else {
      this.db
        .prepare(
          'UPDATE model_configs SET download_state = ? WHERE id = ?'
        )
        .run(state, id);
    }
  }

  /**
   * Updates the local file path for a downloaded model.
   */
  updateLocalPath(id: string, path: string): void {
    this.db
      .prepare('UPDATE model_configs SET local_path = ? WHERE id = ?')
      .run(path, id);
  }

  /**
   * Returns a model configuration by ID.
   */
  getById(id: string): ModelConfigRow | null {
    const row = this.db
      .prepare('SELECT * FROM model_configs WHERE id = ?')
      .get(id) as ModelConfigRow | undefined;

    return row ?? null;
  }
}

// T026: ThemeRepository
// Manages themes table and entry_themes junction table.
// Supports upsert (insert or update + increment frequency), junction management.

import type { ThemeRow } from '../types/database.types';
import type { DatabaseAdapter } from '../types/database.types';
import { nowTimestamp, generateId } from '../utils/date';

export class ThemeRepository {
  constructor(private readonly db: DatabaseAdapter) {}

  /**
   * Upserts themes for an entry:
   * - For each theme label: insert if new (frequency=1), or update existing
   *   (increment frequency, update last_seen_at)
   * - Creates entry_themes junction records linking entry to themes
   */
  upsertThemes(themes: string[], entryId: string): void {
    if (themes.length === 0) {
      return;
    }

    for (const label of themes) {
      const trimmedLabel = label.trim();
      if (!trimmedLabel) continue;

      // Try to get existing theme
      const existing = this.db
        .prepare('SELECT * FROM themes WHERE label = ?')
        .get(trimmedLabel) as ThemeRow | undefined;

      let themeId: string;

      if (existing) {
        // Increment frequency and update last_seen_at
        themeId = existing.id;
        const now = nowTimestamp();
        this.db
          .prepare(
            `UPDATE themes SET frequency = frequency + 1, last_seen_at = ? WHERE id = ?`
          )
          .run(now, themeId);
      } else {
        // Insert new theme
        themeId = generateId();
        const now = nowTimestamp();
        this.db
          .prepare(
            `INSERT INTO themes (id, label, frequency, first_seen_at, last_seen_at, created_at, updated_at)
             VALUES (?, ?, 1, ?, ?, ?, ?)`
          )
          .run(themeId, trimmedLabel, now, now, now, now);
      }

      // Insert entry_themes junction (ignore if already exists)
      this.db
        .prepare(
          `INSERT OR IGNORE INTO entry_themes (entry_id, theme_id) VALUES (?, ?)`
        )
        .run(entryId, themeId);
    }
  }

  /**
   * Returns all themes linked to a specific entry via the entry_themes junction.
   */
  getByEntryId(entryId: string): ThemeRow[] {
    return this.db
      .prepare(
        `SELECT t.* FROM themes t
         INNER JOIN entry_themes et ON t.id = et.theme_id
         WHERE et.entry_id = ?
         ORDER BY t.label ASC`
      )
      .all(entryId) as ThemeRow[];
  }

  /**
   * Returns all themes.
   */
  getAll(): ThemeRow[] {
    return this.db
      .prepare('SELECT * FROM themes ORDER BY label ASC')
      .all() as ThemeRow[];
  }

  /**
   * Returns the top N themes sorted by frequency (descending).
   */
  getTopN(n: number): ThemeRow[] {
    return this.db
      .prepare('SELECT * FROM themes ORDER BY frequency DESC LIMIT ?')
      .all(n) as ThemeRow[];
  }

}

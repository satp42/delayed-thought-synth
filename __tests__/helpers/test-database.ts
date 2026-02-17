// Test database helper using better-sqlite3 for in-memory SQLite
// Provides the same migration SQL as production DatabaseService
// but runs in Node.js without encryption (tests don't need SQLCipher)

import Database from 'better-sqlite3';

/**
 * The full migration SQL matching design.pragmatic.md Section 4.
 * This is the single source of truth shared between DatabaseService and tests.
 */
export const MIGRATION_001_SQL = `
-- Migration 001: Full schema (supports P1 through P4)

CREATE TABLE IF NOT EXISTS journal_entries (
    id                TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    body              TEXT NOT NULL DEFAULT '',
    word_count        INTEGER NOT NULL DEFAULT 0,
    char_count        INTEGER NOT NULL DEFAULT 0,
    processing_status TEXT NOT NULL DEFAULT 'pending'
                      CHECK (processing_status IN ('pending', 'processing', 'processed', 'skipped', 'failed')),
    created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    deleted_at        TEXT,
    timezone          TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS reflections (
    id            TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    entry_id      TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
    summary       TEXT NOT NULL DEFAULT '',
    themes_json   TEXT NOT NULL DEFAULT '[]',
    questions_json TEXT NOT NULL DEFAULT '[]',
    model_used    TEXT NOT NULL DEFAULT '',
    quantization  TEXT NOT NULL DEFAULT '',
    is_read       INTEGER NOT NULL DEFAULT 0,
    processed_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    deleted_at    TEXT
);

CREATE TABLE IF NOT EXISTS themes (
    id            TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    label         TEXT NOT NULL UNIQUE,
    frequency     INTEGER NOT NULL DEFAULT 1,
    first_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    last_seen_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS entry_themes (
    entry_id TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
    theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
    PRIMARY KEY (entry_id, theme_id)
);

CREATE TABLE IF NOT EXISTS processing_jobs (
    id              TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    started_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    completed_at    TEXT,
    entries_queued  INTEGER NOT NULL DEFAULT 0,
    entries_done    INTEGER NOT NULL DEFAULT 0,
    entries_failed  INTEGER NOT NULL DEFAULT 0,
    model_used      TEXT NOT NULL DEFAULT '',
    quantization    TEXT NOT NULL DEFAULT '',
    battery_start   REAL,
    battery_end     REAL,
    termination     TEXT NOT NULL DEFAULT 'completed'
                    CHECK (termination IN ('completed', 'unplugged', 'memory_pressure',
                                           'low_battery', 'task_expired', 'error')),
    error_message   TEXT,
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS user_settings (
    id                    TEXT PRIMARY KEY DEFAULT 'default',
    processing_threshold  INTEGER NOT NULL DEFAULT 23,
    quantization_pref     TEXT NOT NULL DEFAULT 'auto' CHECK (quantization_pref IN ('auto', '4bit', '8bit')),
    cloud_sync_enabled    INTEGER NOT NULL DEFAULT 0,
    onboarding_completed  INTEGER NOT NULL DEFAULT 0,
    selected_model_id     TEXT,
    created_at            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    updated_at            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS model_configs (
    id                  TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
    model_name          TEXT NOT NULL,
    hf_id               TEXT NOT NULL,
    filename            TEXT NOT NULL,
    parameter_count     REAL NOT NULL,
    download_size_bytes INTEGER NOT NULL,
    disk_size_bytes     INTEGER NOT NULL,
    min_ram_bytes       INTEGER NOT NULL,
    download_state      TEXT NOT NULL DEFAULT 'not_downloaded'
                        CHECK (download_state IN ('not_downloaded', 'downloading', 'downloaded', 'failed', 'verifying')),
    download_progress   REAL NOT NULL DEFAULT 0,
    local_path          TEXT,
    is_primary          INTEGER NOT NULL DEFAULT 0,
    created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime')),
    updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime'))
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_entries_status ON journal_entries(processing_status);
CREATE INDEX IF NOT EXISTS idx_entries_created ON journal_entries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_entries_deleted ON journal_entries(deleted_at);
CREATE INDEX IF NOT EXISTS idx_reflections_entry ON reflections(entry_id);
CREATE INDEX IF NOT EXISTS idx_reflections_read ON reflections(is_read);
CREATE INDEX IF NOT EXISTS idx_reflections_processed ON reflections(processed_at DESC);
CREATE INDEX IF NOT EXISTS idx_themes_label ON themes(label);
CREATE INDEX IF NOT EXISTS idx_themes_freq ON themes(frequency DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_started ON processing_jobs(started_at DESC);

-- Auto-update triggers
CREATE TRIGGER IF NOT EXISTS trg_entries_updated AFTER UPDATE ON journal_entries FOR EACH ROW
BEGIN UPDATE journal_entries SET updated_at = strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_reflections_updated AFTER UPDATE ON reflections FOR EACH ROW
BEGIN UPDATE reflections SET updated_at = strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime') WHERE id = NEW.id; END;

-- Seed model configs
INSERT OR IGNORE INTO model_configs (id, model_name, hf_id, filename, parameter_count, download_size_bytes, disk_size_bytes, min_ram_bytes, is_primary)
VALUES ('qwen3-4b', 'Qwen3-4B', 'Qwen/Qwen3-4B-GGUF', 'qwen3-4b-q4_k_m.gguf', 4.02, 2684354560, 2684354560, 4294967296, 1);

INSERT OR IGNORE INTO model_configs (id, model_name, hf_id, filename, parameter_count, download_size_bytes, disk_size_bytes, min_ram_bytes, is_primary)
VALUES ('smollm3-3b', 'SmolLM3-3B', 'SmolLM/SmolLM3-3B-GGUF', 'smollm3-3b-q4_k_m.gguf', 3.0, 1717986918, 1717986918, 3221225472, 0);

-- Seed default settings
INSERT OR IGNORE INTO user_settings (id) VALUES ('default');
`;

// NOTE: FTS5 is excluded from tests because better-sqlite3 may not have FTS5 compiled.
// Production uses expo-sqlite which has FTS5 enabled.
// The FTS5 tables and triggers are in the production migration only.

export interface TestDatabase {
  db: Database.Database;
  close: () => void;
}

/**
 * Creates an in-memory SQLite database with the full schema applied.
 * Use this in test beforeEach/beforeAll to get a fresh database.
 */
export const createTestDatabase = (): TestDatabase => {
  const db = new Database(':memory:');

  // Enable WAL mode and foreign keys (same as production)
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  // Run migration
  db.exec(MIGRATION_001_SQL);

  return {
    db,
    close: () => db.close(),
  };
};

/**
 * Generates a random hex ID similar to SQLite's lower(hex(randomblob(16)))
 */
export const generateTestId = (): string => {
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

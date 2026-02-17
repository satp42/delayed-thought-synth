// Migration SQL for the database schema
// design.pragmatic.md Section 4 - Full schema for P1 through P4
// Separated from DatabaseService for testability

/**
 * Migration 001: Full schema
 * Creates all 6 tables, indexes, FTS5 virtual tables, triggers, and seed data.
 *
 * NOTE: FTS5 tables and their triggers are in a separate constant because
 * test environments (better-sqlite3) may not have FTS5 compiled in.
 * Production (expo-sqlite) always has FTS5 available.
 */
export const MIGRATION_001_TABLES = `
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
`;

export const MIGRATION_001_INDEXES = `
CREATE INDEX IF NOT EXISTS idx_entries_status ON journal_entries(processing_status);
CREATE INDEX IF NOT EXISTS idx_entries_created ON journal_entries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_entries_deleted ON journal_entries(deleted_at);
CREATE INDEX IF NOT EXISTS idx_reflections_entry ON reflections(entry_id);
CREATE INDEX IF NOT EXISTS idx_reflections_read ON reflections(is_read);
CREATE INDEX IF NOT EXISTS idx_reflections_processed ON reflections(processed_at DESC);
CREATE INDEX IF NOT EXISTS idx_themes_label ON themes(label);
CREATE INDEX IF NOT EXISTS idx_themes_freq ON themes(frequency DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_started ON processing_jobs(started_at DESC);
`;

export const MIGRATION_001_FTS5 = `
CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(body, content='journal_entries', content_rowid='rowid');
CREATE VIRTUAL TABLE IF NOT EXISTS reflections_fts USING fts5(summary, content='reflections', content_rowid='rowid');
`;

export const MIGRATION_001_TRIGGERS = `
CREATE TRIGGER IF NOT EXISTS trg_entries_updated AFTER UPDATE ON journal_entries FOR EACH ROW
BEGIN UPDATE journal_entries SET updated_at = strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime') WHERE id = NEW.id; END;

CREATE TRIGGER IF NOT EXISTS trg_reflections_updated AFTER UPDATE ON reflections FOR EACH ROW
BEGIN UPDATE reflections SET updated_at = strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime') WHERE id = NEW.id; END;
`;

export const MIGRATION_001_FTS_TRIGGERS = `
CREATE TRIGGER IF NOT EXISTS trg_entries_fts_insert AFTER INSERT ON journal_entries
BEGIN INSERT INTO entries_fts(rowid, body) VALUES (NEW.rowid, NEW.body); END;

CREATE TRIGGER IF NOT EXISTS trg_entries_fts_update AFTER UPDATE OF body ON journal_entries
BEGIN UPDATE entries_fts SET body = NEW.body WHERE rowid = NEW.rowid; END;
`;

export const MIGRATION_001_SEED = `
INSERT OR IGNORE INTO model_configs (id, model_name, hf_id, filename, parameter_count, download_size_bytes, disk_size_bytes, min_ram_bytes, is_primary)
VALUES ('qwen3-4b', 'Qwen3-4B', 'Qwen/Qwen3-4B-GGUF', 'qwen3-4b-q4_k_m.gguf', 4.02, 2684354560, 2684354560, 4294967296, 1);

INSERT OR IGNORE INTO model_configs (id, model_name, hf_id, filename, parameter_count, download_size_bytes, disk_size_bytes, min_ram_bytes, is_primary)
VALUES ('smollm3-3b', 'SmolLM3-3B', 'SmolLM/SmolLM3-3B-GGUF', 'smollm3-3b-q4_k_m.gguf', 3.0, 1717986918, 1717986918, 3221225472, 0);

INSERT OR IGNORE INTO user_settings (id) VALUES ('default');
`;

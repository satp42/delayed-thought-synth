// T004: TypeScript type definitions for all 6 database entities
// Matches the SQL schema from design.pragmatic.md Section 4

export type ProcessingStatus =
  | 'pending'
  | 'processing'
  | 'processed'
  | 'skipped'
  | 'failed';

export type QuantizationPref = 'auto' | '4bit' | '8bit';

export type DownloadState =
  | 'not_downloaded'
  | 'downloading'
  | 'downloaded'
  | 'failed'
  | 'verifying';

export type JobTermination =
  | 'completed'
  | 'unplugged'
  | 'memory_pressure'
  | 'low_battery'
  | 'task_expired'
  | 'error';

export interface JournalEntryRow {
  id: string;
  body: string;
  word_count: number;
  char_count: number;
  processing_status: ProcessingStatus;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  timezone: string;
}

export interface ReflectionRow {
  id: string;
  entry_id: string;
  summary: string;
  themes_json: string;
  questions_json: string;
  model_used: string;
  quantization: string;
  is_read: number;
  processed_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ThemeRow {
  id: string;
  label: string;
  frequency: number;
  first_seen_at: string;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export interface ProcessingJobRow {
  id: string;
  started_at: string;
  completed_at: string | null;
  entries_queued: number;
  entries_done: number;
  entries_failed: number;
  model_used: string;
  quantization: string;
  battery_start: number | null;
  battery_end: number | null;
  termination: JobTermination;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSettingsRow {
  id: string;
  processing_threshold: number;
  quantization_pref: QuantizationPref;
  cloud_sync_enabled: number;
  onboarding_completed: number;
  selected_model_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ModelConfigRow {
  id: string;
  model_name: string;
  hf_id: string;
  filename: string;
  parameter_count: number;
  download_size_bytes: number;
  disk_size_bytes: number;
  min_ram_bytes: number;
  download_state: DownloadState;
  download_progress: number;
  local_path: string | null;
  is_primary: number;
  created_at: string;
  updated_at: string;
}

// Junction table type
export interface EntryThemeRow {
  entry_id: string;
  theme_id: string;
}

/**
 * Interface for the database adapter.
 * In production this wraps expo-sqlite, in tests this wraps better-sqlite3.
 * This abstraction allows repositories to work in both environments.
 */
export interface DatabaseAdapter {
  prepare(sql: string): {
    get(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
    run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  };
}

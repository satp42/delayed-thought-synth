// T033: SettingsService
// Syncs settings between MMKV-backed Zustand store and SQLite user_settings table.
// Reads from SQLite on app launch, writes to both MMKV (via store) and SQLite on update.

import type { DatabaseAdapter } from '../types/database.types';
import type { UserSettingsRow, QuantizationPref } from '../types/database.types';

export class SettingsService {
  constructor(private readonly db: DatabaseAdapter) {}

  /**
   * Reads settings from SQLite.
   * Call this on app launch to load persisted settings.
   * Returns the settings row or null if not found.
   */
  readSettings(): UserSettingsRow | null {
    const row = this.db
      .prepare("SELECT * FROM user_settings WHERE id = 'default'")
      .get() as UserSettingsRow | undefined;

    return row ?? null;
  }

  /**
   * Updates a specific setting in the SQLite user_settings table.
   * The caller is responsible for also updating the Zustand store (MMKV).
   *
   * Supported keys: 'processing_threshold', 'quantization_pref',
   * 'cloud_sync_enabled', 'onboarding_completed', 'selected_model_id'
   */
  updateSetting(key: string, value: string | number | null): void {
    // Validate the key to prevent SQL injection
    const allowedKeys = [
      'processing_threshold',
      'quantization_pref',
      'cloud_sync_enabled',
      'onboarding_completed',
      'selected_model_id',
    ];

    if (!allowedKeys.includes(key)) {
      throw new Error(`SettingsService: Unknown setting key '${key}'`);
    }

    this.db
      .prepare(`UPDATE user_settings SET ${key} = ? WHERE id = 'default'`)
      .run(value);
  }

  /**
   * Updates processing threshold in SQLite.
   */
  updateThreshold(threshold: number): void {
    this.updateSetting('processing_threshold', threshold);
  }

  /**
   * Updates quantization preference in SQLite.
   */
  updateQuantization(pref: QuantizationPref): void {
    this.updateSetting('quantization_pref', pref);
  }
}

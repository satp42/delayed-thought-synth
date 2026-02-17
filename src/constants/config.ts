// T010: App config constants
// Processing thresholds, auto-save timing, and battery limits

/** Debounce interval for auto-save in milliseconds */
export const AUTO_SAVE_DEBOUNCE_MS = 2000;

/** Default hour (24h format) after which overnight processing begins */
export const PROCESSING_THRESHOLD_DEFAULT = 23;

/** Minimum number of meaningful words required for an entry to be processed */
export const MIN_WORDS_FOR_PROCESSING = 10;

/** Maximum time allowed for a single inference call in milliseconds */
export const INFERENCE_TIMEOUT_MS = 180_000;

/** Minimum battery level (0-1) required to start processing */
export const BATTERY_MIN_THRESHOLD = 0.2;

/** Battery level (0-1) at which processing can resume after being paused */
export const BATTERY_RESUME_THRESHOLD = 0.3;

/** Maximum number of words allowed in a single journal entry */
export const MAX_ENTRY_WORDS = 20_000;

/** Background task identifier for iOS BGProcessingTask */
export const BACKGROUND_TASK_NAME = 'com.delayedthoughtsynth.processing';

/** Database name for SQLCipher */
export const DATABASE_NAME = 'nightsynth.db';

/** Key name for encryption key in SecureStore */
export const ENCRYPTION_KEY_ALIAS = 'nightsynth-db-key';

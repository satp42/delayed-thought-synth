// T012: Date utility functions
// Formatting, timezone detection, and threshold checking

/**
 * Formats an ISO date string for display as a human-readable date.
 * Example: "February 15, 2026"
 */
export const formatDate = (isoString: string): string => {
  const date = new Date(isoString);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

/**
 * Formats an ISO date string as a processing time.
 * Example: "Processed at 2:34 AM"
 */
export const formatProcessingTime = (isoString: string): string => {
  const date = new Date(isoString);
  const timeStr = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `Processed at ${timeStr}`;
};

/**
 * Returns the current IANA timezone string.
 * Example: "America/New_York"
 */
export const getTimezone = (): string => {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
};

/**
 * Checks if the current local hour is at or after the given threshold hour.
 * Used to determine if it's time for overnight processing to begin.
 * Handles the case where threshold is before midnight (e.g., 23 means 11 PM).
 */
export const isAfterThreshold = (thresholdHour: number): boolean => {
  const now = new Date();
  const currentHour = now.getHours();
  return currentHour >= thresholdHour;
};

/**
 * Returns today's date as a YYYY-MM-DD string in local time.
 * Used for querying today's journal entries.
 */
export const getTodayDateString = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Returns the current timestamp in local ISO format matching SQLite's
 * strftime('%Y-%m-%dT%H:%M:%f', 'now', 'localtime').
 * Format: YYYY-MM-DDTHH:MM:SS.mmm
 *
 * All repositories MUST use this function for consistent timestamps.
 */
export const nowTimestamp = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const ms = String(now.getMilliseconds()).padStart(3, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${ms}`;
};

/**
 * Generates a random hex ID matching SQLite's lower(hex(randomblob(16))).
 * Used by all repositories for consistent ID generation.
 */
export const generateId = (): string => {
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

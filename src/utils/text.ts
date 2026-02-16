// T011: Text utility functions
// Word counting, character counting, and processing eligibility

import { MIN_WORDS_FOR_PROCESSING } from '../constants/config';

/**
 * Counts meaningful words in text, excluding whitespace-only and punctuation-only tokens.
 * Splits on whitespace and filters out tokens that contain no alphanumeric characters.
 */
export const countWords = (text: string): number => {
  if (!text || text.trim().length === 0) {
    return 0;
  }

  return text
    .trim()
    .split(/\s+/)
    .filter((token) => /[a-zA-Z0-9\u00C0-\u024F\u0400-\u04FF\u4e00-\u9fff]/.test(token))
    .length;
};

/**
 * Counts all characters in the text, including whitespace and special characters.
 */
export const countChars = (text: string): number => {
  return text.length;
};

/**
 * Checks whether the text has fewer meaningful words than the minimum required for processing.
 * Returns true if the text is too short to be processed by the AI model.
 */
export const isTooShortForProcessing = (text: string): boolean => {
  return countWords(text) < MIN_WORDS_FOR_PROCESSING;
};

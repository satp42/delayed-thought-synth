// T016: Unit tests for text utility functions
// Tests countWords, countChars, and isTooShortForProcessing

import { countWords, countChars, isTooShortForProcessing } from '../../src/utils/text';

describe('countWords', () => {
  it('should count words in normal text', () => {
    expect(countWords('hello world')).toBe(2);
    expect(countWords('The quick brown fox jumps over the lazy dog')).toBe(9);
  });

  it('should return 0 for empty string', () => {
    expect(countWords('')).toBe(0);
  });

  it('should return 0 for whitespace-only string', () => {
    expect(countWords('   ')).toBe(0);
    expect(countWords('\t\n  \r')).toBe(0);
  });

  it('should return 0 for punctuation-only string', () => {
    expect(countWords('... --- !!!')).toBe(0);
    expect(countWords(',,, ;;; ???')).toBe(0);
  });

  it('should count words with mixed punctuation and text', () => {
    expect(countWords('hello, world!')).toBe(2);
    expect(countWords("it's a beautiful day.")).toBe(4);
  });

  it('should handle unicode text', () => {
    expect(countWords('cafe resume')).toBe(2);
    expect(countWords('hello world')).toBe(2);
  });

  it('should handle multiple spaces between words', () => {
    expect(countWords('hello    world')).toBe(2);
    expect(countWords('  hello   world  ')).toBe(2);
  });

  it('should handle very long text', () => {
    const longText = Array(1000).fill('word').join(' ');
    expect(countWords(longText)).toBe(1000);
  });

  it('should handle single word', () => {
    expect(countWords('hello')).toBe(1);
  });

  it('should handle newlines and tabs as separators', () => {
    expect(countWords('hello\nworld\tthere')).toBe(3);
  });
});

describe('countChars', () => {
  it('should count all characters including whitespace', () => {
    expect(countChars('hello world')).toBe(11);
  });

  it('should return 0 for empty string', () => {
    expect(countChars('')).toBe(0);
  });

  it('should count spaces', () => {
    expect(countChars('   ')).toBe(3);
  });

  it('should count special characters', () => {
    expect(countChars('hello!')).toBe(6);
  });

  it('should count unicode characters', () => {
    expect(countChars('abc')).toBe(3);
  });
});

describe('isTooShortForProcessing', () => {
  it('should return true for empty text', () => {
    expect(isTooShortForProcessing('')).toBe(true);
  });

  it('should return true for text with fewer than MIN_WORDS_FOR_PROCESSING words', () => {
    // MIN_WORDS_FOR_PROCESSING = 10
    expect(isTooShortForProcessing('one two three four five six seven eight nine')).toBe(true);
  });

  it('should return false for text with exactly MIN_WORDS_FOR_PROCESSING words', () => {
    expect(isTooShortForProcessing('one two three four five six seven eight nine ten')).toBe(false);
  });

  it('should return false for text with more than MIN_WORDS_FOR_PROCESSING words', () => {
    expect(isTooShortForProcessing('one two three four five six seven eight nine ten eleven twelve')).toBe(false);
  });

  it('should return true for whitespace-only text', () => {
    expect(isTooShortForProcessing('    \n\t   ')).toBe(true);
  });

  it('should return true for punctuation-only text', () => {
    expect(isTooShortForProcessing('... !!! ??? --- *** $$$ %%% ^^^ &&& (((')).toBe(true);
  });
});

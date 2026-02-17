// T014: Test fixtures for journal entries
// 5 sample entries varying in length, processing status, and dates

import type { JournalEntryRow, ProcessingStatus } from '../../src/types/database.types';

// Helper to generate words of a specific count
const generateWords = (count: number): string => {
  const words = [
    'the', 'quick', 'brown', 'fox', 'jumps', 'over', 'lazy', 'dog',
    'today', 'feeling', 'grateful', 'thinking', 'about', 'life',
    'morning', 'coffee', 'sunshine', 'walk', 'nature', 'peace',
    'reflection', 'growth', 'journey', 'moment', 'breathe',
    'wonder', 'dream', 'hope', 'love', 'strength',
    'challenge', 'overcome', 'learn', 'discover', 'create',
    'beauty', 'kindness', 'patience', 'courage', 'wisdom',
  ];
  const result: string[] = [];
  for (let i = 0; i < count; i++) {
    result.push(words[i % words.length]);
  }
  return result.join(' ');
};

// Short entry - 50 words, pending, today
export const shortEntry: JournalEntryRow = {
  id: 'entry-short-50',
  body: generateWords(50),
  word_count: 50,
  char_count: generateWords(50).length,
  processing_status: 'pending' as ProcessingStatus,
  created_at: new Date().toISOString().replace('Z', ''),
  updated_at: new Date().toISOString().replace('Z', ''),
  deleted_at: null,
  timezone: 'America/New_York',
};

// Medium entry - 200 words, processed, yesterday
export const mediumEntry: JournalEntryRow = {
  id: 'entry-medium-200',
  body: generateWords(200),
  word_count: 200,
  char_count: generateWords(200).length,
  processing_status: 'processed' as ProcessingStatus,
  created_at: (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().replace('Z', '');
  })(),
  updated_at: (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toISOString().replace('Z', '');
  })(),
  deleted_at: null,
  timezone: 'America/Chicago',
};

// Standard entry - 500 words, pending, 3 days ago
export const standardEntry: JournalEntryRow = {
  id: 'entry-standard-500',
  body: generateWords(500),
  word_count: 500,
  char_count: generateWords(500).length,
  processing_status: 'pending' as ProcessingStatus,
  created_at: (() => {
    const d = new Date();
    d.setDate(d.getDate() - 3);
    return d.toISOString().replace('Z', '');
  })(),
  updated_at: (() => {
    const d = new Date();
    d.setDate(d.getDate() - 3);
    return d.toISOString().replace('Z', '');
  })(),
  deleted_at: null,
  timezone: 'America/Los_Angeles',
};

// Long entry - 2000 words, skipped, week ago
export const longEntry: JournalEntryRow = {
  id: 'entry-long-2000',
  body: generateWords(2000),
  word_count: 2000,
  char_count: generateWords(2000).length,
  processing_status: 'skipped' as ProcessingStatus,
  created_at: (() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().replace('Z', '');
  })(),
  updated_at: (() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().replace('Z', '');
  })(),
  deleted_at: null,
  timezone: 'Europe/London',
};

// Very long entry - 5000 words, processed, month ago
export const veryLongEntry: JournalEntryRow = {
  id: 'entry-verylong-5000',
  body: generateWords(5000),
  word_count: 5000,
  char_count: generateWords(5000).length,
  processing_status: 'processed' as ProcessingStatus,
  created_at: (() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().replace('Z', '');
  })(),
  updated_at: (() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().replace('Z', '');
  })(),
  deleted_at: null,
  timezone: 'Asia/Tokyo',
};

export const sampleEntries: JournalEntryRow[] = [
  shortEntry,
  mediumEntry,
  standardEntry,
  longEntry,
  veryLongEntry,
];

export const pendingEntries = sampleEntries.filter(
  (e) => e.processing_status === 'pending'
);

export const processedEntries = sampleEntries.filter(
  (e) => e.processing_status === 'processed'
);

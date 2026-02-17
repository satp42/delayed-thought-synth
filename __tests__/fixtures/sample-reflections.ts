// T015: Test fixtures for reflections
// 3 sample reflection outputs (well-formed, malformed, truncated) plus parsed objects

import type { ReflectionRow } from '../../src/types/database.types';
import type { ReflectionOutput } from '../../src/types/service.types';

// Well-formed raw output with all SUMMARY/THEMES/QUESTIONS headers
export const wellFormedRawOutput = `SUMMARY:
Today's entry reveals a deep sense of gratitude and mindfulness. You took time to appreciate the small moments - the morning coffee, the walk in nature, and the quiet evening. There's a beautiful thread of intentional living woven throughout your words.

THEMES:
gratitude, mindfulness, nature, self-care, intentional living

QUESTIONS:
- What specific moment today brought you the most peace?
- How might you create more space for these quiet moments in your busy schedule?
- What would it look like to carry this sense of gratitude into tomorrow?`;

// Malformed output - missing QUESTIONS header
export const malformedRawOutput = `SUMMARY:
You wrote about feeling overwhelmed with work deadlines. There's tension between wanting to do everything well and accepting limitations.

THEMES:
stress, work-life balance, perfectionism

Some additional thoughts about your journey and how you might find balance moving forward. Consider taking breaks more often.`;

// Truncated output - cut off mid-sentence
export const truncatedRawOutput = `SUMMARY:
Your reflection on the changing seasons mirrors an inner transformation. The metaphor of autumn leaves letting go resonates with your current experience of

THEMES:
change, letting go, seasons, transformation

QUESTIONS:
- What are you`;

// Parsed ReflectionOutput objects

export const wellFormedReflection: ReflectionOutput = {
  summary:
    "Today's entry reveals a deep sense of gratitude and mindfulness. You took time to appreciate the small moments - the morning coffee, the walk in nature, and the quiet evening. There's a beautiful thread of intentional living woven throughout your words.",
  themes: ['gratitude', 'mindfulness', 'nature', 'self-care', 'intentional living'],
  questions: [
    'What specific moment today brought you the most peace?',
    'How might you create more space for these quiet moments in your busy schedule?',
    'What would it look like to carry this sense of gratitude into tomorrow?',
  ],
  rawText: wellFormedRawOutput,
  modelUsed: 'Qwen3-4B',
  inferenceTimeMs: 45000,
};

export const malformedReflection: ReflectionOutput = {
  summary:
    'You wrote about feeling overwhelmed with work deadlines. There\'s tension between wanting to do everything well and accepting limitations.',
  themes: ['stress', 'work-life balance', 'perfectionism'],
  questions: [],
  rawText: malformedRawOutput,
  modelUsed: 'Qwen3-4B',
  inferenceTimeMs: 38000,
};

export const truncatedReflection: ReflectionOutput = {
  summary:
    'Your reflection on the changing seasons mirrors an inner transformation. The metaphor of autumn leaves letting go resonates with your current experience of',
  themes: ['change', 'letting go', 'seasons', 'transformation'],
  questions: ['What are you'],
  rawText: truncatedRawOutput,
  modelUsed: 'SmolLM3-3B',
  inferenceTimeMs: 52000,
};

// Sample ReflectionRow entries for database tests

export const sampleReflectionRow: ReflectionRow = {
  id: 'reflection-001',
  entry_id: 'entry-medium-200',
  summary: wellFormedReflection.summary,
  themes_json: JSON.stringify(wellFormedReflection.themes),
  questions_json: JSON.stringify(wellFormedReflection.questions),
  model_used: 'Qwen3-4B',
  quantization: 'q4_k_m',
  is_read: 0,
  processed_at: '2026-02-15T02:34:00.000',
  created_at: '2026-02-15T02:34:00.000',
  updated_at: '2026-02-15T02:34:00.000',
  deleted_at: null,
};

export const readReflectionRow: ReflectionRow = {
  id: 'reflection-002',
  entry_id: 'entry-verylong-5000',
  summary: malformedReflection.summary,
  themes_json: JSON.stringify(malformedReflection.themes),
  questions_json: JSON.stringify(malformedReflection.questions),
  model_used: 'Qwen3-4B',
  quantization: 'q4_k_m',
  is_read: 1,
  processed_at: '2026-02-14T03:15:00.000',
  created_at: '2026-02-14T03:15:00.000',
  updated_at: '2026-02-14T03:15:00.000',
  deleted_at: null,
};

export const sampleReflectionRows: ReflectionRow[] = [
  sampleReflectionRow,
  readReflectionRow,
];

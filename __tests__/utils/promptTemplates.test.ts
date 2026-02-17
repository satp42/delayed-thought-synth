// T049: Unit tests for prompt template building and output parsing
// Tests buildReflectionPrompt and parseReflectionOutput

import { buildReflectionPrompt, parseReflectionOutput } from '../../src/utils/promptTemplates';
import {
  wellFormedRawOutput,
  malformedRawOutput,
  truncatedRawOutput,
} from '../fixtures/sample-reflections';

describe('buildReflectionPrompt', () => {
  it('should return a PromptPair with system and user prompts', () => {
    const result = buildReflectionPrompt('Today was a good day.', 'February 15, 2026');
    expect(result).toHaveProperty('system');
    expect(result).toHaveProperty('user');
    expect(typeof result.system).toBe('string');
    expect(typeof result.user).toBe('string');
  });

  it('should include the entry body in the user prompt', () => {
    const entryBody = 'I went for a walk in the park and felt at peace.';
    const result = buildReflectionPrompt(entryBody, 'February 15, 2026');
    expect(result.user).toContain(entryBody);
  });

  it('should include the entry date in the user prompt', () => {
    const entryDate = 'February 15, 2026';
    const result = buildReflectionPrompt('Some text', entryDate);
    expect(result.user).toContain(entryDate);
  });

  it('should include FR-054 warm/empathetic tone guidance in system prompt', () => {
    const result = buildReflectionPrompt('Some text', 'February 15, 2026');
    // FR-054 specifies warm, empathetic, gently insightful tone
    expect(result.system).toContain('warm');
    expect(result.system).toContain('empathetic');
    expect(result.system).toContain('gently insightful');
    expect(result.system).toContain('thoughtful journaling companion');
  });

  it('should include anti-pattern guidance in system prompt', () => {
    const result = buildReflectionPrompt('Some text', 'February 15, 2026');
    expect(result.system).toContain('DO NOT use clinical');
    expect(result.system).toContain('DO NOT diagnose');
  });

  it('should specify output format with SUMMARY/THEMES/QUESTIONS headers', () => {
    const result = buildReflectionPrompt('Some text', 'February 15, 2026');
    expect(result.system).toContain('SUMMARY:');
    expect(result.system).toContain('THEMES:');
    expect(result.system).toContain('QUESTIONS:');
  });

  it('should instruct to use "you" language', () => {
    const result = buildReflectionPrompt('Some text', 'February 15, 2026');
    expect(result.system).toContain('"you" language');
  });
});

describe('parseReflectionOutput', () => {
  describe('well-formed output', () => {
    it('should correctly split into summary/themes/questions', () => {
      const result = parseReflectionOutput(wellFormedRawOutput);

      expect(result.summary).toContain('deep sense of gratitude');
      expect(result.summary).toContain('mindfulness');
      expect(result.themes).toHaveLength(5);
      expect(result.themes).toContain('gratitude');
      expect(result.themes).toContain('mindfulness');
      expect(result.themes).toContain('nature');
      expect(result.themes).toContain('self-care');
      expect(result.themes).toContain('intentional living');
      expect(result.questions).toHaveLength(3);
      expect(result.questions[0]).toContain('most peace');
      expect(result.questions[1]).toContain('quiet moments');
      expect(result.questions[2]).toContain('gratitude into tomorrow');
    });
  });

  describe('malformed output (missing headers)', () => {
    it('should handle missing QUESTIONS header with fallback', () => {
      const result = parseReflectionOutput(malformedRawOutput);

      // Summary should be parsed correctly
      expect(result.summary).toContain('feeling overwhelmed');
      // Themes should still be parsed
      expect(result.themes).toHaveLength(3);
      expect(result.themes).toContain('stress');
      expect(result.themes).toContain('work-life balance');
      expect(result.themes).toContain('perfectionism');
      // Questions should be empty since the QUESTIONS header is missing
      expect(result.questions).toHaveLength(0);
    });
  });

  describe('truncated output', () => {
    it('should handle truncated output gracefully', () => {
      const result = parseReflectionOutput(truncatedRawOutput);

      // Summary should contain whatever was parsed (may be truncated)
      expect(result.summary.length).toBeGreaterThan(0);
      expect(result.summary).toContain('changing seasons');
      // Themes should still parse
      expect(result.themes.length).toBeGreaterThan(0);
      expect(result.themes).toContain('change');
      // Questions may be partially parsed
      expect(result.questions.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('empty themes/questions', () => {
    it('should return empty arrays when themes section is empty', () => {
      const output = `SUMMARY:
You wrote about a quiet day.

THEMES:

QUESTIONS:
- What stood out to you?`;

      const result = parseReflectionOutput(output);
      expect(result.summary).toContain('quiet day');
      expect(result.themes).toHaveLength(0);
      expect(result.questions).toHaveLength(1);
    });

    it('should return empty array when questions say "None"', () => {
      const output = `SUMMARY:
You reflected on the day.

THEMES:
- gratitude

QUESTIONS:
None`;

      const result = parseReflectionOutput(output);
      expect(result.summary).toContain('reflected on the day');
      expect(result.themes).toHaveLength(1);
      expect(result.questions).toHaveLength(0);
    });

    it('should return empty arrays for empty themes and questions', () => {
      const output = `SUMMARY:
A simple day.

THEMES:

QUESTIONS:
`;

      const result = parseReflectionOutput(output);
      expect(result.summary).toContain('simple day');
      expect(result.themes).toHaveLength(0);
      expect(result.questions).toHaveLength(0);
    });
  });

  describe('fallback behavior', () => {
    it('should use entire text as summary when no headers found', () => {
      const rawText = 'This is just a plain response without any headers.';
      const result = parseReflectionOutput(rawText);

      expect(result.summary).toBe(rawText);
      expect(result.themes).toHaveLength(0);
      expect(result.questions).toHaveLength(0);
    });

    it('should handle empty string', () => {
      const result = parseReflectionOutput('');
      expect(result.summary).toBe('');
      expect(result.themes).toHaveLength(0);
      expect(result.questions).toHaveLength(0);
    });

    it('should handle whitespace-only string', () => {
      const result = parseReflectionOutput('   \n\t  ');
      expect(result.summary).toBe('');
      expect(result.themes).toHaveLength(0);
      expect(result.questions).toHaveLength(0);
    });
  });

  describe('comma-separated themes', () => {
    it('should parse comma-separated themes', () => {
      const output = `SUMMARY:
You explored several ideas.

THEMES:
gratitude, mindfulness, nature, self-care, intentional living

QUESTIONS:
- What brought you joy?`;

      const result = parseReflectionOutput(output);
      expect(result.themes).toHaveLength(5);
      expect(result.themes).toContain('gratitude');
      expect(result.themes).toContain('intentional living');
    });
  });

  describe('bulleted themes', () => {
    it('should parse bulleted themes with dashes', () => {
      const output = `SUMMARY:
A thoughtful entry.

THEMES:
- growth
- resilience
- hope

QUESTIONS:
None`;

      const result = parseReflectionOutput(output);
      expect(result.themes).toHaveLength(3);
      expect(result.themes).toContain('growth');
      expect(result.themes).toContain('resilience');
      expect(result.themes).toContain('hope');
    });
  });
});

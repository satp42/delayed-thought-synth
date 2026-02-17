// T051: Prompt templates for reflection generation
// buildReflectionPrompt(entryBody, entryDate) returning {system, user} PromptPair
// parseReflectionOutput(rawText) splitting on section headers with regex

import type { PromptPair } from '../types/service.types';

/**
 * System prompt encoding FR-054 warm/empathetic tone guidance.
 * Specifies exact output format with SUMMARY:/THEMES:/QUESTIONS: headers.
 * Includes anti-patterns (no clinical/diagnostic language).
 */
const SYSTEM_PROMPT = `You are a thoughtful journaling companion. You have been given a journal entry to reflect on. Take your time — this person wrote their thoughts down and deserves a considered response, not a quick reply.

Your tone is warm, empathetic, and gently insightful — like a wise friend who has spent time thinking about what was shared before responding. You speak directly to the writer using "you" language.

DO NOT use clinical, diagnostic, or overly formal language.
DO NOT diagnose mental health conditions or prescribe treatments.
DO use accessible, human language for themes (e.g., "navigating change" not "transition-related cognitive restructuring").

Respond in EXACTLY this format:

SUMMARY:
[Write 2-4 sentences summarizing the key ideas. Use "You explored..." or "You reflected on..." rather than "The subject discusses..."]

THEMES:
- [theme 1]
- [theme 2]
[List 1-5 themes as short, accessible phrases]

QUESTIONS:
- [question 1]
- [question 2]
[List 0-3 open-ended, gentle questions for deeper reflection.
Example: "What might it look like to give yourself more space for that?"
Write "None" if the entry does not naturally invite questions.]`;

/**
 * Builds a prompt pair for reflection generation.
 *
 * @param entryBody - The full text of the journal entry
 * @param entryDate - The date the entry was written (for context)
 * @returns A PromptPair with system and user prompts
 */
export const buildReflectionPrompt = (
  entryBody: string,
  entryDate: string
): PromptPair => {
  const userPrompt = `Here is a journal entry written on ${entryDate}:\n\n${entryBody}`;

  return {
    system: SYSTEM_PROMPT,
    user: userPrompt,
  };
};

/**
 * Parsed output from the reflection model.
 * Contains extracted summary, themes, and questions.
 */
export interface ParsedReflection {
  summary: string;
  themes: string[];
  questions: string[];
}

/**
 * Parses raw text output from the model into structured reflection data.
 * Splits on SUMMARY:/THEMES:/QUESTIONS: section headers using regex.
 * Falls back to using entire text as summary if parsing fails.
 *
 * @param rawText - Raw text output from the model
 * @returns Parsed reflection with summary, themes, and questions
 */
export const parseReflectionOutput = (rawText: string): ParsedReflection => {
  const trimmedText = rawText.trim();

  if (!trimmedText) {
    return {
      summary: '',
      themes: [],
      questions: [],
    };
  }

  // Check if the text has any section headers at all
  const hasSummaryHeader = /^SUMMARY:/im.test(trimmedText);

  // If we can't find the SUMMARY header, use entire text as fallback
  if (!hasSummaryHeader) {
    return {
      summary: trimmedText,
      themes: [],
      questions: [],
    };
  }

  // Split text into sections by finding header positions
  // Headers are: SUMMARY:, THEMES:, QUESTIONS:
  const headerPattern = /^(SUMMARY|THEMES|QUESTIONS):\s*$/im;
  const lines = trimmedText.split('\n');

  const sections: Record<string, string> = {};
  let currentHeader: string | null = null;
  let currentContent: string[] = [];

  for (const line of lines) {
    const headerMatch = line.trim().match(/^(SUMMARY|THEMES|QUESTIONS):$/i);
    if (headerMatch) {
      // Save previous section
      if (currentHeader) {
        sections[currentHeader] = currentContent.join('\n').trim();
      }
      currentHeader = headerMatch[1].toUpperCase();
      currentContent = [];
    } else if (currentHeader) {
      currentContent.push(line);
    }
  }
  // Save last section
  if (currentHeader) {
    sections[currentHeader] = currentContent.join('\n').trim();
  }

  // If line-based header detection didn't work (headers may have content on same line),
  // fall back to regex splitting
  if (!sections['SUMMARY']) {
    return parseWithRegex(trimmedText);
  }

  const summary = sections['SUMMARY'] ?? '';
  const themes = parseListItems(sections['THEMES'] ?? '');
  const questions = parseQuestions(sections['QUESTIONS'] ?? '');

  return {
    summary,
    themes,
    questions,
  };
};

/**
 * Fallback regex-based parsing when headers have content on the same line.
 */
const parseWithRegex = (text: string): ParsedReflection => {
  // Use regex to find sections where content follows header on same line
  const summaryMatch = text.match(
    /SUMMARY:\s*([\s\S]*?)(?=\n\s*THEMES:|\n\s*QUESTIONS:|$)/i
  );

  const themesMatch = text.match(
    /THEMES:\s*([\s\S]*?)(?=\n\s*QUESTIONS:|$)/i
  );

  const questionsMatch = text.match(
    /QUESTIONS:\s*([\s\S]*?)$/i
  );

  if (!summaryMatch) {
    return {
      summary: text,
      themes: [],
      questions: [],
    };
  }

  return {
    summary: summaryMatch[1].trim(),
    themes: parseListItems(themesMatch?.[1] ?? ''),
    questions: parseQuestions(questionsMatch?.[1] ?? ''),
  };
};

/**
 * Parses a section of text containing bulleted list items into an array of strings.
 * Handles both "- item" and "item, item" formats.
 * Stops at the first blank line to avoid capturing extraneous content.
 */
const parseListItems = (text: string): string[] => {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }

  // Split into lines and process
  const allLines = trimmed.split('\n').map((line) => line.trim());

  // Check if it's a bulleted list (lines starting with - or *)
  const bulletLines = allLines.filter(
    (line) => line.startsWith('-') || line.startsWith('*')
  );

  if (bulletLines.length > 0) {
    return bulletLines
      .map((line) => line.replace(/^[-*]\s*/, '').trim())
      .filter((item) => item.length > 0);
  }

  // For comma-separated items, only use content before the first blank line
  // to avoid capturing extraneous paragraphs
  const contentBeforeBlankLine: string[] = [];
  for (const line of allLines) {
    if (line === '') {
      break;
    }
    contentBeforeBlankLine.push(line);
  }

  const contentText = contentBeforeBlankLine.join(' ').trim();
  if (!contentText) {
    return [];
  }

  // Try comma-separated
  const commaItems = contentText
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  if (commaItems.length > 1) {
    return commaItems;
  }

  // Single item or unparseable -- return as single-element array if non-empty
  if (contentText.length > 0) {
    return [contentText];
  }

  return [];
};

/**
 * Parses the questions section.
 * Returns empty array if "None" is specified.
 * Handles bulleted question lists.
 */
const parseQuestions = (text: string): string[] => {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }

  // Check for explicit "None" response
  if (/^none\.?$/i.test(trimmed)) {
    return [];
  }

  // Parse bulleted questions
  const bulletLines = trimmed
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('-') || line.startsWith('*'));

  if (bulletLines.length > 0) {
    return bulletLines
      .map((line) => line.replace(/^[-*]\s*/, '').trim())
      .filter((item) => item.length > 0);
  }

  // If there are no bullets but there's content, return it as a single question
  if (trimmed.length > 0 && !/^none/i.test(trimmed)) {
    return [trimmed];
  }

  return [];
};

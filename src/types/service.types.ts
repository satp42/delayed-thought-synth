// T005: Service interfaces and result types
// Matches design.pragmatic.md service contracts

export interface ProcessingResult {
  status: 'success' | 'no_pending' | 'skipped' | 'failed' | 'precondition_failed';
  entryId?: string;
  reflectionId?: string;
  reason?: string;
}

export interface ReflectionOutput {
  summary: string;
  themes: string[];
  questions: string[];
  rawText: string;
  modelUsed: string;
  inferenceTimeMs: number;
}

export interface ModelDownloadProgress {
  totalBytes: number;
  downloadedBytes: number;
  progress: number; // 0-1
  isResumable: boolean;
}

export interface InferenceParams {
  maxTokens: number;
  temperature: number;
  topP: number;
  stopSequences: string[];
  nGpuLayers: number;
  nCtx: number;
}

export interface PromptPair {
  system: string;
  user: string;
}

export type SaveStatus = 'not_saved' | 'saving' | 'saved';

export type DownloadStatus =
  | 'not_started'
  | 'downloading'
  | 'completed'
  | 'failed';

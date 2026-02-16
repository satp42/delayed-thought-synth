// T009: Model constants
// HuggingFace URLs, file sizes, filenames, inference parameters

import type { InferenceParams } from '../types/service.types';

export interface ModelDefinition {
  id: string;
  name: string;
  hfId: string;
  filename: string;
  parameterCount: number;
  downloadSizeBytes: number;
  diskSizeBytes: number;
  minRamBytes: number;
  isPrimary: boolean;
  downloadUrl: string;
  inferenceParams: InferenceParams;
}

export const MODELS: Record<string, ModelDefinition> = {
  'qwen3-4b': {
    id: 'qwen3-4b',
    name: 'Qwen3-4B',
    hfId: 'Qwen/Qwen3-4B-GGUF',
    filename: 'qwen3-4b-q4_k_m.gguf',
    parameterCount: 4.02,
    downloadSizeBytes: 2_684_354_560, // ~2.5GB
    diskSizeBytes: 2_684_354_560,
    minRamBytes: 4_294_967_296, // 4GB
    isPrimary: true,
    downloadUrl:
      'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/main/qwen3-4b-q4_k_m.gguf',
    inferenceParams: {
      maxTokens: 1024,
      temperature: 0.7,
      topP: 0.9,
      stopSequences: ['<|endoftext|>', '<|im_end|>'],
      nGpuLayers: 99, // Use all available GPU layers
      nCtx: 4096,
    },
  },
  'smollm3-3b': {
    id: 'smollm3-3b',
    name: 'SmolLM3-3B',
    hfId: 'SmolLM/SmolLM3-3B-GGUF',
    filename: 'smollm3-3b-q4_k_m.gguf',
    parameterCount: 3.0,
    downloadSizeBytes: 1_717_986_918, // ~1.7GB
    diskSizeBytes: 1_717_986_918,
    minRamBytes: 3_221_225_472, // 3GB
    isPrimary: false,
    downloadUrl:
      'https://huggingface.co/SmolLM/SmolLM3-3B-GGUF/resolve/main/smollm3-3b-q4_k_m.gguf',
    inferenceParams: {
      maxTokens: 1024,
      temperature: 0.7,
      topP: 0.9,
      stopSequences: ['<|endoftext|>', '<|im_end|>'],
      nGpuLayers: 99,
      nCtx: 4096,
    },
  },
} as const;

export const PRIMARY_MODEL_ID = 'qwen3-4b';
export const FALLBACK_MODEL_ID = 'smollm3-3b';

export const getModelById = (id: string): ModelDefinition | undefined =>
  MODELS[id];

export const getPrimaryModel = (): ModelDefinition => MODELS[PRIMARY_MODEL_ID];

export const getFallbackModel = (): ModelDefinition =>
  MODELS[FALLBACK_MODEL_ID];

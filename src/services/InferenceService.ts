// T052: InferenceService
// Wraps llama.rn for model loading, inference completion, and model release.
// This is a plain TypeScript class (NOT a React component).
// Background tasks call this directly without the React tree.

import { initLlama, type LlamaContext } from 'llama.rn';
import { INFERENCE_TIMEOUT_MS } from '../constants/config';

/**
 * Parameters for loading a model via llama.rn.
 */
export interface ModelLoadParams {
  /** Number of GPU layers to offload */
  nGpuLayers: number;
  /** Context window size in tokens */
  nCtx: number;
  /** Whether to use mlock to prevent swapping */
  useMlock: boolean;
}

/**
 * Parameters for running inference completion.
 */
export interface CompletionParams {
  maxTokens: number;
  temperature: number;
  topP: number;
  stopSequences: string[];
}

/**
 * InferenceService manages the lifecycle of a quantized LLM model via llama.rn.
 *
 * Key responsibilities:
 * - Load a GGUF model with configurable GPU layers and context window
 * - Run completion with system + user prompt pair
 * - Enforce INFERENCE_TIMEOUT_MS timeout on completions
 * - Release model context to free memory
 * - Track loaded state
 *
 * All public methods are wrapped in try-catch for safety.
 * Background tasks call this service directly outside the React tree.
 */
export class InferenceService {
  private context: LlamaContext | null = null;
  private modelPath: string | null = null;

  /**
   * Loads a GGUF model file and initializes the llama.rn context.
   *
   * @param modelPath - File path to the GGUF model
   * @param params - Model loading parameters (GPU layers, context size, mlock)
   * @throws Error if model loading fails
   */
  async loadModel(modelPath: string, params: ModelLoadParams): Promise<void> {
    try {
      // Release any existing context before loading new model
      if (this.context) {
        await this.release();
      }

      this.context = await initLlama({
        model: modelPath,
        n_ctx: params.nCtx,
        n_gpu_layers: params.nGpuLayers,
        use_mlock: params.useMlock,
      });

      this.modelPath = modelPath;
    } catch (error) {
      this.context = null;
      this.modelPath = null;
      throw error;
    }
  }

  /**
   * Runs inference completion with a system prompt and user prompt.
   * Enforces INFERENCE_TIMEOUT_MS timeout via Promise.race.
   *
   * @param systemPrompt - System prompt for model behavior
   * @param userPrompt - User prompt with the journal entry
   * @param params - Completion parameters (maxTokens, temperature, etc.)
   * @returns The generated text response
   * @throws Error with 'INFERENCE_TIMEOUT' if timeout exceeded
   * @throws Error if no model is loaded
   */
  async complete(
    systemPrompt: string,
    userPrompt: string,
    params: CompletionParams
  ): Promise<string> {
    if (!this.context) {
      throw new Error('No model loaded. Call loadModel() first.');
    }

    let timeoutId: ReturnType<typeof setTimeout>;

    try {
      const completionPromise = this.context.completion(
        {
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          n_predict: params.maxTokens,
          temperature: params.temperature,
          top_p: params.topP,
          stop: params.stopSequences,
        }
      );

      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error('INFERENCE_TIMEOUT'));
        }, INFERENCE_TIMEOUT_MS);
      });

      const result = await Promise.race([completionPromise, timeoutPromise]);
      clearTimeout(timeoutId!);

      return result.text;
    } catch (error) {
      clearTimeout(timeoutId!);
      throw error;
    }
  }

  /**
   * Releases the loaded model context to free memory.
   * Safe to call when no model is loaded (no-op).
   */
  async release(): Promise<void> {
    if (!this.context) {
      return;
    }

    try {
      await this.context.release();
    } catch {
      // Ignore release errors -- the context may already be invalid
    } finally {
      this.context = null;
      this.modelPath = null;
    }
  }

  /**
   * Returns whether a model is currently loaded and ready for inference.
   */
  isLoaded(): boolean {
    return this.context !== null;
  }

  /**
   * Returns the path of the currently loaded model, or null if none loaded.
   */
  getLoadedModelPath(): string | null {
    return this.modelPath;
  }
}

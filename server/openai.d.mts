import type { Connect } from 'vite';

export function openAiMiddleware(options?: {
  apiKey?: string;
  model?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  root?: string;
}): Connect.NextHandleFunction;

import type { Connect } from 'vite';

export function openAiMiddleware(options?: {
  apiKey?: string;
  model?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  openRouterApiKey?: string;
  openRouterModel?: string;
  syntxApiKey?: string;
  syntxModel?: string;
  syntxBaseUrl?: string;
  root?: string;
}): Connect.NextHandleFunction;

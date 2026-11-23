import type { Connect } from 'vite';

export function openAiMiddleware(options?: {
  apiKey?: string;
  model?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  openRouterApiKey?: string;
  openRouterModel?: string;
  nvidiaApiKey?: string;
  nvidiaModel?: string;
  nvidiaBaseUrl?: string;
  syntxApiKey?: string;
  syntxModel?: string;
  syntxBaseUrl?: string;
  customApiKey?: string;
  customModel?: string;
  customBaseUrl?: string;
  root?: string;
  fetchImpl?: typeof fetch;
}): Connect.NextHandleFunction;

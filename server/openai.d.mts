import type { Connect } from 'vite';

export function openAiMiddleware(options?: { apiKey?: string; model?: string }): Connect.NextHandleFunction;

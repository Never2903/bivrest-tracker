import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { openAiMiddleware } from './server/openai.mjs';

function assistant(): Plugin {
  const mount = ({ config, middlewares }: Pick<ViteDevServer, 'config' | 'middlewares'>) => {
    const env = loadEnv(config.mode, config.envDir, [
      'CROWN_OPENAI_',
      'CROWN_GEMINI_',
      'CROWN_OPENROUTER_',
      'CROWN_NVIDIA_',
      'CROWN_SYNTX_',
      'CROWN_CUSTOM_',
    ]);
    middlewares.use(openAiMiddleware({
      root: config.root,
      apiKey: env.CROWN_OPENAI_API_KEY, model: env.CROWN_OPENAI_MODEL,
      geminiApiKey: env.CROWN_GEMINI_API_KEY, geminiModel: env.CROWN_GEMINI_MODEL,
      openRouterApiKey: env.CROWN_OPENROUTER_API_KEY, openRouterModel: env.CROWN_OPENROUTER_MODEL,
      nvidiaApiKey: env.CROWN_NVIDIA_API_KEY, nvidiaModel: env.CROWN_NVIDIA_MODEL, nvidiaBaseUrl: env.CROWN_NVIDIA_BASE_URL,
      syntxApiKey: env.CROWN_SYNTX_API_KEY, syntxModel: env.CROWN_SYNTX_MODEL, syntxBaseUrl: env.CROWN_SYNTX_BASE_URL,
      customApiKey: env.CROWN_CUSTOM_API_KEY, customModel: env.CROWN_CUSTOM_MODEL, customBaseUrl: env.CROWN_CUSTOM_BASE_URL,
    }));
  };
  return {
    name: 'crown-local-assistant',
    configureServer: mount,
    configurePreviewServer: mount,
  };
}

export default defineConfig(({ mode }) => {
  const { VITE_SUPABASE_PUBLISHABLE_KEY: key } = loadEnv(mode, '.', 'VITE_SUPABASE_');
  if (key && !key.trim().startsWith('sb_publishable_')) {
    throw new Error('Для VITE_SUPABASE_PUBLISHABLE_KEY используйте Publishable key из Supabase с префиксом sb_publishable_.');
  }
  return {
    plugins: [react(), assistant()],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normalized = id.replace(/\\/g, '/');
            if (
              normalized.includes('/node_modules/react/') ||
              normalized.includes('/node_modules/react-dom/') ||
              normalized.includes('/node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (
              normalized.includes('/node_modules/framer-motion/') ||
              normalized.includes('/node_modules/motion-dom/') ||
              normalized.includes('/node_modules/motion-utils/')
            ) {
              return 'vendor-motion';
            }
          },
        },
      },
    },
  };
});

import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { openAiMiddleware } from './server/openai.mjs';

function assistant(): Plugin {
  const mount = ({ config, middlewares }: Pick<ViteDevServer, 'config' | 'middlewares'>) => {
    const env = loadEnv(config.mode, config.envDir, ['CROWN_OPENAI_', 'CROWN_GEMINI_']);
    middlewares.use(openAiMiddleware({
      root: config.root,
      apiKey: env.CROWN_OPENAI_API_KEY, model: env.CROWN_OPENAI_MODEL,
      geminiApiKey: env.CROWN_GEMINI_API_KEY, geminiModel: env.CROWN_GEMINI_MODEL,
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
  return { plugins: [react(), assistant()] };
});

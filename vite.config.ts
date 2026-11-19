import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { openAiMiddleware } from './server/openai.mjs';

function assistant(): Plugin {
  const mount = ({ config, middlewares }: Pick<ViteDevServer, 'config' | 'middlewares'>) => {
    const env = loadEnv(config.mode, config.envDir, 'CROWN_OPENAI_');
    middlewares.use(openAiMiddleware({ apiKey: env.CROWN_OPENAI_API_KEY, model: env.CROWN_OPENAI_MODEL }));
  };
  return {
    name: 'crown-local-assistant',
    configureServer: mount,
    configurePreviewServer: mount,
  };
}

export default defineConfig({
  plugins: [react(), assistant()],
});

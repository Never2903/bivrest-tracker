import { handleVercelAssistant } from '../../server/vercel-assistant.mjs';

export default function handler(req, res) {
  return handleVercelAssistant(req, res, '/api/assistant/key');
}

import { handleConfig } from '../server/config-endpoint.mjs';

export default function handler(req, res) {
  return handleConfig(req, res);
}

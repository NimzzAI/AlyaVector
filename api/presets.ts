import type { IncomingMessage, ServerResponse } from 'http';
import { CONVERSION_PRESETS } from '../src/lib/apiCore.js';

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

export default function handler(req: IncomingMessage, res: VercelRes) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ ok: false, error: 'Gunakan metode GET.' });
    return;
  }
  res.status(200).json({
    ok: true,
    presets: CONVERSION_PRESETS,
  });
}

import type { IncomingMessage, ServerResponse } from 'http';
import { MAX_IMAGE_BYTES } from '../src/lib/apiCore.js';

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
    service: 'AlyaVector API',
    version: '3.0.0',
    supportedFormats: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
    maxBytes: MAX_IMAGE_BYTES,
    outputFormats: ['json', 'xml', 'svg'],
    engines: process.env.PY_ENGINE_URL ? ['ts', 'python'] : ['ts'],
  });
}

import type { IncomingMessage, ServerResponse } from 'http';
import {
  MAX_IMAGE_BYTES,
  convertImageBuffer,
  decodeBase64Image,
  sanitizeFilename,
} from '../src/lib/apiCore.js';

interface VercelReq extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  send: (data: string | Buffer) => void;
}

async function readRawBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_IMAGE_BYTES + 4 * 1024 * 1024) {
      throw new Error('Ukuran payload melebihi batas maksimal 10 MB.');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(204).send('');
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(405).json({ ok: false, error: 'Gunakan metode POST untuk /api/convert.' });
    return;
  }

  try {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    const rawBuf = await readRawBody(req);
    const queryObj: Record<string, unknown> = {};
    if (req.query) {
      for (const [k, v] of Object.entries(req.query)) {
        queryObj[k] = Array.isArray(v) ? v[0] : v;
      }
    }

    let imageBuffer: Buffer;
    let rawOptions: Record<string, unknown> = { ...queryObj };
    let format = String(queryObj.format || 'json').toLowerCase();

    if (contentType.includes('application/json')) {
      const parsed = JSON.parse(rawBuf.toString('utf8')) as Record<string, unknown>;
      if (typeof parsed.imageBase64 !== 'string') {
        res.status(400).json({
          ok: false,
          error: 'Field "imageBase64" wajib diisi pada body JSON.',
        });
        return;
      }
      imageBuffer = decodeBase64Image(parsed.imageBase64);
      const nested =
        parsed.options && typeof parsed.options === 'object'
          ? (parsed.options as Record<string, unknown>)
          : {};
      rawOptions = { ...queryObj, ...parsed, ...nested };
      if (typeof parsed.format === 'string') {
        format = parsed.format.toLowerCase();
      }
    } else if (rawBuf.length > 0) {
      imageBuffer = rawBuf;
    } else {
      res.status(400).json({
        ok: false,
        error: 'Body gambar kosong. Kirim JSON { imageBase64, options } atau biner gambar.',
      });
      return;
    }

    const result = await convertImageBuffer(imageBuffer, rawOptions);
    const baseName = sanitizeFilename(result.options.projectTitle || 'AlyaVector');

    if (format === 'xml') {
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}.xml"`);
      res.status(200).send(result.xml);
      return;
    }

    if (format === 'svg') {
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}.svg"`);
      res.status(200).send(result.svg);
      return;
    }

    res.status(200).json({
      ok: true,
      stats: result.stats,
      palette: result.palette,
      options: result.options,
      xml: result.xml,
      svg: result.svg,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses konversi gambar.';
    res.status(400).json({ ok: false, error: message });
  }
}

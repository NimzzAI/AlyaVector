import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  CONVERSION_PRESETS,
  MAX_IMAGE_BYTES,
  convertImageBuffer,
  decodeBase64Image,
  sanitizeFilename,
} from './src/lib/apiCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');

  // Parse JSON payloads (base64 image conversion) and raw image binary uploads
  app.use(express.json({ limit: '15mb' }));
  app.use(
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/octet-stream'],
      limit: '12mb',
    })
  );

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'AlyaVector API',
      version: '3.0.0',
      supportedFormats: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      maxBytes: MAX_IMAGE_BYTES,
      outputFormats: ['json', 'xml', 'svg'],
    });
  });

  // Curated presets endpoint
  app.get('/api/presets', (_req, res) => {
    res.json({
      ok: true,
      presets: CONVERSION_PRESETS,
    });
  });

  // Primary Image -> Alight Motion XML conversion endpoint
  app.post('/api/convert', async (req, res) => {
    try {
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      let imageBuffer: Buffer;
      let rawOptions: Record<string, unknown> = {};
      let format = String(req.query.format || 'json').toLowerCase();

      if (Buffer.isBuffer(req.body) && req.body.length > 0) {
        imageBuffer = req.body;
        rawOptions = { ...(req.query as Record<string, unknown>) };
      } else if (contentType.includes('application/json') && req.body && typeof req.body === 'object') {
        const body = req.body as Record<string, unknown>;
        if (typeof body.imageBase64 !== 'string') {
          res.status(400).json({
            ok: false,
            error: 'Field "imageBase64" wajib diisi pada body JSON, atau kirim gambar biner dengan Content-Type image/png|jpeg|webp.',
          });
          return;
        }
        imageBuffer = decodeBase64Image(body.imageBase64);
        const nestedOptions =
          body.options && typeof body.options === 'object'
            ? (body.options as Record<string, unknown>)
            : {};
        rawOptions = { ...body, ...nestedOptions };
        if (typeof body.format === 'string') {
          format = body.format.toLowerCase();
        }
      } else {
        res.status(400).json({
          ok: false,
          error: 'Payload tidak dikenali. Kirim JSON { imageBase64, options } atau body biner gambar.',
        });
        return;
      }

      const result = await convertImageBuffer(imageBuffer, rawOptions);
      const baseName = sanitizeFilename(result.options.projectTitle || 'AlyaVector');

      if (format === 'xml') {
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${baseName}.xml"`);
        res.setHeader('X-Aly-Layers', String(result.stats.retainedShapes));
        res.setHeader('X-Aly-Colors', String(result.stats.colorCount));
        res.setHeader('X-Aly-Accuracy', String(result.stats.colorAccuracy));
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
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses gambar.';
      res.status(400).json({
        ok: false,
        error: message,
      });
    }
  });

  // Return JSON 404 for unknown /api/* routes
  app.all('/api/{*splat}', (_req, res) => {
    res.status(404).json({
      ok: false,
      error: 'Endpoint API tidak ditemukan. Lihat /api/health atau /api/presets.',
    });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AlyaVector server running at http://localhost:${PORT}`);
  });
}

startServer();

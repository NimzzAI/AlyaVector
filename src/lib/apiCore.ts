import sharp from 'sharp';
import {
  DEFAULT_VECTORIZE_OPTIONS,
  vectorizeRGBA,
  type CurveMode,
  type FitMode,
  type LayerOrderMode,
  type PivotMode,
  type VectorizeOptions,
  type VectorizeResult,
} from './vectorizer.js';

import { CONVERSION_PRESETS, type PresetDefinition } from './presetsClient.js';

export { CONVERSION_PRESETS, type PresetDefinition };

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_INPUT_PIXELS = 25_000_000; // 25 megapixels (guards against decompression bombs)

export function sanitizeText(value: unknown, fallback: string, maxLen = 48): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim();
  return cleaned.length > 0 ? cleaned.slice(0, maxLen) : fallback;
}

export function sanitizeFilename(value: string): string {
  const cleaned = value
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || 'alya_vector';
}

export function parseBool(v: unknown, fallback: boolean): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    const low = v.toLowerCase().trim();
    if (low === 'true' || low === '1' || low === 'yes') return true;
    if (low === 'false' || low === '0' || low === 'no') return false;
  }
  return fallback;
}

export function parseNum(v: unknown, fallback: number): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const parsed = Number(v);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function parseVectorizeOptions(raw: Record<string, unknown> = {}): Partial<VectorizeOptions> {
  const presetId = typeof raw.preset === 'string' ? raw.preset : undefined;
  const presetMatch = CONVERSION_PRESETS.find((p) => p.id === presetId);
  const base = presetMatch ? { ...presetMatch.options } : {};

  const curveModeRaw = raw.curveMode;
  const curveMode: CurveMode | undefined =
    curveModeRaw === 'bezier' || curveModeRaw === 'polygon' ? curveModeRaw : base.curveMode;

  const layerOrderRaw = raw.layerOrder;
  const layerOrder: LayerOrderMode | undefined =
    layerOrderRaw === 'area-desc' ||
    layerOrderRaw === 'area-asc' ||
    layerOrderRaw === 'color-group'
      ? layerOrderRaw
      : base.layerOrder;

  const pivotModeRaw = raw.pivotMode;
  const pivotMode: PivotMode | undefined =
    pivotModeRaw === 'layer' || pivotModeRaw === 'canvas' ? pivotModeRaw : base.pivotMode;

  const fitModeRaw = raw.fitMode;
  const fitMode: FitMode | undefined =
    fitModeRaw === 'contain' || fitModeRaw === 'cover' ? fitModeRaw : base.fitMode;

  const xmlPathSchema =
    raw.xmlPathSchema === 'am-property-tag' ? 'am-property-tag' : 'am-path-tag';

  const bgRaw = typeof raw.bgColor === 'string' ? raw.bgColor.trim() : '';
  const bgColor = /^#[0-9a-fA-F]{6}$/.test(bgRaw) ? bgRaw : DEFAULT_VECTORIZE_OPTIONS.bgColor;

  return {
    ...base,
    colors: parseNum(raw.colors, base.colors ?? DEFAULT_VECTORIZE_OPTIONS.colors),
    traceResolution: parseNum(
      raw.traceResolution,
      base.traceResolution ?? DEFAULT_VECTORIZE_OPTIONS.traceResolution
    ),
    maxLayers: parseNum(raw.maxLayers, base.maxLayers ?? DEFAULT_VECTORIZE_OPTIONS.maxLayers),
    minArea: parseNum(raw.minArea, base.minArea ?? DEFAULT_VECTORIZE_OPTIONS.minArea),
    simplification: parseNum(
      raw.simplification,
      base.simplification ?? DEFAULT_VECTORIZE_OPTIONS.simplification
    ),
    denoisePasses: parseNum(
      raw.denoisePasses,
      base.denoisePasses ?? DEFAULT_VECTORIZE_OPTIONS.denoisePasses
    ),
    exactRegionColor: parseBool(
      raw.exactRegionColor,
      base.exactRegionColor ?? DEFAULT_VECTORIZE_OPTIONS.exactRegionColor
    ),
    canvasWidth: parseNum(raw.canvasWidth, DEFAULT_VECTORIZE_OPTIONS.canvasWidth),
    canvasHeight: parseNum(raw.canvasHeight, DEFAULT_VECTORIZE_OPTIONS.canvasHeight),
    durationMs: parseNum(raw.durationMs, DEFAULT_VECTORIZE_OPTIONS.durationMs),
    fps: parseNum(raw.fps, DEFAULT_VECTORIZE_OPTIONS.fps),
    curveMode: curveMode ?? DEFAULT_VECTORIZE_OPTIONS.curveMode,
    layerOrder: layerOrder ?? DEFAULT_VECTORIZE_OPTIONS.layerOrder,
    pivotMode: pivotMode ?? DEFAULT_VECTORIZE_OPTIONS.pivotMode,
    fitMode: fitMode ?? DEFAULT_VECTORIZE_OPTIONS.fitMode,
    xmlPathSchema,
    reverseOrder: parseBool(raw.reverseOrder, DEFAULT_VECTORIZE_OPTIONS.reverseOrder),
    wrapInGroup: parseBool(raw.wrapInGroup, DEFAULT_VECTORIZE_OPTIONS.wrapInGroup),
    baseBackdrop: parseBool(raw.baseBackdrop, base.baseBackdrop ?? DEFAULT_VECTORIZE_OPTIONS.baseBackdrop),
    bgColor,
    projectTitle: sanitizeText(raw.projectTitle, DEFAULT_VECTORIZE_OPTIONS.projectTitle, 48),
    layerPrefix: sanitizeText(raw.layerPrefix, DEFAULT_VECTORIZE_OPTIONS.layerPrefix, 24),
  };
}

export function decodeBase64Image(input: string): Buffer {
  const trimmed = input.trim();
  const base64Body = trimmed.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
  if (!base64Body || !/^[A-Za-z0-9+/=\s]+$/.test(base64Body)) {
    throw new Error('Format imageBase64 tidak valid.');
  }
  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0) {
    throw new Error('Data gambar kosong.');
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Ukuran gambar melebihi batas maksimal 10 MB.');
  }
  return buffer;
}

const PY_ENGINE_DEFAULT_TIMEOUT_MS = 25_000;

/**
 * Optional Python engine (python/alya_engine): higher accuracy at the same layer budget.
 * Called over HTTP at PY_ENGINE_URL. If unset or failing, the caller falls back to the TypeScript engine.
 */
async function convertWithPythonEngine(
  imageBuffer: Buffer,
  options: Partial<VectorizeOptions>
): Promise<VectorizeResult> {
  const base = (process.env.PY_ENGINE_URL || '').trim().replace(/\/+$/, '');
  if (!base) throw new Error('PY_ENGINE_URL belum diatur');

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (process.env.PY_ENGINE_TOKEN) headers['x-engine-token'] = process.env.PY_ENGINE_TOKEN;
  const timeoutMs = Number(process.env.PY_ENGINE_TIMEOUT_MS) || PY_ENGINE_DEFAULT_TIMEOUT_MS;

  const resp = await fetch(`${base}/convert`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ imageBase64: imageBuffer.toString('base64'), options }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = (await resp.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
    stats?: VectorizeResult['stats'];
    palette?: VectorizeResult['palette'];
    options?: Partial<VectorizeOptions>;
    xml?: string;
    svg?: string;
  } | null;

  if (!resp.ok || !data?.ok || !data.xml || !data.svg || !data.stats) {
    throw new Error(data?.error || `HTTP ${resp.status}`);
  }
  return {
    layers: [],
    palette: data.palette ?? [],
    xml: data.xml,
    svg: data.svg,
    stats: { ...data.stats, engine: 'python' },
    options: { ...DEFAULT_VECTORIZE_OPTIONS, ...(data.options as Partial<VectorizeOptions>) },
  };
}

export async function convertImageBuffer(
  imageBuffer: Buffer,
  rawOptions: Record<string, unknown> = {}
): Promise<VectorizeResult> {
  if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
    throw new Error('Buffer gambar tidak valid atau kosong.');
  }
  if (imageBuffer.length > MAX_IMAGE_BYTES) {
    throw new Error('Ukuran gambar melebihi batas maksimal 10 MB.');
  }

  const options = parseVectorizeOptions(rawOptions);

  // engine=python: try the Python engine first, fall back to TypeScript if it is unavailable
  let engineNote: string | undefined;
  if (String(rawOptions.engine ?? 'ts').toLowerCase() === 'python') {
    try {
      return await convertWithPythonEngine(imageBuffer, options);
    } catch (err) {
      const why = err instanceof Error ? err.message : 'tidak diketahui';
      engineNote = `Python engine unavailable (${why}); using the TypeScript engine.`;
    }
  }

  const maxTrace = Math.min(800, Math.max(120, Math.round(options.traceResolution ?? 380)));

  let decoded;
  try {
    const pipeline = sharp(imageBuffer, {
      limitInputPixels: MAX_INPUT_PIXELS,
      failOn: 'error',
    })
      .rotate()
      .resize({
        width: maxTrace,
        height: maxTrace,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .ensureAlpha()
      .raw();

    decoded = await pipeline.toBuffer({ resolveWithObject: true });
  } catch {
    throw new Error(
      'Gagal membaca file gambar. Pastikan format berupa PNG, JPG, WebP, atau GIF yang valid.'
    );
  }

  const { data, info } = decoded;
  if (!info.width || !info.height) {
    throw new Error('Dimensi gambar tidak valid.');
  }

  const result = vectorizeRGBA(
    {
      width: info.width,
      height: info.height,
      data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
    },
    options
  );
  result.stats.engine = 'ts';
  if (engineNote) result.stats.engineNote = engineNote;
  return result;
}

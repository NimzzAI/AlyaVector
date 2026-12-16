import { useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCheck,
  faCircleNotch,
  faCopy,
  faDownload,
  faPlay,
  faTerminal,
} from '@fortawesome/free-solid-svg-icons';
import { COPY, type Lang } from '../lib/i18n';
import type { VectorizeOptions, XmlPathSchema } from '../lib/vectorizer';
import type { WorkspaceImageItem } from './ImageTrayBar';
import { Button, CodeBlock, Field, Segmented, Select, Switch } from './ui';

interface ApiDocsSectionProps {
  lang: Lang;
  imageItems: WorkspaceImageItem[];
  activeImageId: string;
  currentOptions: VectorizeOptions;
}

type CodeLang = 'curl' | 'javascript' | 'whatsapp' | 'python';

const PARAM_ROWS = [
  {
    name: 'imageBase64',
    type: 'string',
    defaultVal: 'wajib (JSON)',
    descId:
      'String base64 gambar PNG/JPG/WebP/GIF (dengan atau tanpa prefix data URI). Opsional bila mengirim raw binary body.',
    descEn:
      'Base64-encoded PNG/JPG/WebP/GIF string (with or without data URI prefix). Optional when sending raw binary body.',
  },
  {
    name: 'format',
    type: '"json" | "xml" | "svg"',
    defaultVal: '"json"',
    descId:
      'Format respons API. Pilih "xml" untuk mengunduh langsung file .xml Alight Motion 5.0 atau "svg" untuk vektor SVG.',
    descEn:
      'Response payload format. Use "xml" for a downloadable Alight Motion 5.0 file or "svg" for standalone SVG.',
  },
  {
    name: 'preset',
    type: 'string',
    defaultVal: '—',
    descId:
      'Preset bawaan: "photo-99", "anime-cel", "high-accuracy", atau "logo-crisp". Parameter eksplisit menimpa nilai preset.',
    descEn:
      'Built-in preset: "photo-99", "anime-cel", "high-accuracy", or "logo-crisp". Explicit fields override preset values.',
  },
  {
    name: 'colors',
    type: 'number (2–128)',
    defaultVal: '48',
    descId: 'Jumlah warna segmentasi palet hasil kuantisasi Median-Cut + K-Means++.',
    descEn: 'Palette segmentation color count from Median-Cut + weighted K-Means++.',
  },
  {
    name: 'traceResolution',
    type: 'number (120–800)',
    defaultVal: '520',
    descId: 'Resolusi sisi terpanjang (px) saat melacak kontur.',
    descEn: 'Longest edge resolution in pixels during contour tracing.',
  },
  {
    name: 'maxLayers',
    type: 'number (0–3000)',
    defaultVal: '900',
    descId: 'Batas maksimal layer <shape> (0 = tanpa batas).',
    descEn: 'Maximum <shape> layers retained (0 = unlimited).',
  },
  {
    name: 'minArea',
    type: 'number (1–500)',
    defaultVal: '3',
    descId: 'Filter bintik (px²); area di bawah batas ini diserap ke warna tetangga terdekat.',
    descEn: 'Minimum pixel area; smaller regions merge into their closest-color neighbor.',
  },
  {
    name: 'simplification',
    type: 'number (0.15–3.5)',
    defaultVal: '0.45',
    descId: 'Toleransi pelurusan garis dan penyederhanaan RDP setelah sub-pixel straightener.',
    descEn: 'Line straightening and RDP tolerance applied after sub-pixel staircase smoothing.',
  },
  {
    name: 'denoisePasses',
    type: 'number (0–2)',
    defaultVal: '0',
    descId: 'Jumlah tahap bilateral anti-grain sebelum kuantisasi.',
    descEn: 'Edge-preserving bilateral anti-grain passes prior to quantization.',
  },
  {
    name: 'exactRegionColor',
    type: 'boolean',
    defaultVal: 'true',
    descId: 'Mengambil rata-rata warna asli foto untuk tiap shape.',
    descEn: 'Samples each shape’s exact average RGB from the source photo.',
  },
  {
    name: 'curveMode',
    type: '"bezier" | "polygon"',
    defaultVal: '"bezier"',
    descId: 'Kurva Cubic Bezier (M/L/C/Z) atau poligon garis lurus murni (M/L/Z).',
    descEn: 'Smooth Cubic Bezier curves (M/L/C/Z) or pure straight polygons (M/L/Z).',
  },
  {
    name: 'engine',
    type: '"ts" | "python"',
    defaultVal: '"ts"',
    descId: 'Mesin vektorisasi. "python" = akurasi lebih tinggi (perlu PY_ENGINE_URL); otomatis fallback ke "ts" bila tidak tersedia.',
    descEn: 'Vectorization engine. "python" = higher accuracy (needs PY_ENGINE_URL); automatically falls back to "ts" if unavailable.',
  },
  {
    name: 'xmlPathSchema',
    type: '"am-path-tag" | "am-property-tag"',
    defaultVal: '"am-path-tag"',
    descId: 'Format tag path XML: <path d="..." /> (AM 5.0) atau <property name="path" ... />.',
    descEn: 'XML path element schema: <path d="..." /> (AM 5.0) or <property name="path" ... />.',
  },
  {
    name: 'canvasWidth / canvasHeight',
    type: 'number (256–4096)',
    defaultVal: '1080 / 1080',
    descId: 'Dimensi kanvas proyek Alight Motion.',
    descEn: 'Target Alight Motion project canvas width and height.',
  },
  {
    name: 'reverseOrder',
    type: 'boolean',
    defaultVal: 'false',
    descId: 'Membalik urutan tumpukan <shape> di XML.',
    descEn: 'Reverses the final XML <shape> stack order.',
  },
  {
    name: 'wrapInGroup',
    type: 'boolean',
    defaultVal: 'false',
    descId: 'Membungkus seluruh layer dalam satu <embedScene>.',
    descEn: 'Wraps all shape layers inside a single <embedScene> group.',
  },
];

const STATUS_CODES = [
  {
    code: '200 OK',
    tone: 'text-accent',
    descId:
      'Konversi berhasil. Respons berupa JSON ({ ok, stats, palette, xml, svg }), file XML Alight Motion 5.0, atau SVG.',
    descEn:
      'Conversion succeeded. Returns JSON ({ ok, stats, palette, xml, svg }), downloadable AM 5.0 XML, or SVG.',
  },
  {
    code: '400 Bad Request',
    tone: 'text-danger',
    descId:
      'Payload gambar kosong, base64 tidak valid, format tidak didukung, atau ukuran file melebihi 10 MB.',
    descEn:
      'Empty image payload, invalid base64, unsupported format, or payload larger than 10 MB.',
  },
  {
    code: '405 Method Not Allowed',
    tone: 'text-ink-2',
    descId:
      'Metode HTTP tidak sesuai (gunakan POST untuk /api/convert dan GET untuk /api/presets atau /api/health).',
    descEn:
      'Unsupported HTTP method (use POST for /api/convert and GET for /api/presets or /api/health).',
  },
];

export function ApiDocsSection({
  lang,
  imageItems,
  activeImageId,
  currentOptions,
}: ApiDocsSectionProps) {
  const t = COPY[lang].api;
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://alyavector.vercel.app';

  const [codeTab, setCodeTab] = useState<CodeLang>('curl');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [selectedTestImgId, setSelectedTestImgId] = useState<string>(activeImageId);
  const [testFormat, setTestFormat] = useState<'json' | 'xml' | 'svg'>('json');
  const [testPreset, setTestPreset] = useState<string>('anime-cel');
  const [testSchema, setTestSchema] = useState<XmlPathSchema>('am-path-tag');
  const [testEngine, setTestEngine] = useState<'ts' | 'python'>('ts');
  const [testReverse, setTestReverse] = useState<boolean>(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    status: number;
    elapsedMs: number;
    contentType: string;
    bodyPreview: string;
    rawPayload: string | null;
    rawFormat: 'xml' | 'svg';
    ok: boolean;
  } | null>(null);

  useEffect(() => {
    if (activeImageId) setSelectedTestImgId(activeImageId);
  }, [activeImageId]);

  const chosenImage =
    imageItems.find((i) => i.id === selectedTestImgId) ?? imageItems[0] ?? null;

  const codeSnippets: Record<CodeLang, string> = {
    curl: `# 1. Kirim file biner langsung dan simpan sebagai AlyaVector.xml
curl -X POST "${origin}/api/convert?format=xml&preset=anime-cel&reverseOrder=false" \\
  -H "Content-Type: image/png" \\
  --data-binary "@karakter.png" \\
  -o AlyaVector.xml

# 2. Atau kirim payload JSON base64 untuk statistik, XML, dan SVG
curl -X POST "${origin}/api/convert" \\
  -H "Content-Type: application/json" \\
  -d '{
    "imageBase64": "data:image/png;base64,iVBORw0KGgo...",
    "format": "json",
    "options": {
      "preset": "high-accuracy",
      "canvasWidth": 1080,
      "canvasHeight": 1080,
      "projectTitle": "AlyaVector Proyek",
      "xmlPathSchema": "am-path-tag",
      "reverseOrder": false
    }
  }'`,
    javascript: `import fs from 'node:fs/promises';

const imageBuffer = await fs.readFile('./karakter.png');

const response = await fetch('${origin}/api/convert', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    imageBase64: imageBuffer.toString('base64'),
    format: 'json',
    options: {
      preset: 'anime-cel',
      canvasWidth: 1080,
      canvasHeight: 1080,
      layerPrefix: 'Bentuk',
      xmlPathSchema: 'am-path-tag',
      reverseOrder: false,
    },
  }),
});

const data = await response.json();
if (!data.ok) throw new Error(data.error);

console.log(\`\${data.stats.retainedShapes} layers (\${data.stats.colorAccuracy}% match)\`);
await fs.writeFile('AlyaVector.xml', data.xml, 'utf8');`,
    whatsapp: `// Bot WhatsApp (.img2xml) dengan @whiskeysockets/baileys + AlyaVector API
import { downloadMediaMessage } from '@whiskeysockets/baileys';

async function handleImg2XmlCommand(sock, msg, text) {
  const isReverse = text.toLowerCase().includes('balik');
  const buffer = await downloadMediaMessage(msg, 'buffer', {});

  const res = await fetch('${origin}/api/convert', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: buffer.toString('base64'),
      format: 'json',
      options: {
        preset: 'anime-cel',
        canvasWidth: 1080,
        canvasHeight: 1080,
        projectTitle: 'AlyaVector',
        reverseOrder: isReverse,
      },
    }),
  });

  const data = await res.json();
  if (!data.ok) throw new Error(data.error);

  const caption = [
    'AlyaVector - Alight Motion 5.0 XML',
    \`\${data.stats.retainedShapes} shape, \${data.stats.colorCount} warna, trace \${data.stats.traceWidth}x\${data.stats.traceHeight}\`,
    \`\${(data.stats.durationMs / 1000).toFixed(1)} dtk, kanvas \${data.stats.canvasWidth}x\${data.stats.canvasHeight}\`,
    'Jika urutan layer tertukar, ulangi dengan kata "balik".',
  ].join('\\n');

  await sock.sendMessage(
    msg.key.remoteJid,
    {
      document: Buffer.from(data.xml, 'utf8'),
      fileName: 'AlyaVector.xml',
      mimetype: 'application/xml',
      caption,
    },
    { quoted: msg }
  );
}`,
    python: `import base64
import requests

with open("karakter.png", "rb") as f:
    b64 = base64.b64encode(f.read()).decode("utf-8")

res = requests.post(
    "${origin}/api/convert",
    json={
        "imageBase64": b64,
        "format": "json",
        "options": {
            "preset": "high-accuracy",
            "canvasWidth": 1080,
            "canvasHeight": 1080,
            "projectTitle": "AlyaVector",
            "reverseOrder": False,
        },
    },
    timeout=30,
)
res.raise_for_status()
payload = res.json()

with open("AlyaVector.xml", "w", encoding="utf-8") as out:
    out.write(payload["xml"])

print(f"Done: {payload['stats']['retainedShapes']} layers ({payload['stats']['xmlByteSize']} bytes)")`,
  };

  const copyCode = async (key: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore
    }
  };

  const runLiveApiTest = async () => {
    if (!chosenImage) return;
    setIsTesting(true);
    setTestResult(null);
    const t0 = performance.now();
    try {
      const response = await fetch('/api/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: chosenImage.dataUrl,
          format: testFormat,
          options: {
            preset: testPreset,
            xmlPathSchema: testSchema,
            engine: testEngine,
            canvasWidth: currentOptions.canvasWidth,
            canvasHeight: currentOptions.canvasHeight,
            projectTitle: chosenImage.name || 'AlyaVector',
            reverseOrder: testReverse,
          },
        }),
      });
      const elapsedMs = Math.round(performance.now() - t0);
      const contentType = response.headers.get('content-type') || '';
      const rawText = await response.text();

      let bodyPreview = rawText;
      let rawPayload: string | null = null;
      let rawFormat: 'xml' | 'svg' = 'xml';

      if (contentType.includes('application/json')) {
        try {
          const parsed = JSON.parse(rawText) as Record<string, unknown>;
          if (typeof parsed.xml === 'string') {
            rawPayload = parsed.xml;
            rawFormat = 'xml';
            if (parsed.xml.length > 520) {
              parsed.xml = `${parsed.xml.slice(0, 520)}... (${parsed.xml.length} chars)`;
            }
          }
          if (typeof parsed.svg === 'string' && parsed.svg.length > 220) {
            parsed.svg = `${parsed.svg.slice(0, 220)}... (${parsed.svg.length} chars)`;
          }
          bodyPreview = JSON.stringify(parsed, null, 2);
        } catch {
          bodyPreview = rawText.slice(0, 3000);
        }
      } else {
        rawPayload = response.ok ? rawText : null;
        rawFormat = testFormat === 'svg' ? 'svg' : 'xml';
        bodyPreview =
          rawText.length > 3200
            ? `${rawText.slice(0, 3200)}\n\n<!-- ${rawText.length} total chars -->`
            : rawText;
      }

      setTestResult({
        status: response.status,
        elapsedMs,
        contentType,
        bodyPreview,
        rawPayload,
        rawFormat,
        ok: response.ok,
      });
    } catch (err) {
      setTestResult({
        status: 0,
        elapsedMs: Math.round(performance.now() - t0),
        contentType: 'error',
        bodyPreview: err instanceof Error ? err.message : 'Request failed.',
        rawPayload: null,
        rawFormat: 'xml',
        ok: false,
      });
    } finally {
      setIsTesting(false);
    }
  };

  const downloadApiOutput = () => {
    if (!testResult?.rawPayload) return;
    const ext = testResult.rawFormat;
    const mime = ext === 'svg' ? 'image/svg+xml;charset=utf-8' : 'application/xml;charset=utf-8';
    const blob = new Blob([testResult.rawPayload], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(chosenImage?.name || 'AlyaVector_API').replace(/[^a-zA-Z0-9_-]+/g, '_')}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="border-b border-line pb-8">
        <h1
          style={{ textWrap: 'balance' }}
          className="font-wide text-2xl font-bold tracking-tight text-ink sm:text-3xl"
        >
          {t.heading}
        </h1>
        <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-ink-2">{t.intro}</p>
        <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[12.5px]">
          <div className="flex items-baseline gap-2">
            <dt className="text-ink-3">Base URL</dt>
            <dd className="font-mono font-medium text-ink">{origin}</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="text-ink-3">Max payload</dt>
            <dd className="tnum font-medium text-ink">10 MB</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="text-ink-3">Output</dt>
            <dd className="font-mono font-medium text-ink">JSON / AM 5.0 XML / SVG</dd>
          </div>
        </dl>
      </header>

      {/* Live API Playground */}
      <section className="mt-10 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-col justify-between gap-4 border-b border-line-2 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-wide text-base font-bold text-ink">{t.playgroundTitle}</h2>
            <p className="mt-0.5 text-[13px] text-ink-2">{t.playgroundDesc}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {testResult?.rawPayload && (
              <Button variant="secondary" size="sm" icon={faDownload} onClick={downloadApiOutput}>
                {lang === 'id'
                  ? `Unduh ${testResult.rawFormat.toUpperCase()}`
                  : `Download ${testResult.rawFormat.toUpperCase()}`}
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              icon={isTesting ? faCircleNotch : faPlay}
              disabled={isTesting || !chosenImage}
              onClick={runLiveApiTest}
            >
              {isTesting ? t.runningTest : t.runTest}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 border-b border-line-2 p-5 sm:grid-cols-2 lg:grid-cols-5">
          <Field label={lang === 'id' ? 'Gambar uji' : 'Test image'} htmlFor="api-test-img">
            <Select
              id="api-test-img"
              value={chosenImage?.id ?? ''}
              onChange={(e) => setSelectedTestImgId(e.target.value)}
            >
              {imageItems.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name} {it.isSample ? '(Sampel)' : '(Unggahan)'}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Preset" htmlFor="api-test-preset">
            <Select
              id="api-test-preset"
              className="font-mono"
              value={testPreset}
              onChange={(e) => setTestPreset(e.target.value)}
            >
              <option value="photo-99">photo-99</option>
              <option value="anime-cel">anime-cel</option>
              <option value="high-accuracy">high-accuracy</option>
              <option value="logo-crisp">logo-crisp</option>
            </Select>
          </Field>

          <Field label="Format" htmlFor="api-test-format">
            <Select
              id="api-test-format"
              className="font-mono"
              value={testFormat}
              onChange={(e) => setTestFormat(e.target.value as 'json' | 'xml' | 'svg')}
            >
              <option value="json">application/json</option>
              <option value="xml">application/xml</option>
              <option value="svg">image/svg+xml</option>
            </Select>
          </Field>

          <Field label="engine" htmlFor="api-test-engine">
            <Select
              id="api-test-engine"
              className="font-mono"
              value={testEngine}
              onChange={(e) => setTestEngine(e.target.value as 'ts' | 'python')}
            >
              <option value="ts">ts</option>
              <option value="python">python</option>
            </Select>
          </Field>

          <Field label="xmlPathSchema" htmlFor="api-test-schema">
            <Select
              id="api-test-schema"
              className="font-mono"
              value={testSchema}
              onChange={(e) => setTestSchema(e.target.value as XmlPathSchema)}
            >
              <option value="am-path-tag">am-path-tag</option>
              <option value="am-property-tag">am-property-tag</option>
            </Select>
          </Field>

          <div className="flex items-end pb-1">
            <Switch
              checked={testReverse}
              onChange={setTestReverse}
              label={`reverseOrder: ${String(testReverse)}`}
            />
          </div>
        </div>

        <div className="bg-code">
          {testResult ? (
            <>
              <div className="flex flex-wrap items-center gap-4 border-b border-white/10 px-4 py-2.5 font-mono text-[12px]">
                <span className={testResult.ok ? 'font-semibold text-signal' : 'font-semibold text-danger'}>
                  HTTP {testResult.status} {testResult.ok ? 'OK' : 'ERROR'}
                </span>
                <span className="tnum text-mat-ink">{testResult.elapsedMs} ms</span>
                <span className="text-mat-ink">{testResult.contentType}</span>
              </div>
              <CodeBlock
                code={testResult.bodyPreview}
                language={testResult.contentType.includes('xml') ? 'xml' : 'plain'}
                maxHeight="288px"
              />
            </>
          ) : (
            <div className="flex items-center gap-2.5 px-5 py-6 font-mono text-[12.5px] text-mat-ink">
              <FontAwesomeIcon icon={faTerminal} className="text-signal" aria-hidden="true" />
              <span>
                POST /api/convert —{' '}
                {lang === 'id'
                  ? 'Pilih gambar uji lalu tekan Kirim permintaan untuk melihat respons server.'
                  : 'Select a test image and click Send request to inspect a live server response.'}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Endpoints */}
      <section className="mt-12">
        <h2 className="font-wide text-lg font-bold text-ink">{t.endpointsTitle}</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-line bg-sunken text-[12px] font-semibold text-ink-2">
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-4 py-3">{lang === 'id' ? 'Kegunaan' : 'Description'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-2">
              <tr>
                <td className="px-4 py-3 font-mono font-semibold text-accent">POST</td>
                <td className="px-4 py-3 font-mono font-medium text-ink">/api/convert</td>
                <td className="px-4 py-3 text-ink-2">
                  {lang === 'id'
                    ? 'Mengonversi gambar PNG/JPG/WebP/GIF (JSON base64 atau raw binary) menjadi Alight Motion 5.0 XML, SVG, atau JSON.'
                    : 'Converts PNG/JPG/WebP/GIF (JSON base64 or raw binary) into Alight Motion 5.0 XML, SVG, or JSON.'}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold text-ink-2">GET</td>
                <td className="px-4 py-3 font-mono font-medium text-ink">/api/presets</td>
                <td className="px-4 py-3 text-ink-2">
                  {lang === 'id'
                    ? 'Mengembalikan daftar preset vektorisasi bawaan beserta parameternya.'
                    : 'Returns built-in vectorization presets and their option values.'}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-mono font-semibold text-ink-2">GET</td>
                <td className="px-4 py-3 font-mono font-medium text-ink">/api/health</td>
                <td className="px-4 py-3 text-ink-2">
                  {lang === 'id'
                    ? 'Memeriksa kesiapan server, batas ukuran file, dan format gambar yang didukung.'
                    : 'Checks service readiness, payload size limits, and supported MIME types.'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Parameters */}
      <section className="mt-12">
        <h2 className="font-wide text-lg font-bold text-ink">{t.paramsTitle}</h2>
        <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-line bg-sunken text-[12px] font-semibold text-ink-2">
                <th className="px-4 py-3">Parameter</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Default</th>
                <th className="px-4 py-3">{lang === 'id' ? 'Keterangan' : 'Description'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-2">
              {PARAM_ROWS.map((row) => (
                <tr key={row.name} className="hover:bg-sunken/40">
                  <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-ink">
                    {row.name}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[12px] text-ink-2">
                    {row.type}
                  </td>
                  <td className="tnum whitespace-nowrap px-4 py-3 font-mono font-semibold text-accent">
                    {row.defaultVal}
                  </td>
                  <td className="px-4 py-3 leading-relaxed text-ink-2">
                    {lang === 'id' ? row.descId : row.descEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Status Codes */}
      <section className="mt-12">
        <h2 className="font-wide text-lg font-bold text-ink">{t.statusTitle}</h2>
        <div className="mt-4 divide-y divide-line-2 overflow-hidden rounded-xl border border-line bg-surface">
          {STATUS_CODES.map((sc) => (
            <div
              key={sc.code}
              className="flex flex-col gap-1.5 px-5 py-3.5 text-[13px] sm:flex-row sm:items-center sm:gap-6"
            >
              <span className={`w-48 shrink-0 font-mono font-semibold ${sc.tone}`}>{sc.code}</span>
              <span className="leading-relaxed text-ink-2">
                {lang === 'id' ? sc.descId : sc.descEn}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Integration Examples */}
      <section className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-wide text-lg font-bold text-ink">{t.examplesTitle}</h2>
          <Segmented<CodeLang>
            layoutKey="api-code-tabs"
            size="sm"
            label="Bahasa kode"
            value={codeTab}
            onChange={setCodeTab}
            options={[
              { value: 'curl', label: 'cURL' },
              { value: 'javascript', label: 'JavaScript' },
              { value: 'whatsapp', label: 'Bot WhatsApp' },
              { value: 'python', label: 'Python' },
            ]}
          />
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-line bg-code">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
            <span className="font-mono text-[12px] text-mat-ink">{codeTab}</span>
            <button
              type="button"
              onClick={() => copyCode(codeTab, codeSnippets[codeTab])}
              className="inline-flex h-7 items-center gap-1.5 rounded bg-white/10 px-2.5 text-[12px] font-medium text-code-ink transition-colors hover:bg-white/18"
            >
              <FontAwesomeIcon icon={copiedKey === codeTab ? faCheck : faCopy} aria-hidden="true" />
              <span>
                {copiedKey === codeTab
                  ? lang === 'id'
                    ? 'Tersalin'
                    : 'Copied'
                  : lang === 'id'
                    ? 'Salin kode'
                    : 'Copy code'}
              </span>
            </button>
          </div>
          <CodeBlock code={codeSnippets[codeTab]} language="plain" />
        </div>
      </section>
    </div>
  );
}

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGithub } from '@fortawesome/free-brands-svg-icons';
import {
  faCheck,
  faCodeBranch,
  faCopy,
  faFileCode,
  faFolderOpen,
  faRocket,
} from '@fortawesome/free-solid-svg-icons';
import { COPY, type Lang } from '../lib/i18n';
import { CodeBlock, EASE } from './ui';

interface OpenSourceSectionProps {
  lang: Lang;
}

const PIPELINE_STAGES = [
  {
    step: '01',
    titleId: 'Resize area-averaged & bilateral denoise',
    titleEn: 'Area-averaged resize & bilateral denoise',
    complexity: 'O(W × H)',
    detailId:
      'Menskalakan gambar ke resolusi trace (160–800 px) dengan area-averaging lalu menjalankan filter bilateral pelindung tepi agar bintik JPG rata tanpa memburamkan garis outline.',
    detailEn:
      'Resamples images to trace resolution (160–800 px) via area-averaging and applies edge-preserving bilateral denoise to smooth JPEG grain while keeping outlines sharp.',
  },
  {
    step: '02',
    titleId: 'Histogram 3D Median-Cut + K-Means++ perseptual',
    titleEn: '3D histogram Median-Cut + perceptual K-Means++',
    complexity: 'O(N + K·B)',
    detailId:
      'Memetakan piksel opak ke histogram 32×32×32, membelah kotak warna berdasarkan variansi agar aksen penting bertahan, lalu menyempurnakan centroid dengan K-Means++ deterministik.',
    detailEn:
      'Maps opaque pixels into a 32×32×32 histogram, splits boxes by variance so small highlights survive, and refines centroids with deterministic weighted K-Means++.',
  },
  {
    step: '03',
    titleId: 'Ward-RAG anti-bolong & penyerapan bintik',
    titleEn: 'Water-tight Ward-RAG & speckle absorption',
    complexity: 'O(W × H)',
    detailId:
      'Menjalankan pelabelan komponen terkoneksi serta penyerapan wilayah mikro (< minArea) dan penggabungan RAG terboboti ke tetangga terdekat agar hasil vektor rapat tanpa celah.',
    detailEn:
      'Runs connected-component labeling, absorbs micro-specks (< minArea), and merges regions via weighted Region Adjacency Graph so traced shapes stay water-tight.',
  },
  {
    step: '04',
    titleId: 'Pelurus tepi sub-piksel',
    titleEn: 'Sub-pixel staircase straightener',
    complexity: 'O(V)',
    detailId:
      'Mengunci sudut geometris sejati agar kotak dan bintang tetap tajam, sementara tangga piksel pada garis diagonal diluruskan secara sub-piksel.',
    detailEn:
      'Locks true geometric corners while relaxing diagonal pixel staircases into continuous sub-pixel lines prior to simplification.',
  },
  {
    step: '05',
    titleId: 'Urutan topologis outer-enclosed area',
    titleEn: 'Topological outer-enclosed area order',
    complexity: 'O(R log R)',
    detailId:
      'Memisahkan setiap kontur ke layer <shape> mandiri dan mengurutkannya berdasarkan luas area terkurung sehingga outline tipis tidak menutupi detail di dalamnya.',
    detailEn:
      'Emits each contour as an independent <shape> sorted by outer-enclosed area so thin outlines render beneath inner details.',
  },
  {
    step: '06',
    titleId: 'Bezier & XML Alight Motion 5.0',
    titleEn: 'Bezier curves & Alight Motion 5.0 XML',
    complexity: 'O(V log V)',
    detailId:
      'Menjaga segmen lurus sebagai perintah L murni, memasang kurva Cubic Bezier C pada lengkungan organik, dan mengekspor XML sesuai Alight Motion 5.0.273.1028425.',
    detailEn:
      'Preserves straight segments as crisp L commands, fits smooth Cubic Bezier arcs on organic curves, and exports native Alight Motion 5.0.273.1028425 XML.',
  },
];

const REPO_FILES = [
  {
    path: 'src/lib/vectorizer.ts',
    roleId: 'Mesin kuantisasi, pelacakan kontur, dan generator XML Alight Motion 5.0.',
    roleEn: 'Color quantization, contour tracer, and Alight Motion 5.0 XML generator.',
    snippet: `export function vectorizeRGBA(source: RawRGBAImage, options?: Partial<VectorizeOptions>): VectorizeResult
// Dipakai bersama oleh Web Worker di browser, server Express, dan Vercel Functions.`,
  },
  {
    path: 'src/lib/vectorize.worker.ts',
    roleId: 'Web Worker untuk menjalankan vektorisasi di luar main thread agar UI tetap 60 fps.',
    roleEn: 'Web Worker keeping vectorization off the main thread for responsive 60 fps controls.',
    snippet: `workerScope.onmessage = (event) => {
  // Latest-request-wins scheduling lewat hook src/lib/useVectorizer.ts
  const result = vectorizeRGBA(current, msg.options);
};`,
  },
  {
    path: 'api/convert.ts',
    roleId: 'Vercel Serverless Function untuk POST /api/convert (JSON base64 & binary).',
    roleEn: 'Vercel Serverless Function handling POST /api/convert (JSON base64 & raw binary).',
    snippet: `export const config = { api: { bodyParser: false } };
// Menerima image/png, image/jpeg, image/webp, image/gif atau JSON { imageBase64, options, format }`,
  },
  {
    path: 'server.ts',
    roleId: 'Server Express + Vite middleware untuk pengembangan lokal dan self-hosting.',
    roleEn: 'Express server + Vite middleware for local development and self-hosting.',
    snippet: `app.get('/api/health', ...);
app.get('/api/presets', ...);
app.post('/api/convert', ...);`,
  },
  {
    path: 'vercel.json',
    roleId: 'Konfigurasi routing SPA dan fungsi Serverless Vercel (30 dtk, 1024 MB).',
    roleEn: 'Vercel SPA rewrites and serverless function limits (30s, 1024 MB).',
    snippet: `{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "functions": { "api/*.ts": { "maxDuration": 30, "memory": 1024 } }
}`,
  },
];

const DEPLOY_CLI = `# 1. Clone repositori dan pasang dependensi
git clone https://github.com/NimzzAI/AlyaVector.git
cd AlyaVector
npm install

# 2. Jalankan lokal (Frontend + REST API di port 3000)
npm run dev

# 3. Verifikasi tipe dan build produksi
npm run lint
npm run build

# 4. Deploy ke Vercel
npx vercel --prod`;

export function OpenSourceSection({ lang }: OpenSourceSectionProps) {
  const t = COPY[lang].oss;
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [activeFilePath, setActiveFilePath] = useState(REPO_FILES[0].path);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeStage = PIPELINE_STAGES[activeStageIdx];
  const activeFile = REPO_FILES.find((f) => f.path === activeFilePath) ?? REPO_FILES[0];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="flex flex-col justify-between gap-6 border-b border-line pb-8 sm:flex-row sm:items-end">
        <div>
          <h1
            style={{ textWrap: 'balance' }}
            className="font-wide text-2xl font-bold tracking-tight text-ink sm:text-3xl"
          >
            {t.heading}
          </h1>
          <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-ink-2">{t.intro}</p>
          <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[12.5px]">
            <div className="flex items-baseline gap-2">
              <dt className="text-ink-3">Lisensi</dt>
              <dd className="font-medium text-ink">MIT</dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="text-ink-3">Stack</dt>
              <dd className="font-mono font-medium text-ink">TypeScript + React 19 + Express</dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="text-ink-3">Deploy</dt>
              <dd className="font-medium text-ink">Vercel Serverless</dd>
            </div>
          </dl>
        </div>

        <a
          href="https://github.com/NimzzAI/AlyaVector"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-9 shrink-0 items-center gap-2 self-start rounded-lg border border-line bg-raised px-3.5 text-[13px] font-medium text-ink transition-colors hover:border-ink-3"
        >
          <FontAwesomeIcon icon={faGithub} aria-hidden="true" />
          <span>GitHub</span>
        </a>
      </header>

      {/* 6-Stage Pipeline */}
      <section className="mt-10">
        <div className="mb-4 flex items-center gap-2">
          <FontAwesomeIcon icon={faCodeBranch} className="text-accent" aria-hidden="true" />
          <h2 className="font-wide text-lg font-bold text-ink">{t.architectureTitle}</h2>
        </div>

        <div className="grid grid-cols-2 divide-y divide-x divide-line-2 overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-3 lg:grid-cols-6">
          {PIPELINE_STAGES.map((stage, idx) => {
            const isAct = idx === activeStageIdx;
            return (
              <button
                key={stage.step}
                type="button"
                onClick={() => setActiveStageIdx(idx)}
                className={`flex flex-col p-3.5 text-left transition-colors ${
                  isAct ? 'bg-accent-soft/75 text-ink' : 'hover:bg-sunken/60 text-ink-2'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[11.5px]">
                  <span className={isAct ? 'font-semibold text-accent' : 'text-ink-3'}>
                    {stage.step}
                  </span>
                  <span className="text-[10.5px] text-ink-3">{stage.complexity}</span>
                </div>
                <div className="mt-2 line-clamp-2 text-[12.5px] font-semibold leading-snug text-ink">
                  {lang === 'id' ? stage.titleId : stage.titleEn}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 rounded-xl border border-line bg-surface p-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeStage.step}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: EASE }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-wide text-[15px] font-bold text-ink">
                  {activeStage.step}. {lang === 'id' ? activeStage.titleId : activeStage.titleEn}
                </h3>
                <span className="font-mono text-[12px] font-semibold text-accent">
                  {activeStage.complexity}
                </span>
              </div>
              <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed text-ink-2">
                {lang === 'id' ? activeStage.detailId : activeStage.detailEn}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Repository Files & Deploy CLI */}
      <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line-2 px-4 py-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
              <FontAwesomeIcon icon={faFolderOpen} className="text-accent" aria-hidden="true" />
              <span>{t.filesTitle}</span>
            </div>
            <span className="font-mono text-[11.5px] text-ink-3">MIT</span>
          </div>

          <div className="divide-y divide-line-2">
            {REPO_FILES.map((file) => {
              const isAct = file.path === activeFilePath;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setActiveFilePath(file.path)}
                  className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors ${
                    isAct ? 'bg-accent-soft/65' : 'hover:bg-sunken/60'
                  }`}
                >
                  <FontAwesomeIcon
                    icon={faFileCode}
                    aria-hidden="true"
                    className={`mt-0.5 shrink-0 text-[13px] ${isAct ? 'text-accent' : 'text-ink-3'}`}
                  />
                  <div className="min-w-0">
                    <div className="font-mono text-[12.5px] font-semibold text-ink">
                      {file.path}
                    </div>
                    <div className="mt-0.5 text-[12px] text-ink-2">
                      {lang === 'id' ? file.roleId : file.roleEn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-line-2">
            <CodeBlock code={activeFile.snippet} language="plain" />
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="overflow-hidden rounded-xl border border-line bg-code">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-code-ink">
                <FontAwesomeIcon icon={faRocket} className="text-signal" aria-hidden="true" />
                <span>{t.vercelTitle}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('cli', DEPLOY_CLI)}
                className="inline-flex h-7 items-center gap-1.5 rounded bg-white/10 px-2.5 text-[12px] font-medium text-code-ink transition-colors hover:bg-white/18"
              >
                <FontAwesomeIcon icon={copiedId === 'cli' ? faCheck : faCopy} aria-hidden="true" />
                <span>{copiedId === 'cli' ? t.copied : t.copyCmd}</span>
              </button>
            </div>
            <CodeBlock code={DEPLOY_CLI} language="plain" />
          </div>

          <div className="rounded-xl border border-line bg-surface p-5">
            <h3 className="font-wide text-[14.5px] font-bold text-ink">
              {lang === 'id' ? 'Catatan deploy Vercel' : 'Vercel deployment notes'}
            </h3>
            <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-ink-2">
              <li>
                <span className="tnum mr-1.5 font-mono font-semibold text-accent">1.</span>
                {lang === 'id'
                  ? 'Push repositori ke GitHub dan impor di vercel.com/new dengan preset framework Vite.'
                  : 'Push the repository to GitHub and import it at vercel.com/new with the Vite preset.'}
              </li>
              <li>
                <span className="tnum mr-1.5 font-mono font-semibold text-accent">2.</span>
                {lang === 'id'
                  ? 'vercel.json otomatis mendaftarkan /api/convert, /api/presets, dan /api/health sebagai Serverless Functions.'
                  : 'vercel.json maps /api/convert, /api/presets, and /api/health as Serverless Functions automatically.'}
              </li>
              <li>
                <span className="tnum mr-1.5 font-mono font-semibold text-accent">3.</span>
                {lang === 'id'
                  ? 'Isi VITE_SITE_URL di Environment Variables bila memakai domain kustom.'
                  : 'Set VITE_SITE_URL in Environment Variables when serving on a custom domain.'}
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

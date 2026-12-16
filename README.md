<p align="center">
  <img src="public/readme.jpg" alt="AlyaVector" width="320" />
</p>

<h1 align="center">AlyaVector</h1>

<p align="center">
  Open-source image-to-vector converter targeting native <strong>Alight Motion 5.0 XML</strong> and <strong>SVG</strong> — with a 60 fps workbench studio, Web Worker tracing, and a Vercel-ready REST API.
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-1d5c4a.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/TypeScript-strict-1d5c4a.svg" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-19-1d5c4a.svg" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-1d5c4a.svg" alt="Vite 8" />
  <img src="https://img.shields.io/badge/deploy-Vercel-1d5c4a.svg" alt="Vercel Ready" />
</p>

---

## Overview

**AlyaVector** converts raster artwork (`PNG`, `JPG`, `WebP`, `GIF` — including alpha transparency) into clean, editable `<shape>` layers formatted specifically for **Alight Motion 5.0 (`5.0.273.1028425`)** as well as standalone `.svg`.

The same pure-TypeScript vectorization engine runs inside:
- A **browser Web Worker** for responsive 60 fps parameter tuning with zero upload required.
- A local **Express** server (`server.ts`) for self-hosting and development.
- **Vercel Serverless Functions** (`/api/*`) for WhatsApp bots, Discord bots, and automated pipelines.

---

## Key Features

- **Perceptual Quantization & Water-Tight Ward-RAG**: Combines 3D histogram Median-Cut, deterministic weighted K-Means++, connected-component speckle absorption, and weighted Region Adjacency Graph merging so adjacent regions stay seamless with zero gaps.
- **Sub-Pixel Staircase Straightener & Per-Shape True Color**: Keeps logo corners and diagonal strokes straight (`M/L/Z`) or fits smooth Cubic Bezier arcs (`M/L/C/Z`), with optional per-shape source color sampling (`exactRegionColor`) for photorealistic gradients and skin tones.
- **Topological Layer Ordering**: Emits each contour as an independent 13-digit-ID `<shape>` ordered by outer-enclosed area descending so thin outlines stay beneath facial details, plus `reverseOrder`, `baseBackdrop`, `pivotMode`, and `<embedScene>` grouping.
- **60 fps Workbench Studio**:
  - **Web Worker Tracer** (`src/lib/vectorize.worker.ts`) with latest-request-wins scheduling (`src/lib/useVectorizer.ts`) so slider drags never stall the main thread.
  - **Cutting-Mat Viewport** with technical rulers, GPU pan & `Ctrl + Wheel` zoom, artboard backdrop switcher (`checker` / `dark` / `white`), and zero-rerender split compare (`--split` CSS variable).
  - **Zero-Rerender Build Playback** animating thousands of layers sequentially at 60 fps and **AM Wireframe** (`#00F5A0`) contour inspection.
  - **Virtualized Layer & Palette Inspector** rendering only visible DOM rows even on `2,000+` layer projects, with palette filtering, one-click hex copy, search, and per-layer visibility toggles.
  - **Multi-Image Filmstrip** supporting multi-file upload, active image replacement, drag-and-drop, and clipboard paste (`Ctrl+V` / `Cmd+V`).
  - **Bilingual UI & Theme**: Indonesian (`id`) and English (`en`), Light and Dark workbench themes with Font Awesome icons.

---

## Studio Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `1` / `2` / `3` | Switch viewport between **Vector**, **Compare**, and **Original** |
| `W` | Toggle **AM Wireframe** (`#00F5A0`) contour overlay |
| `Space` | Play or stop the 60 fps **Layer Build** sequence |
| `X` | Toggle live syntax-highlighted **XML** inspector |
| `+` / `-` | Zoom canvas in or out |
| `0` | Reset zoom and center artwork (`Fit`) |
| `Ctrl+S` / `Cmd+S` | Download **Alight Motion `.xml`** |
| `Ctrl+V` / `Cmd+V` | Paste an image directly from clipboard |
| `?` | Open keyboard shortcuts reference |
| `Esc` | Close modal / XML viewer / clear active layer selection |

---

## Sample Alight Motion 5.0 XML Output

```xml
<?xml version='1.0' encoding='UTF-8' ?><!--
Created by Alight Motion (http://alightmotion.com)
Exported: 2026-12-13 07:39 PM
5.0.273.1028425 (1028425)
2d5c0f8 (20 Mei 2026 04.16.19)
-->
<scene title="AlyaVector" width="1080" height="1080" exportWidth="1080" exportHeight="1080" precompose="dynamicResolution" bgcolor="#ff000000" totalTime="2015" fps="60" modifiedTime="1797165562824" amver="1028425" ffver="106" am="com.alightcreative.motion/5.0.273.1028425" amplatform="android" retime="freeze" retimeAdaptFPS="false">
  <shape id="9971397250001" label="Bentuk 1" startTime="0" endTime="2015" fillType="color" mediaFillMode="fill">
    <transform>
      <location value="540.000000,540.000000,0.000000" />
    </transform>
    <fillColor value="#ffa2abe6" />
    <path d="M 0.0 -100.0L -7.82 -49.38L -30.9 -95.11L 0.0 -100.0Z" />
  </shape>
</scene>
```

---

## Quick Start

Requirements: **Node.js 20+**

```bash
# 1. Clone and install dependencies
git clone https://github.com/NimzzAI/AlyaVector.git
cd AlyaVector
npm install

# 2. Configure site URL metadata (optional for local dev)
cp .env.example .env

# 3. Start local dev server (Frontend + REST API on http://localhost:3000)
npm run dev
```

### Verification & Production Build

```bash
# Type-check with TypeScript
npm run lint

# Build client + worker bundle into dist/
npm run build

# Serve production build via Express
NODE_ENV=production npm start
```

---

## Project Structure

```text
alyavector/
├── api/                         # Vercel Serverless Functions
│   ├── convert.ts               # POST /api/convert (JSON base64 & raw binary)
│   ├── health.ts                # GET  /api/health
│   └── presets.ts               # GET  /api/presets
├── python/                      # Optional high-accuracy Python engine + benchmark + tests
│   ├── alya_engine/             # Engine, Alight Motion XML builder, HTTP service, CLI
│   ├── benchmark/               # Reproducible TS-vs-Python accuracy benchmark
│   └── tests/                   # pytest suite
├── plugins/
│   └── siteMeta.ts              # Injects <site-meta>, JSON-LD, robots.txt, sitemap, manifest
├── public/                      # Favicons, PWA icons, OG image, README banner
├── src/
│   ├── components/
│   │   ├── ApiDocsSection.tsx   # Live /api/convert playground & integration docs
│   │   ├── ConverterStudio.tsx  # 3-pane workbench, virtualized layer inspector & shortcuts
│   │   ├── GuideSection.tsx     # 5-step workflow, Android/iOS import, XML anatomy & preset apply
│   │   ├── ImageTrayBar.tsx     # Multi-image filmstrip & clipboard/drop actions
│   │   ├── Navbar.tsx           # Brand mark, navigation pill, language & theme toggles
│   │   ├── OpenSourceSection.tsx# 6-stage pipeline explorer & Vercel checklist
│   │   ├── SplitCompareCanvas.tsx # 60fps cutting-mat canvas, split compare & build playback
│   │   └── ui.tsx               # Shared workbench primitives (Button, Segmented, Slider, CodeBlock)
│   ├── lib/
│   │   ├── apiCore.ts           # Sharp image decode + shared option sanitization
│   │   ├── i18n.ts              # Indonesian & English interface strings
│   │   ├── presetsClient.ts     # Curated conversion presets
│   │   ├── samples.ts           # Procedural built-in sample artworks
│   │   ├── useVectorizer.ts     # React hook managing Web Worker scheduling
│   │   ├── vectorize.worker.ts  # Off-main-thread Web Worker wrapper
│   │   └── vectorizer.ts        # Core quantization, Ward-RAG, contour tracer & AM XML emitter
│   ├── App.tsx                  # Root shell, file ingestion, clipboard listener & routing
│   └── index.css                # Workbench CSS tokens, cutting-mat & slider styles
├── server.ts                    # Local Express + Vite dev/prod server
├── site.config.ts               # Single source of truth for SEO & PWA metadata
└── vercel.json                  # Vercel SPA rewrites & serverless configuration
```

---

## REST API Reference

Maximum payload size: **10 MB** (`PNG`, `JPG`, `WebP`, `GIF`).

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/convert` | `POST` | Convert an image (`imageBase64` JSON or raw binary body) into AM 5.0 XML, SVG, or JSON |
| `/api/presets` | `GET` | Return all built-in conversion presets and option defaults |
| `/api/health` | `GET` | Service status, supported MIME types, and payload size limit |

### Built-In Presets

| Preset ID | Colors | Trace | Max Layers | Notes |
| :--- | :---: | :---: | :---: | :--- |
| `photo-99` | `96` | `640 px` | `2000` | Water-tight Ward-RAG + per-shape True-Color for photorealistic results |
| `anime-cel` | `48` | `520 px` | `900` | Default balanced profile for anime characters, eyes, hair, and shading |
| `high-accuracy` | `32` | `440 px` | `320` | Lightweight water-tight stack tuned for mobile Alight Motion editing |
| `logo-crisp` | `8` | `460 px` | `160` | Straight-line polygons (`M/L/Z`) with 1× denoise for logos and icons |

### Request Options

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `preset` | `string` | — | `photo-99`, `anime-cel`, `high-accuracy`, or `logo-crisp` |
| `format` | `"json" \| "xml" \| "svg"` | `"json"` | Output payload format |
| `colors` | `number` (`2–128`) | `48` | Quantization palette color count |
| `traceResolution` | `number` (`120–800`) | `520` | Longest edge resolution in pixels during contour tracing |
| `maxLayers` | `number` (`0–3000`) | `900` | Maximum retained `<shape>` layers (`0` = unlimited) |
| `minArea` | `number` (`1–500`) | `3` | Minimum pixel region area before absorption into neighbor |
| `simplification` | `number` (`0.15–3.5`) | `0.45` | Line straightening and RDP curve tolerance |
| `denoisePasses` | `number` (`0–2`) | `0` | Adaptive edge-preserving bilateral denoise passes |
| `exactRegionColor` | `boolean` | `true` | Sample each shape’s exact source photo RGB average |
| `curveMode` | `"bezier" \| "polygon"` | `"bezier"` | Smooth Cubic Bezier (`M/L/C/Z`) or straight lines (`M/L/Z`) |
| `engine` | `"ts" \| "python"` | `"ts"` | Vectorization engine. `python` = higher accuracy (see [Python Engine](#python-engine-higher-accuracy)); falls back to `ts` automatically if unavailable. Response `stats.engine` / `stats.engineNote` report what was used |
| `xmlPathSchema` | `"am-path-tag" \| "am-property-tag"` | `"am-path-tag"` | XML path element format (`<path d="..." />` for AM 5.0) |
| `canvasWidth` / `canvasHeight` | `number` (`256–4096`) | `1080` / `1080` | Alight Motion project canvas dimensions |
| `durationMs` | `number` (`500–60000`) | `2015` | Scene duration in milliseconds |
| `fps` | `number` | `60` | Project frame rate (`24`, `30`, `60`) |
| `layerOrder` | `"area-desc" \| "area-asc" \| "color-group"` | `"area-desc"` | Shape stacking rule |
| `pivotMode` | `"layer" \| "canvas"` | `"layer"` | Transform `<location>` origin per shape or canvas center |
| `baseBackdrop` | `boolean` | `true` | Add dominant-color base shape to prevent hairline seams |
| `reverseOrder` | `boolean` | `false` | Reverse final XML `<shape>` stack order |
| `wrapInGroup` | `boolean` | `false` | Wrap all layers inside a single `<embedScene>` group |
| `projectTitle` | `string` | `"AlyaVector"` | Project title attribute on `<scene>` |
| `layerPrefix` | `string` | `"Bentuk"` | Layer label prefix (`Bentuk 1`, `Bentuk 2`, …) |

### Example Requests

```bash
# Raw binary upload returning downloadable Alight Motion XML
curl -X POST "http://localhost:3000/api/convert?format=xml&preset=anime-cel" \
  -H "Content-Type: image/png" \
  --data-binary "@artwork.png" \
  -o AlyaVector.xml
```

```js
import fs from 'node:fs/promises';

const buffer = await fs.readFile('./artwork.png');
const res = await fetch('http://localhost:3000/api/convert', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    imageBase64: buffer.toString('base64'),
    format: 'json',
    options: { preset: 'photo-99', canvasWidth: 1080, canvasHeight: 1080 },
  }),
});

const data = await res.json();
if (!data.ok) throw new Error(data.error);
await fs.writeFile('AlyaVector.xml', data.xml, 'utf8');
```

---

## Python Engine (Higher Accuracy)

An optional second engine, written in Python (`numpy` + `OpenCV` + `contourpy`), lives in [`python/`](python/).
It produces the same Alight Motion 5.0 XML / SVG / JSON as the TypeScript engine and is selected per request with `engine=python`.
If it is not configured or fails, the API silently falls back to the TypeScript engine (`stats.engineNote` explains why).

**What it does differently**

- Bottom-up **Ward region merging** in CIE Lab starting from a 64-cluster over-segmentation, so the layer budget goes where the error is.
- **Sub-pixel contours** (cubic-upsampled iso-line) instead of pixel-staircase tracing, then Douglas–Peucker + corner-aware Béziers.
- Region color from **interior pixels only** (no anti-alias bias); gap-free stacking (each layer slides 1 px under the layers painted above it).
- Thin 1 px lines survive (no majority filter on the initial labels).

**Run it**

```bash
pip install -r python/requirements.txt
cd python && python -m alya_engine.service          # http://127.0.0.1:8001
# in the Node app's environment:
export PY_ENGINE_URL=http://127.0.0.1:8001          # optional: PY_ENGINE_TOKEN, PY_ENGINE_TIMEOUT_MS
curl -X POST "http://localhost:3000/api/convert?format=xml&engine=python&preset=anime-cel" \
  -H "Content-Type: image/png" --data-binary @image.png -o out.xml
# or without the API:
python -m alya_engine image.png -o out.xml --max-layers 900
```

> **Vercel note:** the Python engine runs as a separate service (VPS, Railway, Render, Fly…; a `python/Dockerfile` is included), not inside the Vercel Node functions. Point `PY_ENGINE_URL` at it. Without it, `engine=python` falls back to TypeScript.

**Measured accuracy** — 4 anime-style test images × 3 built-in presets, same trace resolution and layer budget, SVG re-rendered and compared with the source (mean CIE Lab ΔE, lower is better). Reproduce with `python/benchmark/bench.py`.

| Preset | ΔE (TS → Python) | PSNR | SSIM | Edge F1 | SVG size |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `high-accuracy` | 4.03 → 3.26 (**−19%**) | 25.7 → 26.8 dB | 0.836 → 0.871 | 0.814 → 0.874 | 229 → 283 KB |
| `anime-cel` | 3.32 → 2.62 (**−21%**) | 27.2 → 28.8 dB | 0.890 → 0.916 | 0.904 → 0.924 | 779 → 816 KB |
| `photo-99` | 2.87 → 2.43 (**−15%**) | 27.9 → 29.4 dB | 0.913 → 0.924 | 0.937 → 0.938 | 1420 → 1789 KB |

Because Python uses the full `maxLayers` budget and its files are somewhat larger, the fair check is **size-matched** (Python tolerance raised until its SVG is no larger than TypeScript's):
ΔE **−19.6%** (`anime-cel`), **−15.4%** (`high-accuracy`), **−12.0%** (`photo-99`), with higher PSNR/SSIM in all three.
Only in `photo-99` is edge F1 marginally lower (0.937 → 0.934) at equal size.

**Limits to know:** the benchmark uses only 4 images (anime/cel style), measures re-rendered SVG rather than the Alight Motion app itself, and the Python engine is slower (≈2–4 s vs ≈1 s per image). Run `python/benchmark/bench.py` on your own artwork before relying on the numbers.

**Tests:** `cd python && pip install pytest && pytest` (12 tests incl. regressions for border-touching regions, 1 px lines, transparency, and the HTTP service).

## Site Configuration & Vercel Deployment

Copy `.env.example` to `.env` and set `VITE_SITE_URL` without a trailing slash:

```env
VITE_SITE_URL=https://your-domain.com
GOOGLE_SITE_VERIFICATION=
```

URL resolution order: `VITE_SITE_URL` → `VERCEL_PROJECT_PRODUCTION_URL` (set automatically on Vercel) → `http://localhost:3000`.

Metadata is configured centrally in `site.config.ts` and injected via `plugins/siteMeta.ts` along with generated `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, Open Graph tags, Twitter Cards, and JSON-LD `WebApplication` schema.

### Deploying to Vercel

```bash
npm i -g vercel
vercel --prod
```

Or import the repository at [vercel.com/new](https://vercel.com/new) with the **Vite** framework preset. `vercel.json` automatically configures `/api/convert`, `/api/presets`, and `/api/health` as Node.js Serverless Functions (`maxDuration: 30s`, `memory: 1024 MB`).

### Public Assets

| File | Dimensions | Purpose |
| :--- | :--- | :--- |
| `public/favicon.ico` | 16 / 32 / 48 / 64 px | Browser tab favicon |
| `public/icon-192.png`, `public/icon-512.png` | 192 / 512 px | PWA & web manifest icons |
| `public/apple-touch-icon.png` | 180 px | iOS home screen icon |
| `public/og-image.jpg` | 1200×630 | Open Graph & social preview card |
| `public/readme.jpg` | 720×720 | README banner image |
| `public/favico.jpg` | 498×498 | Original icon source |

---

## Contributing & License

Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a Pull Request.

Released under the [MIT License](./LICENSE).

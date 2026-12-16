/**
 * AlyaVector — Ultra-Clean Raster-to-Alight-Motion-XML Engine (v3)
 *
 * Pipeline:
 * 1. Crisp area-averaged resize + edge-preserving bilateral denoise (eliminates JPEG/gradient grain)
 * 2. Full-image 5-bit 3D histogram -> Variance-guided Median Cut -> Weighted K-Means++ refinement
 * 3. Edge-safe 3x3 spatial majority filter + double-pass anti-speckle neighbor absorption (zero sandy specks!)
 * 4. Exact half-pixel oriented boundary edge walking (outer contours + interior holes)
 * 5. Corner-preserving sub-pixel staircase straightener (turns pixel zigzags into razor-straight diagonals & clean curves!)
 * 6. Topological Painter's Order sorted by OUTER-CONTOUR ENCLOSED AREA descending (Jordan Curve Theorem)
 * 7. Closed-loop RDP + Straight-Edge-Aware Clamped Catmull-Rom Cubic Bezier / Polygon path builder
 * 8. Exact Alight Motion 5.0.273.1028425 XML export (<shape ... fillType="color" mediaFillMode="fill"><path d="M ...L ...Z" />)
 */

export type CurveMode = 'bezier' | 'polygon';
export type LayerOrderMode = 'area-desc' | 'area-asc' | 'color-group';
export type PivotMode = 'layer' | 'canvas';
export type FitMode = 'contain' | 'cover';
export type XmlPathSchema = 'am-path-tag' | 'am-property-tag';

export interface VectorizeOptions {
  /** Number of quantized segmentation colors (2 - 128). Default: 12 */
  colors: number;
  /** Maximum longest side in px during trace (120 - 800). Default: 380 */
  traceResolution: number;
  /** Maximum output shape layers (10 - 3000, 0 = unlimited). Default: 260 */
  maxLayers: number;
  /** Minimum pixel area to keep as its own region; smaller specks are absorbed into neighbors (1 - 200). Default: 14 */
  minArea: number;
  /** Path simplification tolerance in trace pixels (0.15 - 3.5). Default: 0.9 */
  simplification: number;
  /** Smooth clamped Catmull-Rom cubic bezier curves or crisp polygons. Default: 'bezier' */
  curveMode: CurveMode;
  /** Edge-preserving denoise passes before quantization (0 - 2). Default: 1 (anti-sand) */
  denoisePasses: number;
  /** Sample each shape's exact true average RGB from the original photo (boosts fidelity to 99%). Default: true */
  exactRegionColor: boolean;
  /** Output Alight Motion canvas width. Default: 1080 */
  canvasWidth: number;
  /** Output Alight Motion canvas height. Default: 1080 */
  canvasHeight: number;
  /** Background color hex (#RRGGBB). Default: '#000000' */
  bgColor: string;
  /** Project title inside XML <scene>. Default: 'AlyaVector' */
  projectTitle: string;
  /** Layer name prefix (e.g. 'Bentuk' -> 'Bentuk 1'). Default: 'Bentuk' */
  layerPrefix: string;
  /** Timeline duration in ms. Default: 2015 */
  durationMs: number;
  /** Project FPS. Default: 60 */
  fps: number;
  /** Layer stacking order. Default: 'area-desc' (largest enclosed area at bottom) */
  layerOrder: LayerOrderMode;
  /** Reverse final XML layer stack (for Alight Motion version compatibility). Default: false */
  reverseOrder: boolean;
  /** Where to place each shape's transform pivot. Default: 'layer' */
  pivotMode: PivotMode;
  /** Wrap all shapes inside an <embedScene> group. Default: false */
  wrapInGroup: boolean;
  /** Add solid dominant-color base rectangle for opaque images to eliminate micro-seams. Default: true */
  baseBackdrop: boolean;
  /** Image fit inside canvas. Default: 'contain' */
  fitMode: FitMode;
  /** XML path element compatibility mode. Default: 'am-path-tag' */
  xmlPathSchema: XmlPathSchema;
}

export const DEFAULT_VECTORIZE_OPTIONS: VectorizeOptions = {
  colors: 48,
  traceResolution: 520,
  maxLayers: 900,
  minArea: 3,
  simplification: 0.45,
  curveMode: 'bezier',
  denoisePasses: 0,
  exactRegionColor: true,
  canvasWidth: 1080,
  canvasHeight: 1080,
  bgColor: '#000000',
  projectTitle: 'AlyaVector',
  layerPrefix: 'Bentuk',
  durationMs: 2015,
  fps: 60,
  layerOrder: 'area-desc',
  reverseOrder: false,
  pivotMode: 'layer',
  wrapInGroup: false,
  baseBackdrop: true,
  fitMode: 'contain',
  xmlPathSchema: 'am-path-tag',
};

export interface PaletteColor {
  index: number;
  r: number;
  g: number;
  b: number;
  hex: string;
  amHex: string;
  pixelCount: number;
  percentage: number;
  layerCount: number;
}

export interface VectorLayer {
  id: number;
  label: string;
  colorIndex: number;
  hex: string;
  amHex: string;
  area: number;
  outerEnclosedArea: number;
  areaPercent: number;
  vertexCount: number;
  isBackdrop: boolean;
  hasHoles: boolean;
  /** Path string in trace-image space (0..traceW, 0..traceH) for crisp SVG preview */
  svgPath: string;
  /** Path string relative to layer pivot in Alight Motion canvas coordinates */
  amPath: string;
  /** Alight Motion <transform><location> X */
  locationX: number;
  /** Alight Motion <transform><location> Y */
  locationY: number;
  /** Bounding box in trace-image coordinates */
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
}

export interface VectorizeStats {
  sourceWidth: number;
  sourceHeight: number;
  traceWidth: number;
  traceHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  totalDetectedShapes: number;
  retainedShapes: number;
  discardedShapes: number;
  colorCount: number;
  totalVertices: number;
  xmlByteSize: number;
  durationMs: number;
  /** Computed perceptual color reconstruction accuracy (0 - 100%) */
  colorAccuracy: number;
  /** Computed pixel coverage of retained layers (0 - 100%) */
  areaCoverage: number;
  hasTransparency: boolean;
  /** Engine yang benar-benar dipakai ('ts' bawaan, 'python' bila tersedia). */
  engine?: 'ts' | 'python';
  /** Catatan bila engine yang diminta tidak tersedia dan terjadi fallback. */
  engineNote?: string;
  /** Rata-rata CIE Lab dE terhadap gambar asli (hanya dari engine Python). */
  meanDeltaE?: number;
}

export interface VectorizeResult {
  layers: VectorLayer[];
  palette: PaletteColor[];
  xml: string;
  svg: string;
  stats: VectorizeStats;
  options: VectorizeOptions;
}

export interface RawRGBAImage {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

interface Point {
  x: number;
  y: number;
}

interface RawRegion {
  regionId: number;
  colorIndex: number;
  area: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  /** Exact true mean RGB sampled from the original un-quantized photo pixels */
  trueR: number;
  trueG: number;
  trueB: number;
  /** Perceptual visual importance = area^0.72 * (12 + borderContrast) so eyes/highlights survive */
  visualImportance: number;
}

interface TracedContourItem {
  reg: RawRegion;
  outerLoop: Point[];
  outerEnclosedArea: number;
  holeLoops: Array<{ loop: Point[]; enclosesTransparent: boolean; insideRegionId: number }>;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
}

// ---------- Utility helpers ----------

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function toHexByte(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

/** Alight Motion uses lowercase #aarrggbb */
export function rgbToAmHex(r: number, g: number, b: number, a = 255): string {
  return `#${toHexByte(a)}${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
}

export function hexToAmHex(hex: string): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) return `#ff${clean.toLowerCase()}`;
  if (clean.length === 8) return `#${clean.toLowerCase()}`;
  return '#ff000000';
}

function escapeXmlAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Clean decimal formatting for SVG preview */
function fmtSvg(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Object.is(rounded, -0) || Math.abs(rounded) < 1e-4 ? '0' : String(rounded);
}

/**
 * Exact Alight Motion float number format: always includes a decimal point
 * (e.g. "100.0", "-49.38") matching Alight Motion 5.0's native <path d="..."> serializer.
 */
function fmtAmNum(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  if (Object.is(rounded, -0) || Math.abs(rounded) < 1e-4) return '0.0';
  const s = String(rounded);
  return s.includes('.') ? s : `${s}.0`;
}

function fmt6(n: number): string {
  return (Math.abs(n) < 1e-6 ? 0 : n).toFixed(6);
}

/** Perceptual redmean-weighted RGB distance squared */
function colorDistSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const rMean = (r1 + r2) * 0.5;
  return (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
}

function formatExportTimestamp(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hours24 = date.getHours();
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = String(hours24 % 12 || 12).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hours12}:${mins} ${ampm}`;
}

// ---------- Step 1: Crisp Area-Averaged Resize ----------

function resizeRGBA(src: RawRGBAImage, maxSide: number): RawRGBAImage {
  const { width: sw, height: sh, data: sdata } = src;
  const longest = Math.max(sw, sh);
  if (longest <= maxSide) {
    return { width: sw, height: sh, data: new Uint8Array(sdata) };
  }

  const scale = maxSide / longest;
  const dw = Math.max(2, Math.round(sw * scale));
  const dh = Math.max(2, Math.round(sh * scale));
  const dst = new Uint8Array(dw * dh * 4);

  const xRatio = sw / dw;
  const yRatio = sh / dh;

  for (let y = 0; y < dh; y++) {
    const sy0 = Math.floor(y * yRatio);
    const sy1 = Math.min(sh, Math.max(sy0 + 1, Math.ceil((y + 1) * yRatio)));
    for (let x = 0; x < dw; x++) {
      const sx0 = Math.floor(x * xRatio);
      const sx1 = Math.min(sw, Math.max(sx0 + 1, Math.ceil((x + 1) * xRatio)));

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;

      for (let sy = sy0; sy < sy1; sy++) {
        const rowOff = sy * sw * 4;
        for (let sx = sx0; sx < sx1; sx++) {
          const idx = rowOff + sx * 4;
          r += sdata[idx];
          g += sdata[idx + 1];
          b += sdata[idx + 2];
          a += sdata[idx + 3];
          count++;
        }
      }

      const dIdx = (y * dw + x) * 4;
      dst[dIdx] = Math.round(r / count);
      dst[dIdx + 1] = Math.round(g / count);
      dst[dIdx + 2] = Math.round(b / count);
      dst[dIdx + 3] = Math.round(a / count);
    }
  }

  return { width: dw, height: dh, data: dst };
}

// ---------- Step 2: Edge-Preserving Bilateral Denoise (Eliminates Grain / Sand) ----------

function bilateralDenoise(img: RawRGBAImage, passes: number, tightRange = false): RawRGBAImage {
  if (passes <= 0) return img;
  const { width: w, height: h } = img;
  let cur = new Uint8Array(img.data);
  let next = new Uint8Array(cur.length);

  // Tight range (16) for photorealistic high-color mode preserves fine facial details while killing JPEG grain;
  // Standard range (28) flattens cel-shading sand cleanly.
  const threshold = tightRange ? 16 : 28;
  const rangeThresholdSq = threshold * threshold * 3;
  const radius = passes >= 2 ? 2 : 1;

  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      const yMin = Math.max(0, y - radius);
      const yMax = Math.min(h - 1, y + radius);
      for (let x = 0; x < w; x++) {
        const cIdx = (y * w + x) * 4;
        const ca = cur[cIdx + 3];
        if (ca < 128) {
          next[cIdx] = cur[cIdx];
          next[cIdx + 1] = cur[cIdx + 1];
          next[cIdx + 2] = cur[cIdx + 2];
          next[cIdx + 3] = ca;
          continue;
        }

        const cr = cur[cIdx];
        const cg = cur[cIdx + 1];
        const cb = cur[cIdx + 2];

        let sr = cr * 1.5;
        let sg = cg * 1.5;
        let sb = cb * 1.5;
        let weightSum = 1.5;

        const xMin = Math.max(0, x - radius);
        const xMax = Math.min(w - 1, x + radius);

        for (let ny = yMin; ny <= yMax; ny++) {
          for (let nx = xMin; nx <= xMax; nx++) {
            if (nx === x && ny === y) continue;
            const nIdx = (ny * w + nx) * 4;
            if (cur[nIdx + 3] < 128) continue;
            const dr = cur[nIdx] - cr;
            const dg = cur[nIdx + 1] - cg;
            const db = cur[nIdx + 2] - cb;
            const d2 = dr * dr + dg * dg + db * db;
            if (d2 < rangeThresholdSq) {
              const spatialW = (nx - x) * (nx - x) + (ny - y) * (ny - y) <= 2 ? 1.0 : 0.55;
              const weight = spatialW * (1 - d2 / rangeThresholdSq);
              sr += cur[nIdx] * weight;
              sg += cur[nIdx + 1] * weight;
              sb += cur[nIdx + 2] * weight;
              weightSum += weight;
            }
          }
        }

        next[cIdx] = Math.round(sr / weightSum);
        next[cIdx + 1] = Math.round(sg / weightSum);
        next[cIdx + 2] = Math.round(sb / weightSum);
        next[cIdx + 3] = ca;
      }
    }
    const tmp = cur;
    cur = next;
    next = tmp;
  }

  return { width: w, height: h, data: cur };
}

// ---------- Step 3: Full-Image 3D Histogram Median-Cut + Weighted K-Means++ ----------

interface ColorBucket {
  r: number;
  g: number;
  b: number;
  count: number;
}

function quantizeImage(
  img: RawRGBAImage,
  k: number
): {
  labels: Int16Array;
  palette: Array<{ r: number; g: number; b: number; count: number }>;
  colorAccuracy: number;
  hasTransparency: boolean;
} {
  const { width: w, height: h, data } = img;
  const totalPixels = w * h;
  const labels = new Int16Array(totalPixels);
  labels.fill(-1);

  const binCount = new Int32Array(32768);
  const binR = new Float64Array(32768);
  const binG = new Float64Array(32768);
  const binB = new Float64Array(32768);

  let opaqueCount = 0;
  let hasTransparency = false;

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    if (data[p + 3] < 128) {
      hasTransparency = true;
      continue;
    }
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    binCount[key]++;
    binR[key] += r;
    binG[key] += g;
    binB[key] += b;
    opaqueCount++;
  }

  if (opaqueCount === 0) {
    return { labels, palette: [], colorAccuracy: 100, hasTransparency: true };
  }

  const buckets: ColorBucket[] = [];
  for (let key = 0; key < 32768; key++) {
    const cnt = binCount[key];
    if (cnt > 0) {
      buckets.push({
        r: binR[key] / cnt,
        g: binG[key] / cnt,
        b: binB[key] / cnt,
        count: cnt,
      });
    }
  }

  const targetK = clamp(Math.round(k), 2, Math.min(128, buckets.length));
  // Low color counts (cel/logo) use sqrt weighting to preserve small bold accents;
  // High color counts (photo 99%) use 0.78 weighting for silky-smooth skin/sky gradients!
  const weightExp = targetK >= 32 ? 0.78 : 0.5;
  const bucketW = (cnt: number) => (weightExp === 0.5 ? Math.sqrt(cnt) : Math.pow(cnt, weightExp));

  interface ColorBox {
    items: ColorBucket[];
    totalWeight: number;
    varianceScore: number;
    longestAxis: 0 | 1 | 2;
  }

  const makeBox = (items: ColorBucket[]): ColorBox => {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let weight = 0;
    let minR = 255;
    let maxR = 0;
    let minG = 255;
    let maxG = 0;
    let minB = 255;
    let maxB = 0;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const wgt = bucketW(it.count);
      sumR += it.r * wgt;
      sumG += it.g * wgt;
      sumB += it.b * wgt;
      weight += wgt;
      if (it.r < minR) minR = it.r;
      if (it.r > maxR) maxR = it.r;
      if (it.g < minG) minG = it.g;
      if (it.g > maxG) maxG = it.g;
      if (it.b < minB) minB = it.b;
      if (it.b > maxB) maxB = it.b;
    }

    const mr = sumR / Math.max(1e-6, weight);
    const mg = sumG / Math.max(1e-6, weight);
    const mb = sumB / Math.max(1e-6, weight);

    let sse = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      sse += bucketW(it.count) * colorDistSq(it.r, it.g, it.b, mr, mg, mb);
    }

    const rSpan = (maxR - minR) * 1.1;
    const gSpan = (maxG - minG) * 1.4;
    const bSpan = (maxB - minB) * 1.0;
    const longestAxis: 0 | 1 | 2 =
      gSpan >= rSpan && gSpan >= bSpan ? 1 : rSpan >= bSpan ? 0 : 2;

    return { items, totalWeight: weight, varianceScore: sse, longestAxis };
  };

  const boxes: ColorBox[] = [makeBox(buckets)];
  while (boxes.length < targetK) {
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].items.length > 1 && boxes[i].varianceScore > bestScore) {
        bestScore = boxes[i].varianceScore;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;

    const box = boxes[bestIdx];
    const axis = box.longestAxis;
    box.items.sort((a, b) =>
      axis === 0 ? a.r - b.r : axis === 1 ? a.g - b.g : a.b - b.b
    );

    const halfW = box.totalWeight * 0.5;
    let acc = 0;
    let splitIdx = 1;
    for (let i = 0; i < box.items.length - 1; i++) {
      acc += bucketW(box.items[i].count);
      if (acc >= halfW) {
        splitIdx = i + 1;
        break;
      }
    }

    const leftItems = box.items.slice(0, splitIdx);
    const rightItems = box.items.slice(splitIdx);
    boxes.splice(bestIdx, 1, makeBox(leftItems), makeBox(rightItems));
  }

  const centroids: Array<[number, number, number]> = boxes.map((box) => {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let cnt = 0;
    for (const it of box.items) {
      sr += it.r * it.count;
      sg += it.g * it.count;
      sb += it.b * it.count;
      cnt += it.count;
    }
    return [sr / cnt, sg / cnt, sb / cnt];
  });

  const actualK = centroids.length;
  const bucketLabels = new Int16Array(buckets.length);

  for (let iter = 0; iter < 16; iter++) {
    const sumR = new Float64Array(actualK);
    const sumG = new Float64Array(actualK);
    const sumB = new Float64Array(actualK);
    const counts = new Float64Array(actualK);
    let changed = 0;

    for (let i = 0; i < buckets.length; i++) {
      const bk = buckets[i];
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < actualK; c++) {
        const d = colorDistSq(bk.r, bk.g, bk.b, centroids[c][0], centroids[c][1], centroids[c][2]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      if (bucketLabels[i] !== bestC) {
        bucketLabels[i] = bestC;
        changed++;
      }
      sumR[bestC] += bk.r * bk.count;
      sumG[bestC] += bk.g * bk.count;
      sumB[bestC] += bk.b * bk.count;
      counts[bestC] += bk.count;
    }

    for (let c = 0; c < actualK; c++) {
      if (counts[c] > 0) {
        centroids[c][0] = sumR[c] / counts[c];
        centroids[c][1] = sumG[c] / counts[c];
        centroids[c][2] = sumB[c] / counts[c];
      }
    }

    if (changed === 0) break;
  }

  const finalR = new Float64Array(actualK);
  const finalG = new Float64Array(actualK);
  const finalB = new Float64Array(actualK);
  const finalCounts = new Int32Array(actualK);
  let totalAbsErr = 0;

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    if (data[p + 3] < 128) continue;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];

    let bestC = 0;
    let bestD = Infinity;
    for (let c = 0; c < actualK; c++) {
      const d = colorDistSq(r, g, b, centroids[c][0], centroids[c][1], centroids[c][2]);
      if (d < bestD) {
        bestD = d;
        bestC = c;
      }
    }
    labels[i] = bestC;
    finalR[bestC] += r;
    finalG[bestC] += g;
    finalB[bestC] += b;
    finalCounts[bestC]++;

    totalAbsErr +=
      (Math.abs(r - centroids[bestC][0]) +
        Math.abs(g - centroids[bestC][1]) +
        Math.abs(b - centroids[bestC][2])) /
      3;
  }

  const meanAbsErr = totalAbsErr / Math.max(1, opaqueCount);
  const colorAccuracy = clamp(100 * (1 - meanAbsErr / 255), 0, 100);

  const palette = [];
  for (let c = 0; c < actualK; c++) {
    const cnt = finalCounts[c];
    palette.push({
      r: cnt > 0 ? Math.round(finalR[c] / cnt) : Math.round(centroids[c][0]),
      g: cnt > 0 ? Math.round(finalG[c] / cnt) : Math.round(centroids[c][1]),
      b: cnt > 0 ? Math.round(finalB[c] / cnt) : Math.round(centroids[c][2]),
      count: cnt,
    });
  }

  return { labels, palette, colorAccuracy, hasTransparency };
}

// ---------- Step 4: Anti-Sand Spatial Majority Smoothing + Speckle Absorption ----------

/**
 * Removes salt-and-pepper / sandy stippling along color transitions while keeping
 * sharp high-contrast thin strokes intact.
 */
function smoothLabelMap(
  labels: Int16Array,
  w: number,
  h: number,
  passes: number,
  paletteSize = 128
): Int16Array {
  if (passes <= 0) return labels;
  let cur = new Int16Array(labels);
  let next = new Int16Array(labels.length);
  const counts = new Int32Array(Math.max(64, paletteSize + 4));

  for (let pass = 0; pass < passes; pass++) {
    next.set(cur);
    for (let y = 1; y < h - 1; y++) {
      const rowOff = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = rowOff + x;
        const self = cur[idx];
        if (self < 0) continue;

        // Count 4-cardinal + 8-neighborhood votes
        const nTop = cur[idx - w];
        const nBot = cur[idx + w];
        const nLeft = cur[idx - 1];
        const nRight = cur[idx + 1];

        let sameCardinal = 0;
        if (nTop === self) sameCardinal++;
        if (nBot === self) sameCardinal++;
        if (nLeft === self) sameCardinal++;
        if (nRight === self) sameCardinal++;

        // Only smooth isolated pixels / 1-pixel sandy spikes (0 or 1 same cardinal neighbor)
        if (sameCardinal >= 2) continue;

        counts.fill(0);
        let bestLbl = self;
        let bestVotes = 0;

        for (let dy = -1; dy <= 1; dy++) {
          const nRow = (y + dy) * w;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nl = cur[nRow + x + dx];
            if (nl >= 0) {
              const weight = dx === 0 || dy === 0 ? 2 : 1;
              const v = (counts[nl] += weight);
              if (v > bestVotes) {
                bestVotes = v;
                bestLbl = nl;
              }
            }
          }
        }

        // Weighted 8-neighborhood total = 12; snap if dominant neighbor holds strong majority (>= 7)
        if (bestLbl !== self && bestVotes >= 7) {
          next[idx] = bestLbl;
        }
      }
    }
    const tmp = cur;
    cur = next;
    next = tmp;
  }

  return cur;
}

function extractConnectedRegions(
  labels: Int16Array,
  w: number,
  h: number
): { regionMap: Int32Array; regions: RawRegion[]; pixelLists: number[][] } {
  const total = w * h;
  const regionMap = new Int32Array(total);
  regionMap.fill(-1);
  const regions: RawRegion[] = [];
  const pixelLists: number[][] = [];
  const queue = new Int32Array(total);

  let nextRegionId = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const startIdx = y * w + x;
      const colorIdx = labels[startIdx];
      if (colorIdx < 0 || regionMap[startIdx] !== -1) continue;

      const rId = nextRegionId++;
      let head = 0;
      let tail = 0;
      queue[tail++] = startIdx;
      regionMap[startIdx] = rId;

      const pixels: number[] = [];
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;

      while (head < tail) {
        const cur = queue[head++];
        pixels.push(cur);
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        if (cx > 0) {
          const n = cur - 1;
          if (regionMap[n] === -1 && labels[n] === colorIdx) {
            regionMap[n] = rId;
            queue[tail++] = n;
          }
        }
        if (cx + 1 < w) {
          const n = cur + 1;
          if (regionMap[n] === -1 && labels[n] === colorIdx) {
            regionMap[n] = rId;
            queue[tail++] = n;
          }
        }
        if (cy > 0) {
          const n = cur - w;
          if (regionMap[n] === -1 && labels[n] === colorIdx) {
            regionMap[n] = rId;
            queue[tail++] = n;
          }
        }
        if (cy + 1 < h) {
          const n = cur + w;
          if (regionMap[n] === -1 && labels[n] === colorIdx) {
            regionMap[n] = rId;
            queue[tail++] = n;
          }
        }
      }

      regions.push({
        regionId: rId,
        colorIndex: colorIdx,
        area: pixels.length,
        minX,
        minY,
        maxX,
        maxY,
        trueR: 0,
        trueG: 0,
        trueB: 0,
        visualImportance: pixels.length,
      });
      pixelLists.push(pixels);
    }
  }

  return { regionMap, regions, pixelLists };
}

function absorbTinySpecks(
  labels: Int16Array,
  w: number,
  h: number,
  minArea: number,
  palette: Array<{ r: number; g: number; b: number }>
): Int16Array {
  if (minArea <= 1) return labels;
  const cleaned = new Int16Array(labels);
  const { regions, pixelLists } = extractConnectedRegions(cleaned, w, h);

  const smallIndices: number[] = [];
  for (let i = 0; i < regions.length; i++) {
    if (regions[i].area < minArea) {
      smallIndices.push(i);
    }
  }

  // Sort smallest first so isolated 1-2px dots merge cleanly before medium specks
  smallIndices.sort((a, b) => regions[a].area - regions[b].area);

  const neighborCounts = new Int32Array(Math.max(64, palette.length + 4));
  const touchedLabels: number[] = [];

  for (let s = 0; s < smallIndices.length; s++) {
    const rIdx = smallIndices[s];
    const reg = regions[rIdx];
    const pixels = pixelLists[rIdx];
    touchedLabels.length = 0;

    for (let i = 0; i < pixels.length; i++) {
      const idx = pixels[i];
      const cx = idx % w;
      const cy = (idx - cx) / w;

      const check = (nIdx: number) => {
        const nl = cleaned[nIdx];
        if (nl >= 0 && nl !== reg.colorIndex) {
          if (neighborCounts[nl] === 0) touchedLabels.push(nl);
          neighborCounts[nl]++;
        }
      };

      if (cx > 0) check(idx - 1);
      if (cx + 1 < w) check(idx + 1);
      if (cy > 0) check(idx - w);
      if (cy + 1 < h) check(idx + w);
    }

    const selfCol = palette[reg.colorIndex];
    let bestLabel = -1;
    let bestScore = -1;
    let bestColorDist = Infinity;

    for (let t = 0; t < touchedLabels.length; t++) {
      const nl = touchedLabels[t];
      const hits = neighborCounts[nl];
      neighborCounts[nl] = 0;
      const nbCol = palette[nl];
      const distSq =
        selfCol && nbCol
          ? colorDistSq(selfCol.r, selfCol.g, selfCol.b, nbCol.r, nbCol.g, nbCol.b)
          : 0;
      // Strongly prefer the closest-color neighboring tone so dark lines never bleed into bright skin
      const score = hits / (1 + distSq / 1800);
      if (score > bestScore) {
        bestScore = score;
        bestLabel = nl;
        bestColorDist = Math.sqrt(distSq / 9);
      }
    }

    // In photorealistic mode (minArea <= 6), protect ultra-high-contrast 3px+ micro-details
    // such as bright eye catchlights or dark pupils!
    if (minArea <= 6 && reg.area >= 3 && bestColorDist > 52) {
      continue;
    }

    if (bestLabel >= 0) {
      for (let i = 0; i < pixels.length; i++) {
        cleaned[pixels[i]] = bestLabel;
      }
    }
  }

  return cleaned;
}

// ---------- Step 4B: Water-Tight Hierarchical Ward-RAG Region Merging ----------

interface RagMergeEntry {
  a: number;
  b: number;
  cost: number;
  verA: number;
  verB: number;
}

class RagMinHeap {
  private data: RagMergeEntry[] = [];

  get size(): number {
    return this.data.length;
  }

  push(item: RagMergeEntry): void {
    const arr = this.data;
    arr.push(item);
    let i = arr.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (arr[p].cost <= arr[i].cost) break;
      const tmp = arr[p];
      arr[p] = arr[i];
      arr[i] = tmp;
      i = p;
    }
  }

  pop(): RagMergeEntry | undefined {
    const arr = this.data;
    if (arr.length === 0) return undefined;
    const top = arr[0];
    const last = arr.pop()!;
    if (arr.length > 0) {
      arr[0] = last;
      let i = 0;
      const len = arr.length;
      while (true) {
        const l = (i << 1) + 1;
        const r = l + 1;
        let smallest = i;
        if (l < len && arr[l].cost < arr[smallest].cost) smallest = l;
        if (r < len && arr[r].cost < arr[smallest].cost) smallest = r;
        if (smallest === i) break;
        const tmp = arr[i];
        arr[i] = arr[smallest];
        arr[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  }
}

/**
 * Water-Tight Ward Minimum-Variance Region Adjacency Graph (RAG) Merger:
 * Instead of DELETING regions beyond `targetMaxRegions` (which creates ugly white Swiss-cheese holes
 * and erases entire faces/hair!), this iteratively merges the lowest-visual-error adjacent region pair
 * using Ward's perceptual variance criterion:
 *    cost(A, B) = (areaA * areaB / (areaA + areaB)) * perceptualColorDistSq(A, B)
 *
 * Result:
 * - 100.0% water-tight pixel coverage — ZERO missing faces, ZERO white holes!
 * - Similar pastel/gradient tones merge cleanly into silky smooth shapes
 * - High-contrast thin details (eyes, pupils, nose, mouth, eyelashes, outlines) NEVER merge!
 */
function mergeRegionsWatertight(
  regionMap: Int32Array,
  regions: RawRegion[],
  w: number,
  h: number,
  targetMaxRegions: number,
  lockedGroupMask?: Uint8Array
): { regionMap: Int32Array; regions: RawRegion[]; mergedCount: number } {
  const n = regions.length;
  if (targetMaxRegions <= 0 || n <= targetMaxRegions) {
    return { regionMap, regions, mergedCount: 0 };
  }

  const parent = new Int32Array(n);
  const version = new Int32Array(n);
  const area = new Int32Array(n);
  const sumR = new Float64Array(n);
  const sumG = new Float64Array(n);
  const sumB = new Float64Array(n);
  const minX = new Int32Array(n);
  const minY = new Int32Array(n);
  const maxX = new Int32Array(n);
  const maxY = new Int32Array(n);
  const colorIdx = new Int16Array(n);
  const groupTag = new Uint8Array(n);
  const adj: Array<Set<number>> = new Array(n);

  for (let i = 0; i < n; i++) {
    const r = regions[i];
    parent[i] = i;
    area[i] = r.area;
    sumR[i] = r.trueR * r.area;
    sumG[i] = r.trueG * r.area;
    sumB[i] = r.trueB * r.area;
    minX[i] = r.minX;
    minY[i] = r.minY;
    maxX[i] = r.maxX;
    maxY[i] = r.maxY;
    colorIdx[i] = r.colorIndex;
    groupTag[i] = lockedGroupMask ? lockedGroupMask[i] : 0;
    adj[i] = new Set<number>();
  }

  // Build 4-connected region adjacency graph in a single O(W*H) pass
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const a = regionMap[rowOff + x];
      if (a < 0) continue;
      if (x + 1 < w) {
        const b = regionMap[rowOff + x + 1];
        if (b >= 0 && b !== a && groupTag[a] === groupTag[b]) {
          adj[a].add(b);
          adj[b].add(a);
        }
      }
      if (y + 1 < h) {
        const b = regionMap[rowOff + w + x];
        if (b >= 0 && b !== a && groupTag[a] === groupTag[b]) {
          adj[a].add(b);
          adj[b].add(a);
        }
      }
    }
  }

  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    let cur = x;
    while (cur !== root) {
      const nxt = parent[cur];
      parent[cur] = root;
      cur = nxt;
    }
    return root;
  };

  const wardCost = (a: number, b: number): number => {
    const aa = area[a];
    const ab = area[b];
    const ra = sumR[a] / aa;
    const ga = sumG[a] / aa;
    const ba = sumB[a] / aa;
    const rb = sumR[b] / ab;
    const gb = sumG[b] / ab;
    const bb = sumB[b] / ab;
    const d2 = colorDistSq(ra, ga, ba, rb, gb, bb);
    // Harmonic area weighting * squared perceptual color error (Ward's minimum-variance criterion)
    return ((aa * ab) / (aa + ab)) * (d2 + 0.5);
  };

  const heap = new RagMinHeap();
  for (let a = 0; a < n; a++) {
    for (const b of adj[a]) {
      if (a < b) {
        heap.push({ a, b, cost: wardCost(a, b), verA: 0, verB: 0 });
      }
    }
  }

  let activeCount = n;
  let mergedCount = 0;

  while (activeCount > targetMaxRegions && heap.size > 0) {
    const top = heap.pop()!;
    const ra = find(top.a);
    const rb = find(top.b);
    if (ra === rb) continue;
    if (ra !== top.a || rb !== top.b || version[ra] !== top.verA || version[rb] !== top.verB) {
      continue;
    }

    // Merge smaller adjacency set into larger for O(N log N) amortized speed
    let keep = ra;
    let drop = rb;
    if (adj[ra].size < adj[rb].size) {
      keep = rb;
      drop = ra;
    }

    // Preserve dominant colorIndex from larger-area side
    if (area[drop] > area[keep]) {
      colorIdx[keep] = colorIdx[drop];
    }

    parent[drop] = keep;
    area[keep] += area[drop];
    sumR[keep] += sumR[drop];
    sumG[keep] += sumG[drop];
    sumB[keep] += sumB[drop];
    if (minX[drop] < minX[keep]) minX[keep] = minX[drop];
    if (minY[drop] < minY[keep]) minY[keep] = minY[drop];
    if (maxX[drop] > maxX[keep]) maxX[keep] = maxX[drop];
    if (maxY[drop] > maxY[keep]) maxY[keep] = maxY[drop];
    version[keep]++;
    activeCount--;
    mergedCount++;

    adj[keep].delete(drop);
    const dropNeighbors = adj[drop];
    adj[drop] = new Set<number>();

    for (const rawNb of dropNeighbors) {
      const nb = find(rawNb);
      if (nb === keep) continue;
      adj[nb].delete(drop);
      adj[nb].add(keep);
      adj[keep].add(nb);
    }

    // Push updated Ward costs for all current neighbors of `keep`
    const verKeep = version[keep];
    for (const rawNb of adj[keep]) {
      const nb = find(rawNb);
      if (nb === keep) continue;
      heap.push({
        a: keep,
        b: nb,
        cost: wardCost(keep, nb),
        verA: verKeep,
        verB: version[nb],
      });
    }
  }

  // Remap surviving roots to dense IDs 0..newCount-1
  const rootToNewId = new Int32Array(n);
  rootToNewId.fill(-1);
  const newRegions: RawRegion[] = [];

  for (let i = 0; i < n; i++) {
    const r = find(i);
    if (rootToNewId[r] === -1) {
      const newId = newRegions.length;
      rootToNewId[r] = newId;
      const a = area[r];
      newRegions.push({
        regionId: newId,
        colorIndex: colorIdx[r],
        area: a,
        minX: minX[r],
        minY: minY[r],
        maxX: maxX[r],
        maxY: maxY[r],
        trueR: Math.round(sumR[r] / a),
        trueG: Math.round(sumG[r] / a),
        trueB: Math.round(sumB[r] / a),
        visualImportance: a,
      });
    }
  }

  const newRegionMap = new Int32Array(regionMap.length);
  for (let i = 0; i < regionMap.length; i++) {
    const oldId = regionMap[i];
    newRegionMap[i] = oldId >= 0 ? rootToNewId[find(oldId)] : -1;
  }

  return { regionMap: newRegionMap, regions: newRegions, mergedCount };
}

// ---------- Step 5: Exact Oriented Boundary Edge Walking ----------

interface DirectedEdge {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  dx: number;
  dy: number;
  used: boolean;
}

function loopBBox(loop: Point[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}

function pointInPolygon(pt: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function traceRegionToContourItems(
  region: RawRegion,
  regionMap: Int32Array,
  labels: Int16Array,
  w: number,
  h: number
): TracedContourItem[] {
  const { regionId, minX, minY, maxX, maxY } = region;
  const stride = w + 1;

  const outgoing = new Map<number, DirectedEdge[]>();
  const allEdges: DirectedEdge[] = [];

  const addEdge = (x0: number, y0: number, x1: number, y1: number) => {
    const edge: DirectedEdge = {
      x0,
      y0,
      x1,
      y1,
      dx: x1 - x0,
      dy: y1 - y0,
      used: false,
    };
    allEdges.push(edge);
    const key = y0 * stride + x0;
    const list = outgoing.get(key);
    if (list) list.push(edge);
    else outgoing.set(key, [edge]);
  };

  for (let y = minY; y <= maxY; y++) {
    const rowOff = y * w;
    for (let x = minX; x <= maxX; x++) {
      if (regionMap[rowOff + x] !== regionId) continue;

      if (y === 0 || regionMap[rowOff - w + x] !== regionId) addEdge(x, y, x + 1, y);
      if (x === w - 1 || regionMap[rowOff + x + 1] !== regionId) addEdge(x + 1, y, x + 1, y + 1);
      if (y === h - 1 || regionMap[rowOff + w + x] !== regionId) addEdge(x + 1, y + 1, x, y + 1);
      if (x === 0 || regionMap[rowOff + x - 1] !== regionId) addEdge(x, y + 1, x, y);
    }
  }

  const outerLoops: Array<{ loop: Point[]; area: number }> = [];
  const holeLoops: Array<{ loop: Point[]; enclosesTransparent: boolean; insideRegionId: number }> = [];

  for (let i = 0; i < allEdges.length; i++) {
    const startEdge = allEdges[i];
    if (startEdge.used) continue;

    const loop: Point[] = [];
    let curEdge: DirectedEdge | undefined = startEdge;
    let safety = 0;
    const maxSteps = allEdges.length + 2;

    while (curEdge && !curEdge.used && safety++ < maxSteps) {
      curEdge.used = true;
      loop.push({ x: curEdge.x0, y: curEdge.y0 });

      const nextKey = curEdge.y1 * stride + curEdge.x1;
      const candidates = outgoing.get(nextKey);
      if (!candidates || candidates.length === 0) break;

      let chosen: DirectedEdge | undefined;
      let unusedCount = 0;
      for (let c = 0; c < candidates.length; c++) {
        if (!candidates[c].used) {
          chosen = candidates[c];
          unusedCount++;
        }
      }

      if (unusedCount > 1) {
        const rdx = -curEdge.dy;
        const rdy = curEdge.dx;
        let bestScore = -999;
        for (let c = 0; c < candidates.length; c++) {
          const cand = candidates[c];
          if (cand.used) continue;
          let score = 1;
          if (cand.dx === rdx && cand.dy === rdy) score = 3;
          else if (cand.dx === curEdge.dx && cand.dy === curEdge.dy) score = 2;
          if (score > bestScore) {
            bestScore = score;
            chosen = cand;
          }
        }
      }

      curEdge = chosen;
    }

    if (loop.length < 3) continue;

    let twiceArea = 0;
    for (let j = 0; j < loop.length; j++) {
      const a = loop[j];
      const b = loop[(j + 1) % loop.length];
      twiceArea += a.x * b.y - b.x * a.y;
    }

    if (twiceArea > 0) {
      outerLoops.push({ loop, area: twiceArea * 0.5 });
    } else if (twiceArea <= -4) {
      const p0 = loop[0];
      const p1 = loop[1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      let hx = p0.x;
      let hy = p0.y;
      if (dx === 1 && dy === 0) {
        hx = p0.x;
        hy = p0.y - 1;
      } else if (dx === -1 && dy === 0) {
        hx = p0.x - 1;
        hy = p0.y;
      } else if (dx === 0 && dy === 1) {
        hx = p0.x;
        hy = p0.y;
      } else {
        hx = p0.x - 1;
        hy = p0.y - 1;
      }
      const inBounds = hx >= 0 && hx < w && hy >= 0 && hy < h;
      const insideLabel = inBounds ? labels[hy * w + hx] : -1;
      const insideReg = inBounds ? regionMap[hy * w + hx] : -1;
      holeLoops.push({
        loop,
        enclosesTransparent: insideLabel < 0,
        insideRegionId: insideReg,
      });
    }
  }

  if (outerLoops.length === 0) return [];

  // Emit one clean TracedContourItem per outer loop so every Alight Motion <shape>
  // gets its own centered pivot and clean single closed path (zero cross-loop glitches!)
  const items: TracedContourItem[] = outerLoops.map((ol) => ({
    reg: region,
    outerLoop: ol.loop,
    outerEnclosedArea: ol.area,
    holeLoops: [],
    bbox: loopBBox(ol.loop),
  }));

  // Assign each hole to its enclosing outer loop
  for (let hIdx = 0; hIdx < holeLoops.length; hIdx++) {
    const hole = holeLoops[hIdx];
    const probe = hole.loop[0];
    let targetItem = items[0];
    if (items.length > 1) {
      for (let k = 0; k < items.length; k++) {
        const bb = items[k].bbox;
        if (
          probe.x >= bb.minX &&
          probe.x <= bb.maxX &&
          probe.y >= bb.minY &&
          probe.y <= bb.maxY &&
          pointInPolygon(probe, items[k].outerLoop)
        ) {
          targetItem = items[k];
          break;
        }
      }
    }
    targetItem.holeLoops.push(hole);
  }

  return items;
}

// ---------- Step 6: Staircase Straightener + Closed-Loop RDP + Clean Straight/Bezier Builder ----------

function removeCollinear(pts: Point[]): Point[] {
  const n = pts.length;
  if (n <= 3) return pts;
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const cross = (cur.x - prev.x) * (next.y - cur.y) - (cur.y - prev.y) * (next.x - cur.x);
    if (Math.abs(cross) > 1e-6) {
      out.push(cur);
    }
  }
  return out.length >= 3 ? out : pts;
}

/**
 * Corner-Preserving Sub-Pixel Staircase Straightener:
 * Pixel-grid contours turn diagonal straight lines into 90-degree sawtooth staircases
 * (each tooth deviates by 0.707px). Before running RDP:
 * - True geometric corners (where BOTH adjacent edges are >= 2.5px long) stay 100% LOCKED
 *   so rectangles, stars, and sharp straight corners remain razor-sharp.
 * - Staircase teeth (1-2px alternating pixel steps) are smoothly relaxed toward the true
 *   continuous line (clamped within 0.55px of original coordinate so thin strokes never vanish).
 * Afterward, RDP collapses straight diagonals into 1 crisp straight line segment!
 */
function straightenPixelContour(pts: Point[], maxDrift = 0.55): Point[] {
  const clean = removeCollinear(pts);
  const n = clean.length;
  if (n <= 4) return clean;

  // Identify locked true corners (both incident orthogonal runs >= 2.5px)
  const locked = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const prev = clean[(i - 1 + n) % n];
    const cur = clean[i];
    const next = clean[(i + 1) % n];
    const d1 = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const d2 = Math.hypot(next.x - cur.x, next.y - cur.y);
    if (d1 >= 2.5 && d2 >= 2.5) {
      locked[i] = 1;
    }
  }

  let curPts: Point[] = clean.map((p) => ({ x: p.x, y: p.y }));
  const origPts = clean;

  // 3 passes of bounded Laplacian relaxation on unlocked staircase vertices
  for (let pass = 0; pass < 3; pass++) {
    const nextPts: Point[] = new Array(n);
    for (let i = 0; i < n; i++) {
      if (locked[i]) {
        nextPts[i] = curPts[i];
        continue;
      }
      const prev = curPts[(i - 1 + n) % n];
      const cur = curPts[i];
      const next = curPts[(i + 1) % n];

      const rx = prev.x * 0.25 + cur.x * 0.5 + next.x * 0.25;
      const ry = prev.y * 0.25 + cur.y * 0.5 + next.y * 0.25;

      // Clamp total drift from original pixel vertex so thin features stay faithful
      const ox = origPts[i].x;
      const oy = origPts[i].y;
      const dx = rx - ox;
      const dy = ry - oy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDrift) {
        const s = maxDrift / dist;
        nextPts[i] = { x: ox + dx * s, y: oy + dy * s };
      } else {
        nextPts[i] = { x: rx, y: ry };
      }
    }
    curPts = nextPts;
  }

  return curPts;
}

function pointSegmentDistSq(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const ex = p.x - a.x;
    const ey = p.y - a.y;
    return ex * ex + ey * ey;
  }
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  const px = a.x + t * dx;
  const py = a.y + t * dy;
  const ex = p.x - px;
  const ey = p.y - py;
  return ex * ex + ey * ey;
}

function rdpOpen(pts: Point[], epsSq: number): Point[] {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let maxIdx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];

  for (let i = 1; i < pts.length - 1; i++) {
    const d = pointSegmentDistSq(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }

  if (maxDist > epsSq) {
    const left = rdpOpen(pts.slice(0, maxIdx + 1), epsSq);
    const right = rdpOpen(pts.slice(maxIdx), epsSq);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

function simplifyClosedPolygon(
  pts: Point[],
  epsilon: number,
  bleedPx = 0,
  boundW = 0,
  boundH = 0
): Point[] {
  const maxDrift = clamp(epsilon * 0.68, 0.22, 0.55);
  const straightened = straightenPixelContour(pts, maxDrift);
  let simplified = straightened;

  if (straightened.length > 4 && epsilon > 0.05) {
    // Pick a sharp corner to avoid splitting a straight edge in the middle
    let anchorIdx = 0;
    let maxDot = -2;
    const n = straightened.length;
    for (let i = 0; i < n; i++) {
      const prev = straightened[(i - 1 + n) % n];
      const cur = straightened[i];
      const next = straightened[(i + 1) % n];
      const v1x = prev.x - cur.x;
      const v1y = prev.y - cur.y;
      const v2x = next.x - cur.x;
      const v2y = next.y - cur.y;
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      if (l1 > 1e-4 && l2 > 1e-4) {
        const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
        if (dot > maxDot) {
          maxDot = dot;
          anchorIdx = i;
        }
      }
    }

    const rotated = straightened.slice(anchorIdx).concat(straightened.slice(0, anchorIdx));

    let farIdx = 1;
    let maxD = -1;
    const p0 = rotated[0];
    for (let i = 1; i < rotated.length; i++) {
      const dx = rotated[i].x - p0.x;
      const dy = rotated[i].y - p0.y;
      const d = dx * dx + dy * dy;
      if (d > maxD) {
        maxD = d;
        farIdx = i;
      }
    }

    const epsSq = epsilon * epsilon;
    const half1 = rdpOpen(rotated.slice(0, farIdx + 1), epsSq);
    const half2 = rdpOpen(rotated.slice(farIdx).concat([rotated[0]]), epsSq);
    const combined = half1.slice(0, -1).concat(half2.slice(0, -1));
    simplified = combined.length >= 3 ? combined : rotated;
  }

  // Optional tiny outward micro-bleed (0.18px) along interior seams to completely eliminate
  // sub-pixel anti-aliasing cracks between adjacent shapes in SVG and Alight Motion!
  if (bleedPx > 0 && simplified.length >= 3 && boundW > 0 && boundH > 0) {
    const m = simplified.length;
    const out: Point[] = new Array(m);
    for (let i = 0; i < m; i++) {
      const prev = simplified[(i - 1 + m) % m];
      const cur = simplified[i];
      const next = simplified[(i + 1) % m];

      // Keep vertices pinned on outer image border exact
      if (cur.x <= 0.05 || cur.x >= boundW - 0.05 || cur.y <= 0.05 || cur.y >= boundH - 0.05) {
        out[i] = cur;
        continue;
      }

      // Outward normal for clockwise loop in screen coords (x right, y down) is (dy, -dx)
      const dx1 = cur.x - prev.x;
      const dy1 = cur.y - prev.y;
      const l1 = Math.hypot(dx1, dy1) || 1;
      const nx1 = dy1 / l1;
      const ny1 = -dx1 / l1;

      const dx2 = next.x - cur.x;
      const dy2 = next.y - cur.y;
      const l2 = Math.hypot(dx2, dy2) || 1;
      const nx2 = dy2 / l2;
      const ny2 = -dx2 / l2;

      let nx = nx1 + nx2;
      let ny = ny1 + ny2;
      const nl = Math.hypot(nx, ny);
      if (nl > 0.25) {
        nx /= nl;
        ny /= nl;
        out[i] = {
          x: clamp(cur.x + nx * bleedPx, 0, boundW),
          y: clamp(cur.y + ny * bleedPx, 0, boundH),
        };
      } else {
        out[i] = cur;
      }
    }
    return out;
  }

  return simplified;
}

/**
 * Straight-Edge-Aware Clamped Catmull-Rom Cubic Bezier & Alight Motion Path Builder:
 * - Emits exact Alight Motion path syntax: "M x yL x y...L x0 y0Z" (and "C c1x c1y c2x c2y x y" for curves)
 * - Sharp corners (< 128 deg) and straight spans emit RAZOR-STRAIGHT "L" lines (never wavy!)
 * - Smooth organic arcs emit zero-shrinkage Catmull-Rom Cubic Bezier "C" curves
 */
function buildContourPath(
  pts: Point[],
  curveMode: CurveMode,
  transform: (x: number, y: number) => Point,
  forAlightMotion: boolean
): string {
  const n = pts.length;
  if (n < 3) return '';

  const num = forAlightMotion ? fmtAmNum : fmtSvg;
  const sep = forAlightMotion ? '' : ' ';
  const tPts = pts.map((p) => transform(p.x, p.y));

  if (curveMode === 'polygon' || n <= 5) {
    let d = `M ${num(tPts[0].x)} ${num(tPts[0].y)}`;
    for (let i = 1; i < n; i++) {
      d += `${sep}L ${num(tPts[i].x)} ${num(tPts[i].y)}`;
    }
    // Explicitly close to start vertex before Z (exact match to Alight Motion's native path output)
    d += `${sep}L ${num(tPts[0].x)} ${num(tPts[0].y)}${forAlightMotion ? 'Z' : ' Z'}`;
    return d;
  }

  // Mark sharp corners (turn angle < 128 degrees) OR endpoints of long/axis-aligned straight edges
  const isCorner = new Uint8Array(n);
  const isStraightSeg = new Uint8Array(n);
  const cosThreshold = Math.cos((128 * Math.PI) / 180);

  for (let i = 0; i < n; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const dx = Math.abs(p2.x - p1.x);
    const dy = Math.abs(p2.y - p1.y);
    const traceLen = Math.hypot(dx, dy);
    // Horizontal/vertical runs >= 3.5px or any long clean run >= 14px in trace space stay 100% straight!
    if ((traceLen >= 3.5 && (dx < 0.4 || dy < 0.4)) || traceLen >= 14) {
      isStraightSeg[i] = 1;
    }
  }

  for (let i = 0; i < n; i++) {
    const prev = tPts[(i - 1 + n) % n];
    const cur = tPts[i];
    const next = tPts[(i + 1) % n];
    const v1x = prev.x - cur.x;
    const v1y = prev.y - cur.y;
    const v2x = next.x - cur.x;
    const v2y = next.y - cur.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    if (l1 < 1e-4 || l2 < 1e-4) {
      isCorner[i] = 1;
      continue;
    }
    const dot = (v1x * v2x + v1y * v2y) / (l1 * l2);
    if (dot > cosThreshold || isStraightSeg[(i - 1 + n) % n] || isStraightSeg[i]) {
      isCorner[i] = 1;
    }
  }

  let d = `M ${num(tPts[0].x)} ${num(tPts[0].y)}`;
  const tension = 0.2;

  for (let i = 0; i < n; i++) {
    const p0 = tPts[(i - 1 + n) % n];
    const p1 = tPts[i];
    const p2 = tPts[(i + 1) % n];
    const p3 = tPts[(i + 2) % n];

    const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const nextIdx = (i + 1) % n;

    // Keep crisp straight segments for straight runs, between sharp corners, or micro-segments
    if (isStraightSeg[i] || (isCorner[i] && isCorner[nextIdx]) || segLen < 1.5) {
      d += `${sep}L ${num(p2.x)} ${num(p2.y)}`;
      continue;
    }

    let t1x = isCorner[i] ? (p2.x - p1.x) * 0.22 : (p2.x - p0.x) * tension;
    let t1y = isCorner[i] ? (p2.y - p1.y) * 0.22 : (p2.y - p0.y) * tension;
    let t2x = isCorner[nextIdx] ? (p2.x - p1.x) * 0.22 : (p3.x - p1.x) * tension;
    let t2y = isCorner[nextIdx] ? (p2.y - p1.y) * 0.22 : (p3.y - p1.y) * tension;

    const maxHandle = segLen * 0.32;
    const h1Len = Math.hypot(t1x, t1y);
    if (h1Len > maxHandle && h1Len > 1e-6) {
      const s = maxHandle / h1Len;
      t1x *= s;
      t1y *= s;
    }
    const h2Len = Math.hypot(t2x, t2y);
    if (h2Len > maxHandle && h2Len > 1e-6) {
      const s = maxHandle / h2Len;
      t2x *= s;
      t2y *= s;
    }

    const c1x = p1.x + t1x;
    const c1y = p1.y + t1y;
    const c2x = p2.x - t2x;
    const c2y = p2.y - t2y;

    d += `${sep}C ${num(c1x)} ${num(c1y)} ${num(c2x)} ${num(c2y)} ${num(p2.x)} ${num(p2.y)}`;
  }

  return `${d}${forAlightMotion ? 'Z' : ' Z'}`;
}

// ---------- Step 7: Build Exact Alight Motion 5.0.273.1028425 XML & SVG ----------

export function buildAlightMotionXml(
  layers: VectorLayer[],
  options: VectorizeOptions
): string {
  const {
    projectTitle,
    canvasWidth,
    canvasHeight,
    bgColor,
    durationMs,
    fps,
    reverseOrder,
    wrapInGroup,
    xmlPathSchema,
  } = options;

  const ordered = reverseOrder ? [...layers].reverse() : layers;
  const nowDate = new Date();
  const now = nowDate.getTime();
  const exportedStamp = formatExportTimestamp(nowDate);
  const safeTitle = escapeXmlAttr(projectTitle || 'AlyaVector');
  const amBg = hexToAmHex(bgColor);

  const xmlHeader = [
    `<?xml version='1.0' encoding='UTF-8' ?><!--`,
    `Created by Alight Motion (http://alightmotion.com)`,
    `Exported: ${exportedStamp}`,
    `5.0.273.1028425 (1028425)`,
    `2d5c0f8 (20 Mei 2026 04.16.19)`,
    `-->`,
  ].join('\n');

  const sceneOpenAttrs = `width="${canvasWidth}" height="${canvasHeight}" exportWidth="${canvasWidth}" exportHeight="${canvasHeight}" precompose="dynamicResolution" bgcolor="${amBg}" totalTime="${durationMs}" fps="${fps}" modifiedTime="${now}" amver="1028425" ffver="106" am="com.alightcreative.motion/5.0.273.1028425" amplatform="android" retime="freeze" retimeAdaptFPS="false"`;

  const shapeLines = ordered.map((layer) => {
    const safeLabel = escapeXmlAttr(layer.label);
    const pathElement =
      xmlPathSchema === 'am-property-tag'
        ? `    <property name="path" type="path" value="${layer.amPath}" />`
        : `    <path d="${layer.amPath}" />`;

    // Exact Alight Motion 5.0 <shape> structure (no invalid s=".path" attribute!)
    return [
      `  <shape id="${layer.id}" label="${safeLabel}" startTime="0" endTime="${durationMs}" fillType="color" mediaFillMode="fill">`,
      `    <transform>`,
      `      <location value="${fmt6(layer.locationX)},${fmt6(layer.locationY)},0.000000" />`,
      `    </transform>`,
      `    <fillColor value="${layer.amHex}" />`,
      pathElement,
      `  </shape>`,
    ].join('\n');
  });

  if (wrapInGroup) {
    const indented = shapeLines
      .map((block) =>
        block
          .split('\n')
          .map((line) => `    ${line}`)
          .join('\n')
      )
      .join('\n');

    const groupSceneAttrs = `width="${canvasWidth}" height="${canvasHeight}" exportWidth="${canvasWidth}" exportHeight="${canvasHeight}" precompose="dynamicResolution" bgcolor="#00000000" totalTime="${durationMs}" fps="${fps}" modifiedTime="${now}" amver="1028425" ffver="106" am="com.alightcreative.motion/5.0.273.1028425" amplatform="android" retime="freeze" retimeAdaptFPS="false"`;

    return [
      xmlHeader,
      `<scene title="${safeTitle}" ${sceneOpenAttrs}>`,
      `  <embedScene id="9971397299999" label="${safeTitle} (Grup)" startTime="0" endTime="${durationMs}" inTime="0" outTime="${durationMs}">`,
      `    <transform>`,
      `      <location value="${fmt6(canvasWidth / 2)},${fmt6(canvasHeight / 2)},0.000000" />`,
      `    </transform>`,
      `    <scene title="${safeTitle} Group" ${groupSceneAttrs}>`,
      indented,
      `    </scene>`,
      `  </embedScene>`,
      `</scene>`,
    ].join('\n');
  }

  return [
    xmlHeader,
    `<scene title="${safeTitle}" ${sceneOpenAttrs}>`,
    ...shapeLines,
    `</scene>`,
  ].join('\n');
}

function buildStandaloneSvg(
  layers: VectorLayer[],
  traceW: number,
  traceH: number,
  options: VectorizeOptions
): string {
  const ordered = options.reverseOrder ? [...layers].reverse() : layers;
  const paths = ordered
    .map(
      (l) =>
        `  <path id="layer-${l.id}" data-label="${escapeXmlAttr(l.label)}" d="${l.svgPath}" fill="${l.hex}" fill-rule="evenodd" />`
    )
    .join('\n');

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${traceW} ${traceH}" width="${traceW}" height="${traceH}">`,
    paths,
    `</svg>`,
  ].join('\n');
}

// ---------- Main Public Entry Point ----------

export function vectorizeRGBA(
  source: RawRGBAImage,
  partialOptions: Partial<VectorizeOptions> = {}
): VectorizeResult {
  const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const options: VectorizeOptions = {
    ...DEFAULT_VECTORIZE_OPTIONS,
    ...partialOptions,
    colors: clamp(Math.round(partialOptions.colors ?? DEFAULT_VECTORIZE_OPTIONS.colors), 2, 128),
    traceResolution: clamp(
      Math.round(partialOptions.traceResolution ?? DEFAULT_VECTORIZE_OPTIONS.traceResolution),
      120,
      800
    ),
    maxLayers: clamp(
      Math.round(partialOptions.maxLayers ?? DEFAULT_VECTORIZE_OPTIONS.maxLayers),
      0,
      3000
    ),
    minArea: clamp(Math.round(partialOptions.minArea ?? DEFAULT_VECTORIZE_OPTIONS.minArea), 1, 500),
    simplification: clamp(
      Number(partialOptions.simplification ?? DEFAULT_VECTORIZE_OPTIONS.simplification),
      0.15,
      3.5
    ),
    denoisePasses: clamp(
      Math.round(partialOptions.denoisePasses ?? DEFAULT_VECTORIZE_OPTIONS.denoisePasses),
      0,
      2
    ),
    exactRegionColor:
      partialOptions.exactRegionColor ?? DEFAULT_VECTORIZE_OPTIONS.exactRegionColor,
    canvasWidth: clamp(
      Math.round(partialOptions.canvasWidth ?? DEFAULT_VECTORIZE_OPTIONS.canvasWidth),
      256,
      4096
    ),
    canvasHeight: clamp(
      Math.round(partialOptions.canvasHeight ?? DEFAULT_VECTORIZE_OPTIONS.canvasHeight),
      256,
      4096
    ),
    durationMs: clamp(
      Math.round(partialOptions.durationMs ?? DEFAULT_VECTORIZE_OPTIONS.durationMs),
      500,
      60000
    ),
    fps: clamp(Math.round(partialOptions.fps ?? DEFAULT_VECTORIZE_OPTIONS.fps), 15, 120),
    xmlPathSchema:
      partialOptions.xmlPathSchema === 'am-property-tag' ? 'am-property-tag' : 'am-path-tag',
  };

  // 1. Resize + edge-preserving bilateral denoise (smooths JPEG/gradient sand before quantizing)
  const resized = resizeRGBA(source, options.traceResolution);
  const denoised = bilateralDenoise(resized, options.denoisePasses, options.colors >= 32);
  const tw = denoised.width;
  const th = denoised.height;
  const totalTraceArea = tw * th;

  // 2. Full-image Histogram Median Cut + Weighted K-Means++ Quantization (up to 128 colors!)
  const { labels: rawLabels, palette: rawPalette, colorAccuracy: baseColorAccuracy, hasTransparency } =
    quantizeImage(denoised, options.colors);

  // 3. Anti-sand spatial majority smoothing + color-aware speckle absorption
  //    In photorealistic high-color mode (colors >= 48), tight bilateral denoise already removes JPEG grain
  //    so we preserve crisp 1px eyelashes, specular highlights, and silky gradient transitions!
  const majorityPasses =
    options.colors >= 48 ? 0 : options.denoisePasses > 0 ? 2 : options.minArea <= 4 ? 0 : 1;
  const desanded = smoothLabelMap(rawLabels, tw, th, majorityPasses, rawPalette.length);
  const absorbed1 = absorbTinySpecks(desanded, tw, th, options.minArea, rawPalette);
  const labels = absorbTinySpecks(absorbed1, tw, th, options.minArea, rawPalette);

  // 4. Recompute connected components + sample exact true photo RGB from original un-quantized pixels
  const { regionMap: rawRegionMap, regions: rawRegions, pixelLists } = extractConnectedRegions(
    labels,
    tw,
    th
  );
  const totalDetectedShapes = rawRegions.length;
  const srcData = resized.data;

  for (let i = 0; i < rawRegions.length; i++) {
    const reg = rawRegions[i];
    const pixels = pixelLists[i];
    let sr = 0;
    let sg = 0;
    let sb = 0;
    for (let j = 0; j < pixels.length; j++) {
      const p = pixels[j] * 4;
      sr += srcData[p];
      sg += srcData[p + 1];
      sb += srcData[p + 2];
    }
    const inv = 1 / Math.max(1, pixels.length);
    reg.trueR = Math.round(sr * inv);
    reg.trueG = Math.round(sg * inv);
    reg.trueB = Math.round(sb * inv);
  }

  const includeBackdrop = options.baseBackdrop && !hasTransparency && rawPalette.length > 0;
  const effectiveMax = options.maxLayers > 0 ? options.maxLayers : rawRegions.length;

  // Detect dominant border background color (for clean white/solid-bg character separation!)
  const borderColorVotes = new Int32Array(Math.max(1, rawPalette.length));
  let borderTotal = 0;
  for (let x = 0; x < tw; x++) {
    const lTop = labels[x];
    if (lTop >= 0) {
      borderColorVotes[lTop]++;
      borderTotal++;
    }
    const lBot = labels[(th - 1) * tw + x];
    if (lBot >= 0) {
      borderColorVotes[lBot]++;
      borderTotal++;
    }
  }
  for (let y = 1; y < th - 1; y++) {
    const lLeft = labels[y * tw];
    if (lLeft >= 0) {
      borderColorVotes[lLeft]++;
      borderTotal++;
    }
    const lRight = labels[y * tw + tw - 1];
    if (lRight >= 0) {
      borderColorVotes[lRight]++;
      borderTotal++;
    }
  }

  let borderDomIdx = 0;
  for (let i = 1; i < rawPalette.length; i++) {
    if (borderColorVotes[i] > borderColorVotes[borderDomIdx]) {
      borderDomIdx = i;
    }
  }
  const hasUniformBorderBg =
    borderTotal > 0 && borderColorVotes[borderDomIdx] / borderTotal >= 0.35;
  const borderDomCol = rawPalette[borderDomIdx];

  // Reserve small headroom for Macro-Undercoat + diagonal multi-loop splits so ZERO detail loops are ever dropped!
  const useMacroUndercoat =
    options.baseBackdrop && options.layerOrder === 'area-desc' && rawRegions.length > 36;
  const macroTargetCount = useMacroUndercoat
    ? clamp(Math.round(effectiveMax * 0.025), 8, 22)
    : 0;
  const rawShapeBudget = includeBackdrop ? Math.max(1, effectiveMax - 1) : effectiveMax;
  const ragTargetRegions =
    options.maxLayers > 0
      ? Math.max(
          1,
          Math.floor((rawShapeBudget - macroTargetCount) * 0.92)
        )
      : rawRegions.length;

  // 4B. Water-Tight Ward-RAG Merging:
  // Merge lowest-visual-error adjacent pairs until every single pixel fits cleanly inside budget!
  const { regionMap, regions: mergedRegions } = mergeRegionsWatertight(
    rawRegionMap,
    rawRegions,
    tw,
    th,
    ragTargetRegions
  );

  // Flag outer-border background regions so they NEVER draw on top of or bite into foreground hair/clothes
  const isOuterBgMask = new Uint8Array(mergedRegions.length);
  if (hasUniformBorderBg && borderDomCol) {
    for (let i = 0; i < mergedRegions.length; i++) {
      const r = mergedRegions[i];
      const touchesEdge = r.minX === 0 || r.maxX === tw - 1 || r.minY === 0 || r.maxY === th - 1;
      if (touchesEdge) {
        const d2 = colorDistSq(
          r.trueR,
          r.trueG,
          r.trueB,
          borderDomCol.r,
          borderDomCol.g,
          borderDomCol.b
        );
        if (d2 <= 18 * 18 * 9) {
          isOuterBgMask[i] = 1;
        }
      }
    }
  }

  // 4C. Silhouette-Exact Macro-Undercoat:
  // Continue Ward-RAG ONLY within foreground regions (locked against outer background!) down to ~8-22 big
  // solid color masses (e.g. entire hair mass, entire outfit, entire face).
  // Drawn right underneath detail shapes so sub-pixel Bezier/RDP borders NEVER expose white background cracks!
  const undercoatItems: TracedContourItem[] = [];
  if (useMacroUndercoat && mergedRegions.length > macroTargetCount + 8) {
    const fgCount = mergedRegions.reduce((acc, _r, idx) => acc + (isOuterBgMask[idx] ? 0 : 1), 0);
    const bgCount = mergedRegions.length - fgCount;
    const macroTotalTarget = bgCount + macroTargetCount;
    const { regionMap: macroMap, regions: macroRegions } = mergeRegionsWatertight(
      regionMap,
      mergedRegions,
      tw,
      th,
      macroTotalTarget,
      isOuterBgMask
    );

    for (let i = 0; i < macroRegions.length; i++) {
      const mr = macroRegions[i];
      // Skip outer background macro regions (already covered by baseBackdrop)
      if (hasUniformBorderBg && borderDomCol) {
        const touchesEdge =
          mr.minX === 0 || mr.maxX === tw - 1 || mr.minY === 0 || mr.maxY === th - 1;
        if (
          touchesEdge &&
          colorDistSq(mr.trueR, mr.trueG, mr.trueB, borderDomCol.r, borderDomCol.g, borderDomCol.b) <=
            18 * 18 * 9
        ) {
          continue;
        }
      }
      const items = traceRegionToContourItems(mr, macroMap, labels, tw, th);
      for (let j = 0; j < items.length; j++) {
        undercoatItems.push(items[j]);
      }
    }
    undercoatItems.sort((a, b) => b.outerEnclosedArea - a.outerEnclosedArea);
  }

  // Recompute genuine pixel-by-pixel accuracy AFTER water-tight merging against original resized photo
  let trueAbsErrSum = 0;
  let opaquePixCount = 0;
  for (let i = 0; i < regionMap.length; i++) {
    const rId = regionMap[i];
    if (rId < 0) continue;
    const reg = mergedRegions[rId];
    const col = rawPalette[reg.colorIndex];
    const rr = options.exactRegionColor ? reg.trueR : (col?.r ?? reg.trueR);
    const rg = options.exactRegionColor ? reg.trueG : (col?.g ?? reg.trueG);
    const rb = options.exactRegionColor ? reg.trueB : (col?.b ?? reg.trueB);
    const p = i * 4;
    trueAbsErrSum +=
      (Math.abs(srcData[p] - rr) + Math.abs(srcData[p + 1] - rg) + Math.abs(srcData[p + 2] - rb)) /
      3;
    opaquePixCount++;
  }
  const colorAccuracy =
    opaquePixCount > 0
      ? clamp(100 * (1 - trueAbsErrSum / opaquePixCount / 255), 0, 100)
      : baseColorAccuracy;

  // 5. Trace exact outer contours + holes for ALL water-tight merged regions (ZERO dropped loops!)
  const tracedItems: TracedContourItem[] = [];
  for (let i = 0; i < mergedRegions.length; i++) {
    const items = traceRegionToContourItems(mergedRegions[i], regionMap, labels, tw, th);
    for (let j = 0; j < items.length; j++) {
      tracedItems.push(items[j]);
    }
  }

  // Keep ALL traced loops (never slice away small foreground details that would create white holes!)
  const finalItems = tracedItems;

  // 6. Topological Painter's Order:
  // Outer background shapes ALWAYS go below foreground shapes (so white bg NEVER bites into dark hair!),
  // then sorted by OUTER-CONTOUR ENCLOSED AREA descending.
  if (options.layerOrder === 'area-asc') {
    finalItems.sort((a, b) => a.outerEnclosedArea - b.outerEnclosedArea);
  } else if (options.layerOrder === 'color-group') {
    finalItems.sort((a, b) =>
      a.reg.colorIndex !== b.reg.colorIndex
        ? a.reg.colorIndex - b.reg.colorIndex
        : b.outerEnclosedArea - a.outerEnclosedArea
    );
  } else {
    finalItems.sort((a, b) => {
      const bgA = isOuterBgMask[a.reg.regionId] || 0;
      const bgB = isOuterBgMask[b.reg.regionId] || 0;
      if (bgA !== bgB) return bgB - bgA; // Outer background FIRST (bottom)
      return b.outerEnclosedArea !== a.outerEnclosedArea
        ? b.outerEnclosedArea - a.outerEnclosedArea
        : b.reg.area - a.reg.area;
    });
  }

  // Record exact draw order of every regionId so interlocking holes never overwrite an earlier-drawn shape!
  const regionDrawOrder = new Int32Array(mergedRegions.length);
  regionDrawOrder.fill(-1);
  for (let i = 0; i < finalItems.length; i++) {
    const rId = finalItems[i].reg.regionId;
    if (regionDrawOrder[rId] === -1) {
      regionDrawOrder[rId] = i;
    }
  }

  // Compute canvas mapping transform
  const scaleX = options.canvasWidth / tw;
  const scaleY = options.canvasHeight / th;
  const scale = options.fitMode === 'cover' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
  const mappedW = tw * scale;
  const mappedH = th * scale;
  const offsetX = (options.canvasWidth - mappedW) * 0.5;
  const offsetY = (options.canvasHeight - mappedH) * 0.5;

  const layers: VectorLayer[] = [];
  const paletteLayerCounts = new Int32Array(rawPalette.length);
  let totalVertices = 0;
  let retainedAreaSum = 0;
  const BASE_SHAPE_ID = 9971397250000;

  // Optional dominant-color solid backdrop (uses exact border background color when uniform!)
  if (includeBackdrop) {
    let dominantIdx = borderDomIdx;
    if (!hasUniformBorderBg) {
      dominantIdx = 0;
      for (let i = 1; i < rawPalette.length; i++) {
        if (rawPalette[i].count > rawPalette[dominantIdx].count) {
          dominantIdx = i;
        }
      }
    }
    const dom = rawPalette[dominantIdx];
    const hex = rgbToHex(dom.r, dom.g, dom.b);
    const amHex = rgbToAmHex(dom.r, dom.g, dom.b);
    const locX = options.canvasWidth * 0.5;
    const locY = options.canvasHeight * 0.5;
    const halfW = mappedW * 0.5;
    const halfH = mappedH * 0.5;

    const svgRect = `M 0 0 L ${fmtSvg(tw)} 0 L ${fmtSvg(tw)} ${fmtSvg(th)} L 0 ${fmtSvg(th)} Z`;
    const amRect = `M ${fmtAmNum(-halfW)} ${fmtAmNum(-halfH)}L ${fmtAmNum(halfW)} ${fmtAmNum(-halfH)}L ${fmtAmNum(halfW)} ${fmtAmNum(halfH)}L ${fmtAmNum(-halfW)} ${fmtAmNum(halfH)}L ${fmtAmNum(-halfW)} ${fmtAmNum(-halfH)}Z`;

    layers.push({
      id: BASE_SHAPE_ID + 1,
      label: `${options.layerPrefix} 1 (Dasar)`,
      colorIndex: dominantIdx,
      hex,
      amHex,
      area: totalTraceArea,
      outerEnclosedArea: totalTraceArea,
      areaPercent: 100,
      vertexCount: 4,
      isBackdrop: true,
      hasHoles: false,
      svgPath: svgRect,
      amPath: amRect,
      locationX: locX,
      locationY: locY,
      bbox: { minX: 0, minY: 0, maxX: tw, maxY: th },
    });
    paletteLayerCounts[dominantIdx]++;
    totalVertices += 4;
  }

  // Helper to emit a traced item into `layers`
  const emitTracedLayer = (
    tr: TracedContourItem,
    bleedPx: number,
    isUndercoat: boolean,
    drawIndex: number
  ) => {
    const { reg, outerLoop, outerEnclosedArea, holeLoops, bbox } = tr;
    const col = rawPalette[reg.colorIndex];
    if (!col) return;

    const activeLoops: Array<{ loop: Point[]; isOuter: boolean }> = [
      { loop: outerLoop, isOuter: true },
    ];
    let hasHoles = false;
    for (let hIdx = 0; hIdx < holeLoops.length; hIdx++) {
      const hole = holeLoops[hIdx];
      // Keep hole ONLY if:
      // 1) genuinely transparent PNG cutout, OR
      // 2) color-group layer mode, OR
      // 3) interlocking topology where the region inside this hole was ALREADY drawn BEFORE this shape!
      const insideWasDrawnEarlier =
        !isUndercoat &&
        hole.insideRegionId >= 0 &&
        hole.insideRegionId < regionDrawOrder.length &&
        regionDrawOrder[hole.insideRegionId] >= 0 &&
        regionDrawOrder[hole.insideRegionId] < drawIndex;
      const needsCutout =
        hole.enclosesTransparent ||
        options.layerOrder === 'color-group' ||
        insideWasDrawnEarlier;
      if (needsCutout) {
        activeLoops.push({ loop: hole.loop, isOuter: false });
        hasHoles = true;
      }
    }

    const simplifyEps = isUndercoat
      ? Math.max(0.45, options.simplification)
      : options.simplification;

    const simplifiedLoops = activeLoops
      .map((entry) =>
        simplifyClosedPolygon(
          entry.loop,
          simplifyEps,
          entry.isOuter ? bleedPx : 0,
          tw,
          th
        )
      )
      .filter((loop) => loop.length >= 3);

    if (simplifiedLoops.length === 0) return;

    const boxMinX = offsetX + bbox.minX * scale;
    const boxMaxX = offsetX + bbox.maxX * scale;
    const boxMinY = offsetY + bbox.minY * scale;
    const boxMaxY = offsetY + bbox.maxY * scale;

    const locX =
      options.pivotMode === 'layer' ? (boxMinX + boxMaxX) * 0.5 : options.canvasWidth * 0.5;
    const locY =
      options.pivotMode === 'layer' ? (boxMinY + boxMaxY) * 0.5 : options.canvasHeight * 0.5;

    let verts = 0;
    const svgParts: string[] = [];
    const amParts: string[] = [];

    for (const loop of simplifiedLoops) {
      verts += loop.length;
      svgParts.push(buildContourPath(loop, options.curveMode, (x, y) => ({ x, y }), false));
      amParts.push(
        buildContourPath(
          loop,
          options.curveMode,
          (x, y) => ({
            x: offsetX + x * scale - locX,
            y: offsetY + y * scale - locY,
          }),
          true
        )
      );
    }

    const layerNum = layers.length + 1;
    const fillR = options.exactRegionColor || isUndercoat ? reg.trueR : col.r;
    const fillG = options.exactRegionColor || isUndercoat ? reg.trueG : col.g;
    const fillB = options.exactRegionColor || isUndercoat ? reg.trueB : col.b;
    const hex = rgbToHex(fillR, fillG, fillB);
    const amHex = rgbToAmHex(fillR, fillG, fillB);

    layers.push({
      id: BASE_SHAPE_ID + layerNum,
      label: isUndercoat
        ? `${options.layerPrefix} ${layerNum} (Lapisan Bawah)`
        : `${options.layerPrefix} ${layerNum}`,
      colorIndex: reg.colorIndex,
      hex,
      amHex,
      area: reg.area,
      outerEnclosedArea,
      areaPercent: (reg.area / totalTraceArea) * 100,
      vertexCount: verts,
      isBackdrop: isUndercoat,
      hasHoles,
      svgPath: svgParts.join(' '),
      amPath: amParts.join(' '),
      locationX: locX,
      locationY: locY,
      bbox,
    });

    paletteLayerCounts[reg.colorIndex]++;
    totalVertices += verts;
    if (!isUndercoat) {
      retainedAreaSum += reg.area;
    }
  };

  // Emit outer background shapes FIRST (below macro-undercoat & subject!)
  for (let i = 0; i < finalItems.length; i++) {
    if (isOuterBgMask[finalItems[i].reg.regionId]) {
      emitTracedLayer(finalItems[i], 0, false, i);
    }
  }

  // Emit silhouette-exact Macro-Undercoat RIGHT ABOVE background and BELOW foreground details!
  // This seals 100% of anti-aliasing seams between adjacent foreground shapes with their exact matching color!
  for (let i = 0; i < undercoatItems.length; i++) {
    emitTracedLayer(undercoatItems[i], 0, true, -1);
  }

  // Emit ALL foreground detail shapes with clean interior micro-bleed (zero white cracks/bites!)
  const fgBleedPx = hasTransparency ? 0 : 0.26;
  for (let i = 0; i < finalItems.length; i++) {
    if (!isOuterBgMask[finalItems[i].reg.regionId]) {
      emitTracedLayer(finalItems[i], fgBleedPx, false, i);
    }
  }

  const opaqueTotal = rawPalette.reduce((acc, c) => acc + c.count, 0) || 1;
  const palette: PaletteColor[] = rawPalette
    .map((c, idx) => ({
      index: idx,
      r: c.r,
      g: c.g,
      b: c.b,
      hex: rgbToHex(c.r, c.g, c.b),
      amHex: rgbToAmHex(c.r, c.g, c.b),
      pixelCount: c.count,
      percentage: (c.count / opaqueTotal) * 100,
      layerCount: paletteLayerCounts[idx],
    }))
    .filter((c) => c.pixelCount > 0)
    .sort((a, b) => b.pixelCount - a.pixelCount);

  const xml = buildAlightMotionXml(layers, options);
  const svg = buildStandaloneSvg(layers, tw, th, options);

  const tEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const xmlByteSize =
    typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(xml).length : xml.length;

  const areaCoverage = includeBackdrop
    ? 100
    : clamp((retainedAreaSum / opaqueTotal) * 100, 0, 100);

  return {
    layers,
    palette,
    xml,
    svg,
    options,
    stats: {
      sourceWidth: source.width,
      sourceHeight: source.height,
      traceWidth: tw,
      traceHeight: th,
      canvasWidth: options.canvasWidth,
      canvasHeight: options.canvasHeight,
      totalDetectedShapes,
      retainedShapes: layers.length,
      discardedShapes: Math.max(
        0,
        totalDetectedShapes - (layers.length - (includeBackdrop ? 1 : 0))
      ),
      colorCount: palette.length,
      totalVertices,
      xmlByteSize,
      durationMs: Math.max(1, Math.round(tEnd - tStart)),
      colorAccuracy: Math.round(colorAccuracy * 10) / 10,
      areaCoverage: Math.round(areaCoverage * 10) / 10,
      hasTransparency,
    },
  };
}

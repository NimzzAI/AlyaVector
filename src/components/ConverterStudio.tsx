import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowUpFromBracket,
  faBorderAll,
  faCheck,
  faCircleExclamation,
  faCircleHalfStroke,
  faCircleNotch,
  faCode,
  faCopy,
  faDownload,
  faExpand,
  faEye,
  faEyeSlash,
  faFileCode,
  faKeyboard,
  faMagnifyingGlass,
  faMinus,
  faPlay,
  faPlus,
  faRotateLeft,
  faStop,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { CONVERSION_PRESETS } from '../lib/presetsClient';
import { COPY, type Lang } from '../lib/i18n';
import {
  type CurveMode,
  type LayerOrderMode,
  type PivotMode,
  type VectorizeOptions,
  type VectorizeResult,
  type XmlPathSchema,
} from '../lib/vectorizer';
import { ImageTrayBar, type WorkspaceImageItem } from './ImageTrayBar';
import {
  SplitCompareCanvas,
  type BackdropMode,
  type ViewportMode,
} from './SplitCompareCanvas';
import {
  Button,
  CodeBlock,
  EASE,
  Field,
  IconButton,
  Kbd,
  PanelHeading,
  Segmented,
  Select,
  Slider,
  Switch,
  TextInput,
} from './ui';

interface ConverterStudioProps {
  lang: Lang;
  imageItems: WorkspaceImageItem[];
  activeImageId: string;
  onSelectImageItem: (item: WorkspaceImageItem) => void;
  onAddImagesClick: () => void;
  onReplaceActiveClick: () => void;
  onPasteClipboardClick: () => void;
  onRemoveImageItem: (id: string) => void;
  onDropFiles: (files: FileList) => void;
  sourceUrl: string;
  sourceName: string;
  options: VectorizeOptions;
  onChangeOptions: (next: Partial<VectorizeOptions>) => void;
  onResetOptions: () => void;
  result: VectorizeResult | null;
  isProcessing: boolean;
  error: string | null;
  onNotify?: (message: string) => void;
}

type LeftTab = 'trace' | 'project';
type MobileTab = 'trace' | 'project' | 'source' | 'layers';

const CANVAS_PRESETS = [
  { id: '1:1', label: '1080 × 1080 (1:1 Standar AM)', w: 1080, h: 1080 },
  { id: '9:16', label: '1080 × 1920 (9:16 Reels / TikTok)', w: 1080, h: 1920 },
  { id: '16:9', label: '1920 × 1080 (16:9 Landscape)', w: 1920, h: 1080 },
  { id: '4:5', label: '1080 × 1350 (4:5 Feed)', w: 1080, h: 1350 },
];

const BACKDROP_CYCLE: BackdropMode[] = ['checker', 'dark', 'white'];
const ROW_HEIGHT = 44;
const OVERSCAN = 8;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} kB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export function ConverterStudio({
  lang,
  imageItems,
  activeImageId,
  onSelectImageItem,
  onAddImagesClick,
  onReplaceActiveClick,
  onPasteClipboardClick,
  onRemoveImageItem,
  onDropFiles,
  sourceUrl,
  sourceName,
  options,
  onChangeOptions,
  onResetOptions,
  result,
  isProcessing,
  error,
  onNotify,
}: ConverterStudioProps) {
  const t = COPY[lang];

  const [leftTab, setLeftTab] = useState<LeftTab>('trace');
  const [mobileTab, setMobileTab] = useState<MobileTab>('trace');

  const [viewMode, setViewMode] = useState<ViewportMode>('vector');
  const [showWireframe, setShowWireframe] = useState(false);
  const [showXmlDrawer, setShowXmlDrawer] = useState(false);
  const [backdrop, setBackdrop] = useState<BackdropMode>('checker');
  const [zoom, setZoom] = useState(1);
  const [fitVersion, setFitVersion] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [copiedXml, setCopiedXml] = useState(false);
  const [copiedHex, setCopiedHex] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const [isPlayingBuild, setIsPlayingBuild] = useState(false);

  const [hiddenLayerIds, setHiddenLayerIds] = useState<Set<number>>(new Set());
  const [hoveredLayerId, setHoveredLayerId] = useState<number | null>(null);
  const [selectedLayerId, setSelectedLayerId] = useState<number | null>(null);
  const [colorFilter, setColorFilter] = useState<number | null>(null);
  const [layerSearch, setLayerSearch] = useState('');

  // Reset per-image transient inspector state when switching active image
  useEffect(() => {
    setHiddenLayerIds(new Set());
    setSelectedLayerId(null);
    setHoveredLayerId(null);
    setColorFilter(null);
    setIsPlayingBuild(false);
  }, [activeImageId]);

  const activePresetId = useMemo(() => {
    const found = CONVERSION_PRESETS.find(
      (p) =>
        p.options.colors === options.colors &&
        p.options.traceResolution === options.traceResolution &&
        p.options.maxLayers === options.maxLayers
    );
    return found?.id ?? null;
  }, [options.colors, options.traceResolution, options.maxLayers]);

  const inspectorLayers = useMemo(() => {
    if (!result) return [];
    const stack = options.reverseOrder ? [...result.layers] : [...result.layers].reverse();
    const q = layerSearch.trim().toLowerCase();
    return stack.filter((layer) => {
      if (colorFilter !== null && layer.colorIndex !== colorFilter) return false;
      if (q !== '') {
        return layer.label.toLowerCase().includes(q) || layer.hex.toLowerCase().includes(q);
      }
      return true;
    });
  }, [result, options.reverseOrder, colorFilter, layerSearch]);

  const activeSwatch = useMemo(() => {
    if (colorFilter === null || !result) return null;
    return result.palette.find((s) => s.index === colorFilter) ?? null;
  }, [colorFilter, result]);

  const toggleLayerVisibility = useCallback((id: number) => {
    setHiddenLayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const togglePlayBuild = useCallback(() => {
    setIsPlayingBuild((prev) => {
      if (prev) return false;
      if (!result || result.layers.length === 0) return false;
      setShowXmlDrawer(false);
      setViewMode((vm) => (vm === 'original' ? 'vector' : vm));
      return true;
    });
  }, [result]);

  const handleStopBuild = useCallback(() => {
    setIsPlayingBuild(false);
  }, []);

  const handleFitView = useCallback(() => {
    setZoom(1);
    setFitVersion((v) => v + 1);
  }, []);

  const handleCycleBackdrop = useCallback(() => {
    setBackdrop((prev) => {
      const idx = BACKDROP_CYCLE.indexOf(prev);
      return BACKDROP_CYCLE[(idx + 1) % BACKDROP_CYCLE.length];
    });
  }, []);

  const handleDownloadFile = useCallback(
    (content: string, ext: 'xml' | 'svg', mime: string) => {
      const cleanBase =
        (options.projectTitle || sourceName || 'AlyaVector')
          .replace(/\.[^.]+$/, '')
          .replace(/[^a-zA-Z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '') || 'AlyaVector';
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cleanBase}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify?.(`${cleanBase}.${ext} (${t.export.downloaded.toLowerCase()})`);
    },
    [options.projectTitle, sourceName, onNotify, t.export.downloaded]
  );

  const handleCopyXml = useCallback(async () => {
    if (!result?.xml) return;
    try {
      await navigator.clipboard.writeText(result.xml);
      setCopiedXml(true);
      onNotify?.(t.export.copied);
      window.setTimeout(() => setCopiedXml(false), 1800);
    } catch {
      // Clipboard permission blocked
    }
  }, [result, onNotify, t.export.copied]);

  const handleCopyHex = useCallback(
    async (hex: string) => {
      try {
        await navigator.clipboard.writeText(hex);
        setCopiedHex(true);
        onNotify?.(hex);
        window.setTimeout(() => setCopiedHex(false), 1400);
      } catch {
        // Ignore
      }
    },
    [onNotify]
  );

  const handleViewportDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFiles(e.dataTransfer.files);
    }
  };

  // Global workbench keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (result) {
          e.preventDefault();
          handleDownloadFile(result.xml, 'xml', 'application/xml;charset=utf-8');
        }
        return;
      }

      if (isEditableElement(e.target)) return;

      if (e.key === 'Escape') {
        if (showShortcuts) {
          setShowShortcuts(false);
        } else if (showXmlDrawer) {
          setShowXmlDrawer(false);
        } else if (selectedLayerId !== null) {
          setSelectedLayerId(null);
        }
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((v) => !v);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      switch (e.key.toLowerCase()) {
        case '1':
          setShowXmlDrawer(false);
          setViewMode('vector');
          break;
        case '2':
          setShowXmlDrawer(false);
          setViewMode('split');
          break;
        case '3':
          setShowXmlDrawer(false);
          setViewMode('original');
          break;
        case 'w':
          setShowXmlDrawer(false);
          setShowWireframe((v) => !v);
          break;
        case 'x':
          setShowXmlDrawer((v) => !v);
          break;
        case ' ':
          e.preventDefault();
          togglePlayBuild();
          break;
        case '=':
        case '+':
          setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)));
          break;
        case '-':
          setZoom((z) => Math.max(0.5, +(z - 0.2).toFixed(2)));
          break;
        case '0':
          handleFitView();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    result,
    showShortcuts,
    showXmlDrawer,
    selectedLayerId,
    handleDownloadFile,
    togglePlayBuild,
    handleFitView,
  ]);

  const xmlPreviewSnippet = useMemo(() => {
    if (!result?.xml) return '';
    if (result.xml.length <= 18000) return result.xml;
    return `${result.xml.slice(0, 18000)}\n\n<!-- ${formatBytes(result.stats.xmlByteSize)} (${result.stats.retainedShapes} layers) — ${t.canvas.xmlTruncated} -->`;
  }, [result, t.canvas.xmlTruncated]);

  const backdropTitle =
    backdrop === 'checker'
      ? lang === 'id'
        ? 'Latar kanvas: Transparan'
        : 'Canvas backdrop: Checker'
      : backdrop === 'dark'
        ? lang === 'id'
          ? 'Latar kanvas: Gelap'
          : 'Canvas backdrop: Dark'
        : lang === 'id'
          ? 'Latar kanvas: Putih'
          : 'Canvas backdrop: White';

  const tracePanel = (
    <div className="space-y-6">
      {/* Presets */}
      <div>
        <div className="mb-2 text-[12px] font-semibold text-ink-2">{t.controls.presets}</div>
        <div className="flex flex-col gap-1.5">
          {CONVERSION_PRESETS.map((preset) => {
            const isAct = activePresetId === preset.id;
            const layersLabel =
              preset.options.maxLayers === 0
                ? '∞'
                : `${preset.options.maxLayers} ${t.metrics.shapes.toLowerCase()}`;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeOptions(preset.options)}
                title={lang === 'id' ? preset.description : preset.descriptionEn}
                className={`flex w-full flex-col rounded-lg border px-3 py-2 text-left transition-colors duration-150 ${
                  isAct
                    ? 'border-accent bg-accent-soft/75 text-ink'
                    : 'border-line bg-raised text-ink-2 hover:border-ink-3 hover:text-ink'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-ink">
                    {lang === 'id' ? preset.name : preset.nameEn}
                  </span>
                  {isAct && (
                    <FontAwesomeIcon
                      icon={faCheck}
                      className="text-[11px] text-accent"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span className="tnum mt-0.5 text-[11px] text-ink-3">
                  {preset.options.colors} {t.metrics.colors.toLowerCase()}, {layersLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sliders */}
      <div className="space-y-4 border-t border-line-2 pt-5">
        <Slider
          label={t.controls.colorsLabel}
          value={options.colors}
          min={2}
          max={128}
          step={1}
          onChange={(v) => onChangeOptions({ colors: v })}
        />

        <Slider
          label={t.controls.traceResLabel}
          value={options.traceResolution}
          min={160}
          max={800}
          step={20}
          format={(v) => `${v} px`}
          onChange={(v) => onChangeOptions({ traceResolution: v })}
        />

        <Slider
          label={t.controls.maxLayersLabel}
          value={options.maxLayers}
          min={0}
          max={3000}
          step={20}
          format={(v) => (v === 0 ? '∞' : String(v))}
          hint={t.controls.unlimitedHint}
          onChange={(v) => onChangeOptions({ maxLayers: v })}
        />

        <Slider
          label={t.controls.minAreaLabel}
          value={options.minArea}
          min={1}
          max={60}
          step={1}
          format={(v) => `${v} px²`}
          onChange={(v) => onChangeOptions({ minArea: v })}
        />

        <Slider
          label={t.controls.simplificationLabel}
          value={options.simplification}
          min={0.2}
          max={2.4}
          step={0.05}
          format={(v) => v.toFixed(2)}
          onChange={(v) => onChangeOptions({ simplification: v })}
        />

        <Slider
          label={t.controls.denoiseLabel}
          value={options.denoisePasses}
          min={0}
          max={2}
          step={1}
          format={(v) => `${v}×`}
          onChange={(v) => onChangeOptions({ denoisePasses: v })}
        />
      </div>

      {/* Path Curve Type */}
      <div className="border-t border-line-2 pt-4">
        <div className="mb-2 text-[13px] font-medium text-ink">{t.controls.curveModeLabel}</div>
        <Segmented<CurveMode>
          layoutKey="curve-mode"
          stretch
          size="sm"
          label={t.controls.curveModeLabel}
          value={options.curveMode}
          onChange={(v) => onChangeOptions({ curveMode: v })}
          options={[
            { value: 'bezier', label: t.controls.curveBezier },
            { value: 'polygon', label: t.controls.curvePolygon },
          ]}
        />
      </div>
    </div>
  );

  const projectPanel = (
    <div className="space-y-4">
      <Field label={t.controls.canvasPreset} htmlFor="ctrl-canvas">
        <Select
          id="ctrl-canvas"
          value={`${options.canvasWidth}x${options.canvasHeight}`}
          onChange={(e) => {
            const [w, h] = e.target.value.split('x').map(Number);
            if (w && h) onChangeOptions({ canvasWidth: w, canvasHeight: h });
          }}
        >
          {CANVAS_PRESETS.map((cp) => (
            <option key={cp.id} value={`${cp.w}x${cp.h}`}>
              {cp.label}
            </option>
          ))}
        </Select>
      </Field>

      <Field label={t.controls.xmlSchema} htmlFor="ctrl-xml-schema">
        <Select
          id="ctrl-xml-schema"
          value={options.xmlPathSchema}
          onChange={(e) => onChangeOptions({ xmlPathSchema: e.target.value as XmlPathSchema })}
        >
          <option value="am-path-tag">&lt;path d=&quot;...&quot; /&gt; (AM 5.0)</option>
          <option value="am-property-tag">&lt;property name=&quot;path&quot; /&gt;</option>
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-2.5">
        <Field label={t.controls.projectTitle} htmlFor="ctrl-title">
          <TextInput
            id="ctrl-title"
            type="text"
            maxLength={40}
            value={options.projectTitle}
            onChange={(e) => onChangeOptions({ projectTitle: e.target.value })}
          />
        </Field>
        <Field label={t.controls.layerPrefix} htmlFor="ctrl-prefix">
          <TextInput
            id="ctrl-prefix"
            type="text"
            maxLength={20}
            value={options.layerPrefix}
            onChange={(e) => onChangeOptions({ layerPrefix: e.target.value })}
          />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Field label={t.controls.durationSec} htmlFor="ctrl-dur">
          <TextInput
            id="ctrl-dur"
            type="number"
            min={500}
            max={60000}
            step={500}
            className="tnum"
            value={options.durationMs}
            onChange={(e) =>
              onChangeOptions({
                durationMs: Math.max(500, Math.min(60000, Number(e.target.value) || 2015)),
              })
            }
          />
        </Field>
        <Field label={t.controls.fpsLabel} htmlFor="ctrl-fps">
          <Select
            id="ctrl-fps"
            className="tnum"
            value={options.fps}
            onChange={(e) => onChangeOptions({ fps: Number(e.target.value) })}
          >
            <option value={24}>24 fps</option>
            <option value={30}>30 fps</option>
            <option value={60}>60 fps</option>
          </Select>
        </Field>
      </div>

      <Field label={t.controls.orderLabel} htmlFor="ctrl-order">
        <Select
          id="ctrl-order"
          value={options.layerOrder}
          onChange={(e) => onChangeOptions({ layerOrder: e.target.value as LayerOrderMode })}
        >
          <option value="area-desc">{t.controls.orderAreaDesc}</option>
          <option value="area-asc">{t.controls.orderAreaAsc}</option>
          <option value="color-group">{t.controls.orderColor}</option>
        </Select>
      </Field>

      <div>
        <div className="mb-1.5 text-[13px] font-medium text-ink">{t.controls.pivotLabel}</div>
        <Segmented<PivotMode>
          layoutKey="pivot-mode"
          stretch
          size="sm"
          label={t.controls.pivotLabel}
          value={options.pivotMode}
          onChange={(v) => onChangeOptions({ pivotMode: v })}
          options={[
            { value: 'layer', label: t.controls.pivotLayer },
            { value: 'canvas', label: t.controls.pivotCanvas },
          ]}
        />
      </div>

      <div className="space-y-3.5 border-t border-line-2 pt-4">
        <Switch
          checked={options.exactRegionColor}
          onChange={(v) => onChangeOptions({ exactRegionColor: v })}
          label={t.controls.exactRegionColor}
          hint={t.controls.exactRegionColorHint}
        />
        <Switch
          checked={options.baseBackdrop}
          onChange={(v) => onChangeOptions({ baseBackdrop: v })}
          label={t.controls.baseBackdrop}
          hint={t.controls.baseBackdropHint}
        />
        <Switch
          checked={options.reverseOrder}
          onChange={(v) => onChangeOptions({ reverseOrder: v })}
          label={t.controls.reverseOrder}
          hint={t.controls.reverseHint}
        />
        <Switch
          checked={options.wrapInGroup}
          onChange={(v) => onChangeOptions({ wrapInGroup: v })}
          label={t.controls.wrapInGroup}
          hint={t.controls.wrapInGroupHint}
        />
      </div>
    </div>
  );

  const inspectorPanel = (
    <LayerInspector
      lang={lang}
      result={result}
      inspectorLayers={inspectorLayers}
      hiddenLayerIds={hiddenLayerIds}
      hoveredLayerId={hoveredLayerId}
      selectedLayerId={selectedLayerId}
      colorFilter={colorFilter}
      activeSwatch={activeSwatch}
      layerSearch={layerSearch}
      copiedHex={copiedHex}
      onHoverLayer={setHoveredLayerId}
      onSelectLayer={setSelectedLayerId}
      onToggleLayerVisibility={toggleLayerVisibility}
      onShowAllLayers={() => setHiddenLayerIds(new Set())}
      onChangeColorFilter={setColorFilter}
      onChangeLayerSearch={setLayerSearch}
      onCopyHex={handleCopyHex}
    />
  );

  return (
    <div className="flex flex-col lg:grid lg:h-[calc(100dvh-56px)] lg:grid-cols-[300px_minmax(0,1fr)_276px] lg:overflow-hidden">
      {/* LEFT RAIL (Desktop) */}
      <aside className="hidden min-h-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line-2 px-3">
          <Segmented<LeftTab>
            layoutKey="left-rail-tabs"
            size="sm"
            label="Panel kontrol"
            value={leftTab}
            onChange={setLeftTab}
            options={[
              { value: 'trace', label: t.tabs.trace },
              { value: 'project', label: t.tabs.project },
            ]}
          />
          <IconButton icon={faRotateLeft} label={t.controls.reset} onClick={onResetOptions} />
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto p-4">
          {leftTab === 'trace' ? tracePanel : projectPanel}
        </div>
      </aside>

      {/* CENTER WORKBENCH */}
      <section className="flex min-h-0 min-w-0 flex-col bg-surface">
        {/* Viewport Toolbar */}
        <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Segmented<ViewportMode>
              layoutKey="viewport-mode"
              size="sm"
              label={t.canvas.viewLabel}
              value={viewMode}
              onChange={(mode) => {
                setShowXmlDrawer(false);
                setViewMode(mode);
              }}
              options={[
                { value: 'vector', label: t.canvas.viewVector },
                { value: 'split', label: t.canvas.viewSplit },
                { value: 'original', label: t.canvas.viewOriginal },
              ]}
            />

            <AnimatePresence>
              {isProcessing && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  className="hidden items-center gap-1.5 text-[12px] font-medium text-ink-2 sm:flex"
                  role="status"
                >
                  <FontAwesomeIcon
                    icon={faCircleNotch}
                    spin
                    className="text-accent"
                    aria-hidden="true"
                  />
                  <span>{t.canvas.processing}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <IconButton
              icon={isPlayingBuild ? faStop : faPlay}
              label={isPlayingBuild ? t.canvas.stop : t.canvas.play}
              active={isPlayingBuild}
              disabled={!result || result.layers.length === 0}
              onClick={togglePlayBuild}
            />
            <IconButton
              icon={faBorderAll}
              label={t.canvas.wireframe}
              active={showWireframe && !showXmlDrawer}
              onClick={() => {
                setShowXmlDrawer(false);
                setShowWireframe((v) => !v);
              }}
            />
            <IconButton
              icon={faCircleHalfStroke}
              label={backdropTitle}
              active={backdrop !== 'checker'}
              onClick={handleCycleBackdrop}
            />
            <IconButton
              icon={faCode}
              label={showXmlDrawer ? t.canvas.closeXml : t.canvas.inspectXml}
              active={showXmlDrawer}
              onClick={() => setShowXmlDrawer((v) => !v)}
            />

            <div className="mx-1 hidden h-4 w-px bg-line sm:block" aria-hidden="true" />

            <div className="hidden items-center sm:flex">
              <IconButton
                icon={faMinus}
                label={t.canvas.zoomOut}
                onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.2).toFixed(2)))}
              />
              <button
                type="button"
                onClick={handleFitView}
                title={t.canvas.fit}
                className="tnum h-8 min-w-[46px] rounded-md px-1.5 text-[12px] font-medium text-ink-2 transition-colors hover:bg-sunken hover:text-ink"
              >
                {Math.round(zoom * 100)}%
              </button>
              <IconButton
                icon={faPlus}
                label={t.canvas.zoomIn}
                onClick={() => setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)))}
              />
              <IconButton
                icon={faExpand}
                label={t.canvas.fit}
                onClick={handleFitView}
                className="ml-0.5"
              />
            </div>

            <IconButton
              icon={faKeyboard}
              label={t.canvas.shortcuts}
              active={showShortcuts}
              onClick={() => setShowShortcuts((v) => !v)}
              className="hidden sm:inline-flex"
            />
          </div>
        </div>

        {/* Inline Error Banner */}
        {error && (
          <div
            role="alert"
            className="flex shrink-0 items-center gap-2 border-b border-danger/25 bg-danger-soft px-4 py-2 text-[12.5px] font-medium text-danger"
          >
            <FontAwesomeIcon icon={faCircleExclamation} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Main Cutting-Mat Viewport / XML Drawer */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFile(true);
          }}
          onDragLeave={() => setIsDraggingFile(false)}
          onDrop={handleViewportDrop}
          className="relative h-[50dvh] min-h-[320px] max-h-[540px] overflow-hidden lg:h-auto lg:min-h-0 lg:max-h-none lg:flex-1"
        >
          {showXmlDrawer ? (
            <div className="flex h-full flex-col bg-code">
              <div className="flex h-10 shrink-0 items-center justify-between border-b border-white/10 px-4 text-[12px] text-code-ink">
                <div className="flex min-w-0 items-center gap-2 font-mono">
                  <span className="truncate font-medium">
                    {(options.projectTitle || 'AlyaVector')}.xml
                  </span>
                  {result && (
                    <span className="tnum text-mat-ink">
                      {formatBytes(result.stats.xmlByteSize)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!result}
                    onClick={handleCopyXml}
                    className="inline-flex h-7 items-center gap-1.5 rounded bg-white/10 px-2.5 text-[11.5px] font-medium text-code-ink transition-colors hover:bg-white/18 disabled:opacity-45"
                  >
                    <FontAwesomeIcon icon={copiedXml ? faCheck : faCopy} aria-hidden="true" />
                    <span>{copiedXml ? t.export.copied : t.export.copyXml}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={t.canvas.closeXml}
                    onClick={() => setShowXmlDrawer(false)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded text-mat-ink transition-colors hover:bg-white/10 hover:text-code-ink"
                  >
                    <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <CodeBlock
                code={xmlPreviewSnippet}
                language="xml"
                className="min-h-0 flex-1"
              />
            </div>
          ) : result && sourceUrl ? (
            <SplitCompareCanvas
              originalUrl={sourceUrl}
              layers={result.layers}
              traceWidth={result.stats.traceWidth}
              traceHeight={result.stats.traceHeight}
              viewMode={viewMode}
              showWireframe={showWireframe}
              hiddenLayerIds={hiddenLayerIds}
              hoveredLayerId={hoveredLayerId}
              selectedLayerId={selectedLayerId}
              onHoverLayer={setHoveredLayerId}
              onSelectLayer={setSelectedLayerId}
              zoom={zoom}
              reverseOrder={options.reverseOrder}
              originalLabel={t.canvas.original}
              vectorLabel={t.canvas.vector}
              backdrop={backdrop}
              isPlayingBuild={isPlayingBuild}
              onStopBuild={handleStopBuild}
              onZoomChange={setZoom}
              fitVersion={fitVersion}
              matCaption={t.hero.matPrint}
            />
          ) : (
            <div className="mat flex h-full flex-col items-center justify-center p-6 text-center">
              <div className="max-w-xs rounded-xl border border-mat-ink/25 bg-mat-deep/90 p-6 text-code-ink shadow-xl">
                <h2 className="font-wide text-[16px] font-bold">{t.upload.emptyTitle}</h2>
                <p className="mt-1.5 text-[12.5px] text-mat-ink">{t.upload.emptyBody}</p>
                <Button
                  variant="primary"
                  icon={faArrowUpFromBracket}
                  onClick={onAddImagesClick}
                  className="mt-4"
                >
                  {t.upload.emptyCta}
                </Button>
              </div>
            </div>
          )}

          {/* Drag Drop Overlay */}
          {isDraggingFile && (
            <div className="pointer-events-none absolute inset-3 z-40 flex items-center justify-center rounded-xl border-2 border-dashed border-signal bg-mat-deep/85 text-[13px] font-semibold text-code-ink backdrop-blur-xs">
              {t.upload.dropTitle}
            </div>
          )}
        </div>

        {/* Desktop Filmstrip */}
        <div className="hidden lg:block">
          <ImageTrayBar
            lang={lang}
            items={imageItems}
            activeId={activeImageId}
            onSelectItem={onSelectImageItem}
            onAddImagesClick={onAddImagesClick}
            onReplaceActiveClick={onReplaceActiveClick}
            onPasteClipboardClick={onPasteClipboardClick}
            onRemoveItem={onRemoveImageItem}
            onDropFiles={onDropFiles}
          />
        </div>

        {/* Export & Metrics Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-4 py-2.5">
          {result ? (
            <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
              <div className="flex items-baseline gap-1.5">
                <dt className="text-ink-3">{t.metrics.shapes}</dt>
                <dd
                  className="tnum font-semibold text-ink"
                  title={
                    result.stats.discardedShapes > 0
                      ? `${result.stats.discardedShapes} ${t.metrics.merged}`
                      : undefined
                  }
                >
                  {result.stats.retainedShapes}
                </dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="text-ink-3">{t.metrics.colors}</dt>
                <dd className="tnum font-semibold text-ink">{result.stats.colorCount}</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="text-ink-3">{t.metrics.accuracy}</dt>
                <dd className="tnum font-semibold text-accent">{result.stats.colorAccuracy}%</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="text-ink-3">{t.metrics.size}</dt>
                <dd className="tnum font-semibold text-ink">
                  {formatBytes(result.stats.xmlByteSize)}
                </dd>
              </div>
              <div className="hidden items-baseline gap-1.5 sm:flex">
                <dt className="text-ink-3">{t.metrics.time}</dt>
                <dd className="tnum font-semibold text-ink">{result.stats.durationMs} ms</dd>
              </div>
            </dl>
          ) : (
            <span className="text-[12px] text-ink-3">{t.source.hint}</span>
          )}

          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              icon={copiedXml ? faCheck : faCopy}
              disabled={!result}
              onClick={handleCopyXml}
            >
              {copiedXml ? t.export.copied : t.export.copyXml}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={faFileCode}
              disabled={!result}
              onClick={() =>
                result && handleDownloadFile(result.svg, 'svg', 'image/svg+xml;charset=utf-8')
              }
            >
              {t.export.downloadSvg}
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={faDownload}
              disabled={!result}
              onClick={() =>
                result && handleDownloadFile(result.xml, 'xml', 'application/xml;charset=utf-8')
              }
            >
              {t.export.downloadXml}
            </Button>
          </div>
        </div>
      </section>

      {/* RIGHT RAIL: Virtualized Inspector (Desktop) */}
      <aside className="hidden min-h-0 flex-col border-l border-line bg-surface lg:flex">
        {inspectorPanel}
      </aside>

      {/* MOBILE / TABLET DOCK (< lg) */}
      <div className="border-t border-line bg-surface lg:hidden">
        <div className="sticky top-14 z-30 flex items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2">
          <Segmented<MobileTab>
            layoutKey="mobile-dock-tabs"
            size="sm"
            stretch
            label="Panel seluler"
            value={mobileTab}
            onChange={setMobileTab}
            options={[
              { value: 'trace', label: t.tabs.trace },
              { value: 'project', label: t.tabs.project },
              { value: 'source', label: t.tabs.source },
              {
                value: 'layers',
                label: result ? `${t.layersPanel.title} (${result.layers.length})` : t.layersPanel.title,
              },
            ]}
          />
          {mobileTab === 'trace' && (
            <IconButton icon={faRotateLeft} label={t.controls.reset} onClick={onResetOptions} />
          )}
        </div>

        <div className="min-h-[320px]">
          {mobileTab === 'trace' && <div className="p-4">{tracePanel}</div>}
          {mobileTab === 'project' && <div className="p-4">{projectPanel}</div>}
          {mobileTab === 'source' && (
            <ImageTrayBar
              lang={lang}
              items={imageItems}
              activeId={activeImageId}
              onSelectItem={onSelectImageItem}
              onAddImagesClick={onAddImagesClick}
              onReplaceActiveClick={onReplaceActiveClick}
              onPasteClipboardClick={onPasteClipboardClick}
              onRemoveItem={onRemoveImageItem}
              onDropFiles={onDropFiles}
              vertical
            />
          )}
          {mobileTab === 'layers' && <div className="h-[460px] flex flex-col">{inspectorPanel}</div>}
        </div>
      </div>

      {/* KEYBOARD SHORTCUTS DIALOG */}
      <AnimatePresence>
        {showShortcuts && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setShowShortcuts(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="shortcuts-heading"
              initial={{ opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 4 }}
              transition={{ duration: 0.16, ease: EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-xl border border-line bg-surface shadow-[var(--shadow-pop)]"
            >
              <div className="flex items-center justify-between border-b border-line-2 px-4 py-3">
                <h3 id="shortcuts-heading" className="text-[14px] font-semibold text-ink">
                  {t.shortcuts.title}
                </h3>
                <IconButton
                  icon={faXmark}
                  label={t.shortcuts.close}
                  onClick={() => setShowShortcuts(false)}
                />
              </div>
              <div className="divide-y divide-line-2 px-4 py-1 text-[13px]">
                <ShortcutRow label={t.shortcuts.views}>
                  <Kbd>1</Kbd> <Kbd>2</Kbd> <Kbd>3</Kbd>
                </ShortcutRow>
                <ShortcutRow label={t.shortcuts.wire}>
                  <Kbd>W</Kbd>
                </ShortcutRow>
                <ShortcutRow label={t.shortcuts.play}>
                  <Kbd>Space</Kbd>
                </ShortcutRow>
                <ShortcutRow label={t.shortcuts.xml}>
                  <Kbd>X</Kbd>
                </ShortcutRow>
                <ShortcutRow label={t.shortcuts.zoom}>
                  <Kbd>+</Kbd> <Kbd>-</Kbd>
                </ShortcutRow>
                <ShortcutRow label={t.shortcuts.fit}>
                  <Kbd>0</Kbd>
                </ShortcutRow>
                <ShortcutRow label={t.shortcuts.save}>
                  <Kbd>Ctrl</Kbd> <Kbd>S</Kbd>
                </ShortcutRow>
                <ShortcutRow label={t.shortcuts.paste}>
                  <Kbd>Ctrl</Kbd> <Kbd>V</Kbd>
                </ShortcutRow>
                <ShortcutRow label={t.shortcuts.help}>
                  <Kbd>?</Kbd>
                </ShortcutRow>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ShortcutRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-ink-2">{label}</span>
      <span className="flex items-center gap-1">{children}</span>
    </div>
  );
}

/* ============================================================================
   Virtualized Layer & Palette Inspector
============================================================================ */

interface LayerInspectorProps {
  lang: Lang;
  result: VectorizeResult | null;
  inspectorLayers: VectorizeResult['layers'];
  hiddenLayerIds: Set<number>;
  hoveredLayerId: number | null;
  selectedLayerId: number | null;
  colorFilter: number | null;
  activeSwatch: VectorizeResult['palette'][number] | null;
  layerSearch: string;
  copiedHex: boolean;
  onHoverLayer: (id: number | null) => void;
  onSelectLayer: (id: number | null) => void;
  onToggleLayerVisibility: (id: number) => void;
  onShowAllLayers: () => void;
  onChangeColorFilter: (idx: number | null) => void;
  onChangeLayerSearch: (q: string) => void;
  onCopyHex: (hex: string) => void;
}

function LayerInspector({
  lang,
  result,
  inspectorLayers,
  hiddenLayerIds,
  hoveredLayerId,
  selectedLayerId,
  colorFilter,
  activeSwatch,
  layerSearch,
  copiedHex,
  onHoverLayer,
  onSelectLayer,
  onToggleLayerVisibility,
  onShowAllLayers,
  onChangeColorFilter,
  onChangeLayerSearch,
  onCopyHex,
}: LayerInspectorProps) {
  const t = COPY[lang].layersPanel;
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(420);
  const lastClickSourceRef = useRef<'row' | 'canvas'>('canvas');

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const update = () => setViewportH(el.clientHeight || 420);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Scroll virtualized list to bring a layer selected on the canvas into view
  useEffect(() => {
    if (selectedLayerId === null || !listRef.current) return;
    if (lastClickSourceRef.current === 'row') {
      lastClickSourceRef.current = 'canvas';
      return;
    }
    const idx = inspectorLayers.findIndex((l) => l.id === selectedLayerId);
    if (idx < 0) return;
    const el = listRef.current;
    const rowTop = idx * ROW_HEIGHT;
    const rowBottom = rowTop + ROW_HEIGHT;
    if (rowTop < el.scrollTop || rowBottom > el.scrollTop + el.clientHeight) {
      el.scrollTo({ top: Math.max(0, rowTop - el.clientHeight / 2 + ROW_HEIGHT / 2), behavior: 'smooth' });
    }
  }, [selectedLayerId, inspectorLayers]);

  const total = inspectorLayers.length;
  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const endIdx = Math.min(total, Math.ceil((scrollTop + viewportH) / ROW_HEIGHT) + OVERSCAN);
  const visibleSlice = inspectorLayers.slice(startIdx, endIdx);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PanelHeading
        aside={
          hiddenLayerIds.size > 0 ? (
            <button
              type="button"
              onClick={onShowAllLayers}
              className="text-[12px] font-medium text-accent hover:underline"
            >
              {t.showAll}
            </button>
          ) : null
        }
      >
        <span>{t.title}</span>
        {result && (
          <span className="tnum ml-1.5 text-[12px] font-normal text-ink-3">
            {inspectorLayers.length}
          </span>
        )}
      </PanelHeading>

      {/* Color Palette Filter */}
      {result && result.palette.length > 0 && (
        <div className="shrink-0 border-b border-line-2 p-3">
          <div
            role="group"
            aria-label={t.paletteLabel}
            className="scroll-thin flex max-h-24 flex-wrap gap-1 overflow-y-auto"
          >
            {result.palette.map((swatch) => {
              const isSelected = colorFilter === swatch.index;
              return (
                <button
                  key={swatch.index}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${swatch.hex}, ${swatch.percentage.toFixed(1)}%`}
                  title={`${swatch.hex} (${swatch.percentage.toFixed(1)}%, ${swatch.layerCount})`}
                  onClick={() => onChangeColorFilter(isSelected ? null : swatch.index)}
                  style={{ backgroundColor: swatch.hex }}
                  className={`h-[22px] w-[22px] shrink-0 rounded-[4px] border transition-transform duration-100 hover:scale-110 ${
                    isSelected
                      ? 'border-ink ring-2 ring-accent ring-offset-1 ring-offset-surface'
                      : 'border-black/15 dark:border-white/15'
                  }`}
                />
              );
            })}
          </div>

          {activeSwatch && (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-md bg-sunken px-2.5 py-1.5 text-[11.5px]">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-[3px] border border-black/15"
                  style={{ backgroundColor: activeSwatch.hex }}
                />
                <span className="font-mono font-medium text-ink">{activeSwatch.hex}</span>
                <span className="tnum text-ink-3">{activeSwatch.percentage.toFixed(1)}%</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onCopyHex(activeSwatch.hex)}
                  aria-label={`Salin ${activeSwatch.hex}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-2 hover:bg-raised hover:text-ink"
                >
                  <FontAwesomeIcon icon={copiedHex ? faCheck : faCopy} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeColorFilter(null)}
                  aria-label={t.allColors}
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-ink-2 hover:bg-raised hover:text-ink"
                >
                  <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Search Bar */}
      <div className="shrink-0 border-b border-line-2 px-3 py-2">
        <div className="relative">
          <FontAwesomeIcon
            icon={faMagnifyingGlass}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[11px] text-ink-3"
          />
          <TextInput
            type="text"
            value={layerSearch}
            onChange={(e) => onChangeLayerSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="h-8 pl-7 pr-7 text-[12.5px]"
          />
          {layerSearch && (
            <button
              type="button"
              onClick={() => onChangeLayerSearch('')}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-1.5 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-[10px] text-ink-3 hover:text-ink"
            >
              <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Virtualized Layer List */}
      <div
        ref={listRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="scroll-thin min-h-0 flex-1 overflow-y-auto"
      >
        {total === 0 ? (
          <p className="p-6 text-center text-[12.5px] text-ink-3">{t.empty}</p>
        ) : (
          <div style={{ height: `${total * ROW_HEIGHT}px`, position: 'relative' }}>
            <div
              style={{
                transform: `translate3d(0, ${startIdx * ROW_HEIGHT}px, 0)`,
                willChange: 'transform',
              }}
            >
              {visibleSlice.map((layer) => {
                const isHidden = hiddenLayerIds.has(layer.id);
                const isActive = hoveredLayerId === layer.id || selectedLayerId === layer.id;
                return (
                  <div
                    key={layer.id}
                    style={{ height: `${ROW_HEIGHT}px` }}
                    onMouseEnter={() => onHoverLayer(layer.id)}
                    onMouseLeave={() => onHoverLayer(null)}
                    onClick={() => {
                      lastClickSourceRef.current = 'row';
                      onSelectLayer(selectedLayerId === layer.id ? null : layer.id);
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-2 border-b border-line-2 px-3 text-[12px] transition-colors ${
                      isActive ? 'bg-accent-soft/75' : 'hover:bg-sunken/70'
                    } ${isHidden ? 'opacity-45' : ''}`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-[3px] border border-black/15 dark:border-white/15"
                        style={{ backgroundColor: layer.hex }}
                      />
                      <div className="min-w-0">
                        <div className="truncate font-medium leading-tight text-ink">
                          {layer.label}
                        </div>
                        <div className="tnum flex items-center gap-2 text-[11px] leading-tight text-ink-3">
                          <span>{layer.hex}</span>
                          <span>
                            {layer.vertexCount} {t.vertices}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`${isHidden ? t.show : t.hide} ${layer.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLayerVisibility(layer.id);
                      }}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[12px] text-ink-3 transition-colors hover:bg-raised hover:text-ink"
                    >
                      <FontAwesomeIcon icon={isHidden ? faEyeSlash : faEye} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

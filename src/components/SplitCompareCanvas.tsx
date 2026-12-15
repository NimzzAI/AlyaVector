import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowsLeftRight } from '@fortawesome/free-solid-svg-icons';
import type { VectorLayer } from '../lib/vectorizer';

export type ViewportMode = 'vector' | 'split' | 'original';
export type BackdropMode = 'checker' | 'white' | 'dark';

interface SplitCompareCanvasProps {
  originalUrl: string;
  layers: VectorLayer[];
  traceWidth: number;
  traceHeight: number;
  viewMode: ViewportMode;
  showWireframe: boolean;
  hiddenLayerIds: Set<number>;
  hoveredLayerId: number | null;
  selectedLayerId: number | null;
  onHoverLayer: (id: number | null) => void;
  onSelectLayer: (id: number | null) => void;
  zoom: number;
  reverseOrder: boolean;
  originalLabel: string;
  vectorLabel: string;
  backdrop?: BackdropMode;
  isPlayingBuild?: boolean;
  onStopBuild?: () => void;
  onZoomChange?: (nextZoom: number) => void;
  fitVersion?: number;
  matCaption?: string;
}

const VectorPathsGroup = React.memo(function VectorPathsGroup({
  layers,
  hiddenLayerIds,
  showWireframe,
  traceWidth,
}: {
  layers: VectorLayer[];
  hiddenLayerIds: Set<number>;
  showWireframe: boolean;
  traceWidth: number;
}) {
  const wireStroke = Math.max(0.75, traceWidth / 440);
  return (
    <>
      {layers.map((layer) => {
        if (hiddenLayerIds.has(layer.id)) return null;
        return (
          <path
            key={layer.id}
            data-layer-id={layer.id}
            d={layer.svgPath}
            fill={layer.hex}
            fillRule="evenodd"
            stroke={showWireframe ? '#00F5A0' : undefined}
            strokeWidth={showWireframe ? wireStroke : undefined}
            vectorEffect={showWireframe ? 'non-scaling-stroke' : undefined}
          />
        );
      })}
    </>
  );
});

export function SplitCompareCanvas({
  originalUrl,
  layers,
  traceWidth,
  traceHeight,
  viewMode,
  showWireframe,
  hiddenLayerIds,
  hoveredLayerId,
  selectedLayerId,
  onHoverLayer,
  onSelectLayer,
  zoom,
  reverseOrder,
  originalLabel,
  vectorLabel,
  backdrop = 'checker',
  isPlayingBuild = false,
  onStopBuild,
  onZoomChange,
  fitVersion = 0,
  matCaption,
}: SplitCompareCanvasProps) {
  const matRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const artboardRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<SVGGElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressTextRef = useRef<HTMLSpanElement>(null);

  const [wrapSize, setWrapSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [splitAria, setSplitAria] = useState(50);
  const [isPanning, setIsPanning] = useState(false);

  const splitPctRef = useRef(50);
  const splitDragRef = useRef(false);
  const panRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const panStartRef = useRef<{ ptrX: number; ptrY: number; origX: number; origY: number } | null>(
    null
  );
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;

  const orderedLayers = useMemo(
    () => (reverseOrder ? [...layers].reverse() : layers),
    [layers, reverseOrder]
  );

  const focusedId = hoveredLayerId ?? selectedLayerId;
  const focusedLayer = useMemo(
    () => (focusedId !== null ? orderedLayers.find((l) => l.id === focusedId) ?? null : null),
    [orderedLayers, focusedId]
  );

  // Measure the cutting-mat viewport so the artboard fills available space cleanly.
  useEffect(() => {
    const el = matRef.current;
    if (!el) return;
    const update = () => {
      setWrapSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Apply GPU transform for pan + zoom without re-rendering SVG children.
  const applyTransform = (x: number, y: number, z: number) => {
    if (!stageRef.current) return;
    stageRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${z})`;
  };

  useEffect(() => {
    applyTransform(panRef.current.x, panRef.current.y, zoom);
  }, [zoom]);

  useEffect(() => {
    panRef.current = { x: 0, y: 0 };
    applyTransform(0, 0, zoomRef.current);
  }, [fitVersion]);

  // Keep split CSS variable synced when switching modes.
  useEffect(() => {
    if (artboardRef.current) {
      artboardRef.current.style.setProperty('--split', `${splitPctRef.current}%`);
    }
  }, [viewMode]);

  // 60fps zero-rerender layer build playback via direct DOM visibility mutations.
  useEffect(() => {
    const group = groupRef.current;
    if (!isPlayingBuild || !group) return;

    const children = Array.from(group.children) as SVGElement[];
    const total = children.length;
    if (total === 0) {
      onStopBuild?.();
      return;
    }

    for (let i = 0; i < total; i++) {
      children[i].style.visibility = i === 0 ? 'visible' : 'hidden';
    }

    const duration = Math.min(4400, Math.max(1400, total * 9));
    const start = performance.now();
    let lastShown = 1;
    let rafId = 0;
    let doneTimer = 0;

    const updateHud = (count: number) => {
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${count / total})`;
      }
      if (progressTextRef.current) {
        const pct = Math.round((count / total) * 100);
        progressTextRef.current.textContent = `${count} / ${total} (${pct}%)`;
      }
    };

    updateHud(1);

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const count = Math.max(1, Math.min(total, Math.round(eased * total)));

      if (count > lastShown) {
        for (let i = lastShown; i < count; i++) {
          children[i].style.visibility = 'visible';
        }
        lastShown = count;
        updateHud(count);
      }

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        doneTimer = window.setTimeout(() => {
          onStopBuild?.();
        }, 380);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (doneTimer) window.clearTimeout(doneTimer);
      for (let i = 0; i < children.length; i++) {
        children[i].style.visibility = '';
      }
    };
  }, [isPlayingBuild, orderedLayers, onStopBuild]);

  const aspectRatio = traceWidth > 0 && traceHeight > 0 ? traceWidth / traceHeight : 1;

  const boardDimensions = useMemo(() => {
    if (wrapSize.w <= 0 || wrapSize.h <= 0) {
      return { width: 420, height: Math.round(420 / aspectRatio) };
    }
    // 24px is consumed by the top/left technical rulers (pl-6 pt-6), plus 64px margin around the artboard.
    const availW = Math.max(160, wrapSize.w - 88);
    const availH = Math.max(160, wrapSize.h - 92);
    if (availW / availH > aspectRatio) {
      const h = availH;
      return { width: Math.round(h * aspectRatio), height: Math.round(h) };
    }
    const w = availW;
    return { width: Math.round(w), height: Math.round(w / aspectRatio) };
  }, [wrapSize.w, wrapSize.h, aspectRatio]);

  // Split compare pointer handling (zero React re-renders during drag)
  const setSplitFromClientX = (clientX: number) => {
    const board = artboardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100));
    splitPctRef.current = pct;
    board.style.setProperty('--split', `${pct.toFixed(2)}%`);
  };

  const handleBoardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (viewMode !== 'split') return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    splitDragRef.current = true;
    setSplitFromClientX(e.clientX);
  };

  const handleBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!splitDragRef.current || viewMode !== 'split') return;
    setSplitFromClientX(e.clientX);
  };

  const handleBoardPointerUp = () => {
    if (!splitDragRef.current) return;
    splitDragRef.current = false;
    setSplitAria(Math.round(splitPctRef.current));
  };

  // Cutting-mat pan & Ctrl+Wheel zoom
  const handleMatPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (viewMode === 'split' && artboardRef.current?.contains(target)) return;
    // Allow panning from mat background, or from anywhere when zoomed in
    if (zoomRef.current <= 1 && artboardRef.current?.contains(target)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    panStartRef.current = {
      ptrX: e.clientX,
      ptrY: e.clientY,
      origX: panRef.current.x,
      origY: panRef.current.y,
    };
    setIsPanning(true);
  };

  const handleMatPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = panStartRef.current;
    if (!start) return;
    const nx = start.origX + (e.clientX - start.ptrX);
    const ny = start.origY + (e.clientY - start.ptrY);
    panRef.current = { x: nx, y: ny };
    applyTransform(nx, ny, zoomRef.current);
  };

  const handleMatPointerUp = () => {
    if (!panStartRef.current) return;
    panStartRef.current = null;
    setIsPanning(false);
  };

  const handleMatDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (artboardRef.current?.contains(e.target as Node)) return;
    panRef.current = { x: 0, y: 0 };
    applyTransform(0, 0, 1);
    onZoomChange?.(1);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!(e.ctrlKey || e.metaKey) || !onZoomChange) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.15 : 0.15;
    const next = Math.max(0.5, Math.min(3, +(zoomRef.current + delta).toFixed(2)));
    onZoomChange(next);
  };

  // Event-delegated SVG hover & click
  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (viewMode === 'split' || isPlayingBuild || isPanning) return;
    const target = e.target as Element | null;
    const rawId = target?.getAttribute?.('data-layer-id');
    const nextId = rawId ? Number(rawId) : null;
    if (nextId !== hoveredLayerId) {
      onHoverLayer(nextId);
    }
  };

  const handleSvgPointerLeave = () => {
    if (hoveredLayerId !== null) onHoverLayer(null);
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (viewMode === 'split' || isPlayingBuild) return;
    const target = e.target as Element | null;
    const rawId = target?.getAttribute?.('data-layer-id');
    if (rawId) {
      const id = Number(rawId);
      e.stopPropagation();
      onSelectLayer(selectedLayerId === id ? null : id);
    } else if (selectedLayerId !== null) {
      onSelectLayer(null);
    }
  };

  const backdropClass =
    backdrop === 'white'
      ? 'bg-white'
      : backdrop === 'dark'
        ? 'bg-[#111614]'
        : 'checker';

  const isFocusing = !isPlayingBuild && focusedLayer !== null;
  const focusStrokeWidth = Math.max(1.8, traceWidth / 220);

  return (
    <div
      ref={matRef}
      onPointerDown={handleMatPointerDown}
      onPointerMove={handleMatPointerMove}
      onPointerUp={handleMatPointerUp}
      onPointerCancel={handleMatPointerUp}
      onDoubleClick={handleMatDoubleClick}
      onWheel={handleWheel}
      className={`mat relative flex h-full w-full select-none items-center justify-center overflow-hidden pl-6 pt-6 ${
        isPanning ? 'cursor-grabbing' : zoom > 1 ? 'cursor-grab' : 'cursor-default'
      }`}
    >
      {/* Technical Rulers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-20 flex h-6 w-6 items-center justify-center border-r border-b border-mat-ink/20 bg-mat-deep font-mono text-[9px] font-medium text-mat-ink/80"
      >
        px
      </div>
      <div
        aria-hidden="true"
        className="ruler-x pointer-events-none absolute top-0 right-0 left-6 z-10 h-6 border-b border-mat-ink/20 bg-mat-deep/85"
      />
      <div
        aria-hidden="true"
        className="ruler-y pointer-events-none absolute top-6 bottom-0 left-0 z-10 w-6 border-r border-mat-ink/20 bg-mat-deep/85"
      />

      {/* Quiet Cutting-Mat Imprint */}
      {matCaption && (
        <div className="pointer-events-none absolute bottom-2.5 left-9 z-10 select-none text-[11px] font-medium tracking-wide text-mat-ink/55">
          {matCaption}
        </div>
      )}

      {/* Transformable Stage (GPU compositor pan + zoom) */}
      <div
        ref={stageRef}
        style={{ willChange: 'transform', transformOrigin: 'center center' }}
        className="relative flex items-center justify-center"
      >
        <div
          ref={artboardRef}
          onPointerDown={handleBoardPointerDown}
          onPointerMove={handleBoardPointerMove}
          onPointerUp={handleBoardPointerUp}
          onPointerCancel={handleBoardPointerUp}
          style={
            {
              width: `${boardDimensions.width}px`,
              height: `${boardDimensions.height}px`,
              '--split': `${splitPctRef.current}%`,
            } as React.CSSProperties
          }
          className={`relative shadow-[0_24px_60px_-20px_rgba(7,18,14,0.75)] ring-1 ring-white/12 ${backdropClass} ${
            viewMode === 'split' ? 'cursor-ew-resize' : ''
          }`}
        >
          {/* 4 Vector-Editor Corner Anchor Handles */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -left-1 z-30 h-2 w-2 rounded-[1px] border border-accent bg-raised"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 -right-1 z-30 h-2 w-2 rounded-[1px] border border-accent bg-raised"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 -left-1 z-30 h-2 w-2 rounded-[1px] border border-accent bg-raised"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1 -right-1 z-30 h-2 w-2 rounded-[1px] border border-accent bg-raised"
          />

          {/* Vector Layer Stack */}
          {viewMode !== 'original' && (
            <svg
              viewBox={`0 0 ${traceWidth} ${traceHeight}`}
              className="block h-full w-full"
              xmlns="http://www.w3.org/2000/svg"
              role="img"
              aria-label={vectorLabel}
              onPointerMove={handleSvgPointerMove}
              onPointerLeave={handleSvgPointerLeave}
              onClick={handleSvgClick}
            >
              <g ref={groupRef} className={isFocusing ? 'layers-focusing' : undefined}>
                <VectorPathsGroup
                  layers={orderedLayers}
                  hiddenLayerIds={hiddenLayerIds}
                  showWireframe={showWireframe}
                  traceWidth={traceWidth}
                />
              </g>
              {isFocusing && focusedLayer && !hiddenLayerIds.has(focusedLayer.id) && (
                <path
                  d={focusedLayer.svgPath}
                  fill={focusedLayer.hex}
                  fillRule="evenodd"
                  stroke="#00F5A0"
                  strokeWidth={focusStrokeWidth}
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
              )}
            </svg>
          )}

          {/* Original Raster Image */}
          {(viewMode === 'original' || viewMode === 'split') && originalUrl && (
            <div
              style={
                viewMode === 'split'
                  ? { clipPath: 'inset(0 calc(100% - var(--split, 50%)) 0 0)' }
                  : undefined
              }
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <img
                src={originalUrl}
                alt={originalLabel}
                draggable={false}
                referrerPolicy="no-referrer"
                className="block h-full w-full object-contain"
              />
            </div>
          )}

          {/* Split Divider Line & Accessible Handle */}
          {viewMode === 'split' && (
            <>
              <div
                style={{ left: 'var(--split, 50%)' }}
                className="pointer-events-none absolute top-0 bottom-0 z-20 w-[2px] -translate-x-1/2 bg-accent shadow-[0_0_0_1px_rgba(255,255,255,0.45)]"
              >
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Split compare slider"
                  aria-valuemin={4}
                  aria-valuemax={96}
                  aria-valuenow={splitAria}
                  onKeyDown={(e) => {
                    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                    e.preventDefault();
                    const step = e.shiftKey ? 10 : 3;
                    const next = Math.max(
                      4,
                      Math.min(96, splitPctRef.current + (e.key === 'ArrowRight' ? step : -step))
                    );
                    splitPctRef.current = next;
                    artboardRef.current?.style.setProperty('--split', `${next}%`);
                    setSplitAria(Math.round(next));
                  }}
                  className="pointer-events-auto absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border-2 border-accent bg-raised text-[12px] text-accent shadow-md"
                >
                  <FontAwesomeIcon icon={faArrowsLeftRight} aria-hidden="true" />
                </div>
              </div>

              <span className="pointer-events-none absolute bottom-2.5 left-2.5 z-20 rounded bg-code/85 px-2 py-0.5 text-[11px] font-medium text-code-ink backdrop-blur-xs">
                {originalLabel}
              </span>
              <span className="pointer-events-none absolute right-2.5 bottom-2.5 z-20 rounded bg-accent px-2 py-0.5 text-[11px] font-medium text-on-accent">
                {vectorLabel}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Zero-Rerender Build Playback Progress Overlay */}
      {isPlayingBuild && (
        <div className="pointer-events-none absolute right-4 bottom-3 z-30 w-60 rounded-lg border border-mat-ink/25 bg-mat-deep/92 px-3 py-2 text-[12px] text-code-ink shadow-lg backdrop-blur-sm">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="font-medium">Layer</span>
            <span ref={progressTextRef} className="tnum font-semibold text-signal">
              1 / {orderedLayers.length}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
            <div
              ref={progressBarRef}
              style={{ transform: 'scaleX(0.02)', transformOrigin: 'left' }}
              className="h-full w-full rounded-full bg-signal"
            />
          </div>
        </div>
      )}
    </div>
  );
}

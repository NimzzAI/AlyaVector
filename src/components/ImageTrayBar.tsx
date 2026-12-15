import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowsRotate,
  faClipboard,
  faPlus,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { COPY, type Lang } from '../lib/i18n';
import { Button, IconButton } from './ui';

export interface WorkspaceImageItem {
  id: string;
  name: string;
  dataUrl: string;
  width?: number;
  height?: number;
  isSample: boolean;
  samplePresetId?: string;
}

interface ImageTrayBarProps {
  lang: Lang;
  items: WorkspaceImageItem[];
  activeId: string;
  onSelectItem: (item: WorkspaceImageItem) => void;
  onAddImagesClick: () => void;
  onReplaceActiveClick: () => void;
  onPasteClipboardClick: () => void;
  onRemoveItem: (id: string) => void;
  onDropFiles: (files: FileList) => void;
  vertical?: boolean;
}

export function ImageTrayBar({
  lang,
  items,
  activeId,
  onSelectItem,
  onAddImagesClick,
  onReplaceActiveClick,
  onPasteClipboardClick,
  onRemoveItem,
  onDropFiles,
  vertical = false,
}: ImageTrayBarProps) {
  const t = COPY[lang].source;
  const [dragOver, setDragOver] = useState(false);

  return (
    <section
      aria-label={t.title}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
      className={`border-t border-line bg-surface transition-colors ${
        dragOver ? 'bg-accent-soft/50' : ''
      }`}
    >
      <div
        className={
          vertical
            ? 'flex flex-col gap-2.5 p-3'
            : 'flex items-center gap-2.5 px-3 py-2'
        }
      >
        {/* Compact action controls */}
        <div className="flex shrink-0 items-center gap-1">
          <Button variant="secondary" size="sm" icon={faPlus} onClick={onAddImagesClick}>
            {t.add}
          </Button>
          <IconButton
            icon={faArrowsRotate}
            label={t.replace}
            onClick={onReplaceActiveClick}
            className="border border-line bg-raised"
          />
          <IconButton
            icon={faClipboard}
            label={t.paste}
            onClick={onPasteClipboardClick}
            className="border border-line bg-raised"
          />
        </div>

        {!vertical && <div className="h-6 w-px shrink-0 bg-line" aria-hidden="true" />}

        {/* Filmstrip thumbnails */}
        <div
          className={
            vertical
              ? 'grid grid-cols-1 gap-1.5'
              : 'scroll-thin flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5'
          }
        >
          {items.map((item) => {
            const isActive = item.id === activeId;
            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectItem(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectItem(item);
                  }
                }}
                className={`group relative flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-md border px-1.5 pr-2 transition-colors duration-150 ${
                  vertical ? 'w-full' : 'max-w-[176px]'
                } ${
                  isActive
                    ? 'border-accent bg-accent-soft/65 ring-1 ring-accent'
                    : 'border-line bg-raised hover:border-ink-3'
                }`}
              >
                <div className="checker h-7 w-8 shrink-0 overflow-hidden rounded-[3px] border border-line-2">
                  <img
                    src={item.dataUrl}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-medium leading-tight text-ink">
                    {item.name}
                  </div>
                  <div className="tnum truncate text-[10.5px] leading-tight text-ink-3">
                    {item.isSample
                      ? t.sample
                      : item.width && item.height
                        ? `${item.width}×${item.height}`
                        : ''}
                  </div>
                </div>

                {!item.isSample && (
                  <button
                    type="button"
                    aria-label={`${t.remove}: ${item.name}`}
                    title={t.remove}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveItem(item.id);
                    }}
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] text-ink-3 opacity-80 transition-colors hover:bg-danger-soft hover:text-danger hover:opacity-100"
                  >
                    <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={onAddImagesClick}
            title={t.addTile}
            aria-label={t.addTile}
            className={`flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md border border-dashed border-line text-[12px] font-medium text-ink-3 transition-colors hover:border-accent hover:text-accent ${
              vertical ? 'w-full' : 'w-10'
            }`}
          >
            <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
            {vertical && <span>{t.addTile}</span>}
          </button>
        </div>
      </div>
    </section>
  );
}

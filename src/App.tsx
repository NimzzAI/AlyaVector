import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons';
import { ApiDocsSection } from './components/ApiDocsSection';
import { ConverterStudio } from './components/ConverterStudio';
import { GuideSection } from './components/GuideSection';
import { type WorkspaceImageItem } from './components/ImageTrayBar';
import { Navbar, type ActiveTab } from './components/Navbar';
import { OpenSourceSection } from './components/OpenSourceSection';
import { EASE } from './components/ui';
import { COPY, type Lang } from './lib/i18n';
import { SAMPLE_PRESETS, renderSampleToDataUrl } from './lib/samples';
import { useVectorizer } from './lib/useVectorizer';
import {
  DEFAULT_VECTORIZE_OPTIONS,
  type RawRGBAImage,
  type VectorizeOptions,
} from './lib/vectorizer';

const MAX_CLIENT_FILE_BYTES = 10 * 1024 * 1024;

function loadImageToRGBA(
  dataUrl: string,
  badFormatMsg: string
): Promise<RawRGBAImage & { naturalWidth: number; naturalHeight: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const naturalWidth = img.naturalWidth || img.width;
      const naturalHeight = img.naturalHeight || img.height;
      if (naturalWidth <= 0 || naturalHeight <= 0) {
        reject(new Error(badFormatMsg));
        return;
      }
      const maxDim = 1280;
      let w = naturalWidth;
      let h = naturalHeight;
      if (Math.max(w, h) > maxDim) {
        const s = maxDim / Math.max(w, h);
        w = Math.max(2, Math.round(w * s));
        h = Math.max(2, Math.round(h * s));
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        reject(new Error('Canvas 2D tidak tersedia.'));
        return;
      }
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      resolve({ width: w, height: h, data: imageData.data, naturalWidth, naturalHeight });
    };
    img.onerror = () => reject(new Error(badFormatMsg));
    img.src = dataUrl;
  });
}

function readFileAsDataUrl(file: File, unreadableMsg: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error(unreadableMsg));
    };
    reader.onerror = () => reject(new Error(unreadableMsg));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('converter');
  const [lang, setLang] = useState<Lang>(() => {
    if (typeof window === 'undefined') return 'id';
    const stored = window.localStorage.getItem('alyavector-lang');
    return stored === 'en' ? 'en' : 'id';
  });
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'light';
    const stored = window.localStorage.getItem('alyavector-theme-v2');
    return stored === 'dark' ? 'dark' : 'light';
  });

  const [imageItems, setImageItems] = useState<WorkspaceImageItem[]>([]);
  const [activeImageId, setActiveImageId] = useState<string>('');
  const [rgbaSource, setRgbaSource] = useState<(RawRGBAImage & { key: string }) | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [options, setOptions] = useState<VectorizeOptions>({
    ...DEFAULT_VECTORIZE_OPTIONS,
  });
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const addInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = COPY[lang];

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    window.localStorage.setItem('alyavector-theme-v2', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    window.localStorage.setItem('alyavector-lang', lang);
  }, [lang]);

  // Seed built-in procedural sample gallery on mount
  useEffect(() => {
    const initialSamples: WorkspaceImageItem[] = SAMPLE_PRESETS.map((preset) => ({
      id: `sample-${preset.id}`,
      name: lang === 'en' ? preset.nameEn : preset.nameId,
      dataUrl: renderSampleToDataUrl(preset, 512),
      width: 512,
      height: 512,
      isSample: true,
      samplePresetId: preset.id,
    }));
    setImageItems(initialSamples);
    setActiveImageId(initialSamples[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeItem = useMemo(
    () => imageItems.find((it) => it.id === activeImageId) ?? null,
    [imageItems, activeImageId]
  );

  // Decode active item to RGBA whenever activeImageId or dataUrl changes
  useEffect(() => {
    if (!activeItem) return;
    let cancelled = false;
    setDecodeError(null);
    const sourceKey = `${activeItem.id}:${activeItem.dataUrl.length}:${activeItem.name}`;

    loadImageToRGBA(activeItem.dataUrl, t.errors.unreadable(activeItem.name))
      .then((decoded) => {
        if (cancelled) return;
        setRgbaSource({
          key: sourceKey,
          width: decoded.width,
          height: decoded.height,
          data: decoded.data,
        });
        setOptions((prev) => ({
          ...prev,
          projectTitle: activeItem.name.slice(0, 36) || 'AlyaVector',
        }));
      })
      .catch((err) => {
        if (cancelled) return;
        setDecodeError(
          err instanceof Error ? err.message : t.errors.unreadable(activeItem.name)
        );
      });

    return () => {
      cancelled = true;
    };
  }, [activeItem?.id, activeItem?.dataUrl, activeItem?.name, t.errors]);

  const { result, isProcessing, error: workerError } = useVectorizer(rgbaSource, options);
  const error = decodeError ?? workerError;

  const addFilesToTray = useCallback(
    async (files: File[]) => {
      setDecodeError(null);
      const validFiles = files.filter((f) => f.type.startsWith('image/'));
      if (validFiles.length === 0) {
        setDecodeError(t.errors.notImage);
        return;
      }

      const addedItems: WorkspaceImageItem[] = [];
      for (const file of validFiles) {
        if (file.size > MAX_CLIENT_FILE_BYTES) {
          setDecodeError(t.errors.tooLarge(file.name));
          continue;
        }
        try {
          const dataUrl = await readFileAsDataUrl(file, t.errors.unreadable(file.name));
          const meta = await loadImageToRGBA(dataUrl, t.errors.unreadable(file.name));
          const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 36) || 'Gambar';
          addedItems.push({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: cleanName,
            dataUrl,
            width: meta.naturalWidth,
            height: meta.naturalHeight,
            isSample: false,
          });
        } catch {
          setDecodeError(t.errors.unreadable(file.name));
        }
      }

      if (addedItems.length > 0) {
        setImageItems((prev) => [...addedItems, ...prev]);
        setActiveImageId(addedItems[0].id);
        setActiveTab('converter');
        showToast(
          addedItems.length === 1
            ? t.toast.added1(addedItems[0].name)
            : t.toast.addedN(addedItems.length)
        );
      }
    },
    [t, showToast]
  );

  const replaceActiveFile = useCallback(
    async (file: File) => {
      setDecodeError(null);
      if (!file.type.startsWith('image/')) {
        setDecodeError(t.errors.notImage);
        return;
      }
      if (file.size > MAX_CLIENT_FILE_BYTES) {
        setDecodeError(t.errors.tooLarge(file.name));
        return;
      }

      try {
        const dataUrl = await readFileAsDataUrl(file, t.errors.unreadable(file.name));
        const meta = await loadImageToRGBA(dataUrl, t.errors.unreadable(file.name));
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 36) || 'Gambar';

        if (activeItem && !activeItem.isSample) {
          setImageItems((prev) =>
            prev.map((it) =>
              it.id === activeItem.id
                ? {
                    ...it,
                    name: cleanName,
                    dataUrl,
                    width: meta.naturalWidth,
                    height: meta.naturalHeight,
                  }
                : it
            )
          );
          showToast(t.toast.replaced(cleanName));
        } else {
          const newItem: WorkspaceImageItem = {
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: cleanName,
            dataUrl,
            width: meta.naturalWidth,
            height: meta.naturalHeight,
            isSample: false,
          };
          setImageItems((prev) => [newItem, ...prev]);
          setActiveImageId(newItem.id);
          showToast(t.toast.added1(cleanName));
        }
        setActiveTab('converter');
      } catch (err) {
        setDecodeError(err instanceof Error ? err.message : t.errors.unreadable(file.name));
      }
    },
    [activeItem, t, showToast]
  );

  // Global Ctrl+V / Cmd+V image paste listener
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const f = items[i].getAsFile();
          if (f) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        addFilesToTray(pastedFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFilesToTray]);

  const handlePasteClipboardClick = async () => {
    if (!navigator.clipboard?.read) {
      showToast(t.toast.pasteHint);
      return;
    }
    try {
      const clipItems = await navigator.clipboard.read();
      const files: File[] = [];
      for (const ci of clipItems) {
        const imgType = ci.types.find((type) => type.startsWith('image/'));
        if (imgType) {
          const blob = await ci.getType(imgType);
          files.push(new File([blob], `clipboard_${Date.now()}.png`, { type: imgType }));
        }
      }
      if (files.length > 0) {
        addFilesToTray(files);
      } else {
        showToast(t.toast.pasteEmpty);
      }
    } catch {
      showToast(t.toast.pasteHint);
    }
  };

  const handleRemoveImageItem = (id: string) => {
    setImageItems((prev) => {
      const next = prev.filter((it) => it.id !== id);
      if (id === activeImageId && next.length > 0) {
        setActiveImageId(next[0].id);
      } else if (next.length === 0) {
        setActiveImageId('');
        setRgbaSource(null);
      }
      return next;
    });
  };

  const handleAddInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFilesToTray(Array.from(e.target.files));
    }
    e.target.value = '';
  };

  const handleReplaceInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      replaceActiveFile(file);
    }
    e.target.value = '';
  };

  const handleChangeOptions = (patch: Partial<VectorizeOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
  };

  const handleResetOptions = () => {
    setOptions({
      ...DEFAULT_VECTORIZE_OPTIONS,
      projectTitle: activeItem?.name || 'AlyaVector',
    });
    showToast(t.controls.resetDone);
  };

  const handleApplyGuidePreset = (patch: Partial<VectorizeOptions>) => {
    setOptions((prev) => ({ ...prev, ...patch }));
    setActiveTab('converter');
    showToast(lang === 'id' ? 'Setelan diterapkan di Konverter' : 'Preset applied in Converter');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col bg-paper text-ink">
        <input
          ref={addInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleAddInputChange}
          className="hidden"
          aria-hidden="true"
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleReplaceInputChange}
          className="hidden"
          aria-hidden="true"
        />

        <Navbar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onTriggerUpload={() => {
            setActiveTab('converter');
            addInputRef.current?.click();
          }}
          lang={lang}
          onSetLang={setLang}
          theme={theme}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
          githubUrl="https://github.com/NimzzAI"
        />

        <main className="flex-1">
          {activeTab === 'converter' && (
            <motion.div
              key="converter"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.14, ease: EASE }}
            >
              <ConverterStudio
                lang={lang}
                imageItems={imageItems}
                activeImageId={activeImageId}
                onSelectImageItem={(item) => setActiveImageId(item.id)}
                onAddImagesClick={() => addInputRef.current?.click()}
                onReplaceActiveClick={() => replaceInputRef.current?.click()}
                onPasteClipboardClick={handlePasteClipboardClick}
                onRemoveImageItem={handleRemoveImageItem}
                onDropFiles={(fl) => addFilesToTray(Array.from(fl))}
                sourceUrl={activeItem?.dataUrl ?? ''}
                sourceName={activeItem?.name ?? 'AlyaVector'}
                options={options}
                onChangeOptions={handleChangeOptions}
                onResetOptions={handleResetOptions}
                result={result}
                isProcessing={isProcessing}
                error={error}
                onNotify={showToast}
              />
            </motion.div>
          )}

          {activeTab === 'guide' && (
            <motion.div
              key="guide"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: EASE }}
            >
              <GuideSection
                lang={lang}
                onGoToConverter={() => setActiveTab('converter')}
                onTriggerUpload={() => {
                  setActiveTab('converter');
                  addInputRef.current?.click();
                }}
                onApplyPresetOptions={handleApplyGuidePreset}
              />
            </motion.div>
          )}

          {activeTab === 'api' && (
            <motion.div
              key="api"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: EASE }}
            >
              <ApiDocsSection
                lang={lang}
                imageItems={imageItems}
                activeImageId={activeImageId}
                currentOptions={options}
              />
            </motion.div>
          )}

          {activeTab === 'opensource' && (
            <motion.div
              key="opensource"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: EASE }}
            >
              <OpenSourceSection lang={lang} />
            </motion.div>
          )}
        </main>

        {/* Status Toast */}
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 520, damping: 32 }}
              className="fixed right-4 bottom-4 z-50 inline-flex items-center gap-2 rounded-lg bg-ink px-3.5 py-2 text-[12.5px] font-medium text-surface shadow-[var(--shadow-pop)]"
            >
              <FontAwesomeIcon icon={faCircleCheck} className="text-signal" aria-hidden="true" />
              <span>{toastMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Footer (hidden on desktop workbench so the 3-pane studio occupies 100dvh cleanly) */}
        <footer
          className={`border-t border-line bg-surface ${
            activeTab === 'converter' ? 'lg:hidden' : ''
          }`}
        >
          <div className="mx-auto flex max-w-[1040px] flex-col items-start justify-between gap-4 px-4 py-6 text-[12.5px] text-ink-3 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-wide font-bold text-ink">AlyaVector</span>
              <span>{t.footer.tagline}</span>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              {(
                [
                  ['converter', t.nav.converter],
                  ['guide', t.nav.guide],
                  ['api', t.nav.api],
                  ['opensource', t.nav.opensource],
                ] as Array<[ActiveTab, string]>
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className="font-medium text-ink-2 transition-colors hover:text-ink"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}

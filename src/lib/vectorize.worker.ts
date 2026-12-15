/**
 * Off-main-thread vectorization. The tracer is pure TypeScript, so it runs
 * unchanged here and keeps the UI at 60 fps while sliders are being dragged.
 */
import { vectorizeRGBA, type RawRGBAImage, type VectorizeOptions } from './vectorizer';

type InMessage =
  | { type: 'source'; key: string; width: number; height: number; data: Uint8Array | Uint8ClampedArray }
  | { type: 'run'; id: number; key: string; options: VectorizeOptions };

interface WorkerGlobal {
  onmessage: ((event: MessageEvent<InMessage>) => void) | null;
  postMessage: (message: unknown) => void;
}

const workerScope = globalThis as unknown as WorkerGlobal;

let current: (RawRGBAImage & { key: string }) | null = null;

workerScope.onmessage = (event: MessageEvent<InMessage>) => {
  const msg = event.data;
  if (msg.type === 'source') {
    current = { key: msg.key, width: msg.width, height: msg.height, data: msg.data };
    return;
  }
  if (msg.type === 'run') {
    if (!current || current.key !== msg.key) {
      workerScope.postMessage({ id: msg.id, key: msg.key, error: 'stale-source' });
      return;
    }
    try {
      const result = vectorizeRGBA(current, msg.options);
      workerScope.postMessage({ id: msg.id, key: msg.key, result });
    } catch (err) {
      workerScope.postMessage({
        id: msg.id,
        key: msg.key,
        error: err instanceof Error ? err.message : 'Gagal melacak vektor gambar.',
      });
    }
  }
};

import { useEffect, useRef, useState } from 'react';
import {
  vectorizeRGBA,
  type RawRGBAImage,
  type VectorizeOptions,
  type VectorizeResult,
} from './vectorizer';

interface WorkerReply {
  id: number;
  key: string;
  result?: VectorizeResult;
  error?: string;
}

/**
 * Runs the vectorizer in a Web Worker with "latest request wins" scheduling:
 * while one trace is running, only the most recent pending options are kept,
 * so rapid slider changes never pile up a queue.
 */
export function useVectorizer(
  source: (RawRGBAImage & { key: string }) | null,
  options: VectorizeOptions
) {
  const [result, setResult] = useState<VectorizeResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const busyRef = useRef(false);
  const pendingRef = useRef<{ key: string; options: VectorizeOptions } | null>(null);
  const seqRef = useRef(0);
  const sentKeyRef = useRef<string | null>(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;

  const dispatch = (key: string, opts: VectorizeOptions) => {
    const worker = workerRef.current;
    const src = sourceRef.current;
    if (!src || src.key !== key) return;

    if (!worker) {
      // Fallback: main thread (very old browsers / worker blocked)
      setIsProcessing(true);
      requestAnimationFrame(() => {
        try {
          setResult(vectorizeRGBA(src, opts));
          setError(null);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Gagal melacak vektor gambar.');
        } finally {
          setIsProcessing(false);
        }
      });
      return;
    }

    if (busyRef.current) {
      pendingRef.current = { key, options: opts };
      return;
    }

    if (sentKeyRef.current !== key) {
      worker.postMessage({
        type: 'source',
        key,
        width: src.width,
        height: src.height,
        data: src.data,
      });
      sentKeyRef.current = key;
    }
    busyRef.current = true;
    setIsProcessing(true);
    worker.postMessage({ type: 'run', id: ++seqRef.current, key, options: opts });
  };

  useEffect(() => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('./vectorize.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      worker = null;
    }
    workerRef.current = worker;
    if (!worker) return;

    worker.onmessage = (event: MessageEvent<WorkerReply>) => {
      busyRef.current = false;
      const { result: res, error: err, key } = event.data;
      const pending = pendingRef.current;
      pendingRef.current = null;

      const stillCurrent = sourceRef.current?.key === key;
      if (stillCurrent && res) {
        setResult(res);
        setError(null);
      } else if (stillCurrent && err && err !== 'stale-source' && !pending) {
        setError(err);
      }

      if (pending) {
        dispatch(pending.key, pending.options);
      } else {
        setIsProcessing(false);
      }
    };
    worker.onerror = () => {
      busyRef.current = false;
      workerRef.current = null;
      worker?.terminate();
    };

    return () => {
      worker?.terminate();
      workerRef.current = null;
      sentKeyRef.current = null;
      busyRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!source) return;
    const timer = window.setTimeout(() => dispatch(source.key, options), 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, options]);

  return { result, isProcessing, error };
}

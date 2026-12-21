import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveResourcesSnapshot,
  RenderCountEntry,
  getActiveResourcesSnapshot,
  getRenderCounts,
  getTotalRenderCount,
  releaseResource,
  resetRenderCounts,
  trackResource,
} from '../utils/perfRegistry';

export const PERF_SNAPSHOT_STORAGE_KEY = 'ht_perf_snapshots_v1';

export interface PerformanceSnapshot {
  capturedAt: string;
  fps: number;
  avgFrameMs: number;
  estimatedCpuPercent: number;
  memoryMb: number;
  memorySource: 'hermes' | 'browser' | 'estimated';
  totalRenders: number;
  activeResources: ActiveResourcesSnapshot;
}

export interface StoredPerfSnapshots {
  baseline: PerformanceSnapshot | null;
  after: PerformanceSnapshot | null;
}

export interface UsePerformanceMonitorOptions {
  /** Jumlah item domain di memori untuk fallback estimasi memori ketika heap API tidak tersedia */
  cachedItemCount?: number;
  /** Aktifkan sampling live FPS/CPU/RAM (matikan otomatis saat tidak terlihat) */
  enabled?: boolean;
}

export interface UsePerformanceMonitorResult {
  fps: number;
  avgFrameMs: number;
  estimatedCpuPercent: number;
  memoryMb: number;
  memorySource: 'hermes' | 'browser' | 'estimated';
  activeResources: ActiveResourcesSnapshot;
  renderCounts: RenderCountEntry[];
  totalRenders: number;
  baseline: PerformanceSnapshot | null;
  after: PerformanceSnapshot | null;
  captureBaseline: () => Promise<void>;
  captureAfter: () => Promise<void>;
  resetSnapshots: () => Promise<void>;
  resetCounters: () => void;
}

interface PerformanceMemoryLike {
  usedJSHeapSize?: number;
}

interface HermesInternalLike {
  getRuntimeProperties?: () => Record<string, unknown>;
}

function readMemoryUsage(cachedItemCount: number): {
  memoryMb: number;
  source: 'hermes' | 'browser' | 'estimated';
} {
  try {
    // 1. Cek Browser / DevTools performance.memory (Web / V8)
    const perfObj = (globalThis as { performance?: { memory?: PerformanceMemoryLike } })
      .performance;
    const usedHeap = perfObj?.memory?.usedJSHeapSize;
    if (typeof usedHeap === 'number' && usedHeap > 0) {
      return {
        memoryMb: Math.round((usedHeap / (1024 * 1024)) * 10) / 10,
        source: 'browser',
      };
    }

    // 2. Cek Hermes Runtime (Android / iOS Expo)
    const hermes = (globalThis as { HermesInternal?: HermesInternalLike })
      .HermesInternal;
    if (hermes && typeof hermes.getRuntimeProperties === 'function') {
      const props = hermes.getRuntimeProperties();
      const rawBytes =
        Number(props?.['Heap Size'] ?? props?.['Allocated Bytes'] ?? 0);
      if (Number.isFinite(rawBytes) && rawBytes > 0) {
        return {
          memoryMb: Math.round((rawBytes / (1024 * 1024)) * 10) / 10,
          source: 'hermes',
        };
      }
    }
  } catch {
    // Fallback ke estimasi footprint state JS
  }

  // 3. Fallback estimasi ringan berbasis baseline runtime RN + jumlah entri di memori
  const baseMb = 42.5;
  const itemFootprintMb = cachedItemCount * 0.08;
  return {
    memoryMb: Math.round((baseMb + itemFootprintMb) * 10) / 10,
    source: 'estimated',
  };
}

function formatShortTimestamp(): string {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Hook monitoring performa aplikasi real-time (Week 13 - Task 01):
 * - Mengukur FPS aktual dan durasi frame via requestAnimationFrame (dengan cancelAnimationFrame cleanup).
 * - Menghitung estimasi beban JS CPU dari jeda frame terhadap target 16.67ms (60 FPS).
 * - Memantau estimasi RAM / JS Heap, jumlah render komponen, dan active resources.
 * - Menyimpan snapshot Baseline (Sebelum) & After (Sesudah) di AsyncStorage untuk demo perbandingan.
 */
export function usePerformanceMonitor(
  options?: UsePerformanceMonitorOptions
): UsePerformanceMonitorResult {
  const enabled = options?.enabled ?? true;
  const cachedItemCount = options?.cachedItemCount ?? 0;
  const cachedItemCountRef = useRef<number>(cachedItemCount);

  useEffect(() => {
    cachedItemCountRef.current = cachedItemCount;
  }, [cachedItemCount]);

  const [fps, setFps] = useState<number>(60);
  const [avgFrameMs, setAvgFrameMs] = useState<number>(16.7);
  const [estimatedCpuPercent, setEstimatedCpuPercent] = useState<number>(14);
  const [memoryMb, setMemoryMb] = useState<number>(
    () => readMemoryUsage(cachedItemCount).memoryMb
  );
  const [memorySource, setMemorySource] = useState<
    'hermes' | 'browser' | 'estimated'
  >(() => readMemoryUsage(cachedItemCount).source);
  const [activeResources, setActiveResources] =
    useState<ActiveResourcesSnapshot>(() => getActiveResourcesSnapshot());
  const [renderCounts, setRenderCounts] = useState<RenderCountEntry[]>(() =>
    getRenderCounts()
  );
  const [totalRenders, setTotalRenders] = useState<number>(() =>
    getTotalRenderCount()
  );
  const [snapshots, setSnapshots] = useState<StoredPerfSnapshots>({
    baseline: null,
    after: null,
  });

  // Muat snapshot tersimpan dari AsyncStorage saat mount
  useEffect(() => {
    let isMounted = true;
    AsyncStorage.getItem(PERF_SNAPSHOT_STORAGE_KEY)
      .then((raw) => {
        if (!isMounted || !raw) return;
        const parsed = JSON.parse(raw) as StoredPerfSnapshots;
        if (parsed && typeof parsed === 'object') {
          setSnapshots({
            baseline: parsed.baseline ?? null,
            after: parsed.after ?? null,
          });
        }
      })
      .catch(() => {
        // silent
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Sampling real-time FPS, frame time, CPU, memory & active resources setiap 1 detik
  useEffect(() => {
    if (!enabled) return;

    let rafId: number | null = null;
    let isCancelled = false;
    let frameCount = 0;
    let maxFrameDelta = 16.7;
    let lastTick = performance.now();
    let windowStart = lastTick;

    const resourceId = trackResource('timer', 'perf-monitor-raf');

    const loop = (now: number) => {
      if (isCancelled) return;

      frameCount += 1;
      const delta = now - lastTick;
      lastTick = now;
      if (delta > maxFrameDelta) {
        maxFrameDelta = delta;
      }

      const elapsed = now - windowStart;
      if (elapsed >= 1000) {
        const computedFps = Math.min(60, Math.max(1, Math.round((frameCount * 1000) / elapsed)));
        const computedAvgFrameMs =
          Math.round((elapsed / Math.max(1, frameCount)) * 10) / 10;
        // Estimasi beban JS thread berdasarkan jank / kelebihan dari 16.67ms frame budget
        const budgetRatio = Math.max(0, (computedAvgFrameMs - 14) / 33.3);
        const spikePenalty = Math.max(0, (maxFrameDelta - 24) / 120);
        const computedCpu = Math.min(
          98,
          Math.max(8, Math.round(12 + budgetRatio * 55 + spikePenalty * 30))
        );

        const mem = readMemoryUsage(cachedItemCountRef.current);

        setFps(computedFps);
        setAvgFrameMs(computedAvgFrameMs);
        setEstimatedCpuPercent(computedCpu);
        setMemoryMb(mem.memoryMb);
        setMemorySource(mem.source);
        setActiveResources(getActiveResourcesSnapshot());
        setRenderCounts(getRenderCounts());
        setTotalRenders(getTotalRenderCount());

        frameCount = 0;
        maxFrameDelta = 16.7;
        windowStart = now;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      isCancelled = true;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      releaseResource('timer', resourceId);
    };
  }, [enabled]);

  const buildCurrentSnapshot = useCallback((): PerformanceSnapshot => {
    const mem = readMemoryUsage(cachedItemCountRef.current);
    return {
      capturedAt: formatShortTimestamp(),
      fps,
      avgFrameMs,
      estimatedCpuPercent,
      memoryMb: mem.memoryMb,
      memorySource: mem.source,
      totalRenders: getTotalRenderCount(),
      activeResources: getActiveResourcesSnapshot(),
    };
  }, [fps, avgFrameMs, estimatedCpuPercent]);

  const persistSnapshots = useCallback(async (next: StoredPerfSnapshots) => {
    setSnapshots(next);
    try {
      await AsyncStorage.setItem(PERF_SNAPSHOT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // silent
    }
  }, []);

  const captureBaseline = useCallback(async () => {
    const next: StoredPerfSnapshots = {
      baseline: buildCurrentSnapshot(),
      after: snapshots.after,
    };
    await persistSnapshots(next);
  }, [buildCurrentSnapshot, persistSnapshots, snapshots.after]);

  const captureAfter = useCallback(async () => {
    const next: StoredPerfSnapshots = {
      baseline: snapshots.baseline,
      after: buildCurrentSnapshot(),
    };
    await persistSnapshots(next);
  }, [buildCurrentSnapshot, persistSnapshots, snapshots.baseline]);

  const resetSnapshots = useCallback(async () => {
    setSnapshots({ baseline: null, after: null });
    try {
      await AsyncStorage.removeItem(PERF_SNAPSHOT_STORAGE_KEY);
    } catch {
      // silent
    }
  }, []);

  const resetCounters = useCallback(() => {
    resetRenderCounts();
    setRenderCounts([]);
    setTotalRenders(0);
  }, []);

  return {
    fps,
    avgFrameMs,
    estimatedCpuPercent,
    memoryMb,
    memorySource,
    activeResources,
    renderCounts,
    totalRenders,
    baseline: snapshots.baseline,
    after: snapshots.after,
    captureBaseline,
    captureAfter,
    resetSnapshots,
    resetCounters,
  };
}

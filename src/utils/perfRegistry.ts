/**
 * Telemetry & Resource Registry ringan untuk Week 13 (Performance Optimization & Memory Management).
 * Menyimpan render count dan daftar active resource di luar React state agar pencatatan
 * tidak pernah memicu re-render tambahan (zero overhead pada render tree).
 */

export type ResourceKind = 'listener' | 'sensor' | 'timer' | 'request';

export interface ActiveResourcesSnapshot {
  listener: number;
  sensor: number;
  timer: number;
  request: number;
  total: number;
}

export interface RenderCountEntry {
  name: string;
  count: number;
}

const renderCounts = new Map<string, number>();

const activeResources: Record<ResourceKind, Set<string>> = {
  listener: new Set<string>(),
  sensor: new Set<string>(),
  timer: new Set<string>(),
  request: new Set<string>(),
};

let resourceSequence = 0;

/**
 * Mencatat satu siklus render untuk layar atau komponen tertentu.
 */
export function recordRender(componentName: string): number {
  const next = (renderCounts.get(componentName) ?? 0) + 1;
  renderCounts.set(componentName, next);
  return next;
}

/**
 * Mengambil seluruh hitungan render komponen yang tercatat (diurutkan berdasarkan nama).
 */
export function getRenderCounts(): RenderCountEntry[] {
  return Array.from(renderCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * Mengambil total render gabungan seluruh komponen yang dilacak.
 */
export function getTotalRenderCount(): number {
  let total = 0;
  for (const count of renderCounts.values()) {
    total += count;
  }
  return total;
}

/**
 * Mereset seluruh penghitung render (misalnya sebelum memulai sesi pengujian baru).
 */
export function resetRenderCounts(): void {
  renderCounts.clear();
}

/**
 * Mendaftarkan resource aktif (event listener, sensor subscription, timer, atau network request).
 * Mengembalikan ID unik yang harus diteruskan ke `releaseResource` saat cleanup.
 */
export function trackResource(kind: ResourceKind, label?: string): string {
  resourceSequence += 1;
  const id = `${kind}:${label ?? 'res'}:${resourceSequence}`;
  activeResources[kind].add(id);
  return id;
}

/**
 * Melepaskan resource aktif pada saat cleanup / unmount / finally.
 */
export function releaseResource(kind: ResourceKind, id: string | null | undefined): void {
  if (!id) return;
  activeResources[kind].delete(id);
}

/**
 * Mengambil ringkasan jumlah resource yang masih aktif di memori saat ini.
 */
export function getActiveResourcesSnapshot(): ActiveResourcesSnapshot {
  const listener = activeResources.listener.size;
  const sensor = activeResources.sensor.size;
  const timer = activeResources.timer.size;
  const request = activeResources.request.size;
  return {
    listener,
    sensor,
    timer,
    request,
    total: listener + sensor + timer + request,
  };
}

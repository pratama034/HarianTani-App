/**
 * Utilitas Formatter Singleton & Perhitungan Agronomi (Week 13 - Rendering Optimization).
 * Menginstansiasi Intl.NumberFormat & DateTimeFormat sekali di level modul untuk menghindari
 * alokasi objek berulang di setiap siklus render atau di dalam FlatList renderItem.
 */

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const longDateFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function formatRupiah(angka: number): string {
  return rupiahFormatter.format(Number.isFinite(angka) ? angka : 0);
}

export function formatCompactRupiah(angka: number): string {
  const safeVal = Number.isFinite(angka) ? angka : 0;
  const abs = Math.abs(safeVal);
  if (abs >= 1_000_000) {
    return `Rp ${(safeVal / 1_000_000).toFixed(1)}M`;
  }
  if (abs >= 1_000) {
    return `Rp ${Math.round(safeVal / 1_000)}rb`;
  }
  return formatRupiah(safeVal);
}

export function formatTodayLong(date: Date = new Date()): string {
  try {
    return longDateFormatter.format(date);
  } catch {
    return date.toDateString();
  }
}

export function formatTanggalIndo(tglStr: string): string {
  try {
    const date = new Date(tglStr);
    if (isNaN(date.getTime())) return tglStr;
    return shortDateFormatter.format(date);
  } catch {
    return tglStr;
  }
}

export function getTodayLocalIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calculateHstDays(tanggalTanam?: string, fallbackDays: number = 0): number {
  if (!tanggalTanam) return fallbackDays;
  try {
    let startMidnight: Date;
    const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(tanggalTanam.trim());
    if (isoDateMatch) {
      const year = parseInt(isoDateMatch[1], 10);
      const month = parseInt(isoDateMatch[2], 10) - 1;
      const day = parseInt(isoDateMatch[3], 10);
      startMidnight = new Date(year, month, day);
    } else {
      const parsed = new Date(tanggalTanam);
      if (isNaN(parsed.getTime())) return fallbackDays;
      startMidnight = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    }

    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.floor(
      (todayMidnight.getTime() - startMidnight.getTime()) / (1000 * 60 * 60 * 24)
    );
    return isNaN(diffDays) || diffDays < 0 ? 0 : diffDays;
  } catch {
    return fallbackDays;
  }
}

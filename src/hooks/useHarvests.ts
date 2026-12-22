import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import {
  apiPatch,
  apiPost,
  getLaporanPanen,
  isSupabaseConfigured,
} from '../services/api';
import { enqueueMutation } from '../services/syncQueue';
import { HarvestItem, Lahan, Panen, PanenDTO } from '../types/api';
import { devWarn } from '../utils/logger';
import {
  mapHarvestItemToPanen,
  mapPanenDTOtoModel,
  mapPanenToHarvestItem,
} from '../utils/mapper';

export { HarvestItem };

/**
 * URL Referensi Endpoint sesuai dokumen Spesifikasi Teknis Panen Harian
 */
export const API_BASE_URL = 'https://api.hariantani.id/v1/harvests';

/**
 * Data awal kosong untuk panen harian
 */
export const INITIAL_HARVESTS: HarvestItem[] = [];

const PANEN_META_STORAGE_KEY = '@hariantani_panen_meta_v1';

interface LocalPanenMeta {
  commodity?: string;
  isCompleted?: boolean;
}

type LocalPanenMetaMap = Record<string, LocalPanenMeta>;

async function loadPanenMetaMap(): Promise<LocalPanenMetaMap> {
  try {
    const raw = await AsyncStorage.getItem(PANEN_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as LocalPanenMetaMap) : {};
  } catch {
    return {};
  }
}

async function savePanenMeta(id: string, patch: LocalPanenMeta): Promise<void> {
  try {
    const current = await loadPanenMetaMap();
    current[id] = { ...(current[id] || {}), ...patch };
    await AsyncStorage.setItem(PANEN_META_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Abaikan jika AsyncStorage tidak tersedia
  }
}

function isSchemaColumnError(err: any): boolean {
  const errMsg = String(err?.message || err?.data?.message || '').toLowerCase();
  const errCode = String(err?.data?.code || '').toLowerCase();
  return (
    errCode === 'pgrst204' ||
    errCode === '42703' ||
    errMsg.includes('pgrst204') ||
    errMsg.includes('42703') ||
    errMsg.includes('schema cache') ||
    errMsg.includes('does not exist') ||
    errMsg.includes('could not find the')
  );
}

function isNetworkOrOfflineError(err: any): boolean {
  return (
    err?.errorType === 'OFFLINE' ||
    err?.errorType === 'TIMEOUT' ||
    err?.status === 0
  );
}

// ============================================================================
// TASK 01 - Tri-State & Fetch Data (GET) dengan AbortController Cleanup
// ============================================================================

export interface UseFetchHarvestsOptions {
  lahanList?: Lahan[];
  onDataLoaded?: (panenList: Panen[]) => void;
}

export interface UseFetchHarvestsReturn {
  harvests: HarvestItem[];
  setHarvests: React.Dispatch<React.SetStateAction<HarvestItem[]>>;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  fetchHarvests: (signal?: AbortSignal) => Promise<void>;
  handleRefresh: () => void;
  loadMore: () => Promise<void>;
  hasMore: boolean;
  loadingMore: boolean;
}

export const useFetchHarvests = (
  initialData: HarvestItem[] = [],
  options?: UseFetchHarvestsOptions
): UseFetchHarvestsReturn => {
  // Tri-State: harvests (data), loading, error, plus refreshing & pagination
  const [harvests, setHarvests] = useState<HarvestItem[]>(initialData);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);

  const isMountedRef = useRef<boolean>(true);
  const refreshAbortRef = useRef<AbortController | null>(null);
  const loadMoreAbortRef = useRef<AbortController | null>(null);
  const lahanListRef = useRef<Lahan[]>(options?.lahanList ?? []);
  const onDataLoadedRef = useRef<UseFetchHarvestsOptions['onDataLoaded']>(
    options?.onDataLoaded
  );

  useEffect(() => {
    lahanListRef.current = options?.lahanList ?? [];
  }, [options?.lahanList]);

  useEffect(() => {
    onDataLoadedRef.current = options?.onDataLoaded;
  }, [options?.onDataLoaded]);

  const mapDtoToHarvestWithMeta = useCallback(
    (dto: PanenDTO, metaMap: LocalPanenMetaMap): HarvestItem => {
      const panen = mapPanenDTOtoModel(dto);
      const localMeta = panen.id ? metaMap[panen.id] : undefined;
      const matchedLahan = lahanListRef.current.find(
        (l) => l.id === panen.idLahan
      );
      const resolvedCommodity =
        dto.commodity ||
        localMeta?.commodity ||
        matchedLahan?.tanaman ||
        'Hasil Panen';
      const hasServerStatus =
        dto.selesai !== undefined || dto.is_completed !== undefined;
      const resolvedCompleted = hasServerStatus
        ? Boolean(dto.selesai ?? dto.is_completed)
        : Boolean(localMeta?.isCompleted ?? false);

      return {
        ...mapPanenToHarvestItem(panen, resolvedCommodity),
        commodity: resolvedCommodity,
        isCompleted: resolvedCompleted,
      };
    },
    []
  );

  const fetchHarvests = useCallback(
    async (signal?: AbortSignal) => {
      try {
        if (isSupabaseConfigured()) {
          const [res, metaMap] = await Promise.all([
            getLaporanPanen<PanenDTO>({ page: 1, limit: 20 }, { signal }),
            loadPanenMetaMap(),
          ]);

          if (!isMountedRef.current || signal?.aborted) return;

          if (Array.isArray(res)) {
            setHasMore(res.length >= 20);
            const mapped = res.map((dto) =>
              mapDtoToHarvestWithMeta(dto, metaMap)
            );
            setHarvests(mapped);
            setPage(1);
            setError(null);
            onDataLoadedRef.current?.(mapped.map(mapHarvestItemToPanen));
            return;
          }
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || signal?.aborted) {
          return;
        }
        if (isMountedRef.current) {
          const errorMessage = err?.message || 'Terjadi kesalahan jaringan';
          setError(errorMessage);
        }
      } finally {
        if (isMountedRef.current && !signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [mapDtoToHarvestWithMeta]
  );

  /**
   * Logika pagination untuk onEndReached FlatList dengan AbortController cleanup (Week 13)
   */
  const loadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore || refreshing) return;
    if (!isSupabaseConfigured()) return;

    loadMoreAbortRef.current?.abort();
    const controller = new AbortController();
    loadMoreAbortRef.current = controller;

    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const [res, metaMap] = await Promise.all([
        getLaporanPanen<PanenDTO>(
          { page: nextPage, limit: 20 },
          { signal: controller.signal }
        ),
        loadPanenMetaMap(),
      ]);
      if (!isMountedRef.current || controller.signal.aborted) return;

      if (Array.isArray(res)) {
        if (res.length < 20) {
          setHasMore(false);
        }
        if (res.length > 0) {
          const mapped = res.map((dto) =>
            mapDtoToHarvestWithMeta(dto, metaMap)
          );
          setHarvests((prev) => {
            const existingIds = new Set(prev.map((item) => item.id));
            const uniqueNext = mapped.filter((item) => !existingIds.has(item.id));
            return [...prev, ...uniqueNext];
          });
          setPage(nextPage);
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      // Abaikan kegagalan background pagination agar UI tidak terganggu
    } finally {
      if (isMountedRef.current && !controller.signal.aborted) {
        setLoadingMore(false);
      }
    }
  }, [loading, loadingMore, hasMore, refreshing, page, mapDtoToHarvestWithMeta]);

  useEffect(() => {
    isMountedRef.current = true;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchHarvests(controller.signal);

    return () => {
      isMountedRef.current = false;
      controller.abort();
      refreshAbortRef.current?.abort();
      loadMoreAbortRef.current?.abort();
    };
  }, [fetchHarvests]);

  const handleRefresh = useCallback(() => {
    refreshAbortRef.current?.abort();
    const controller = new AbortController();
    refreshAbortRef.current = controller;

    setError(null);
    setRefreshing(true);
    void fetchHarvests(controller.signal);
  }, [fetchHarvests]);

  return {
    harvests,
    setHarvests,
    loading,
    refreshing,
    error,
    fetchHarvests,
    handleRefresh,
    loadMore,
    hasMore,
    loadingMore,
  };
};

// ============================================================================
// TASK 02 - Menambahkan Data Baru (POST) & State Optimistic/Direct Update
// ============================================================================

export interface UseAddHarvestOptions {
  onSuccessSync?: (item: HarvestItem) => void;
}

export const useAddHarvest = (
  setHarvests: React.Dispatch<React.SetStateAction<HarvestItem[]>>,
  options?: UseAddHarvestOptions
) => {
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const onSuccessSyncRef = useRef(options?.onSuccessSync);

  useEffect(() => {
    onSuccessSyncRef.current = options?.onSuccessSync;
  }, [options?.onSuccessSync]);

  const addHarvestRecord = useCallback(
    async (
      commodity: string,
      weightKg: number,
      extraMeta?: {
        idLahan?: string;
        satuan?: string;
        hargaJual?: number;
      }
    ) => {
      if (!commodity || weightKg <= 0) {
        Alert.alert(
          'Validasi Gagal',
          'Mohon isi nama komoditas dan berat panen dengan benar.'
        );
        return false;
      }

      const resolvedLahanId = extraMeta?.idLahan?.trim() || '';
      if (!resolvedLahanId) {
        Alert.alert(
          'Lahan Belum Dipilih',
          'Pilih petak lahan terlebih dahulu agar catatan panen dapat tersimpan permanen di database.'
        );
        return false;
      }

      setIsSubmitting(true);
      try {
        const todayDate = new Date().toISOString().split('T')[0];
        const resolvedSatuan = extraMeta?.satuan?.trim() || 'Kg';
        const resolvedHarga = extraMeta?.hargaJual || 12000;

        const coreDto: PanenDTO = {
          id_lahan: resolvedLahanId,
          tanggal: todayDate,
          jumlah: weightKg,
          satuan: resolvedSatuan,
          harga_jual: resolvedHarga,
        };

        const fullDto: PanenDTO = {
          ...coreDto,
          selesai: false,
          commodity: commodity.trim(),
        };

        let createdRecord: HarvestItem | null = null;
        let savedOffline = false;

        if (isSupabaseConfigured()) {
          try {
            let insertedDto: PanenDTO | null = null;
            try {
              const res = await apiPost<PanenDTO[] | PanenDTO>(
                '/rest/v1/laporan_panen',
                fullDto
              );
              insertedDto = Array.isArray(res) ? res[0] : res;
            } catch (postErr: any) {
              // Jika tabel laporan_panen di Supabase belum memiliki kolom opsional (selesai/commodity),
              // otomatis retry dengan kolom inti agar tetap tersimpan permanen di database cloud.
              if (isSchemaColumnError(postErr) || postErr?.status === 400) {
                devWarn(
                  '[useAddHarvest] Skema kolom opsional belum tersedia di Supabase, retry dengan payload inti:',
                  postErr?.message
                );
                const retryRes = await apiPost<PanenDTO[] | PanenDTO>(
                  '/rest/v1/laporan_panen',
                  coreDto
                );
                insertedDto = Array.isArray(retryRes) ? retryRes[0] : retryRes;
              } else {
                throw postErr;
              }
            }

            if (insertedDto) {
              const insertedModel = mapPanenDTOtoModel(insertedDto);
              createdRecord = {
                ...mapPanenToHarvestItem(insertedModel, commodity.trim()),
                commodity: insertedDto.commodity || commodity.trim(),
                isCompleted: Boolean(insertedDto.selesai ?? false),
              };
              await savePanenMeta(createdRecord.id, {
                commodity: createdRecord.commodity,
                isCompleted: createdRecord.isCompleted,
              });
            }
          } catch (apiErr: any) {
            if (isNetworkOrOfflineError(apiErr)) {
              devWarn(
                '[useAddHarvest] Offline saat kirim panen, masukkan ke antrean sinkronisasi:',
                apiErr?.message
              );
              await enqueueMutation({
                endpoint: '/rest/v1/laporan_panen',
                method: 'POST',
                payload: coreDto,
              });
              savedOffline = true;
              createdRecord = {
                id: `offline_${Date.now()}`,
                commodity: commodity.trim(),
                weightKg,
                isCompleted: false,
                date: todayDate,
                idLahan: resolvedLahanId,
                satuan: resolvedSatuan,
                hargaJual: resolvedHarga,
              };
            } else {
              // Error non-jaringan (4xx/5xx/RLS/UUID): JANGAN berpura-pura sukses!
              throw apiErr;
            }
          }
        } else {
          throw new Error(
            'Konfigurasi Supabase belum disetel di .env sehingga data tidak dapat disimpan ke server.'
          );
        }

        if (!createdRecord) {
          throw new Error(
            'Server tidak mengembalikan data panen yang baru disimpan. Silakan coba lagi.'
          );
        }

        setHarvests((prevData) => [createdRecord!, ...prevData]);
        onSuccessSyncRef.current?.(createdRecord);

        if (savedOffline) {
          Alert.alert(
            'Tersimpan di Antrean Offline',
            'Koneksi terputus. Catatan panen disimpan sementara di antrean offline dan akan otomatis disinkronkan saat internet kembali aktif.'
          );
        } else {
          Alert.alert('Sukses', 'Catatan panen berhasil disimpan ke database.');
        }
        return true;
      } catch (error: any) {
        Alert.alert(
          'Gagal Menyimpan Panen',
          error?.message || 'Gagal menyimpan catatan panen ke server.'
        );
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [setHarvests]
  );

  return { addHarvestRecord, isSubmitting };
};

// ============================================================================
// TASK 03 - Ubah Status (PATCH) & Penanganan Error Jaringan
// ============================================================================

export interface UseUpdateHarvestOptions {
  onStatusUpdated?: (id: string, nextStatus: boolean) => void;
}

export const useUpdateHarvest = (
  _harvests: HarvestItem[],
  setHarvests: React.Dispatch<React.SetStateAction<HarvestItem[]>>,
  options?: UseUpdateHarvestOptions
) => {
  const onStatusUpdatedRef = useRef(options?.onStatusUpdated);

  useEffect(() => {
    onStatusUpdatedRef.current = options?.onStatusUpdated;
  }, [options?.onStatusUpdated]);

  const toggleHarvestStatus = useCallback(
    async (id: string, currentStatus: boolean) => {
      const nextStatus = !currentStatus;

      try {
        // Simpan status ke metadata lokal agar tetap persisten meski kolom `selesai` belum ada di Supabase
        await savePanenMeta(id, { isCompleted: nextStatus });

        // Jika terhubung ke Supabase, kirim request PATCH parsial (berlaku untuk semua ID non-offline)
        if (isSupabaseConfigured() && !id.startsWith('offline_')) {
          try {
            await apiPatch<PanenDTO[]>(
              `/rest/v1/laporan_panen?id=eq.${id}`,
              {
                selesai: nextStatus,
              }
            );
          } catch (patchErr: any) {
            if (isSchemaColumnError(patchErr)) {
              devWarn(
                '[useUpdateHarvest] Kolom selesai belum ada di tabel Supabase; status disimpan di cache perangkat.'
              );
            } else if (isNetworkOrOfflineError(patchErr)) {
              await enqueueMutation({
                endpoint: `/rest/v1/laporan_panen?id=eq.${id}`,
                method: 'PATCH',
                payload: { selesai: nextStatus },
              });
            } else {
              throw patchErr;
            }
          }
        }

        // Mutation Immutable State: Update item secara presisi
        setHarvests((prevList) =>
          prevList.map((item) =>
            item.id === id ? { ...item, isCompleted: nextStatus } : item
          )
        );

        onStatusUpdatedRef.current?.(id, nextStatus);
      } catch (error: any) {
        // Rollback cache jika benar-benar gagal
        await savePanenMeta(id, { isCompleted: currentStatus });
        const message =
          error?.message || 'Koneksi bermasalah. Gagal mengubah status panen.';
        Alert.alert('Kesalahan Pengoperasian', message, [{ text: 'Mengerti' }]);
      }
    },
    [setHarvests]
  );

  return { toggleHarvestStatus };
};

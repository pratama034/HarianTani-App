import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLifecycleActions } from './LifecycleContext';
import {
  apiGet,
  apiPost,
  apiPatch,
  getJurnalLapangan,
  getLaporanPanen,
  isSupabaseConfigured,
  ApiError,
  ApiErrorType,
} from '../services/api';
import {
  enqueueMutation,
  processMutationQueue,
  getPendingMutationCount,
  clearMutationQueue,
} from '../services/syncQueue';
import {
  Lahan,
  Jadwal,
  Jurnal,
  Panen,
  LahanDTO,
  JadwalDTO,
  JurnalDTO,
  PanenDTO,
} from '../types/api';
import {
  mapLahanDTOtoModel,
  mapModelToLahanDTO,
  mapJadwalDTOtoModel,
  mapModelToJadwalDTO,
  mapJurnalDTOtoModel,
  mapModelToJurnalDTO,
  mapPanenDTOtoModel,
  mapModelToPanenDTO,
} from '../utils/mapper';
import { releaseResource, trackResource } from '../utils/perfRegistry';

// Re-export type model domain untuk kompatibilitas impor di seluruh komponen
export type { Lahan, Jadwal, Jurnal, Panen } from '../types/api';
export type { LifecycleLogEntry } from './LifecycleContext';

/**
 * Kondisi Antarmuka API UI States (Slide 3 & 5 Pekan 6)
 */
export type ApiStatus = 'idle' | 'loading' | 'success' | 'error' | 'offline' | 'timeout';

/**
 * Skenario pengujian & demonstrasi Sprint 05 (Slide 12 & 14 Pekan 6)
 */
export type SimulationScenario = 'normal' | 'offline' | 'timeout' | 'http_404' | 'http_500';

export type AppContextType = {
  lahanList: Lahan[];
  addLahan: (lahan: Omit<Lahan, 'id'>) => Promise<void>;
  jadwalList: Jadwal[];
  addJadwal: (jadwal: Omit<Jadwal, 'id' | 'selesai'>) => Promise<void>;
  toggleJadwalSelesai: (id: string) => Promise<void>;
  jurnalList: Jurnal[];
  addJurnal: (jurnal: Omit<Jurnal, 'id'>) => Promise<void>;
  panenList: Panen[];
  setPanenList: React.Dispatch<React.SetStateAction<Panen[]>>;
  addPanen: (panen: Omit<Panen, 'id'>) => Promise<void>;
  togglePanenStatus: (id: string) => Promise<void>;
  isLoading: boolean;
  apiStatus: ApiStatus;
  error: string | null;
  errorType: ApiErrorType | null;
  statusCode: number | null;
  isCloudConnected: boolean;
  isSimulationActive: boolean;
  pendingMutationCount: number;
  syncOfflineMutations: () => Promise<{ successCount: number; failCount: number; remainingCount: number }>;
  refetchAll: () => Promise<void>;
  loadMoreJurnal: () => Promise<void>;
  hasMoreJurnal: boolean;
  isLoadingMoreJurnal: boolean;
  simulateApiCondition: (scenario: SimulationScenario) => Promise<void>;
  clearError: () => void;
  clearCache: () => Promise<void>;
};

const AppContext = createContext<AppContextType | undefined>(undefined);

const LAHAN_LBS_META_STORAGE_KEY = '@hariantani_lahan_lbs_meta_v1';

interface LocalLahanLbsMeta {
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
}

type LocalLahanLbsMetaMap = Record<string, LocalLahanLbsMeta>;

async function loadLahanLbsMetaMap(): Promise<LocalLahanLbsMetaMap> {
  try {
    const raw = await AsyncStorage.getItem(LAHAN_LBS_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as LocalLahanLbsMetaMap)
      : {};
  } catch {
    return {};
  }
}

async function saveLahanLbsMeta(
  id: string,
  meta: LocalLahanLbsMeta
): Promise<void> {
  if (!id) return;
  const hasAny =
    typeof meta.latitude === 'number' ||
    typeof meta.longitude === 'number' ||
    (typeof meta.address === 'string' && meta.address.trim().length > 0);
  if (!hasAny) return;
  try {
    const current = await loadLahanLbsMetaMap();
    current[id] = { ...(current[id] || {}), ...meta };
    await AsyncStorage.setItem(
      LAHAN_LBS_META_STORAGE_KEY,
      JSON.stringify(current)
    );
  } catch {
    // Abaikan jika AsyncStorage tidak tersedia
  }
}

function mapLahanListWithLbsMeta(
  dtoList: unknown,
  metaMap: LocalLahanLbsMetaMap
): Lahan[] {
  if (!Array.isArray(dtoList)) return [];
  return (dtoList as LahanDTO[]).map((dto) => {
    const model = mapLahanDTOtoModel(dto);
    const cached = model.id ? metaMap[model.id] : undefined;
    return {
      ...model,
      latitude: model.latitude ?? cached?.latitude ?? null,
      longitude: model.longitude ?? cached?.longitude ?? null,
      address: model.address || cached?.address || null,
    };
  });
}

function isNetworkOrOfflineError(err: any): boolean {
  if (
    err?.errorType === 'OFFLINE' ||
    err?.errorType === 'TIMEOUT' ||
    err?.status === 0
  ) {
    return true;
  }
  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('internet') ||
    msg.includes('offline') ||
    msg.includes('timeout') ||
    msg.includes('enotfound')
  );
}

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const { registerForegroundListener } = useLifecycleActions();

  const [lahanList, setLahanList] = useState<Lahan[]>([]);
  const [jadwalList, setJadwalList] = useState<Jadwal[]>([]);
  const [jurnalList, setJurnalList] = useState<Jurnal[]>([]);
  const [panenList, setPanenList] = useState<Panen[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [apiStatus, setApiStatus] = useState<ApiStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<ApiErrorType | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [isCloudConnected, setIsCloudConnected] = useState<boolean>(false);
  const [isSimulationActive, setIsSimulationActive] = useState<boolean>(false);
  const [jurnalPage, setJurnalPage] = useState<number>(1);
  const [hasMoreJurnal, setHasMoreJurnal] = useState<boolean>(true);
  const [isLoadingMoreJurnal, setIsLoadingMoreJurnal] = useState<boolean>(false);
  const [pendingMutationCount, setPendingMutationCount] = useState<number>(0);

  // Refs untuk menjaga stabilitas referensi callback & cleanup resource (Week 13)
  const isMountedRef = useRef<boolean>(true);
  const isCloudConnectedRef = useRef<boolean>(isCloudConnected);
  const jadwalListRef = useRef<Jadwal[]>(jadwalList);
  const panenListRef = useRef<Panen[]>(panenList);
  const refetchAbortRef = useRef<AbortController | null>(null);
  const loadMoreJurnalAbortRef = useRef<AbortController | null>(null);
  const simTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const simTimerResourceRef = useRef<string | null>(null);

  useEffect(() => {
    isCloudConnectedRef.current = isCloudConnected;
  }, [isCloudConnected]);

  useEffect(() => {
    jadwalListRef.current = jadwalList;
  }, [jadwalList]);

  useEffect(() => {
    panenListRef.current = panenList;
  }, [panenList]);

  const clearSimTimer = useCallback(() => {
    if (simTimerRef.current) {
      clearTimeout(simTimerRef.current);
      simTimerRef.current = null;
    }
    if (simTimerResourceRef.current) {
      releaseResource('timer', simTimerResourceRef.current);
      simTimerResourceRef.current = null;
    }
  }, []);

  /**
   * Helper pemetaan error terpusat sesuai Slide 2, 4, 6, 7, 8, & 9 Pekan 6
   */
  const applyErrorState = useCallback((err: any) => {
    let detectedType: ApiErrorType = 'UNKNOWN';
    let detectedStatus: number | null = null;
    let friendlyMessage = 'Gagal mengambil data. Terjadi kesalahan pada server. Silakan coba lagi.';

    if (err instanceof ApiError) {
      detectedType = err.errorType;
      detectedStatus = err.status || null;
      friendlyMessage = err.message;
    } else if (err?.name === 'AbortError') {
      detectedType = 'TIMEOUT';
      detectedStatus = 408;
      friendlyMessage =
        'Waktu permintaan habis (Request Timeout). Server membutuhkan waktu terlalu lama untuk merespons.';
    } else {
      const lowerMsg = (err?.message || '').toLowerCase();
      if (
        lowerMsg.includes('network') ||
        lowerMsg.includes('failed to fetch') ||
        lowerMsg.includes('internet') ||
        lowerMsg.includes('offline') ||
        lowerMsg.includes('enotfound') ||
        lowerMsg.includes('dns')
      ) {
        detectedType = 'OFFLINE';
        detectedStatus = 0;
        friendlyMessage = 'Tidak ada koneksi internet. Periksa koneksi Anda dan coba lagi.';
      } else if (err?.message) {
        friendlyMessage = err.message;
      }
    }

    setErrorType(detectedType);
    setStatusCode(detectedStatus);

    if (detectedType === 'OFFLINE') {
      setApiStatus('offline');
    } else if (detectedType === 'TIMEOUT') {
      setApiStatus('timeout');
    } else {
      setApiStatus('error');
    }

    setError(friendlyMessage);
    setIsCloudConnected(false);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    setErrorType(null);
    setStatusCode(null);
    setIsSimulationActive(false);
    setApiStatus('idle');
  }, []);

  const syncOfflineMutations = useCallback(async () => {
    try {
      const res = await processMutationQueue();
      const remaining = await getPendingMutationCount();
      if (isMountedRef.current) {
        setPendingMutationCount(remaining);
      }
      if (res.successCount > 0 && isMountedRef.current) {
        const [lahanRes, jadwalRes, jurnalRes, panenRes, lbsMetaMap] = await Promise.all([
          apiGet<LahanDTO[]>('/rest/v1/lahan?select=*'),
          apiGet<JadwalDTO[]>('/rest/v1/jadwal_perawatan?select=*'),
          getJurnalLapangan<JurnalDTO>({ limit: 20 }),
          getLaporanPanen<PanenDTO>({ limit: 20 }),
          loadLahanLbsMetaMap(),
        ]);
        if (isMountedRef.current) {
          setLahanList(mapLahanListWithLbsMeta(lahanRes, lbsMetaMap));
          setJadwalList(Array.isArray(jadwalRes) ? jadwalRes.map(mapJadwalDTOtoModel) : []);
          setJurnalList(Array.isArray(jurnalRes) ? jurnalRes.map(mapJurnalDTOtoModel) : []);
          setPanenList(Array.isArray(panenRes) ? panenRes.map(mapPanenDTOtoModel) : []);
          setIsCloudConnected(true);
        }
      }
      return res;
    } catch {
      const remaining = await getPendingMutationCount();
      if (isMountedRef.current) {
        setPendingMutationCount(remaining);
      }
      return { successCount: 0, failCount: 0, remainingCount: remaining };
    }
  }, []);

  /**
   * Sinkronisasi ringan saat aplikasi kembali aktif ke Foreground (Week 12 - Task 03)
   * Terdaftar via LifecycleActionsContext agar AppContext tidak ikut re-render saat AppState berubah.
   */
  useEffect(() => {
    const unregister = registerForegroundListener(() => {
      void (async () => {
        try {
          const pendingCount = await getPendingMutationCount();
          if (isMountedRef.current) {
            setPendingMutationCount(pendingCount);
          }
          if (pendingCount > 0 && isSupabaseConfigured()) {
            await syncOfflineMutations();
          }
        } catch {
          // Abaikan error latar belakang agar tidak mengganggu UI pengguna
        }
      })();
    });

    return unregister;
  }, [registerForegroundListener, syncOfflineMutations]);

  /**
   * Mengambil seluruh data (lahan, jadwal, jurnal, panen) secara paralel dari Supabase PostgREST API
   * dengan pembatalan AbortController (Week 13 - Task 03 Resource Cleanup).
   */
  const refetchAll = useCallback(async () => {
    refetchAbortRef.current?.abort();
    const controller = new AbortController();
    refetchAbortRef.current = controller;

    setIsLoading(true);
    setApiStatus('loading');
    setError(null);
    setErrorType(null);
    setStatusCode(null);
    setIsSimulationActive(false);

    // Jika konfigurasi Supabase belum disetel di .env
    if (!isSupabaseConfigured()) {
      setLahanList([]);
      setJadwalList([]);
      setJurnalList([]);
      setPanenList([]);
      setIsCloudConnected(false);
      setApiStatus('error');
      setError('Konfigurasi kredensial Supabase belum disetel di file .env.');
      setStatusCode(null);
      setIsLoading(false);
      return;
    }

    try {
      // Sinkronkan antrean mutasi offline TERLEBIH DAHULU sebelum GET agar data baru tidak hilang saat refresh
      try {
        const pendingBeforeFetch = await getPendingMutationCount();
        if (pendingBeforeFetch > 0) {
          await processMutationQueue();
          const remainingAfterSync = await getPendingMutationCount();
          if (isMountedRef.current) {
            setPendingMutationCount(remainingAfterSync);
          }
        }
      } catch {
        // Lanjut mengambil data server terbaru
      }

      if (!isMountedRef.current || controller.signal.aborted) return;

      const requestOpts: RequestInit = { signal: controller.signal };
      const [lahanRes, jadwalRes, jurnalRes, panenRes, lbsMetaMap] = await Promise.all([
        apiGet<LahanDTO[]>('/rest/v1/lahan?select=*', requestOpts),
        apiGet<JadwalDTO[]>('/rest/v1/jadwal_perawatan?select=*', requestOpts),
        getJurnalLapangan<JurnalDTO>({ limit: 20 }, requestOpts),
        getLaporanPanen<PanenDTO>({ limit: 20 }, requestOpts),
        loadLahanLbsMetaMap(),
      ]);

      if (!isMountedRef.current || controller.signal.aborted) return;

      setLahanList(mapLahanListWithLbsMeta(lahanRes, lbsMetaMap));
      setJadwalList(Array.isArray(jadwalRes) ? jadwalRes.map(mapJadwalDTOtoModel) : []);
      setJurnalList(Array.isArray(jurnalRes) ? jurnalRes.map(mapJurnalDTOtoModel) : []);
      setPanenList(Array.isArray(panenRes) ? panenRes.map(mapPanenDTOtoModel) : []);

      setIsCloudConnected(true);
      setApiStatus('success');
      setStatusCode(200);
      setError(null);
      setErrorType(null);
      setHasMoreJurnal(Array.isArray(jurnalRes) ? jurnalRes.length >= 20 : false);
      setJurnalPage(1);
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return;
      if (isMountedRef.current) {
        console.warn('[AppContext] API error saat refetchAll:', err?.message, err?.data ?? '');
        applyErrorState(err);
      }
    } finally {
      if (isMountedRef.current && refetchAbortRef.current === controller) {
        setIsLoading(false);
      }
    }
  }, [applyErrorState]);

  /**
   * Logika paginasi Supabase untuk memuat data jurnal berikutnya (onEndReached)
   * dengan pembatalan AbortController saat unmount / pemanggilan berulang.
   */
  const loadMoreJurnal = useCallback(async () => {
    if (isLoadingMoreJurnal || !hasMoreJurnal || !isSupabaseConfigured()) return;

    loadMoreJurnalAbortRef.current?.abort();
    const controller = new AbortController();
    loadMoreJurnalAbortRef.current = controller;

    setIsLoadingMoreJurnal(true);
    try {
      const nextPage = jurnalPage + 1;
      const res = await getJurnalLapangan<JurnalDTO>(
        { page: nextPage, limit: 20 },
        { signal: controller.signal }
      );
      if (!isMountedRef.current || controller.signal.aborted) return;

      if (Array.isArray(res)) {
        if (res.length < 20) {
          setHasMoreJurnal(false);
        }
        if (res.length > 0) {
          setJurnalList((prev) => [...prev, ...res.map(mapJurnalDTOtoModel)]);
          setJurnalPage(nextPage);
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      // Pertahankan data yang ada jika terjadi gangguan jaringan pada pagination
    } finally {
      if (isMountedRef.current && !controller.signal.aborted) {
        setIsLoadingMoreJurnal(false);
      }
    }
  }, [isLoadingMoreJurnal, hasMoreJurnal, jurnalPage]);

  /**
   * Simulator Kondisi API untuk mempermudah pengujian & demo Sprint 05 (Slide 12 & 14 Pekan 6)
   * Timer simulasi dibersihkan secara aman pada cleanup/pemanggilan ulang (Week 13).
   */
  const simulateApiCondition = useCallback(
    async (scenario: SimulationScenario) => {
      clearSimTimer();

      if (scenario === 'normal') {
        setIsSimulationActive(false);
        await refetchAll();
        return;
      }

      setIsLoading(true);
      setApiStatus('loading');
      setError(null);
      setErrorType(null);
      setStatusCode(null);
      setIsSimulationActive(true);

      await new Promise<void>((resolve) => {
        simTimerResourceRef.current = trackResource('timer', 'api-sim-delay');
        simTimerRef.current = setTimeout(() => {
          simTimerRef.current = null;
          releaseResource('timer', simTimerResourceRef.current);
          simTimerResourceRef.current = null;
          resolve();
        }, 600);
      });

      if (!isMountedRef.current) return;

      try {
        if (scenario === 'offline') {
          throw new ApiError(
            'Tidak ada koneksi internet. Periksa koneksi Anda dan coba lagi.',
            0,
            null,
            'OFFLINE'
          );
        } else if (scenario === 'timeout') {
          throw new ApiError(
            'Waktu permintaan habis (Request Timeout). Server terlalu lama merespons, silakan coba lagi.',
            408,
            null,
            'TIMEOUT'
          );
        } else if (scenario === 'http_404') {
          throw new ApiError(
            'Data atau resource yang Anda cari tidak tersedia di server. (404 Not Found)',
            404,
            null,
            'HTTP_ERROR'
          );
        } else if (scenario === 'http_500') {
          throw new ApiError(
            'Server sedang mengalami gangguan internal. Silakan coba lagi nanti. (500 Internal Server Error)',
            500,
            null,
            'HTTP_ERROR'
          );
        }
      } catch (err: any) {
        applyErrorState(err);
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    },
    [refetchAll, applyErrorState, clearSimTimer]
  );

  // Hook useEffect untuk initial data fetch saat aplikasi dimuat + cleanup penuh saat unmount
  useEffect(() => {
    isMountedRef.current = true;
    const controller = new AbortController();
    refetchAbortRef.current = controller;

    const loadInitialData = async () => {
      try {
        const pendingCount = await getPendingMutationCount();
        if (isMountedRef.current) {
          setPendingMutationCount(pendingCount);
        }
      } catch {
        // silent
      }

      if (!isSupabaseConfigured()) {
        if (isMountedRef.current) {
          setLahanList([]);
          setJadwalList([]);
          setJurnalList([]);
          setPanenList([]);
          setIsCloudConnected(false);
          setApiStatus('error');
          setError('Konfigurasi kredensial Supabase belum disetel di file .env.');
          setStatusCode(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        setApiStatus('loading');

        try {
          const pendingBeforeFetch = await getPendingMutationCount();
          if (pendingBeforeFetch > 0) {
            await processMutationQueue();
            const remainingAfterSync = await getPendingMutationCount();
            if (isMountedRef.current) {
              setPendingMutationCount(remainingAfterSync);
            }
          }
        } catch {
          // Lanjut mengambil data awal dari cloud
        }

        if (!isMountedRef.current || controller.signal.aborted) return;

        const requestOpts: RequestInit = { signal: controller.signal };
        const [lahanRes, jadwalRes, jurnalRes, panenRes, lbsMetaMap] = await Promise.all([
          apiGet<LahanDTO[]>('/rest/v1/lahan?select=*', requestOpts),
          apiGet<JadwalDTO[]>('/rest/v1/jadwal_perawatan?select=*', requestOpts),
          getJurnalLapangan<JurnalDTO>({ limit: 20 }, requestOpts),
          getLaporanPanen<PanenDTO>({ limit: 20 }, requestOpts),
          loadLahanLbsMetaMap(),
        ]);

        if (isMountedRef.current && !controller.signal.aborted) {
          setLahanList(mapLahanListWithLbsMeta(lahanRes, lbsMetaMap));
          setJadwalList(Array.isArray(jadwalRes) ? jadwalRes.map(mapJadwalDTOtoModel) : []);
          setJurnalList(Array.isArray(jurnalRes) ? jurnalRes.map(mapJurnalDTOtoModel) : []);
          setPanenList(Array.isArray(panenRes) ? panenRes.map(mapPanenDTOtoModel) : []);
          setHasMoreJurnal(Array.isArray(jurnalRes) ? jurnalRes.length >= 20 : false);

          setIsCloudConnected(true);
          setApiStatus('success');
          setStatusCode(200);
          setError(null);
          setErrorType(null);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || controller.signal.aborted) return;
        if (isMountedRef.current) {
          console.warn('[AppContext] Gagal memuat data awal dari cloud:', err?.message, err?.data ?? '');
          applyErrorState(err);
        }
      } finally {
        if (isMountedRef.current && refetchAbortRef.current === controller) {
          setIsLoading(false);
        }
      }
    };

    void loadInitialData();

    return () => {
      isMountedRef.current = false;
      controller.abort();
      refetchAbortRef.current?.abort();
      loadMoreJurnalAbortRef.current?.abort();
      clearSimTimer();
    };
  }, [applyErrorState, clearSimTimer]);

  /**
   * Membersihkan seluruh data cache lokal AsyncStorage dan mereset memori state AppContext
   */
  const clearCache = useCallback(async () => {
    try {
      await AsyncStorage.clear();
      await clearMutationQueue();
      setPendingMutationCount(0);
    } catch (err) {
      console.warn('[AppContext] Gagal membersihkan AsyncStorage:', err);
    }
    setLahanList([]);
    setJadwalList([]);
    setJurnalList([]);
    setPanenList([]);
    setError(null);
    setErrorType(null);
    setStatusCode(null);
    setApiStatus('idle');
  }, []);

  /**
   * Menambahkan Lahan Baru (POST /rest/v1/lahan) dengan Penanganan Error,
   * fallback kolom inti (jika tabel Supabase belum punya kolom LBS), cache metadata LBS lokal,
   * dan Offline Mutation Queue khusus untuk kegagalan jaringan/offline.
   */
  const addLahan = useCallback(async (lahanData: Omit<Lahan, 'id'>) => {
    const dto = mapModelToLahanDTO(lahanData);
    const coreDto: LahanDTO = {
      nama: dto.nama,
      luas: dto.luas,
      tanaman: dto.tanaman,
      tanggal_tanam: dto.tanggal_tanam,
    };

    if (!isSupabaseConfigured()) {
      throw new Error(
        'Konfigurasi kredensial Supabase belum disetel di .env sehingga lahan tidak dapat disimpan.'
      );
    }

    try {
      let insertedDto: LahanDTO | null = null;
      try {
        const res = await apiPost<LahanDTO[] | LahanDTO>('/rest/v1/lahan', dto);
        insertedDto = Array.isArray(res) ? res[0] : res;
      } catch (postErr: any) {
        const errMsg = String(
          postErr?.message || postErr?.data?.message || ''
        ).toLowerCase();
        const errCode = String(postErr?.data?.code || '').toLowerCase();
        const isSchemaError =
          errCode === 'pgrst204' ||
          errCode === '42703' ||
          errMsg.includes('pgrst204') ||
          errMsg.includes('42703') ||
          errMsg.includes('schema cache') ||
          errMsg.includes('column') ||
          postErr?.status === 400;

        if (
          isSchemaError &&
          (dto.latitude !== undefined ||
            dto.longitude !== undefined ||
            dto.address !== undefined)
        ) {
          const retryRes = await apiPost<LahanDTO[] | LahanDTO>(
            '/rest/v1/lahan',
            coreDto
          );
          insertedDto = Array.isArray(retryRes) ? retryRes[0] : retryRes;
        } else {
          throw postErr;
        }
      }

      if (insertedDto) {
        const mapped = mapLahanDTOtoModel(insertedDto);
        const newLahan: Lahan = {
          ...mapped,
          latitude: mapped.latitude ?? lahanData.latitude ?? null,
          longitude: mapped.longitude ?? lahanData.longitude ?? null,
          address: mapped.address || lahanData.address || null,
        };
        await saveLahanLbsMeta(newLahan.id, {
          latitude: newLahan.latitude,
          longitude: newLahan.longitude,
          address: newLahan.address,
        });
        setIsCloudConnected(true);
        setLahanList((prev) => [...prev, newLahan]);
        return;
      }

      throw new Error(
        'Server tidak mengembalikan data lahan yang baru disimpan. Silakan coba lagi.'
      );
    } catch (err: any) {
      if (isNetworkOrOfflineError(err)) {
        console.warn(
          '[AppContext] Offline saat simpan lahan, enqueue ke antrean mutasi offline:',
          err?.message
        );
        await enqueueMutation({
          endpoint: '/rest/v1/lahan',
          method: 'POST',
          payload: coreDto,
        });
        const count = await getPendingMutationCount();
        setPendingMutationCount(count);

        const offlineLahan: Lahan = {
          ...lahanData,
          id: `offline_${Date.now()}`,
        };
        setLahanList((prev) => [...prev, offlineLahan]);
        return;
      }

      // Error non-jaringan (mis. 401/403 RLS/500): lempar ke UI agar user tahu dan tidak kehilangan data diam-diam
      throw err;
    }
  }, []);

  /**
   * Menambahkan Jadwal Perawatan Baru (POST /rest/v1/jadwal_perawatan) dengan Offline Queue
   */
  const addJadwal = useCallback(async (jadwalData: Omit<Jadwal, 'id' | 'selesai'>) => {
    const dto = mapModelToJadwalDTO(jadwalData);

    if (isSupabaseConfigured() && isCloudConnectedRef.current) {
      try {
        const res = await apiPost<JadwalDTO[] | JadwalDTO>('/rest/v1/jadwal_perawatan', dto);
        const insertedDto = Array.isArray(res) ? res[0] : res;
        if (insertedDto) {
          const newJadwal = mapJadwalDTOtoModel(insertedDto);
          setJadwalList((prev) => [...prev, newJadwal]);
          return;
        }
      } catch (err: any) {
        console.warn('[AppContext] Gagal simpan jadwal ke cloud, enqueue ke antrean mutasi offline:', err.message);
        await enqueueMutation({
          endpoint: '/rest/v1/jadwal_perawatan',
          method: 'POST',
          payload: dto,
        });
        const count = await getPendingMutationCount();
        setPendingMutationCount(count);
      }
    } else {
      await enqueueMutation({
        endpoint: '/rest/v1/jadwal_perawatan',
        method: 'POST',
        payload: dto,
      });
      const count = await getPendingMutationCount();
      setPendingMutationCount(count);
    }

    const newJadwal: Jadwal = {
      ...jadwalData,
      id: `offline_${Date.now()}`,
      selesai: false,
    };
    setJadwalList((prev) => [...prev, newJadwal]);
  }, []);

  /**
   * Memperbarui Status Penyelesaian Jadwal (PATCH /rest/v1/jadwal_perawatan?id=eq.{id})
   */
  const toggleJadwalSelesai = useCallback(async (id: string) => {
    const current = jadwalListRef.current.find((j) => j.id === id);
    if (!current) return;
    const nextStatus = !current.selesai;

    setJadwalList((prev) =>
      prev.map((j) => (j.id === id ? { ...j, selesai: nextStatus } : j))
    );

    if (isSupabaseConfigured() && isCloudConnectedRef.current && !id.startsWith('offline_')) {
      try {
        await apiPatch<JadwalDTO[]>(
          `/rest/v1/jadwal_perawatan?id=eq.${id}`,
          { selesai: nextStatus }
        );
      } catch (err: any) {
        console.warn('[AppContext] Gagal mengupdate status jadwal di server, enqueue ke offline queue:', err.message);
        await enqueueMutation({
          endpoint: `/rest/v1/jadwal_perawatan?id=eq.${id}`,
          method: 'PATCH',
          payload: { selesai: nextStatus },
        });
        const count = await getPendingMutationCount();
        setPendingMutationCount(count);
      }
    } else if (!id.startsWith('offline_')) {
      await enqueueMutation({
        endpoint: `/rest/v1/jadwal_perawatan?id=eq.${id}`,
        method: 'PATCH',
        payload: { selesai: nextStatus },
      });
      const count = await getPendingMutationCount();
      setPendingMutationCount(count);
    }
  }, []);

  /**
   * Menambahkan Catatan Jurnal Lapangan Baru (POST /rest/v1/jurnal_lapangan)
   */
  const addJurnal = useCallback(async (jurnalData: Omit<Jurnal, 'id'>) => {
    const dto = mapModelToJurnalDTO(jurnalData);

    if (isSupabaseConfigured() && isCloudConnectedRef.current) {
      try {
        const res = await apiPost<JurnalDTO[] | JurnalDTO>('/rest/v1/jurnal_lapangan', dto);
        const insertedDto = Array.isArray(res) ? res[0] : res;
        if (insertedDto) {
          const newJurnal = mapJurnalDTOtoModel(insertedDto);
          setJurnalList((prev) => [newJurnal, ...prev]);
          return;
        }
      } catch (err: any) {
        console.warn('[AppContext] Gagal simpan jurnal ke cloud, enqueue ke offline mutation queue:', err.message);
        await enqueueMutation({
          endpoint: '/rest/v1/jurnal_lapangan',
          method: 'POST',
          payload: dto,
        });
        const count = await getPendingMutationCount();
        setPendingMutationCount(count);
      }
    } else {
      await enqueueMutation({
        endpoint: '/rest/v1/jurnal_lapangan',
        method: 'POST',
        payload: dto,
      });
      const count = await getPendingMutationCount();
      setPendingMutationCount(count);
    }

    const newJurnal: Jurnal = {
      ...jurnalData,
      id: `offline_${Date.now()}`,
    };
    setJurnalList((prev) => [newJurnal, ...prev]);
  }, []);

  /**
   * Menambahkan Laporan Hasil Panen Baru (POST /rest/v1/laporan_panen)
   * Mendukung fallback payload inti jika kolom opsional (selesai/commodity) belum tersedia di Supabase.
   */
  const addPanen = useCallback(async (panenData: Omit<Panen, 'id'>) => {
    const dto = mapModelToPanenDTO(panenData);
    const coreDto: PanenDTO = {
      id_lahan: dto.id_lahan,
      tanggal: dto.tanggal,
      jumlah: dto.jumlah,
      satuan: dto.satuan,
      harga_jual: dto.harga_jual,
    };

    if (isSupabaseConfigured() && isCloudConnectedRef.current) {
      try {
        let insertedDto: PanenDTO | null = null;
        try {
          const res = await apiPost<PanenDTO[] | PanenDTO>('/rest/v1/laporan_panen', dto);
          insertedDto = Array.isArray(res) ? res[0] : res;
        } catch (postErr: any) {
          const errMsg = String(postErr?.message || postErr?.data?.message || '').toLowerCase();
          const isSchemaError =
            errMsg.includes('pgrst204') ||
            errMsg.includes('42703') ||
            errMsg.includes('schema cache') ||
            errMsg.includes('does not exist') ||
            postErr?.status === 400;

          if (isSchemaError) {
            const retryRes = await apiPost<PanenDTO[] | PanenDTO>('/rest/v1/laporan_panen', coreDto);
            insertedDto = Array.isArray(retryRes) ? retryRes[0] : retryRes;
          } else {
            throw postErr;
          }
        }

        if (insertedDto) {
          const newPanen: Panen = {
            ...mapPanenDTOtoModel(insertedDto),
            commodity: insertedDto.commodity || panenData.commodity,
            isCompleted: insertedDto.selesai ?? panenData.isCompleted ?? false,
          };
          setPanenList((prev) => [newPanen, ...prev]);
          return;
        }
      } catch (err: any) {
        console.warn('[AppContext] Gagal simpan panen ke cloud, enqueue ke offline mutation queue:', err.message);
        await enqueueMutation({
          endpoint: '/rest/v1/laporan_panen',
          method: 'POST',
          payload: coreDto,
        });
        const count = await getPendingMutationCount();
        setPendingMutationCount(count);
      }
    } else {
      await enqueueMutation({
        endpoint: '/rest/v1/laporan_panen',
        method: 'POST',
        payload: coreDto,
      });
      const count = await getPendingMutationCount();
      setPendingMutationCount(count);
    }

    const newPanen: Panen = {
      ...panenData,
      id: `offline_${Date.now()}`,
      isCompleted: panenData.isCompleted ?? false,
    };
    setPanenList((prev) => [newPanen, ...prev]);
  }, []);

  /**
   * Mengubah status verifikasi/penyelesaian panen (Task 03: PATCH parsial isCompleted / selesai)
   */
  const togglePanenStatus = useCallback(async (id: string) => {
    const current = panenListRef.current.find((p) => p.id === id);
    if (!current) return;
    const nextStatus = !current.isCompleted;

    setPanenList((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isCompleted: nextStatus } : item))
    );

    if (isSupabaseConfigured() && isCloudConnectedRef.current && !id.startsWith('offline_')) {
      try {
        await apiPatch<PanenDTO[]>(
          `/rest/v1/laporan_panen?id=eq.${id}`,
          { selesai: nextStatus }
        );
      } catch (err: any) {
        console.warn('[AppContext] Gagal update status panen di cloud, enqueue ke offline mutation queue:', err.message);
        await enqueueMutation({
          endpoint: `/rest/v1/laporan_panen?id=eq.${id}`,
          method: 'PATCH',
          payload: { selesai: nextStatus },
        });
        const count = await getPendingMutationCount();
        setPendingMutationCount(count);
      }
    } else if (!id.startsWith('offline_')) {
      await enqueueMutation({
        endpoint: `/rest/v1/laporan_panen?id=eq.${id}`,
        method: 'PATCH',
        payload: { selesai: nextStatus },
      });
      const count = await getPendingMutationCount();
      setPendingMutationCount(count);
    }
  }, []);

  const contextValue = useMemo<AppContextType>(
    () => ({
      lahanList,
      addLahan,
      jadwalList,
      addJadwal,
      toggleJadwalSelesai,
      jurnalList,
      addJurnal,
      panenList,
      setPanenList,
      addPanen,
      togglePanenStatus,
      isLoading,
      apiStatus,
      error,
      errorType,
      statusCode,
      isCloudConnected,
      isSimulationActive,
      pendingMutationCount,
      syncOfflineMutations,
      refetchAll,
      loadMoreJurnal,
      hasMoreJurnal,
      isLoadingMoreJurnal,
      simulateApiCondition,
      clearError,
      clearCache,
    }),
    [
      lahanList,
      addLahan,
      jadwalList,
      addJadwal,
      toggleJadwalSelesai,
      jurnalList,
      addJurnal,
      panenList,
      addPanen,
      togglePanenStatus,
      isLoading,
      apiStatus,
      error,
      errorType,
      statusCode,
      isCloudConnected,
      isSimulationActive,
      pendingMutationCount,
      syncOfflineMutations,
      refetchAll,
      loadMoreJurnal,
      hasMoreJurnal,
      isLoadingMoreJurnal,
      simulateApiCondition,
      clearError,
      clearCache,
    ]
  );

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext must be used within AppProvider');
  return context;
};

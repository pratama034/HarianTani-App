import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { releaseResource, trackResource } from '../utils/perfRegistry';

export const LAST_BACKGROUND_STORAGE_KEY = 'ht_last_background_at';
const MAX_LIFECYCLE_LOGS = 5;

export interface LifecycleLogEntry {
  state: AppStateStatus;
  time: string;
}

export interface UseAppLifecycleOptions {
  onForeground?: () => void;
  onBackground?: () => void;
}

export interface UseAppLifecycleResult {
  appState: AppStateStatus;
  lastBackgroundAt: string | null;
  lifecycleLogs: LifecycleLogEntry[];
}

function padTwo(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function formatLifecycleTime(date: Date): string {
  return `${padTwo(date.getHours())}:${padTwo(date.getMinutes())}:${padTwo(date.getSeconds())}`;
}

function normalizeAppState(state: string | null | undefined): AppStateStatus {
  if (
    state === 'active' ||
    state === 'background' ||
    state === 'inactive' ||
    state === 'unknown' ||
    state === 'extension'
  ) {
    return state;
  }
  return 'active';
}

/**
 * Custom Hook untuk memantau siklus hidup aplikasi (App Lifecycle) menggunakan React Native AppState (Week 12 - Task 03).
 * - Memantau transisi antara 'active', 'inactive', dan 'background'.
 * - Menyimpan timestamp terakhir masuk background secara persisten di AsyncStorage ('ht_last_background_at').
 * - Mencatat maksimal 5 riwayat transisi terakhir dan membersihkan listener saat unmount.
 */
export function useAppLifecycle(
  options?: UseAppLifecycleOptions
): UseAppLifecycleResult {
  const initialState = normalizeAppState(AppState.currentState);
  const [appState, setAppState] = useState<AppStateStatus>(initialState);
  const [lastBackgroundAt, setLastBackgroundAt] = useState<string | null>(null);
  const [lifecycleLogs, setLifecycleLogs] = useState<LifecycleLogEntry[]>(() => [
    {
      state: initialState,
      time: formatLifecycleTime(new Date()),
    },
  ]);

  const appStateRef = useRef<AppStateStatus>(initialState);
  const onForegroundRef = useRef<(() => void) | undefined>(options?.onForeground);
  const onBackgroundRef = useRef<(() => void) | undefined>(options?.onBackground);

  // Jaga referensi callback tetap mutakhir tanpa mendaftarkan ulang listener AppState
  useEffect(() => {
    onForegroundRef.current = options?.onForeground;
    onBackgroundRef.current = options?.onBackground;
  }, [options?.onForeground, options?.onBackground]);

  // Pulihkan timestamp terakhir masuk background dari AsyncStorage saat aplikasi dibuka
  useEffect(() => {
    let isMounted = true;

    async function hydrateLastBackgroundAt() {
      try {
        const savedTimestamp = await AsyncStorage.getItem(LAST_BACKGROUND_STORAGE_KEY);
        if (isMounted && savedTimestamp) {
          setLastBackgroundAt(savedTimestamp);
        }
      } catch (err) {
        console.warn('[useAppLifecycle] Gagal membaca lastBackgroundAt dari AsyncStorage:', err);
      }
    }

    void hydrateLastBackgroundAt();

    return () => {
      isMounted = false;
    };
  }, []);

  // Pantau perubahan status AppState & bersihkan subscription pada cleanup
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      const prevState = appStateRef.current;
      if (prevState === nextAppState) {
        return;
      }

      appStateRef.current = nextAppState;
      setAppState(nextAppState);

      const now = new Date();
      setLifecycleLogs((prev) =>
        [
          {
            state: nextAppState,
            time: formatLifecycleTime(now),
          },
          ...prev,
        ].slice(0, MAX_LIFECYCLE_LOGS)
      );

      // Transisi dari Foreground ('active') menuju Background / Inactive
      if (
        prevState === 'active' &&
        (nextAppState === 'background' || nextAppState === 'inactive')
      ) {
        const isoTimestamp = now.toISOString();
        setLastBackgroundAt(isoTimestamp);
        void AsyncStorage.setItem(LAST_BACKGROUND_STORAGE_KEY, isoTimestamp).catch((err) => {
          console.warn('[useAppLifecycle] Gagal menyimpan lastBackgroundAt ke AsyncStorage:', err);
        });
        onBackgroundRef.current?.();
      } else if (
        // Transisi dari Background / Inactive kembali ke Foreground ('active')
        (prevState === 'background' || prevState === 'inactive') &&
        nextAppState === 'active'
      ) {
        onForegroundRef.current?.();
      }
    });

    const listenerResId = trackResource('listener', 'app-lifecycle');

    return () => {
      subscription.remove();
      releaseResource('listener', listenerResId);
    };
  }, []);

  return {
    appState,
    lastBackgroundAt,
    lifecycleLogs,
  };
}

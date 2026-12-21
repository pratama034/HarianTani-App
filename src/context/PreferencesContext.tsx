import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';

export const PREFERENCES_STORAGE_KEY = 'ht_user_preferences';
export const DEFAULT_DISPLAY_NAME = 'Petani HarianTani';

export type HarvestUnit = 'Kg' | 'Ton' | 'Kuintal';

export interface UserPreferences {
  displayName: string;
  defaultUnit: HarvestUnit;
  compactMode: boolean;
}

export interface PreferencesContextType {
  preferences: UserPreferences;
  displayName: string;
  defaultUnit: HarvestUnit;
  compactMode: boolean;
  isHydrated: boolean;
  hasPersistedData: boolean;
  updatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  resetPreferences: () => Promise<void>;
}

const VALID_UNITS: readonly HarvestUnit[] = ['Kg', 'Ton', 'Kuintal'];

function isValidHarvestUnit(value: unknown): value is HarvestUnit {
  return typeof value === 'string' && (VALID_UNITS as readonly string[]).includes(value);
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(undefined);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: isAuthLoading } = useAuth();
  const authName = user?.name?.trim() || '';

  const [preferences, setPreferences] = useState<UserPreferences>({
    displayName: authName || DEFAULT_DISPLAY_NAME,
    defaultUnit: 'Kg',
    compactMode: false,
  });
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [hasPersistedData, setHasPersistedData] = useState<boolean>(false);

  const preferencesRef = useRef<UserPreferences>(preferences);
  const hasPersistedNameRef = useRef<boolean>(false);
  const authNameRef = useRef<string>(authName);

  // Jaga referensi nama terbaru dari AuthContext untuk fallback default
  useEffect(() => {
    authNameRef.current = authName;

    // Jika belum ada nama kustom yang tersimpan di AsyncStorage, ikuti nama dari AuthContext
    if (isHydrated && !hasPersistedNameRef.current) {
      const fallbackName = authName || DEFAULT_DISPLAY_NAME;
      if (preferencesRef.current.displayName !== fallbackName) {
        const next: UserPreferences = {
          ...preferencesRef.current,
          displayName: fallbackName,
        };
        preferencesRef.current = next;
        setPreferences(next);
      }
    }
  }, [authName, isHydrated]);

  // Task 02: Hydration preferensi non-sensitif dari AsyncStorage saat aplikasi pertama kali dibuka
  useEffect(() => {
    let isMounted = true;

    async function hydratePreferences() {
      try {
        const raw = await AsyncStorage.getItem(PREFERENCES_STORAGE_KEY);
        if (!isMounted) return;

        if (raw) {
          const parsed = JSON.parse(raw) as Partial<UserPreferences>;
          const storedName =
            typeof parsed.displayName === 'string' ? parsed.displayName.trim() : '';

          hasPersistedNameRef.current = storedName.length > 0;

          const hydrated: UserPreferences = {
            displayName: storedName || authNameRef.current || DEFAULT_DISPLAY_NAME,
            defaultUnit: isValidHarvestUnit(parsed.defaultUnit) ? parsed.defaultUnit : 'Kg',
            compactMode:
              typeof parsed.compactMode === 'boolean' ? parsed.compactMode : false,
          };

          preferencesRef.current = hydrated;
          setPreferences(hydrated);
          setHasPersistedData(true);
        } else {
          hasPersistedNameRef.current = false;
          const initial: UserPreferences = {
            displayName: authNameRef.current || DEFAULT_DISPLAY_NAME,
            defaultUnit: 'Kg',
            compactMode: false,
          };
          preferencesRef.current = initial;
          setPreferences(initial);
          setHasPersistedData(false);
        }
      } catch (err) {
        console.warn('[PreferencesContext] Gagal memuat preferensi dari AsyncStorage:', err);
      } finally {
        if (isMounted) {
          setIsHydrated(true);
        }
      }
    }

    if (!isAuthLoading) {
      void hydratePreferences();
    }

    return () => {
      isMounted = false;
    };
  }, [isAuthLoading, user?.id]);

  /**
   * Memperbarui Global State preferensi secara langsung dan menyimpannya persisten ke AsyncStorage.
   */
  const updatePreferences = useCallback(async (partial: Partial<UserPreferences>) => {
    const current = preferencesRef.current;
    const next: UserPreferences = {
      ...current,
      ...partial,
    };

    if (partial.displayName !== undefined) {
      const trimmed = partial.displayName.trim();
      next.displayName = trimmed || authNameRef.current || DEFAULT_DISPLAY_NAME;
      hasPersistedNameRef.current = trimmed.length > 0;
    }

    if (partial.defaultUnit !== undefined && !isValidHarvestUnit(partial.defaultUnit)) {
      next.defaultUnit = current.defaultUnit;
    }

    preferencesRef.current = next;
    setPreferences(next);
    setHasPersistedData(true);

    try {
      await AsyncStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      console.warn('[PreferencesContext] Gagal menyimpan preferensi ke AsyncStorage:', err);
    }
  }, []);

  /**
   * Menghapus preferensi dari AsyncStorage dan mengembalikan Global State ke nilai default.
   */
  const resetPreferences = useCallback(async () => {
    hasPersistedNameRef.current = false;
    const defaults: UserPreferences = {
      displayName: authNameRef.current || DEFAULT_DISPLAY_NAME,
      defaultUnit: 'Kg',
      compactMode: false,
    };

    preferencesRef.current = defaults;
    setPreferences(defaults);
    setHasPersistedData(false);

    try {
      await AsyncStorage.removeItem(PREFERENCES_STORAGE_KEY);
    } catch (err) {
      console.warn('[PreferencesContext] Gagal mereset preferensi di AsyncStorage:', err);
    }
  }, []);

  const value = useMemo<PreferencesContextType>(
    () => ({
      preferences,
      displayName: preferences.displayName,
      defaultUnit: preferences.defaultUnit,
      compactMode: preferences.compactMode,
      isHydrated,
      hasPersistedData,
      updatePreferences,
      resetPreferences,
    }),
    [preferences, isHydrated, hasPersistedData, updatePreferences, resetPreferences]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextType {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }
  return context;
}

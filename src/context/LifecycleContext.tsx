import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
} from 'react';
import { AppStateStatus } from 'react-native';
import {
  LifecycleLogEntry,
  useAppLifecycle,
} from '../hooks/useAppLifecycle';

export type { LifecycleLogEntry } from '../hooks/useAppLifecycle';

export interface LifecycleStateContextType {
  appState: AppStateStatus;
  lastBackgroundAt: string | null;
  lifecycleLogs: LifecycleLogEntry[];
}

export interface LifecycleActionsContextType {
  registerForegroundListener: (listener: () => void) => () => void;
}

const LifecycleStateContext = createContext<LifecycleStateContextType | undefined>(
  undefined
);
const LifecycleActionsContext = createContext<LifecycleActionsContextType | undefined>(
  undefined
);

/**
 * Context terpisah khusus App Lifecycle (Week 13 - Context Splitting):
 * Memisahkan state AppState/lifecycleLogs dari AppContext sehingga transisi Foreground/Background
 * tidak memicu re-render massal pada seluruh 5 tab utama yang hanya membutuhkan data domain.
 */
export function LifecycleProvider({ children }: { children: ReactNode }) {
  const foregroundListenersRef = useRef<Set<() => void>>(new Set());

  const handleForeground = useCallback(() => {
    foregroundListenersRef.current.forEach((listener) => {
      try {
        listener();
      } catch {
        // Abaikan error listener individual agar tidak mengganggu listener lain
      }
    });
  }, []);

  const { appState, lastBackgroundAt, lifecycleLogs } = useAppLifecycle({
    onForeground: handleForeground,
  });

  const registerForegroundListener = useCallback((listener: () => void) => {
    foregroundListenersRef.current.add(listener);
    return () => {
      foregroundListenersRef.current.delete(listener);
    };
  }, []);

  const stateValue = useMemo<LifecycleStateContextType>(
    () => ({
      appState,
      lastBackgroundAt,
      lifecycleLogs,
    }),
    [appState, lastBackgroundAt, lifecycleLogs]
  );

  const actionsValue = useMemo<LifecycleActionsContextType>(
    () => ({
      registerForegroundListener,
    }),
    [registerForegroundListener]
  );

  return (
    <LifecycleActionsContext.Provider value={actionsValue}>
      <LifecycleStateContext.Provider value={stateValue}>
        {children}
      </LifecycleStateContext.Provider>
    </LifecycleActionsContext.Provider>
  );
}

export function useLifecycle(): LifecycleStateContextType {
  const context = useContext(LifecycleStateContext);
  if (!context) {
    throw new Error('useLifecycle must be used within a LifecycleProvider');
  }
  return context;
}

export function useLifecycleActions(): LifecycleActionsContextType {
  const context = useContext(LifecycleActionsContext);
  if (!context) {
    throw new Error('useLifecycleActions must be used within a LifecycleProvider');
  }
  return context;
}

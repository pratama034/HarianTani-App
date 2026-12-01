import React, { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { Stack, router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LogBox, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeColors } from '../constants/theme';
import { AppProvider } from '../context/AppContext';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { PreferencesProvider } from '../context/PreferencesContext';
import {
  initNotificationHandler,
  requestNotificationPermission,
} from '../services/notifications';

// Inisialisasi notification handler di level root
initNotificationHandler();

// Abaikan peringatan umum UI pada lingkungan development
LogBox.ignoreLogs([
  'VirtualizedLists should never be nested',
  'Animated: `useNativeDriver` was not specified',
  'Sending `onAnimatedValueUpdate` with no listeners registered',
]);

const VALID_DEEP_LINK_SCREENS = [
  '/(tabs)',
  '/(tabs)/jadwal',
  '/(tabs)/lahan',
  '/(tabs)/jurnal',
  '/(tabs)/panen',
  '/profil',
] as const;

/**
 * Memvalidasi nilai `data.screen` dari payload notifikasi menjadi Href Expo Router yang aman.
 */
function resolveNotificationScreen(rawScreen: unknown): Href | null {
  if (typeof rawScreen !== 'string') {
    return null;
  }

  const trimmed = rawScreen.trim();
  if (!trimmed.startsWith('/')) {
    return null;
  }

  if ((VALID_DEEP_LINK_SCREENS as readonly string[]).includes(trimmed)) {
    return trimmed as Href;
  }

  return trimmed as Href;
}

/**
 * Komponen observer di bawah AuthProvider untuk memastikan navigasi otomatis (Deep Linking)
 * dari tap notifikasi berjalan aman baik dari Foreground, Background, maupun Terminated state.
 */
function NotificationDeepLinkObserver() {
  const { isAuthenticated, isLoading } = useAuth();
  const isAuthReadyRef = useRef(false);
  const pendingScreenRef = useRef<Href | null>(null);
  const handledResponseIdsRef = useRef<Set<string>>(new Set());

  // Sinkronkan status kesiapan sesi autentikasi & jalankan navigasi tertunda (cold-start / Terminated)
  useEffect(() => {
    isAuthReadyRef.current = !isLoading && isAuthenticated;

    if (!isLoading && isAuthenticated && pendingScreenRef.current) {
      const targetScreen = pendingScreenRef.current;
      pendingScreenRef.current = null;

      // Beri jeda singkat agar redirect awal index.tsx selesai sebelum push ke tab tujuan
      const timer = setTimeout(() => {
        router.push(targetScreen);
      }, 120);

      return () => clearTimeout(timer);
    }
  }, [isLoading, isAuthenticated]);

  useEffect(() => {
    void requestNotificationPermission();

    if (Platform.OS === 'web') {
      return;
    }

    const handleNotificationResponse = (
      response: Notifications.NotificationResponse | null
    ) => {
      if (!response) {
        return;
      }

      const responseId = response.notification.request.identifier;
      if (responseId && handledResponseIdsRef.current.has(responseId)) {
        return;
      }

      const data = response.notification.request.content.data as
        | Record<string, unknown>
        | undefined;
      const targetScreen = resolveNotificationScreen(data?.screen);

      if (!targetScreen) {
        return;
      }

      if (responseId) {
        handledResponseIdsRef.current.add(responseId);
      }

      Notifications.clearLastNotificationResponse();

      if (isAuthReadyRef.current) {
        router.push(targetScreen);
      } else {
        // Simpan rute tujuan jika aplikasi baru dibuka dari kondisi Terminated (menunggu pemulihan sesi)
        pendingScreenRef.current = targetScreen;
      }
    };

    // 1. Cek apakah aplikasi dibuka dari kondisi Terminated melalui tap notifikasi terakhir
    const initialResponse = Notifications.getLastNotificationResponse();
    if (initialResponse) {
      handleNotificationResponse(initialResponse);
    }

    // 2. Listener saat notifikasi diterima ketika aplikasi sedang terbuka (Foreground)
    const notificationReceivedSubscription =
      Notifications.addNotificationReceivedListener((notification) => {
        const { title, data } = notification.request.content;
        console.log('[Notifications] Notifikasi diterima di Foreground:', {
          title,
          data,
        });
      });

    // 3. Listener saat pengguna mengetuk (tap) notifikasi dari Foreground / Background / Terminated
    const notificationResponseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        handleNotificationResponse(response);
      });

    // Cleanup wajib: bersihkan kedua subscription saat unmount
    return () => {
      notificationReceivedSubscription.remove();
      notificationResponseSubscription.remove();
    };
  }, []);

  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <PreferencesProvider>
          <AppProvider>
            <NotificationDeepLinkObserver />
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="onboarding" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen
                name="profil"
                options={{
                  headerShown: true,
                  title: 'Profil & Pengaturan',
                  headerStyle: {
                    backgroundColor: ThemeColors.headerBackground,
                  },
                  headerTintColor: '#FFFFFF',
                  headerTitleStyle: {
                    fontWeight: '700',
                    fontSize: 17,
                  },
                  headerBackTitle: 'Kembali',
                  headerShadowVisible: false,
                }}
              />
            </Stack>
          </AppProvider>
        </PreferencesProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

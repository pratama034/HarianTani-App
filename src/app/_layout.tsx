import React, { useEffect, useRef } from 'react';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import {
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { Stack, router, type ErrorBoundaryProps, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { LogBox, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from '../context/AppContext';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { LifecycleProvider } from '../context/LifecycleContext';
import { PreferencesProvider } from '../context/PreferencesContext';
import {
  initNotificationHandler,
  requestNotificationPermission,
} from '../services/notifications';
import { devLog, isDebugEnabled } from '../utils/logger';
import { releaseResource, trackResource } from '../utils/perfRegistry';

// Tahan splash screen hingga Google Fonts V2.0 selesai dimuat
void SplashScreen.preventAutoHideAsync().catch(() => {});

// Inisialisasi notification handler di level root
initNotificationHandler();

// Abaikan peringatan umum UI pada lingkungan development
LogBox.ignoreLogs([
  'VirtualizedLists should never be nested',
  'Animated: `useNativeDriver` was not specified',
  'Sending `onAnimatedValueUpdate` with no listeners registered',
]);

const MAX_HANDLED_NOTIFICATION_IDS = 50;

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
      const timerResId = trackResource('timer', 'notif-deeplink');
      const timer = setTimeout(() => {
        releaseResource('timer', timerResId);
        router.push(targetScreen);
      }, 120);

      return () => {
        clearTimeout(timer);
        releaseResource('timer', timerResId);
      };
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
        // Batasi ukuran Set agar tidak tumbuh tanpa batas di memori (Week 13 - Task 03)
        if (handledResponseIdsRef.current.size >= MAX_HANDLED_NOTIFICATION_IDS) {
          const oldest = handledResponseIdsRef.current.values().next().value;
          if (oldest) {
            handledResponseIdsRef.current.delete(oldest);
          }
        }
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
        devLog('[Notifications] Notifikasi diterima di Foreground:', {
          title,
          data,
        });
      });
    const receivedResId = trackResource('listener', 'notif-received');

    // 3. Listener saat pengguna mengetuk (tap) notifikasi dari Foreground / Background / Terminated
    const notificationResponseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        handleNotificationResponse(response);
      });
    const responseResId = trackResource('listener', 'notif-response');

    // Cleanup wajib: bersihkan kedua subscription saat unmount
    return () => {
      notificationReceivedSubscription.remove();
      notificationResponseSubscription.remove();
      releaseResource('listener', receivedResId);
      releaseResource('listener', responseResId);
    };
  }, []);

  return null;
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={errorBoundaryStyles.container} accessibilityRole="alert">
      <View style={errorBoundaryStyles.card}>
        <Text style={errorBoundaryStyles.badge}>Pemulihan Aplikasi</Text>
        <Text style={errorBoundaryStyles.title}>Terjadi kendala tak terduga</Text>
        <Text style={errorBoundaryStyles.message}>
          {isDebugEnabled()
            ? error.message || 'Aplikasi mengalami kesalahan saat memuat layar.'
            : 'Maaf, terjadi gangguan saat menampilkan halaman ini. Silakan coba lagi atau kembali ke beranda.'}
        </Text>
        <TouchableOpacity
          style={errorBoundaryStyles.primaryButton}
          onPress={() => void retry()}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Coba lagi"
        >
          <Text style={errorBoundaryStyles.primaryButtonText}>Coba Lagi</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={errorBoundaryStyles.secondaryButton}
          onPress={() => router.replace('/(tabs)')}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke Beranda"
        >
          <Text style={errorBoundaryStyles.secondaryButtonText}>Kembali ke Beranda</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const errorBoundaryStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#F5F7F5',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E5EAE5',
    alignItems: 'center',
  },
  badge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1B6B43',
    backgroundColor: '#E8F5EE',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    color: '#4B5563',
    textAlign: 'center',
    marginBottom: 20,
  },
  primaryButton: {
    width: '100%',
    minHeight: 46,
    backgroundColor: '#1B6B43',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryButton: {
    width: '100%',
    minHeight: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  secondaryButtonText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '600',
  },
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <PreferencesProvider>
          <LifecycleProvider>
            <AppProvider>
              <NotificationDeepLinkObserver />
              <StatusBar style="dark" />
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="onboarding" />
                <Stack.Screen name="(auth)" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="lahan/[id]" options={{ headerShown: false }} />
                <Stack.Screen
                  name="profil"
                  options={{
                    headerShown: true,
                    title: 'Profil & Pengaturan',
                    headerStyle: {
                      backgroundColor: '#FFFFFF',
                    },
                    headerTintColor: '#111827',
                    headerTitleStyle: {
                      fontWeight: '600',
                      fontSize: 16,
                    },
                    headerBackTitle: 'Kembali',
                    headerShadowVisible: false,
                  }}
                />
              </Stack>
            </AppProvider>
          </LifecycleProvider>
        </PreferencesProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

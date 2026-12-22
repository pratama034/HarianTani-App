import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { devLog, devWarn } from '../utils/logger';

/**
 * ID & Nama Notification Channel standar untuk pengingat perawatan tanaman di Android.
 */
export const JADWAL_NOTIFICATION_CHANNEL_ID = 'jadwal-perawatan';
export const JADWAL_NOTIFICATION_CHANNEL_NAME = 'Jadwal Perawatan';

let isHandlerInitialized = false;
let inflightPermissionPromise: Promise<boolean> | null = null;

/**
 * Mengatur Notification Handler global agar notifikasi tetap muncul sebagai
 * banner/alert beserta suara meskipun aplikasi sedang terbuka di layar (Foreground).
 */
export function initNotificationHandler(): void {
  if (Platform.OS === 'web' || isHandlerInitialized) {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  isHandlerInitialized = true;
}

// Aktifkan foreground notification handler saat modul dimuat
initNotificationHandler();

/**
 * Mengonfigurasi Android Notification Channel bernama "Jadwal Perawatan"
 * dengan prioritas tertinggi (AndroidImportance.MAX) agar tampil sebagai heads-up banner.
 */
export async function configureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }

  await Notifications.setNotificationChannelAsync(JADWAL_NOTIFICATION_CHANNEL_ID, {
    name: JADWAL_NOTIFICATION_CHANNEL_NAME,
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#006C49',
    sound: 'default',
    enableVibrate: true,
  });
}

export interface NotificationPermissionInfo {
  status: 'granted' | 'denied' | 'undetermined' | 'unsupported';
  granted: boolean;
  canAskAgain: boolean;
  isPhysicalDevice: boolean;
}

/**
 * Memeriksa status izin notifikasi sistem/perangkat keras saat ini tanpa memunculkan popup.
 */
export async function getNotificationPermissionInfo(): Promise<NotificationPermissionInfo> {
  if (Platform.OS === 'web') {
    return {
      status: 'unsupported',
      granted: false,
      canAskAgain: false,
      isPhysicalDevice: false,
    };
  }

  try {
    await configureAndroidNotificationChannel();
    const res = await Notifications.getPermissionsAsync();
    return {
      status: res.status as NotificationPermissionInfo['status'],
      granted: res.granted || res.status === 'granted',
      canAskAgain: res.canAskAgain ?? true,
      isPhysicalDevice: Device.isDevice,
    };
  } catch (err) {
    devWarn('[Notifications] Gagal membaca status izin notifikasi:', err);
    return {
      status: 'undetermined',
      granted: false,
      canAskAgain: true,
      isPhysicalDevice: Device.isDevice,
    };
  }
}

/**
 * Meminta izin notifikasi runtime kepada pengguna (termasuk Android 13+ POST_NOTIFICATIONS & iOS Alert/Sound/Badge)
 * serta memastikan Android Notification Channel "Jadwal Perawatan" sudah terdaftar sebelum request izin.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }

  if (inflightPermissionPromise) {
    return inflightPermissionPromise;
  }

  inflightPermissionPromise = (async () => {
    try {
      // Pada Android 13+ (API 33+), channel harus dibuat terlebih dahulu agar dialog POST_NOTIFICATIONS muncul
      await configureAndroidNotificationChannel();

      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync({
          ios: {
            allowAlert: true,
            allowBadge: true,
            allowSound: true,
          },
        });
        finalStatus = status;
      }

      return finalStatus === 'granted';
    } catch (err) {
      devWarn('[Notifications] Gagal meminta izin notifikasi:', err);
      return false;
    } finally {
      inflightPermissionPromise = null;
    }
  })();

  return inflightPermissionPromise;
}

/**
 * Mengirim notifikasi lokal uji coba langsung ke perangkat (muncul dalam 2 detik)
 * untuk memverifikasi izin perangkat keras, suara, getar, dan deep linking.
 */
export async function sendLocalTestNotification(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  if (Platform.OS === 'web') {
    return { ok: false, reason: 'Notifikasi native tidak didukung di browser web.' };
  }

  try {
    initNotificationHandler();
    const granted = await requestNotificationPermission();
    if (!granted) {
      return {
        ok: false,
        reason:
          'Izin notifikasi perangkat belum diaktifkan. Aktifkan izin notifikasi di Pengaturan perangkat Anda.',
      };
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: '🌾 Uji Notifikasi HarianTani',
        body: 'Izin notifikasi perangkat aktif! Pengingat jadwal perawatan siap bekerja.',
        data: { screen: '/(tabs)/jadwal' },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + 2000),
        ...(Platform.OS === 'android'
          ? { channelId: JADWAL_NOTIFICATION_CHANNEL_ID }
          : {}),
      },
    });

    return { ok: true };
  } catch (err: any) {
    return {
      ok: false,
      reason: err?.message || 'Gagal menjadwalkan notifikasi uji coba.',
    };
  }
}

/**
 * Mendaftarkan perangkat untuk Push Notification (Week 11):
 * 1. Mengonfigurasi Android Notification Channel "Jadwal Perawatan" (AndroidImportance.MAX).
 * 2. Meminta Runtime Permission (requestPermissionsAsync).
 * 3. Memastikan aplikasi berjalan pada perangkat fisik (Device.isDevice).
 * 4. Mengambil ExponentPushToken via Notifications.getExpoPushTokenAsync() dan mencetaknya ke console.
 *
 * @returns String ExponentPushToken jika berhasil, atau null jika ditolak / berjalan di emulator.
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return null;
  }

  try {
    // 1. Pastikan handler foreground aktif & minta Runtime Permission (beserta setup channel Android MAX)
    initNotificationHandler();
    const isGranted = await requestNotificationPermission();

    if (!isGranted) {
      devWarn('[Notifications] Izin push notification tidak diberikan oleh pengguna.');
      return null;
    }

    // 3. Cek apakah aplikasi berjalan di perangkat fisik (bukan Simulator / Emulator)
    if (!Device.isDevice) {
      devLog(
        '[Notifications] Push Notification memerlukan perangkat fisik (Device.isDevice = false). Gunakan HP fisik untuk mendapatkan ExponentPushToken.'
      );
      return null;
    }

    // 4. Ambil projectId EAS (jika tersedia di env / app.json) lalu ambil ExponentPushToken
    const projectId =
      process.env.EXPO_PUBLIC_EAS_PROJECT_ID ||
      Constants.expoConfig?.extra?.eas?.projectId ||
      Constants.easConfig?.projectId;

    const pushTokenResponse = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    const expoPushToken = pushTokenResponse.data;

    // Cetak token hanya di mode development/debug agar tidak membocorkan token di production
    devLog('[Notifications] ExponentPushToken berhasil diperoleh.');

    return expoPushToken;
  } catch (err: any) {
    devWarn(
      '[Notifications] Gagal mengambil ExponentPushToken:',
      err?.message || err
    );
    return null;
  }
}

/**
 * Menjadwalkan notifikasi lokal untuk jadwal perawatan tanaman pada pukul 06:00 WIB di hari H.
 * Jika hari H adalah hari ini dan pukul 06:00 sudah terlewat, notifikasi dijadwalkan
 * dalam 5 detik agar pengguna langsung menerima pengingat hari ini.
 *
 * @param kegiatan Nama kegiatan perawatan (misal: "Pemupukan Susulan Urea")
 * @param tanggal Tanggal kegiatan format "YYYY-MM-DD"
 * @param waktu Waktu rencana (misal: "07:00")
 * @param namaLahan Nama lahan terkait (opsional)
 * @returns notificationId string jika berhasil, null jika gagal/ditolak
 */
export async function scheduleJadwalNotification(
  kegiatan: string,
  tanggal: string,
  waktu?: string,
  namaLahan?: string
): Promise<string | null> {
  try {
    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) {
      return null;
    }

    const [yearStr, monthStr, dayStr] = tanggal.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10) - 1;
    const day = parseInt(dayStr, 10);

    if (isNaN(year) || isNaN(month) || isNaN(day)) {
      return null;
    }

    // Waktu pengingat pukul 06:00 WIB pada hari H
    const targetDate = new Date(year, month, day, 6, 0, 0, 0);
    const now = Date.now();

    let trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE;
      date: Date | number;
      channelId?: string;
    };

    if (targetDate.getTime() > now) {
      // Jadwal di masa depan pada hari H pukul 06:00:00
      trigger = {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: targetDate,
        ...(Platform.OS === 'android' ? { channelId: JADWAL_NOTIFICATION_CHANNEL_ID } : {}),
      };
    } else {
      // Periksa apakah hari ini adalah hari H
      const today = new Date();
      const isToday =
        today.getFullYear() === year &&
        today.getMonth() === month &&
        today.getDate() === day;

      if (isToday) {
        // Jika hari ini dan pukul 06:00 WIB sudah terlewat, trigger pengingat dalam 5 detik
        trigger = {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(now + 5000),
          ...(Platform.OS === 'android' ? { channelId: JADWAL_NOTIFICATION_CHANNEL_ID } : {}),
        };
      } else {
        // Tanggal sudah lampau, tidak dijadwalkan
        return null;
      }
    }

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: '🌾 Pengingat Perawatan HarianTani',
        body: `Hari ini waktunya "${kegiatan}"${waktu ? ` pukul ${waktu} WIB` : ''}${namaLahan ? ` di ${namaLahan}` : ''
          }. Pastikan tanaman terawat tepat waktu!`,
        data: { screen: '/(tabs)/jadwal', tanggal, kegiatan, namaLahan },
        sound: true,
      },
      trigger,
    });

    return notificationId;
  } catch (err) {
    console.warn('[Notifications] Gagal menjadwalkan notifikasi jadwal:', err);
    return null;
  }
}

export type NotificationTargetScreen =
  | '/(tabs)'
  | '/(tabs)/jadwal'
  | '/(tabs)/lahan'
  | '/(tabs)/jurnal'
  | '/(tabs)/panen'
  | (string & {});

/**
 * Helper pengujian untuk mengirim Push Notification jarak jauh melalui Expo Push Service
 * (POST https://exp.host/--/api/v2/push/send) beserta data rute tujuan Deep Linking.
 *
 * @param expoPushToken ExponentPushToken perangkat penerima (misal: "ExponentPushToken[...]")
 * @param title Judul notifikasi
 * @param body Isi pesan notifikasi
 * @param screen Rute layar tujuan Expo Router pada payload `data.screen`
 */
export async function sendTestPushNotification(
  expoPushToken: string,
  title: string = '🌾 Pengingat HarianTani',
  body: string = 'Ketuk notifikasi ini untuk memeriksa jadwal perawatan tanaman Anda.',
  screen: NotificationTargetScreen = '/(tabs)/jadwal'
): Promise<unknown> {
  if (!expoPushToken || !expoPushToken.trim()) {
    throw new Error('ExponentPushToken tujuan tidak boleh kosong.');
  }

  const payload = {
    to: expoPushToken.trim(),
    sound: 'default',
    title,
    body,
    data: {
      screen,
    },
  };

  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(
      `Gagal mengirim push notification (${response.status}): ${JSON.stringify(result)}`
    );
  }

  return result;
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppStateStatus,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiDiagnosticModal } from '../components/ApiDiagnosticModal';
import { AppCard } from '../components/AppCard';
import { FormInput } from '../components/FormInput';
import { PerformanceMonitorCard } from '../components/PerformanceMonitorCard';
import { PrimaryButton } from '../components/PrimaryButton';
import { SecondaryButton } from '../components/SecondaryButton';
import { SensorDisplayCard } from '../components/SensorDisplayCard';
import { FontFamilies, Radius, Shadows, Spacing, ThemeColors } from '../constants/theme';
import { SimulationScenario, useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useLifecycle } from '../context/LifecycleContext';
import {
  HarvestUnit,
  PREFERENCES_STORAGE_KEY,
  usePreferences,
} from '../context/PreferencesContext';
import { LAST_BACKGROUND_STORAGE_KEY } from '../hooks/useAppLifecycle';
import { useResponsiveLayout } from '../hooks/useResponsiveLayout';
import {
  getNotificationPermissionInfo,
  NotificationPermissionInfo,
  requestNotificationPermission,
  sendLocalTestNotification,
} from '../services/notifications';
import { isDebugEnabled } from '../utils/logger';
import { recordRender } from '../utils/perfRegistry';

const HARVEST_UNITS: { value: HarvestUnit; label: string; desc: string }[] = [
  { value: 'Kg', label: 'Kg', desc: 'Kilogram' },
  { value: 'Ton', label: 'Ton', desc: '1.000 Kg' },
  { value: 'Kuintal', label: 'Kuintal', desc: '100 Kg' },
];

function formatLifecycleTimestamp(isoString: string | null): string {
  if (!isoString) {
    return 'Belum ada catatan masuk background';
  }
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) {
      return isoString;
    }
    return date.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoString;
  }
}

function getAppStateAccent(state: AppStateStatus): {
  dotColor: string;
  bgColor: string;
  textColor: string;
} {
  if (state === 'active') {
    return {
      dotColor: ThemeColors.primary,
      bgColor: ThemeColors.surfaceSageLight,
      textColor: ThemeColors.primaryDark,
    };
  }
  if (state === 'background') {
    return {
      dotColor: ThemeColors.warning,
      bgColor: '#FEF3C7',
      textColor: '#92400E',
    };
  }
  return {
    dotColor: ThemeColors.textSecondary,
    bgColor: ThemeColors.surfaceLow,
    textColor: ThemeColors.textSecondary,
  };
}

export default function ProfilScreen() {
  recordRender('ProfilScreen');

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { contentMaxWidth } = useResponsiveLayout();
  const { user, isAuthenticated, isLoading, updateProfileName, logout } =
    useAuth();
  const { appState, lastBackgroundAt, lifecycleLogs } = useLifecycle();
  const {
    pendingMutationCount,
    lahanList,
    jadwalList,
    jurnalList,
    panenList,
    apiStatus,
    statusCode,
    simulateApiCondition,
    refetchAll,
  } = useAppContext();
  const cachedItemCount =
    lahanList.length + jadwalList.length + jurnalList.length + panenList.length;

  const { totalLuasText, jurnalBulanIniCount } = useMemo(() => {
    let totalHa = 0;
    for (const item of lahanList) {
      const raw = (item.luas || '').toLowerCase().replace(',', '.');
      const match = raw.match(/[\d.]+/);
      if (!match) continue;
      const val = parseFloat(match[0]);
      if (isNaN(val)) continue;
      totalHa += raw.includes('m') ? val / 10000 : val;
    }
    const ym = new Date().toISOString().slice(0, 7);
    const monthCount = jurnalList.filter((j) => j.tanggal.startsWith(ym)).length;
    return {
      totalLuasText: totalHa > 0 ? `${totalHa.toFixed(2)} Ha` : '0 Ha',
      jurnalBulanIniCount: monthCount,
    };
  }, [lahanList, jurnalList]);
  const {
    displayName,
    defaultUnit,
    compactMode,
    isHydrated,
    hasPersistedData,
    updatePreferences,
    resetPreferences,
  } = usePreferences();

  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [isSavingName, setIsSavingName] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [isDiagnosticOpen, setIsDiagnosticOpen] = useState<boolean>(false);
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(
    apiStatus !== 'idle' && apiStatus !== 'success'
  );
  const [notifPermInfo, setNotifPermInfo] =
    useState<NotificationPermissionInfo | null>(null);
  const [isCheckingNotif, setIsCheckingNotif] = useState<boolean>(false);

  const refreshNotifPermission = useCallback(async () => {
    const info = await getNotificationPermissionInfo();
    setNotifPermInfo(info);
  }, []);

  useEffect(() => {
    if (appState !== 'active') return;
    let isMounted = true;
    void getNotificationPermissionInfo().then((info) => {
      if (isMounted) {
        setNotifPermInfo(info);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [appState]);

  const handleRequestNotifPermission = useCallback(async () => {
    setIsCheckingNotif(true);
    try {
      const current = await getNotificationPermissionInfo();
      if (!current.granted && !current.canAskAgain && Platform.OS !== 'web') {
        Alert.alert(
          'Izin Notifikasi Ditolak Sistem',
          'Android/iOS memerlukan pengaktifan izin secara manual melalui Pengaturan aplikasi.',
          [
            { text: 'Batal', style: 'cancel' },
            {
              text: 'Buka Pengaturan',
              onPress: () => void Linking.openSettings(),
            },
          ]
        );
        return;
      }

      const granted = await requestNotificationPermission();
      await refreshNotifPermission();
      setFeedbackMessage(
        granted
          ? 'Izin notifikasi perangkat berhasil diaktifkan.'
          : 'Izin notifikasi belum diberikan oleh perangkat.'
      );
    } finally {
      setIsCheckingNotif(false);
    }
  }, [refreshNotifPermission]);

  const handleTestLocalNotification = useCallback(async () => {
    setIsCheckingNotif(true);
    try {
      const res = await sendLocalTestNotification();
      await refreshNotifPermission();
      if (res.ok) {
        setFeedbackMessage(
          'Notifikasi uji dijadwalkan—akan muncul di perangkat dalam 2 detik.'
        );
      } else {
        Alert.alert(
          'Notifikasi Belum Aktif',
          res.reason || 'Izin notifikasi belum diaktifkan.',
          Platform.OS === 'web'
            ? [{ text: 'Mengerti' }]
            : [
                { text: 'Tutup', style: 'cancel' },
                {
                  text: 'Buka Pengaturan',
                  onPress: () => void Linking.openSettings(),
                },
              ]
        );
      }
    } finally {
      setIsCheckingNotif(false);
    }
  }, [refreshNotifPermission]);

  const nameInput = nameDraft ?? displayName;

  const handleCloseDiagnostic = useCallback(() => {
    setIsDiagnosticOpen(false);
  }, []);

  const handleSelectScenario = useCallback(
    (scenario: SimulationScenario) => {
      setIsDiagnosticOpen(false);
      void simulateApiCondition(scenario);
    },
    [simulateApiCondition]
  );

  const handleShakeRefresh = useCallback(() => {
    void refetchAll();
  }, [refetchAll]);

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={ThemeColors.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  const activeName = displayName.trim() || user?.name || 'Petani HarianTani';
  const avatarInitials = activeName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || '')
    .join('');

  const handleSaveName = async () => {
    setNameError(null);
    setFeedbackMessage(null);

    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError('Nama tampilan tidak boleh kosong.');
      return;
    }

    setIsSavingName(true);
    try {
      await updatePreferences({ displayName: trimmed });
      const authRes = await updateProfileName(trimmed);
      if (!authRes.success && authRes.error) {
        setNameError(authRes.error);
        return;
      }
      setNameDraft(null);
      setFeedbackMessage('Nama tampilan berhasil disimpan.');
    } catch {
      setNameError('Gagal menyimpan nama tampilan.');
    } finally {
      setIsSavingName(false);
    }
  };

  const handleSelectUnit = async (unit: HarvestUnit) => {
    setFeedbackMessage(null);
    await updatePreferences({ defaultUnit: unit });
    setFeedbackMessage(`Satuan panen bawaan diubah ke ${unit}.`);
  };

  const handleToggleCompactMode = async (enabled: boolean) => {
    setFeedbackMessage(null);
    await updatePreferences({ compactMode: enabled });
    setFeedbackMessage(
      enabled ? 'Mode ringkas diaktifkan.' : 'Mode ringkas dinonaktifkan.'
    );
  };

  const handleResetPreferences = async () => {
    setNameError(null);
    setFeedbackMessage(null);
    setIsResetting(true);
    try {
      await resetPreferences();
      setNameDraft(null);
      setFeedbackMessage('Preferensi dikembalikan ke pengaturan awal.');
    } finally {
      setIsResetting(false);
    }
  };

  const handleLogout = () => {
    const runLogout = async () => {
      const res = await logout();
      if (res.success) {
        router.replace('/(auth)/login');
      } else {
        Alert.alert('Gagal Keluar', res.error || 'Terjadi kesalahan saat keluar.');
      }
    };

    if (Platform.OS === 'web') {
      if (
        typeof window !== 'undefined' &&
        window.confirm(`Keluar dari akun ${activeName}?`)
      ) {
        void runLogout();
      }
    } else {
      Alert.alert(
        'Keluar dari Akun',
        `Apakah Anda yakin ingin keluar dari akun ${activeName}?`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Keluar', style: 'destructive', onPress: () => void runLogout() },
        ]
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flexContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {isDebugEnabled() ? (
        <ApiDiagnosticModal
          visible={isDiagnosticOpen}
          apiStatus={apiStatus}
          statusCode={statusCode}
          onClose={handleCloseDiagnostic}
          onSelectScenario={handleSelectScenario}
        />
      ) : null}

      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
          contentMaxWidth ? { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' } : null,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Profile Identity Card V2.0 (borderRadius: 24 + 3-col Stats) */}
        <View style={styles.profileHeroCard}>
          <View style={styles.profileRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{avatarInitials || 'PT'}</Text>
            </View>
            <View style={styles.profileInfoCol}>
              <Text style={styles.profileName} numberOfLines={1}>
                {activeName}
              </Text>
              <Text style={styles.profileGroupText} numberOfLines={1}>
                Petani HarianTani • {user?.email || 'petani@hariantani.id'}
              </Text>
            </View>
          </View>

          <View style={styles.profileStatsRow}>
            <View style={styles.profileStatCol}>
              <Text style={styles.profileStatVal}>{lahanList.length}</Text>
              <Text style={styles.profileStatLabel}>Lahan Aktif</Text>
            </View>
            <View style={styles.profileStatDivider} />
            <View style={styles.profileStatCol}>
              <Text style={styles.profileStatVal}>{totalLuasText}</Text>
              <Text style={styles.profileStatLabel}>Total Luas</Text>
            </View>
            <View style={styles.profileStatDivider} />
            <View style={styles.profileStatCol}>
              <Text style={styles.profileStatVal}>{jurnalBulanIniCount}</Text>
              <Text style={styles.profileStatLabel}>Jurnal Bulan Ini</Text>
            </View>
          </View>
        </View>

        {feedbackMessage ? (
          <View style={styles.feedbackBanner} accessibilityRole="alert">
            <MaterialCommunityIcons
              name="check-circle-outline"
              size={18}
              color={ThemeColors.primary}
            />
            <Text style={styles.feedbackText}>{feedbackMessage}</Text>
          </View>
        ) : null}

        {/* 2. Grup: Perangkat & Lapangan */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Perangkat & Lapangan</Text>
          <AppCard style={styles.sectionCard}>
            <Text style={styles.cardTitle}>Satuan panen bawaan</Text>
            <Text style={styles.cardSubtitle}>
              Otomatis dipilih saat mencatat hasil panen baru.
            </Text>

            <View style={styles.unitTrack}>
              {HARVEST_UNITS.map((unit) => {
                const isSelected = defaultUnit === unit.value;
                return (
                  <TouchableOpacity
                    key={unit.value}
                    style={[
                      styles.unitOption,
                      isSelected && styles.unitOptionActive,
                    ]}
                    onPress={() => void handleSelectUnit(unit.value)}
                    activeOpacity={0.8}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.unitOptionLabel,
                        isSelected && styles.unitOptionLabelActive,
                      ]}
                    >
                      {unit.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.divider} />

            <View style={styles.switchRow}>
              <View style={styles.switchTextCol}>
                <Text style={styles.cardTitle}>Mode ringkas</Text>
                <Text style={styles.switchSubtitle}>
                  Padatkan jarak antar kartu di Beranda.
                </Text>
              </View>
              <Switch
                value={compactMode}
                onValueChange={(val) => void handleToggleCompactMode(val)}
                trackColor={{
                  false: ThemeColors.outlineStrong,
                  true: ThemeColors.primary,
                }}
                thumbColor="#FFFFFF"
                accessibilityLabel="Aktifkan Mode Ringkas"
              />
            </View>

            <View style={styles.divider} />

            {/* Verifikasi Izin Notifikasi Perangkat Keras */}
            <View style={styles.notifHeaderRow}>
              <View style={styles.switchTextCol}>
                <Text style={styles.cardTitle}>Notifikasi perangkat</Text>
                <Text style={styles.switchSubtitle}>
                  {notifPermInfo?.granted
                    ? 'Izin OS aktif (channel Jadwal Perawatan siap).'
                    : notifPermInfo?.status === 'denied'
                      ? 'Izin ditolak di pengaturan perangkat.'
                      : 'Diperlukan untuk pengingat jadwal 06:00 WIB.'}
                </Text>
              </View>
              <View
                style={[
                  styles.notifBadge,
                  notifPermInfo?.granted
                    ? styles.notifBadgeGranted
                    : styles.notifBadgePending,
                ]}
              >
                <Text
                  style={[
                    styles.notifBadgeText,
                    notifPermInfo?.granted
                      ? styles.notifBadgeTextGranted
                      : styles.notifBadgeTextPending,
                  ]}
                >
                  {notifPermInfo?.granted
                    ? 'Diizinkan'
                    : notifPermInfo?.status === 'denied'
                      ? 'Ditolak'
                      : 'Belum Aktif'}
                </Text>
              </View>
            </View>

            <View style={styles.notifActionsRow}>
              {!notifPermInfo?.granted ? (
                <TouchableOpacity
                  style={styles.notifPrimaryAction}
                  onPress={() => void handleRequestNotifPermission()}
                  disabled={isCheckingNotif}
                  activeOpacity={0.85}
                >
                  <MaterialCommunityIcons
                    name="bell-ring-outline"
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={styles.notifPrimaryActionText}>
                    {notifPermInfo?.status === 'denied' &&
                    !notifPermInfo?.canAskAgain
                      ? 'Buka Pengaturan'
                      : 'Aktifkan Izin'}
                  </Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity
                style={[
                  styles.notifSecondaryAction,
                  notifPermInfo?.granted && styles.flexOne,
                ]}
                onPress={() => void handleTestLocalNotification()}
                disabled={isCheckingNotif}
                activeOpacity={0.85}
              >
                <MaterialCommunityIcons
                  name="bell-check-outline"
                  size={16}
                  color={ThemeColors.primary}
                />
                <Text style={styles.notifSecondaryActionText}>
                  Uji Notifikasi
                </Text>
              </TouchableOpacity>
            </View>
          </AppCard>
        </View>

        {/* 3. Grup: Akun & Data */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Akun & Data</Text>
          <AppCard style={styles.sectionCard}>
            <FormInput
              label="Nama tampilan"
              placeholder="Contoh: Budi Santoso"
              value={nameInput}
              onChangeText={(text) => {
                setNameDraft(text);
                if (nameError) setNameError(null);
              }}
              error={nameError}
              editable={!isSavingName}
              containerStyle={styles.inputSpacing}
            />

            <PrimaryButton
              title="Simpan Nama"
              onPress={() => void handleSaveName()}
              loading={isSavingName}
            />

            <View style={styles.divider} />

            <SecondaryButton
              title={isResetting ? 'Mereset...' : 'Reset ke Pengaturan Awal'}
              outlined
              disabled={isResetting}
              onPress={() => void handleResetPreferences()}
            />
          </AppCard>
        </View>

        {/* 4. Collapsible Academic & Diagnostic Tools (hanya tampil di development / debug build) */}
        {isDebugEnabled() ? (
        <View style={styles.sectionBlock}>
          <TouchableOpacity
            style={styles.diagnosticToggleCard}
            onPress={() => setShowDiagnostics((prev) => !prev)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Buka panel diagnostik dan demo perkuliahan"
          >
            <View style={styles.diagnosticToggleLeft}>
              <View style={styles.diagnosticIconBox}>
                <MaterialCommunityIcons
                  name="tune-variant"
                  size={18}
                  color={ThemeColors.primary}
                />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.cardTitle}>Diagnostik & Demo Perkuliahan</Text>
                <Text style={styles.switchSubtitle}>
                  Simulasi API, lifecycle, sensor akselerometer & performa
                </Text>
              </View>
            </View>
            <MaterialCommunityIcons
              name={showDiagnostics ? 'chevron-up' : 'chevron-down'}
              size={22}
              color={ThemeColors.textSecondary}
            />
          </TouchableOpacity>

          {showDiagnostics && (
            <View style={styles.diagnosticsBody}>
              {/* API Simulator Shortcut */}
              <AppCard style={styles.sectionCard}>
                <View style={styles.diagRowHeader}>
                  <View style={styles.flexOne}>
                    <Text style={styles.cardTitle}>Simulator REST API</Text>
                    <Text style={styles.cardSubtitle}>
                      Status saat ini: {apiStatus.toUpperCase()}
                      {statusCode ? ` (${statusCode})` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.openModalPill}
                    onPress={() => setIsDiagnosticOpen(true)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.openModalPillText}>Uji API</Text>
                  </TouchableOpacity>
                </View>
              </AppCard>

              {/* State Persistence (AsyncStorage) */}
              <AppCard style={styles.sectionCard}>
                <View style={styles.hydrationStatusBox}>
                  <View
                    style={[
                      styles.hydrationDot,
                      {
                        backgroundColor: isHydrated
                          ? ThemeColors.primary
                          : ThemeColors.warning,
                      },
                    ]}
                  />
                  <View style={styles.hydrationTextCol}>
                    <Text style={styles.hydrationStatusText}>
                      {isHydrated
                        ? 'AsyncStorage: Data preferensi dipulihkan'
                        : 'AsyncStorage: Memulihkan data...'}
                    </Text>
                    <Text style={styles.hydrationMetaText}>
                      Key: {PREFERENCES_STORAGE_KEY} •{' '}
                      {hasPersistedData ? 'Tersimpan persisten' : 'Default'}
                    </Text>
                  </View>
                </View>
              </AppCard>

              {/* App Lifecycle (AppState) */}
              <AppCard style={styles.sectionCard}>
                <View style={styles.lifecycleHeaderRow}>
                  <Text style={styles.cardTitle}>App Lifecycle (AppState)</Text>
                  <View
                    style={[
                      styles.lifecycleStatePill,
                      { backgroundColor: getAppStateAccent(appState).bgColor },
                    ]}
                  >
                    <View
                      style={[
                        styles.lifecycleDot,
                        { backgroundColor: getAppStateAccent(appState).dotColor },
                      ]}
                    />
                    <Text
                      style={[
                        styles.lifecycleStateText,
                        { color: getAppStateAccent(appState).textColor },
                      ]}
                    >
                      {appState}
                    </Text>
                  </View>
                </View>

                <Text style={styles.lifecycleMetaLabel}>
                  Terakhir background: {formatLifecycleTimestamp(lastBackgroundAt)}
                </Text>
                <Text style={styles.lifecycleMetaSub}>
                  Key: {LAST_BACKGROUND_STORAGE_KEY} • Antrean offline:{' '}
                  {pendingMutationCount}
                </Text>

                <View style={styles.lifecycleLogList}>
                  {lifecycleLogs.map((entry, idx) => {
                    const accent = getAppStateAccent(entry.state);
                    return (
                      <View
                        key={`${entry.state}-${entry.time}-${idx}`}
                        style={[
                          styles.lifecycleLogRow,
                          idx === lifecycleLogs.length - 1 &&
                            styles.lifecycleLogRowLast,
                        ]}
                      >
                        <View style={styles.lifecycleLogLeft}>
                          <View
                            style={[
                              styles.lifecycleDot,
                              { backgroundColor: accent.dotColor },
                            ]}
                          />
                          <Text style={styles.lifecycleLogState}>
                            {entry.state}
                          </Text>
                        </View>
                        <Text style={styles.lifecycleLogTime}>{entry.time}</Text>
                      </View>
                    );
                  })}
                </View>
              </AppCard>

              {/* Sensor Accelerometer */}
              <SensorDisplayCard onShakeRefresh={handleShakeRefresh} />

              {/* Performance Monitor */}
              <PerformanceMonitorCard cachedItemCount={cachedItemCount} />
            </View>
          )}
        </View>
        ) : null}

        {/* 5. Logout */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogout}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Keluar dari akun"
        >
          <MaterialCommunityIcons
            name="logout"
            size={18}
            color={ThemeColors.loss}
          />
          <Text style={styles.logoutBtnText}>Keluar dari Akun</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flexContainer: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  flexOne: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ThemeColors.background,
  },
  profileHeroCard: {
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.hero,
    padding: 20,
    gap: 16,
    ...Shadows.card,
  },
  profileGroupText: {
    fontSize: 12.5,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    marginTop: 2,
  },
  profileStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ThemeColors.surfaceVariant,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  profileStatCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  profileStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: ThemeColors.outline,
  },
  profileStatVal: {
    fontSize: 15,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.text,
    fontVariant: ['tabular-nums'],
  },
  profileStatLabel: {
    fontSize: 11,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
  },
  container: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.margin,
    paddingTop: 18,
  },
  profileCard: {
    marginVertical: 0,
    marginBottom: 20,
    padding: 16,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: ThemeColors.surfaceSageLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: ThemeColors.primary,
  },
  profileInfoCol: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  profileEmail: {
    fontSize: 13,
    color: ThemeColors.textSecondary,
    marginTop: 2,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ThemeColors.surfaceSageLight,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 16,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    color: ThemeColors.primaryDark,
    fontWeight: '500',
  },
  sectionBlock: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ThemeColors.text,
    marginBottom: 8,
  },
  sectionCard: {
    marginVertical: 0,
    padding: 16,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  cardSubtitle: {
    fontSize: 12.5,
    color: ThemeColors.textSecondary,
    marginTop: 2,
    marginBottom: 12,
  },
  inputSpacing: {
    marginBottom: 12,
  },
  unitTrack: {
    flexDirection: 'row',
    backgroundColor: ThemeColors.surfaceLow,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
  },
  unitOption: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitOptionActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  notifHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  notifBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  notifBadgeGranted: {
    backgroundColor: ThemeColors.surfaceSageLight,
  },
  notifBadgePending: {
    backgroundColor: ThemeColors.warningContainer,
  },
  notifBadgeText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  notifBadgeTextGranted: {
    color: ThemeColors.primaryDark,
  },
  notifBadgeTextPending: {
    color: ThemeColors.onWarningContainer,
  },
  notifActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifPrimaryAction: {
    flex: 1,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: ThemeColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  notifPrimaryActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  notifSecondaryAction: {
    flex: 1,
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    backgroundColor: ThemeColors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  notifSecondaryActionText: {
    fontSize: 13,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
  unitOptionLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: ThemeColors.textSecondary,
  },
  unitOptionLabelActive: {
    color: ThemeColors.text,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: ThemeColors.border,
    marginVertical: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchTextCol: {
    flex: 1,
  },
  switchSubtitle: {
    fontSize: 12.5,
    color: ThemeColors.textSecondary,
    marginTop: 2,
  },
  diagnosticToggleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  diagnosticToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  diagnosticIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: ThemeColors.surfaceSageLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diagnosticsBody: {
    marginTop: 10,
    gap: 12,
  },
  diagRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  openModalPill: {
    backgroundColor: ThemeColors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
  },
  openModalPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  hydrationStatusBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  hydrationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 5,
  },
  hydrationTextCol: {
    flex: 1,
  },
  hydrationStatusText: {
    fontSize: 13,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  hydrationMetaText: {
    fontSize: 12,
    color: ThemeColors.textSecondary,
    marginTop: 2,
  },
  lifecycleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  lifecycleStatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
    gap: 6,
  },
  lifecycleDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  lifecycleStateText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  lifecycleMetaLabel: {
    fontSize: 12.5,
    color: ThemeColors.text,
    fontWeight: '500',
  },
  lifecycleMetaSub: {
    fontSize: 11.5,
    color: ThemeColors.textSecondary,
    marginTop: 2,
    marginBottom: 10,
  },
  lifecycleLogList: {
    backgroundColor: ThemeColors.surfaceLow,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
  },
  lifecycleLogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: ThemeColors.border,
  },
  lifecycleLogRowLast: {
    borderBottomWidth: 0,
  },
  lifecycleLogLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lifecycleLogState: {
    fontSize: 12.5,
    fontWeight: '500',
    color: ThemeColors.text,
  },
  lifecycleLogTime: {
    fontSize: 11.5,
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  logoutBtn: {
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  logoutBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: ThemeColors.loss,
  },
});

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppStateStatus,
  KeyboardAvoidingView,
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
import { AppCard } from '../components/AppCard';
import { FormInput } from '../components/FormInput';
import { PrimaryButton } from '../components/PrimaryButton';
import { SecondaryButton } from '../components/SecondaryButton';
import { Radius, Spacing, ThemeColors } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  HarvestUnit,
  PREFERENCES_STORAGE_KEY,
  usePreferences,
} from '../context/PreferencesContext';
import { LAST_BACKGROUND_STORAGE_KEY } from '../hooks/useAppLifecycle';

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
      dotColor: ThemeColors.primaryLight,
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
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated, isLoading, updateProfileName, logout } = useAuth();
  const { appState, lastBackgroundAt, lifecycleLogs, pendingMutationCount } =
    useAppContext();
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

  const nameInput = nameDraft ?? displayName;

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={ThemeColors.primaryContainer} />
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
      setFeedbackMessage(
        'Nama tampilan berhasil disimpan & langsung tersinkronisasi di Beranda.'
      );
    } catch {
      setNameError('Gagal menyimpan nama tampilan. Silakan coba lagi.');
    } finally {
      setIsSavingName(false);
    }
  };

  const handleSelectUnit = async (unit: HarvestUnit) => {
    setFeedbackMessage(null);
    await updatePreferences({ defaultUnit: unit });
    setFeedbackMessage(`Satuan panen default diperbarui ke "${unit}".`);
  };

  const handleToggleCompactMode = async (enabled: boolean) => {
    setFeedbackMessage(null);
    await updatePreferences({ compactMode: enabled });
    setFeedbackMessage(
      enabled
        ? 'Mode Ringkas diaktifkan dan disimpan ke AsyncStorage.'
        : 'Mode Ringkas dinonaktifkan dan disimpan ke AsyncStorage.'
    );
  };

  const handleResetPreferences = async () => {
    setNameError(null);
    setFeedbackMessage(null);
    setIsResetting(true);
    try {
      await resetPreferences();
      setNameDraft(null);
      setFeedbackMessage(
        'Preferensi berhasil direset ke nilai awal (key ht_user_preferences dibersihkan).'
      );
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
        'Konfirmasi Keluar',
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
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 20) + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Ringkasan Profil Akun */}
        <AppCard style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{avatarInitials || 'PT'}</Text>
            </View>
            <View style={styles.profileInfoCol}>
              <Text style={styles.profileName} numberOfLines={1}>
                {activeName}
              </Text>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {user?.email || 'petani@hariantani.id'}
              </Text>
              <View style={styles.profileBadgesRow}>
                <View style={styles.infoBadge}>
                  <MaterialCommunityIcons
                    name="scale"
                    size={12}
                    color={ThemeColors.primary}
                  />
                  <Text style={styles.infoBadgeText}>Satuan: {defaultUnit}</Text>
                </View>
                <View style={styles.infoBadge}>
                  <MaterialCommunityIcons
                    name="view-compact-outline"
                    size={12}
                    color={ThemeColors.primary}
                  />
                  <Text style={styles.infoBadgeText}>
                    {compactMode ? 'Mode Ringkas' : 'Mode Normal'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </AppCard>

        {/* Feedback Banner */}
        {feedbackMessage ? (
          <View style={styles.feedbackBanner} accessibilityRole="alert">
            <MaterialCommunityIcons
              name="check-circle-outline"
              size={18}
              color={ThemeColors.primaryLight}
            />
            <Text style={styles.feedbackText}>{feedbackMessage}</Text>
          </View>
        ) : null}

        {/* 2. Form Edit Nama Tampilan (Global State + Persistence) */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>IDENTITAS TAMPILAN</Text>
          <AppCard style={styles.sectionCard}>
            <Text style={styles.cardTitle}>Edit Nama Tampilan</Text>
            <Text style={styles.cardSubtitle}>
              Perubahan nama langsung diperbarui di Header dan Beranda serta tersimpan
              otomatis di perangkat.
            </Text>

            <FormInput
              label="Nama Tampilan"
              placeholder="Contoh: Pak Budi Santoso"
              value={nameInput}
              onChangeText={(text) => {
                setNameDraft(text);
                if (nameError) setNameError(null);
              }}
              error={nameError}
              editable={!isSavingName}
              leftIcon={
                <MaterialCommunityIcons
                  name="account-edit-outline"
                  size={19}
                  color={ThemeColors.textSecondary}
                />
              }
              containerStyle={styles.inputSpacing}
            />

            <PrimaryButton
              title="Simpan Nama Tampilan"
              onPress={() => void handleSaveName()}
              loading={isSavingName}
              leftIcon={
                <MaterialCommunityIcons
                  name="content-save-outline"
                  size={18}
                  color="#FFFFFF"
                />
              }
            />
          </AppCard>
        </View>

        {/* 3. Preferensi Aplikasi (Satuan Panen Default & Mode Ringkas) */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>PREFERENSI OPERASIONAL</Text>
          <AppCard style={styles.sectionCard}>
            <Text style={styles.cardTitle}>Satuan Panen Default</Text>
            <Text style={styles.cardSubtitle}>
              Digunakan otomatis sebagai satuan bawaan pada pencatatan hasil panen.
            </Text>

            <View style={styles.unitRow}>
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
                    <Text
                      style={[
                        styles.unitOptionDesc,
                        isSelected && styles.unitOptionDescActive,
                      ]}
                    >
                      {unit.desc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.divider} />

            <View style={styles.switchRow}>
              <View style={styles.switchTextCol}>
                <Text style={styles.cardTitle}>Mode Ringkas</Text>
                <Text style={styles.switchSubtitle}>
                  Mengurangi jarak antar kartu di Beranda agar lebih banyak ringkasan
                  terlihat dalam satu layar.
                </Text>
              </View>
              <Switch
                value={compactMode}
                onValueChange={(val) => void handleToggleCompactMode(val)}
                trackColor={{ false: '#CBD5E1', true: ThemeColors.primaryLight }}
                thumbColor="#FFFFFF"
                accessibilityLabel="Aktifkan Mode Ringkas"
              />
            </View>
          </AppCard>
        </View>

        {/* 4. Status Hydration & Reset Preferensi (Pengujian State Persistence) */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>STATE PERSISTENCE (ASYNCSTORAGE)</Text>
          <AppCard style={styles.sectionCard}>
            <View style={styles.hydrationStatusBox}>
              <View
                style={[
                  styles.hydrationDot,
                  {
                    backgroundColor: isHydrated
                      ? ThemeColors.primaryLight
                      : ThemeColors.warning,
                  },
                ]}
              />
              <View style={styles.hydrationTextCol}>
                <Text style={styles.hydrationStatusText}>
                  {isHydrated
                    ? 'Status Hydration: Data dipulihkan dari AsyncStorage'
                    : 'Status Hydration: Memulihkan data dari AsyncStorage...'}
                </Text>
                <Text style={styles.hydrationMetaText}>
                  Storage key: {PREFERENCES_STORAGE_KEY} •{' '}
                  {hasPersistedData
                    ? 'Preferensi kustom tersimpan persisten'
                    : 'Menggunakan nilai default bawaan'}
                </Text>
              </View>
            </View>

            <SecondaryButton
              title={isResetting ? 'Mereset Preferensi...' : 'Reset Preferensi'}
              outlined
              disabled={isResetting}
              onPress={() => void handleResetPreferences()}
              leftIcon={
                <MaterialCommunityIcons
                  name="restore"
                  size={18}
                  color={ThemeColors.text}
                />
              }
            />
          </AppCard>
        </View>

        {/* 5. Panel Bukti App Lifecycle (AppState) untuk Demo Week 12 Task 03 */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionLabel}>APP LIFECYCLE (APPSTATE)</Text>
          <AppCard style={styles.sectionCard}>
            <View style={styles.lifecycleHeaderRow}>
              <Text style={styles.cardTitle}>Status App Lifecycle (AppState)</Text>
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

            <View style={styles.lifecycleMetaBox}>
              <View style={styles.lifecycleMetaRow}>
                <MaterialCommunityIcons
                  name="history"
                  size={15}
                  color={ThemeColors.textSecondary}
                />
                <View style={styles.lifecycleMetaCol}>
                  <Text style={styles.lifecycleMetaLabel}>
                    Terakhir masuk background:
                  </Text>
                  <Text style={styles.lifecycleMetaValue}>
                    {formatLifecycleTimestamp(lastBackgroundAt)}
                  </Text>
                  <Text style={styles.lifecycleMetaSub}>
                    Key: {LAST_BACKGROUND_STORAGE_KEY} • Antrean offline:{' '}
                    {pendingMutationCount}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.lifecycleLogsHeading}>
              Riwayat Transisi Terakhir ({lifecycleLogs.length}/5)
            </Text>

            <View style={styles.lifecycleLogList}>
              {lifecycleLogs.map((entry, idx) => {
                const accent = getAppStateAccent(entry.state);
                return (
                  <View
                    key={`${entry.state}-${entry.time}-${idx}`}
                    style={[
                      styles.lifecycleLogRow,
                      idx === lifecycleLogs.length - 1 && styles.lifecycleLogRowLast,
                    ]}
                  >
                    <View style={styles.lifecycleLogLeft}>
                      <View
                        style={[
                          styles.lifecycleDot,
                          { backgroundColor: accent.dotColor },
                        ]}
                      />
                      <Text style={styles.lifecycleLogState}>{entry.state}</Text>
                      {idx === 0 ? (
                        <Text style={styles.lifecycleLogLatestTag}>terbaru</Text>
                      ) : null}
                    </View>
                    <Text style={styles.lifecycleLogTime}>{entry.time}</Text>
                  </View>
                );
              })}
            </View>

            <Text style={styles.lifecycleDemoHint}>
              Tip demo: berpindahlah ke aplikasi lain (background) lalu kembali ke
              HarianTani-App untuk melihat log transisi dan sinkronisasi foreground
              secara real-time.
            </Text>
          </AppCard>
        </View>

        {/* 6. Aksi Keluar Akun */}
        <TouchableOpacity
          style={styles.logoutCardBtn}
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
          <Text style={styles.logoutCardText}>Keluar dari Akun HarianTani</Text>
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
  container: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ThemeColors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.margin,
    paddingTop: Spacing.md,
    gap: 14,
  },
  profileCard: {
    marginVertical: 0,
    padding: Spacing.md,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarCircle: {
    width: 54,
    height: 54,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surfaceSageLight,
    borderWidth: 1,
    borderColor: '#A7F3D0',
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
    fontSize: 18,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  profileEmail: {
    fontSize: 13,
    color: ThemeColors.textSecondary,
    marginTop: 2,
  },
  profileBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  infoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ThemeColors.surfaceLow,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  infoBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ThemeColors.surfaceSageLight,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: ThemeColors.primaryDark,
    lineHeight: 18,
  },
  sectionBlock: {
    gap: 6,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: ThemeColors.textSecondary,
    letterSpacing: 0.6,
    paddingHorizontal: 2,
  },
  sectionCard: {
    marginVertical: 0,
    padding: Spacing.md,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  cardSubtitle: {
    fontSize: 13,
    color: ThemeColors.textSecondary,
    marginTop: 4,
    marginBottom: 14,
    lineHeight: 19,
  },
  inputSpacing: {
    marginBottom: 12,
  },
  unitRow: {
    flexDirection: 'row',
    gap: 8,
  },
  unitOption: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  unitOptionActive: {
    borderColor: ThemeColors.primaryLight,
    backgroundColor: ThemeColors.primaryLight,
  },
  unitOptionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  unitOptionLabelActive: {
    color: '#FFFFFF',
  },
  unitOptionDesc: {
    fontSize: 11,
    color: ThemeColors.textSecondary,
    marginTop: 2,
  },
  unitOptionDescActive: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  divider: {
    height: 1,
    backgroundColor: ThemeColors.border,
    marginVertical: 16,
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
    fontSize: 13,
    color: ThemeColors.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  hydrationStatusBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: ThemeColors.surfaceLow,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 14,
  },
  hydrationDot: {
    width: 10,
    height: 10,
    borderRadius: Radius.full,
    marginTop: 4,
  },
  hydrationTextCol: {
    flex: 1,
  },
  hydrationStatusText: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeColors.text,
    lineHeight: 19,
  },
  hydrationMetaText: {
    fontSize: 12,
    color: ThemeColors.textSecondary,
    marginTop: 2,
    lineHeight: 17,
  },
  lifecycleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  lifecycleStatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: ThemeColors.border,
  },
  lifecycleDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.full,
  },
  lifecycleStateText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'lowercase',
  },
  lifecycleMetaBox: {
    backgroundColor: ThemeColors.surfaceLow,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 12,
  },
  lifecycleMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  lifecycleMetaCol: {
    flex: 1,
  },
  lifecycleMetaLabel: {
    fontSize: 12,
    color: ThemeColors.textSecondary,
    fontWeight: '500',
  },
  lifecycleMetaValue: {
    fontSize: 13,
    fontWeight: '700',
    color: ThemeColors.text,
    marginTop: 2,
  },
  lifecycleMetaSub: {
    fontSize: 11,
    color: ThemeColors.textSecondary,
    marginTop: 3,
  },
  lifecycleLogsHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeColors.textSecondary,
    marginBottom: 8,
  },
  lifecycleLogList: {
    borderWidth: 1,
    borderColor: ThemeColors.border,
    borderRadius: Radius.md,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  lifecycleLogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: ThemeColors.borderLight,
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
    fontSize: 13,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  lifecycleLogLatestTag: {
    fontSize: 10,
    fontWeight: '600',
    color: ThemeColors.primaryLight,
    backgroundColor: ThemeColors.surfaceSageLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  lifecycleLogTime: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  lifecycleDemoHint: {
    fontSize: 12,
    color: ThemeColors.textSecondary,
    marginTop: 10,
    lineHeight: 17,
  },
  logoutCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: Radius.md,
    paddingVertical: 14,
  },
  logoutCardText: {
    fontSize: 14,
    fontWeight: '600',
    color: ThemeColors.loss,
  },
});

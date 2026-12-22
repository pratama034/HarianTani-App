import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  FontFamilies,
  Radius,
  Shadows,
  Spacing,
  ThemeColors,
} from '../../constants/theme';
import { useAppContext } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { useAccelerometer } from '../../hooks/useAccelerometer';
import {
  getNotificationPermissionInfo,
  requestNotificationPermission,
  sendLocalTestNotification,
} from '../../services/notifications';
import { calculateHstDays, formatRupiah } from '../../utils/formatters';
import { recordRender } from '../../utils/perfRegistry';

type CropFilter = 'Semua' | 'Padi' | 'Jagung' | 'Palawija';

const CROP_FILTERS: CropFilter[] = ['Semua', 'Padi', 'Jagung', 'Palawija'];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

export default function BerandaScreen() {
  recordRender('BerandaScreen');

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    lahanList,
    jadwalList,
    jurnalList,
    panenList,
    toggleJadwalSelesai,
    isLoading,
    error,
    apiStatus,
    statusCode,
    refetchAll,
  } = useAppContext();
  const { user } = useAuth();
  const { displayName, compactMode } = usePreferences();

  const resolvedDisplayName = displayName.trim() || user?.name || 'Petani';
  const avatarInitials =
    resolvedDisplayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'PT';

  const [refreshing, setRefreshing] = useState(false);
  const [weatherTemp, setWeatherTemp] = useState<number>(28);
  const [searchQuery, setSearchQuery] = useState('');
  const [cropFilter, setCropFilter] = useState<CropFilter>('Semua');

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  const handleShakeRefresh = useCallback(async () => {
    if (refreshing) return;
    setWeatherTemp((prev) => (prev === 28 ? 27 : prev === 27 ? 29 : 28));
    await onRefresh();
  }, [refreshing, onRefresh]);

  // Headless Shake-to-Refresh (> 1.78g) di background tanpa UI koordinat mentah
  useAccelerometer({
    onShake: handleShakeRefresh,
    headless: true,
  });

  const handleNotificationPress = useCallback(() => {
    void (async () => {
      const info = await getNotificationPermissionInfo();

      if (!info.granted) {
        if (!info.canAskAgain && Platform.OS !== 'web') {
          Alert.alert(
            'Izin Notifikasi Belum Aktif',
            'Izin notifikasi perangkat sedang nonaktif. Aktifkan di Pengaturan perangkat agar pengingat perawatan dapat muncul.',
            [
              { text: 'Nanti', style: 'cancel' },
              {
                text: 'Buka Pengaturan',
                onPress: () => void Linking.openSettings(),
              },
            ]
          );
          return;
        }

        Alert.alert(
          'Aktifkan Notifikasi Perangkat',
          'Izinkan HarianTani mengirim pengingat perawatan tanaman pada pukul 06:00 WIB.',
          [
            { text: 'Nanti', style: 'cancel' },
            {
              text: 'Izinkan Sekarang',
              onPress: () => {
                void requestNotificationPermission().then((granted) => {
                  Alert.alert(
                    granted ? 'Notifikasi Aktif' : 'Izin Belum Diberikan',
                    granted
                      ? 'Perangkat siap menerima notifikasi jadwal perawatan.'
                      : 'Anda dapat mengaktifkannya kapan saja di halaman Profil.'
                  );
                });
              },
            },
          ]
        );
        return;
      }

      Alert.alert(
        'Notifikasi Aktif',
        `• Izin perangkat: Diizinkan\n• Cuaca saat ini ${weatherTemp}°C Cerah\n• ${lahanList.length} petak lahan terdaftar`,
        [
          {
            text: 'Uji Notifikasi',
            onPress: () => {
              void sendLocalTestNotification();
            },
          },
          { text: 'Tutup', style: 'cancel' },
        ]
      );
    })();
  }, [weatherTemp, lahanList.length]);

  const handleCycleFilter = useCallback(() => {
    setCropFilter((prev) => {
      const idx = CROP_FILTERS.indexOf(prev);
      return CROP_FILTERS[(idx + 1) % CROP_FILTERS.length];
    });
  }, []);

  const lahanNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of lahanList) {
      map.set(l.id, l.nama);
    }
    return map;
  }, [lahanList]);

  const { jadwalHariIni, filteredJadwalHariIni, tugasSelesai, tugasBelumSelesai } =
    useMemo(() => {
      const todayIso = new Date().toISOString().split('T')[0];
      const todayTasks = jadwalList.filter((j) => j.tanggal === todayIso);
      let done = 0;
      for (const t of todayTasks) {
        if (t.selesai) done += 1;
      }

      const q = searchQuery.trim().toLowerCase();
      const filtered = q
        ? todayTasks.filter((t) => {
            const lahanName = (lahanNameMap.get(t.idLahan) || '').toLowerCase();
            return (
              t.kegiatan.toLowerCase().includes(q) || lahanName.includes(q)
            );
          })
        : todayTasks;

      return {
        jadwalHariIni: todayTasks,
        filteredJadwalHariIni: filtered,
        tugasSelesai: done,
        tugasBelumSelesai: todayTasks.length - done,
      };
    }, [jadwalList, searchQuery, lahanNameMap]);

  const kasUsaha = useMemo(() => {
    const totalPendapatan = panenList.reduce(
      (acc, curr) => acc + curr.jumlah * curr.hargaJual,
      0
    );
    const totalBiaya = jurnalList.reduce((acc, curr) => acc + curr.biaya, 0);
    return totalPendapatan - totalBiaya;
  }, [panenList, jurnalList]);

  const filteredLahanList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lahanList.filter((l) => {
      if (cropFilter !== 'Semua') {
        const lower = l.tanaman.toLowerCase();
        if (cropFilter === 'Padi' && !lower.includes('padi')) return false;
        if (cropFilter === 'Jagung' && !lower.includes('jagung')) return false;
        if (
          cropFilter === 'Palawija' &&
          (lower.includes('padi') || lower.includes('jagung'))
        ) {
          return false;
        }
      }
      if (q) {
        return (
          l.nama.toLowerCase().includes(q) ||
          l.tanaman.toLowerCase().includes(q) ||
          (l.address || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [lahanList, cropFilter, searchQuery]);

  const featuredLahan = filteredLahanList[0] ?? lahanList[0];
  const totalCycleDays = featuredLahan?.tanaman.toLowerCase().includes('jagung')
    ? 95
    : 115;

  const { hstDays, hstPercent, sisaHari } = useMemo(() => {
    const days = calculateHstDays(featuredLahan?.tanggalTanam, 1);
    const pct = Math.min(
      100,
      Math.max(8, Math.round((days / totalCycleDays) * 100))
    );
    return {
      hstDays: days,
      hstPercent: pct,
      sisaHari: Math.max(0, totalCycleDays - days),
    };
  }, [featuredLahan?.tanggalTanam, totalCycleDays]);

  if (isLoading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ThemeColors.primary} />
        <Text style={styles.loadingText}>Memuat ringkasan lapangan...</Text>
      </View>
    );
  }

  const hasDataInMemory =
    lahanList.length > 0 ||
    jadwalList.length > 0 ||
    jurnalList.length > 0 ||
    panenList.length > 0;

  if (error && !hasDataInMemory) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 16) + 12,
            paddingBottom: 112,
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[ThemeColors.primary]}
            tintColor={ThemeColors.primary}
          />
        }
      >
        <ErrorState
          type={
            apiStatus === 'offline'
              ? 'offline'
              : apiStatus === 'timeout'
                ? 'timeout'
                : 'error'
          }
          statusCode={statusCode}
          message={error}
          onRetry={onRefresh}
          isRetrying={refreshing}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.scrollContent,
        {
          paddingTop: Math.max(insets.top, 16) + 10,
          paddingBottom: Math.max(insets.bottom, 16) + 112,
        },
        compactMode && { gap: 14 },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          colors={[ThemeColors.primary]}
          tintColor={ThemeColors.primary}
        />
      }
    >
      {/* 1. Compact Header (Avatar -> /profil, Weather Greeting, Bell) */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.headerLeft}
          onPress={() => router.push('/profil' as Href)}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Buka profil petani"
        >
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>{avatarInitials}</Text>
          </View>
          <View style={styles.greetingCol}>
            <Text style={styles.weatherGreetingText} numberOfLines={1}>
              {getTimeGreeting()} • {weatherTemp}°C Cerah
            </Text>
            <Text style={styles.userNameText} numberOfLines={1}>
              {resolvedDisplayName}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.bellButton}
          onPress={handleNotificationPress}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Notifikasi ringkasan lapangan"
        >
          <MaterialCommunityIcons
            name="bell-outline"
            size={21}
            color={ThemeColors.text}
          />
          <View style={styles.bellDot} />
        </TouchableOpacity>
      </View>

      {/* Network Error Banner */}
      {error && hasDataInMemory && (
        <ErrorState
          compact
          type={
            apiStatus === 'offline'
              ? 'offline'
              : apiStatus === 'timeout'
                ? 'timeout'
                : 'error'
          }
          statusCode={statusCode}
          message={error}
          onRetry={onRefresh}
          isRetrying={refreshing}
        />
      )}

      {/* 2. Pill Search Bar + Circular Filter Button */}
      <View style={styles.searchFilterRow}>
        <View style={styles.searchPill}>
          <MaterialCommunityIcons
            name="magnify"
            size={20}
            color={ThemeColors.textSecondary}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari lahan atau agenda..."
            placeholderTextColor={ThemeColors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Hapus pencarian"
            >
              <MaterialCommunityIcons
                name="close-circle"
                size={18}
                color={ThemeColors.textMuted}
              />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[
            styles.filterCircleBtn,
            cropFilter !== 'Semua' && styles.filterCircleBtnActive,
          ]}
          onPress={handleCycleFilter}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`Filter komoditas: ${cropFilter}`}
        >
          <MaterialCommunityIcons
            name="tune-variant"
            size={20}
            color={
              cropFilter !== 'Semua' ? ThemeColors.onPrimary : ThemeColors.text
            }
          />
        </TouchableOpacity>
      </View>

      {/* Horizontal Commodity Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScrollContent}
      >
        {CROP_FILTERS.map((chip) => {
          const active = cropFilter === chip;
          return (
            <TouchableOpacity
              key={chip}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setCropFilter(chip)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                ]}
              >
                {chip}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* 3. Hero Financial Card (LinearGradient #143324 -> #1B6B43 -> #238253) */}
      <LinearGradient
        colors={[
          ThemeColors.primaryDark,
          ThemeColors.primary,
          ThemeColors.primaryLight,
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <View style={styles.heroTopRow}>
          <Text style={styles.heroLabel}>Estimasi Kas Bersih</Text>
          <View
            style={[
              styles.heroStatusPill,
              kasUsaha < 0 && styles.heroStatusPillLoss,
            ]}
          >
            <Text style={styles.heroStatusText}>
              {kasUsaha >= 0 ? 'Surplus' : 'Defisit'}
            </Text>
          </View>
        </View>

        <Text
          style={styles.heroCashValue}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatRupiah(kasUsaha)}
        </Text>

        <View style={styles.heroMetricsRow}>
          <TouchableOpacity
            style={styles.heroMetricItem}
            onPress={() => router.push('/(tabs)/lahan')}
            activeOpacity={0.8}
          >
            <Text style={styles.heroMetricLabel}>Lahan Aktif</Text>
            <Text style={styles.heroMetricValue}>
              {lahanList.length} Petak
            </Text>
          </TouchableOpacity>

          <View style={styles.heroMetricDivider} />

          <TouchableOpacity
            style={styles.heroMetricItem}
            onPress={() => router.push('/(tabs)/jadwal')}
            activeOpacity={0.8}
          >
            <Text style={styles.heroMetricLabel}>Tugas Hari Ini</Text>
            <Text style={styles.heroMetricValue}>
              {tugasBelumSelesai > 0
                ? `${tugasBelumSelesai} Tersisa`
                : jadwalHariIni.length > 0
                  ? 'Semua Selesai'
                  : '0 Agenda'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.heroCtaButton}
          onPress={() => router.push('/(tabs)/panen')}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel="Catat Panen"
        >
          <MaterialCommunityIcons
            name="sprout"
            size={18}
            color={ThemeColors.primary}
          />
          <Text style={styles.heroCtaText}>Catat Panen</Text>
        </TouchableOpacity>
      </LinearGradient>

      {/* 4. Seksi Lahan Utama */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Lahan Utama</Text>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/lahan')}
            activeOpacity={0.7}
          >
            <Text style={styles.sectionLinkText}>
              Lihat semua ({lahanList.length})
            </Text>
          </TouchableOpacity>
        </View>

        {featuredLahan ? (
          <TouchableOpacity
            style={styles.featuredPlotCard}
            onPress={() => router.push(`/lahan/${featuredLahan.id}` as Href)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Buka detail lahan utama ${featuredLahan.nama}`}
          >
            <View style={styles.featuredTopRow}>
              <View style={styles.featuredTitleCol}>
                <Text style={styles.featuredPlotName} numberOfLines={1}>
                  {featuredLahan.nama}
                </Text>
                <Text style={styles.featuredCropMeta} numberOfLines={1}>
                  {featuredLahan.tanaman} • {featuredLahan.luas}
                </Text>
              </View>

              <View style={styles.hstBadge}>
                <Text style={styles.hstBadgeText}>Hari ke-{hstDays}</Text>
              </View>
            </View>

            <View style={styles.hstTrack}>
              <View style={[styles.hstFill, { width: `${hstPercent}%` }]} />
            </View>

            <View style={styles.hstBottomRow}>
              <Text style={styles.hstCaption}>
                {sisaHari} hari menuju panen
              </Text>
              <Text style={styles.hstPercentText}>{hstPercent}%</Text>
            </View>
          </TouchableOpacity>
        ) : (
          <View style={styles.whiteCard}>
            <EmptyState
              iconName="sprout-outline"
              title="Belum ada petak lahan"
              description="Tambahkan lahan pertama Anda pada tab Lahan untuk memantau siklus tanam."
            />
          </View>
        )}
      </View>

      {/* 5. Seksi Agenda Hari Ini */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Agenda Hari Ini</Text>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/jadwal')}
            activeOpacity={0.7}
          >
            <Text style={styles.sectionLinkText}>
              {tugasSelesai}/{jadwalHariIni.length} tuntas
            </Text>
          </TouchableOpacity>
        </View>

        {filteredJadwalHariIni.length === 0 ? (
          <View style={styles.whiteCard}>
            <EmptyState
              iconName="calendar-check-outline"
              title="Belum ada agenda hari ini"
              description="Tambahkan jadwal perawatan di tab Jadwal bila diperlukan."
            />
          </View>
        ) : (
          <View style={styles.taskCardList}>
            {filteredJadwalHariIni.map((jadwal, idx) => {
              const lahanName =
                lahanNameMap.get(jadwal.idLahan) || 'Petak Lahan';
              const isLast = idx === filteredJadwalHariIni.length - 1;
              return (
                <TouchableOpacity
                  key={jadwal.id}
                  style={[styles.taskRow, !isLast && styles.taskRowBorder]}
                  onPress={() => toggleJadwalSelesai(jadwal.id)}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel={`Tandai tugas ${jadwal.kegiatan}`}
                >
                  <View
                    style={[
                      styles.taskCheckCircle,
                      jadwal.selesai && styles.taskCheckCircleDone,
                    ]}
                  >
                    {jadwal.selesai && (
                      <MaterialCommunityIcons
                        name="check"
                        size={13}
                        color="#FFFFFF"
                      />
                    )}
                  </View>

                  <View style={styles.taskTextCol}>
                    <Text
                      style={[
                        styles.taskItemTitle,
                        jadwal.selesai && styles.taskItemTitleDone,
                      ]}
                      numberOfLines={1}
                    >
                      {jadwal.kegiatan}
                    </Text>
                    <Text style={styles.taskItemSub} numberOfLines={1}>
                      {lahanName}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.taskTimeText,
                      jadwal.selesai && styles.taskTimeTextDone,
                    ]}
                  >
                    {jadwal.waktu} WIB
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ThemeColors.background,
    padding: Spacing.xl,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13.5,
    fontFamily: FontFamilies.bodyMedium,
    color: ThemeColors.textSecondary,
  },
  container: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.margin,
    gap: 18,
  },
  // Compact Header
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surfaceSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.primary,
  },
  greetingCol: {
    flex: 1,
  },
  weatherGreetingText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    lineHeight: 16,
  },
  userNameText: {
    fontSize: 18,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.text,
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  bellButton: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surface,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 7,
    height: 7,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.primary,
  },
  // Search & Filter
  searchFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchPill: {
    flex: 1,
    height: 46,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surface,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.text,
    paddingVertical: 0,
  },
  filterCircleBtn: {
    width: 46,
    height: 46,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surface,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCircleBtnActive: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  chipsScrollContent: {
    gap: 8,
    paddingRight: 4,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surface,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
  },
  filterChipActive: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
  },
  filterChipTextActive: {
    color: ThemeColors.onPrimary,
  },
  // Hero Financial Card
  heroCard: {
    borderRadius: Radius.hero,
    padding: 20,
    gap: 14,
    ...Shadows.hero,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroLabel: {
    fontSize: 13,
    fontFamily: FontFamilies.bodyMedium,
    color: 'rgba(255, 255, 255, 0.82)',
  },
  heroStatusPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  heroStatusPillLoss: {
    backgroundColor: 'rgba(220, 38, 38, 0.35)',
  },
  heroStatusText: {
    fontSize: 11,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  heroCashValue: {
    fontSize: 32,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    lineHeight: 38,
    letterSpacing: -0.5,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: Radius.lg,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  heroMetricItem: {
    flex: 1,
    gap: 2,
  },
  heroMetricDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    marginHorizontal: 12,
  },
  heroMetricLabel: {
    fontSize: 11,
    fontFamily: FontFamilies.bodyRegular,
    color: 'rgba(255, 255, 255, 0.75)',
  },
  heroMetricValue: {
    fontSize: 14,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },
  heroCtaButton: {
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  heroCtaText: {
    fontSize: 14,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
  // Sections
  sectionBlock: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.2,
  },
  sectionLinkText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
  // Featured Plot Card
  featuredPlotCard: {
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.card,
    padding: 16,
    gap: 12,
    ...Shadows.card,
  },
  featuredTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  featuredTitleCol: {
    flex: 1,
    gap: 2,
  },
  featuredPlotName: {
    fontSize: 16,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  featuredCropMeta: {
    fontSize: 13,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  hstBadge: {
    backgroundColor: ThemeColors.surfaceSage,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  hstBadgeText: {
    fontSize: 11,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  hstTrack: {
    height: 7,
    backgroundColor: ThemeColors.surfaceSage,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  hstFill: {
    height: '100%',
    backgroundColor: ThemeColors.primary,
    borderRadius: Radius.full,
  },
  hstBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hstCaption: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
  },
  hstPercentText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  // Tasks
  whiteCard: {
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.lg,
    padding: 16,
    ...Shadows.card,
  },
  taskCardList: {
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    ...Shadows.card,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  taskRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: ThemeColors.outline,
  },
  taskCheckCircle: {
    width: 22,
    height: 22,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: ThemeColors.outlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  taskCheckCircleDone: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  taskTextCol: {
    flex: 1,
    gap: 2,
  },
  taskItemTitle: {
    fontSize: 14,
    fontFamily: FontFamilies.displaySemiBold,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  taskItemTitleDone: {
    textDecorationLine: 'line-through',
    color: ThemeColors.textMuted,
  },
  taskItemSub: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
  },
  taskTimeText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  taskTimeTextDone: {
    color: ThemeColors.textMuted,
  },
});

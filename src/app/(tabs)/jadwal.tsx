import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, Radius, Spacing, Shadows } from '../../constants/theme';
import { Jadwal, useAppContext } from '../../context/AppContext';
import { scheduleJadwalNotification } from '../../services/notifications';
import { recordRender } from '../../utils/perfRegistry';
import { AppCard } from '../../components/AppCard';
import { FormModal } from '../../components/FormModal';
import { FormInput } from '../../components/FormInput';
import { JadwalTaskCard } from '../../components/JadwalTaskCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';

type FilterType = 'Semua' | 'Hari Ini' | 'Tertunda' | 'Selesai';

const DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function buildCurrentWeekDays(): { day: string; date: string; iso: string }[] {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Min, 1 = Sen, ...
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const dayNum = String(d.getDate()).padStart(2, '0');
    return {
      day: DAY_NAMES_ID[d.getDay()],
      date: String(d.getDate()),
      iso: `${year}-${month}-${dayNum}`,
    };
  });
}

export default function JadwalScreen() {
  recordRender('JadwalScreen');

  const insets = useSafeAreaInsets();
  const {
    jadwalList,
    lahanList,
    addJadwal,
    toggleJadwalSelesai,
    isLoading,
    error,
    apiStatus,
    statusCode,
    isSimulationActive,
    refetchAll,
  } = useAppContext();

  const weekDays = useMemo(() => buildCurrentWeekDays(), []);
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const [filter, setFilter] = useState<FilterType>('Semua');
  const [selectedParcelId, setSelectedParcelId] = useState<string>('all');
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayStr);
  const [isAdding, setIsAdding] = useState(false);

  const [waktu, setWaktu] = useState('');
  const [kegiatan, setKegiatan] = useState('');
  const [selectedLahanId, setSelectedLahanId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  const eventDatesSet = useMemo(() => {
    const set = new Set<string>();
    for (const j of jadwalList) {
      set.add(j.tanggal);
    }
    return set;
  }, [jadwalList]);

  const lahanNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of lahanList) {
      map.set(l.id, l.nama);
    }
    return map;
  }, [lahanList]);

  const handleAdd = async () => {
    setFormError(null);
    if (!waktu.trim() || !kegiatan.trim() || !selectedLahanId) {
      setFormError('Harap pilih lahan, isi waktu, dan nama kegiatan.');
      return;
    }

    setIsSubmitting(true);
    try {
      const targetLahan = lahanList.find((l) => l.id === selectedLahanId);

      await addJadwal({
        idLahan: selectedLahanId,
        tanggal: selectedDateIso || todayStr,
        waktu: waktu.trim(),
        kegiatan: kegiatan.trim(),
      });

      await scheduleJadwalNotification(
        kegiatan.trim(),
        selectedDateIso || todayStr,
        waktu.trim(),
        targetLahan?.nama
      );

      setWaktu('');
      setKegiatan('');
      setSelectedLahanId('');
      setIsAdding(false);
    } catch (err: any) {
      setFormError(err.message || 'Gagal menyimpan jadwal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const { filteredJadwal, totalHariIni, totalTertunda, totalSelesai } =
    useMemo(() => {
      let hariIni = 0;
      let tertunda = 0;
      let selesai = 0;
      const filtered: Jadwal[] = [];

      for (const j of jadwalList) {
        if (j.tanggal === todayStr) hariIni += 1;
        if (j.selesai) selesai += 1;
        else tertunda += 1;

        if (selectedParcelId !== 'all' && j.idLahan !== selectedParcelId)
          continue;
        if (filter === 'Hari Ini' && j.tanggal !== todayStr) continue;
        if (filter === 'Tertunda' && j.selesai) continue;
        if (filter === 'Selesai' && !j.selesai) continue;
        filtered.push(j);
      }

      return {
        filteredJadwal: filtered,
        totalHariIni: hariIni,
        totalTertunda: tertunda,
        totalSelesai: selesai,
      };
    }, [jadwalList, todayStr, selectedParcelId, filter]);

  const handleToggleJadwal = useCallback(
    (id: string) => {
      void toggleJadwalSelesai(id);
    },
    [toggleJadwalSelesai]
  );

  const keyExtractor = useCallback((item: Jadwal) => item.id, []);

  const renderJadwalItem = useCallback(
    ({ item }: { item: Jadwal }) => (
      <JadwalTaskCard
        jadwal={item}
        lahanName={lahanNameMap.get(item.idLahan) || 'Petak Lahan'}
        isToday={item.tanggal === todayStr}
        onToggle={handleToggleJadwal}
      />
    ),
    [lahanNameMap, todayStr, handleToggleJadwal]
  );

  const listHeader = useMemo(
    () => (
      <>
        {error && jadwalList.length > 0 && (
          <View style={{ marginBottom: 14 }}>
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
          </View>
        )}

        {/* 1. Horizontal 7-Day Strip (Dinamis sesuai minggu berjalan) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateStrip}
        >
          {weekDays.map((item) => {
            const isActive = selectedDateIso === item.iso;
            const hasEvent = eventDatesSet.has(item.iso);
            return (
              <TouchableOpacity
                key={item.iso}
                style={[styles.dateChip, isActive && styles.dateChipActive]}
                onPress={() => setSelectedDateIso(item.iso)}
                activeOpacity={0.85}
              >
                <Text
                  style={[
                    styles.dateChipDay,
                    isActive && styles.dateChipDayActive,
                  ]}
                >
                  {item.day}
                </Text>
                <Text
                  style={[
                    styles.dateChipDate,
                    isActive && styles.dateChipDateActive,
                  ]}
                >
                  {item.date}
                </Text>
                <View
                  style={[
                    styles.dateEventDot,
                    isActive
                      ? { backgroundColor: '#FFFFFF' }
                      : hasEvent
                        ? { backgroundColor: ThemeColors.primary }
                        : { backgroundColor: 'transparent' },
                  ]}
                />
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 2. Slim Weather Note */}
        <View style={styles.weatherStrip}>
          <MaterialCommunityIcons
            name="weather-partly-cloudy"
            size={18}
            color={ThemeColors.primary}
          />
          <Text style={styles.weatherStripText}>
            28°C Cerah berawan • Waktu semprot optimal sebelum 09:30 WIB
          </Text>
        </View>

        {/* 3. Status Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipsRow}
        >
          {(
            [
              { key: 'Semua', label: `Semua (${jadwalList.length})` },
              { key: 'Hari Ini', label: `Hari Ini (${totalHariIni})` },
              { key: 'Tertunda', label: `Tertunda (${totalTertunda})` },
              { key: 'Selesai', label: `Selesai (${totalSelesai})` },
            ] as { key: FilterType; label: string }[]
          ).map((tab) => {
            const isActive = filter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.categoryChip,
                  isActive && styles.categoryChipActive,
                ]}
                onPress={() => setFilter(tab.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    isActive && styles.categoryChipTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* 4. Parcel Filter Chips */}
        {lahanList.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.parcelChipsRow}
          >
            <TouchableOpacity
              style={[
                styles.parcelChip,
                selectedParcelId === 'all' && styles.parcelChipActive,
              ]}
              onPress={() => setSelectedParcelId('all')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.parcelChipText,
                  selectedParcelId === 'all' && styles.parcelChipTextActive,
                ]}
              >
                Semua Lahan
              </Text>
            </TouchableOpacity>
            {lahanList.map((lahan) => {
              const active = selectedParcelId === lahan.id;
              return (
                <TouchableOpacity
                  key={lahan.id}
                  style={[styles.parcelChip, active && styles.parcelChipActive]}
                  onPress={() => setSelectedParcelId(lahan.id)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.parcelChipText,
                      active && styles.parcelChipTextActive,
                    ]}
                  >
                    {lahan.nama}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.agendaHeadingRow}>
          <Text style={styles.agendaHeadingTitle}>Agenda Perawatan</Text>
          <Text style={styles.agendaHeadingCount}>
            {filteredJadwal.length} tugas
          </Text>
        </View>
      </>
    ),
    [
      error,
      jadwalList.length,
      apiStatus,
      statusCode,
      onRefresh,
      refreshing,
      weekDays,
      selectedDateIso,
      eventDatesSet,
      totalHariIni,
      totalTertunda,
      totalSelesai,
      filter,
      selectedParcelId,
      lahanList,
      filteredJadwal.length,
    ]
  );

  const openAddModal = useCallback(() => {
    setFormError(null);
    if (!selectedLahanId && lahanList.length > 0) {
      setSelectedLahanId(lahanList[0].id);
    }
    setIsAdding(true);
  }, [selectedLahanId, lahanList]);

  if (isLoading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ThemeColors.primary} />
        <Text style={styles.loadingText}>Memuat jadwal perawatan...</Text>
      </View>
    );
  }

  if (error && (isSimulationActive || jadwalList.length === 0)) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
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
    <View style={styles.keyboardContainer}>
      <FlatList
        data={filteredJadwal}
        keyExtractor={keyExtractor}
        renderItem={renderJadwalItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <AppCard style={styles.emptyCard}>
            <EmptyState
              iconName="calendar-check-outline"
              title="Tidak ada jadwal pada filter ini"
              description="Tambahkan jadwal baru atau pilih kategori filter lainnya."
            />
          </AppCard>
        }
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: Math.max(insets.bottom, 16) + 112,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[ThemeColors.primary]}
            tintColor={ThemeColors.primary}
          />
        }
      />

      {/* FAB 52x52 di atas Floating Pill Tab Bar (bottom: 96, right: 16) */}
      <TouchableOpacity
        style={[
          styles.fabButton,
          { bottom: Math.max(insets.bottom + 82, 96) },
        ]}
        onPress={openAddModal}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Tambah jadwal tugas baru"
      >
        <MaterialCommunityIcons name="plus" size={26} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Form Modal */}
      <FormModal
        visible={isAdding}
        onClose={() => {
          setIsAdding(false);
          setFormError(null);
        }}
        title="Tambah Jadwal Perawatan"
        subtitle="Catat waktu dan kegiatan perawatan tanaman"
      >
        {formError && (
          <View style={styles.errorBox}>
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={16}
              color={ThemeColors.loss}
            />
            <Text style={styles.errorBoxText}>{formError}</Text>
          </View>
        )}

        <Text style={styles.fieldLabel}>Pilih lahan</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.lahanSelectRow}
        >
          {lahanList.map((lahan) => {
            const selected = selectedLahanId === lahan.id;
            return (
              <TouchableOpacity
                key={lahan.id}
                style={[
                  styles.lahanSelectChip,
                  selected && styles.lahanSelectChipActive,
                ]}
                onPress={() => setSelectedLahanId(lahan.id)}
              >
                <Text
                  style={[
                    styles.lahanSelectText,
                    selected && styles.lahanSelectTextActive,
                  ]}
                >
                  {lahan.nama}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <FormInput
          label="Waktu pelaksanaan (WIB)"
          placeholder="Contoh: 07:00 atau 16:00"
          value={waktu}
          onChangeText={setWaktu}
        />

        <FormInput
          label="Nama kegiatan"
          placeholder="Contoh: Pemberian Pupuk Urea & NPK"
          value={kegiatan}
          onChangeText={setKegiatan}
        />

        <PrimaryButton
          title="Simpan Jadwal"
          onPress={handleAdd}
          loading={isSubmitting}
          disabled={isSubmitting}
        />
      </FormModal>
    </View>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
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
    color: ThemeColors.textSecondary,
    fontWeight: '500',
  },
  container: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.margin,
    paddingTop: 18,
    paddingBottom: 28,
  },
  dateStrip: {
    gap: 8,
    paddingBottom: 14,
  },
  dateChip: {
    width: 48,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: ThemeColors.border,
  },
  dateChipActive: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  dateChipDay: {
    fontSize: 11,
    fontWeight: '500',
    color: ThemeColors.textSecondary,
  },
  dateChipDayActive: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  dateChipDate: {
    fontSize: 15.5,
    fontWeight: '700',
    color: ThemeColors.text,
    marginVertical: 2,
  },
  dateChipDateActive: {
    color: '#FFFFFF',
  },
  dateEventDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 2,
  },
  weatherStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ThemeColors.surfaceSage,
    borderRadius: Radius.lg,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  weatherStripText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '500',
    color: ThemeColors.primaryDark,
  },
  filterChipsRow: {
    gap: 8,
    paddingBottom: 10,
  },
  categoryChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChipActive: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: ThemeColors.textSecondary,
  },
  categoryChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  parcelChipsRow: {
    gap: 8,
    paddingBottom: 14,
  },
  parcelChip: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  parcelChipActive: {
    backgroundColor: ThemeColors.surfaceSageLight,
  },
  parcelChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: ThemeColors.textSecondary,
  },
  parcelChipTextActive: {
    color: ThemeColors.primary,
    fontWeight: '600',
  },
  agendaHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  agendaHeadingTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  agendaHeadingCount: {
    fontSize: 12.5,
    color: ThemeColors.textSecondary,
    fontWeight: '500',
  },
  emptyCard: {
    marginTop: 4,
  },
  fabButton: {
    position: 'absolute',
    right: 16,
    width: 52,
    height: 52,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.fab,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: Radius.md,
    padding: 10,
    gap: 8,
    marginBottom: 14,
  },
  errorBoxText: {
    flex: 1,
    fontSize: 12.5,
    color: ThemeColors.loss,
    fontWeight: '500',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  lahanSelectRow: {
    gap: 8,
    paddingBottom: 14,
  },
  lahanSelectChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surfaceLow,
    borderWidth: 1,
    borderColor: ThemeColors.border,
  },
  lahanSelectChipActive: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  lahanSelectText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: ThemeColors.text,
  },
  lahanSelectTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

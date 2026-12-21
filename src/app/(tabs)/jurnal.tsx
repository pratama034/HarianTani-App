import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { ThemeColors, Radius, Spacing, Shadows } from '../../constants/theme';
import { Jurnal, Lahan, useAppContext } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { AppCard } from '../../components/AppCard';
import { FormModal } from '../../components/FormModal';
import { FormInput } from '../../components/FormInput';
import { JurnalEntryCard } from '../../components/JurnalEntryCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { exportJurnalToPdf } from '../../services/reportExport';
import { findNearbyLahan } from '../../utils/geofence';
import { formatRupiah } from '../../utils/formatters';
import { recordRender } from '../../utils/perfRegistry';

type DateFilterType = 'SEMUA' | 'BULAN_INI' | 'MUSIM_INI';

const KATEGORI_OPTIONS = [
  { name: 'Bibit', icon: 'sprout' },
  { name: 'Pupuk/Obat', icon: 'bottle-tonic-outline' },
  { name: 'BBM/Traktor', icon: 'gas-station-outline' },
  { name: 'Upah Tenaga', icon: 'account-group-outline' },
  { name: 'Observasi', icon: 'eye-check-outline' },
];

export default function JurnalScreen() {
  recordRender('JurnalScreen');

  const insets = useSafeAreaInsets();
  const {
    jurnalList,
    lahanList,
    addJurnal,
    isLoading,
    error,
    apiStatus,
    statusCode,
    isSimulationActive,
    refetchAll,
    loadMoreJurnal,
    hasMoreJurnal,
    isLoadingMoreJurnal,
  } = useAppContext();
  const { user } = useAuth();

  const [isAdding, setIsAdding] = useState(false);
  const [filterLahanId, setFilterLahanId] = useState<string>('all');
  const [onlyExpenseFilter, setOnlyExpenseFilter] = useState<boolean>(false);
  const [dateFilter, setDateFilter] = useState<DateFilterType>('SEMUA');

  const [catatan, setCatatan] = useState('');
  const [biaya, setBiaya] = useState('');
  const [selectedLahanId, setSelectedLahanId] = useState('');
  const [selectedKategori, setSelectedKategori] = useState<string>('Pupuk/Obat');
  const [geofenceNotice, setGeofenceNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const hasCheckedInRef = useRef<boolean>(false);

  useEffect(() => {
    if (hasCheckedInRef.current || lahanList.length === 0) return;
    let isMounted = true;

    const performSmartCheckIn = async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== Location.PermissionStatus.GRANTED) return;

        hasCheckedInRef.current = true;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        if (!isMounted) return;

        const { latitude, longitude } = pos.coords;
        const match = findNearbyLahan(latitude, longitude, lahanList, 200);

        if (match && isMounted) {
          setSelectedLahanId(match.lahan.id);
          setGeofenceNotice(`Lokasi terdeteksi di area ${match.lahan.nama}`);
        }
      } catch {
        // Ignore if GPS unavailable
      }
    };

    void performSmartCheckIn();

    return () => {
      isMounted = false;
    };
  }, [lahanList]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  const handleAdd = async () => {
    setFormError(null);
    if (!catatan.trim() || !selectedLahanId) {
      setFormError('Harap pilih lahan dan tuliskan catatan kegiatan.');
      return;
    }

    const cleanBiaya = parseFloat(biaya.replace(/[^0-9]/g, '')) || 0;

    setIsSubmitting(true);
    try {
      const trimmedNote = catatan.trim();
      const formattedNote =
        selectedKategori && !trimmedNote.startsWith(`[${selectedKategori}]`)
          ? `[${selectedKategori}] ${trimmedNote}`
          : trimmedNote;

      await addJurnal({
        idLahan: selectedLahanId,
        tanggal: new Date().toISOString().split('T')[0],
        catatan: formattedNote,
        biaya: cleanBiaya,
      });

      setCatatan('');
      setBiaya('');
      setSelectedLahanId('');
      setIsAdding(false);
    } catch (err: any) {
      setFormError(err.message || 'Gagal menyimpan catatan jurnal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const lahanMap = useMemo(() => {
    const map = new Map<string, Lahan>();
    for (const l of lahanList) {
      map.set(l.id, l);
    }
    return map;
  }, [lahanList]);

  const filteredJurnal = useMemo(() => {
    const currentYearMonth = new Date().toISOString().slice(0, 7);
    const threshold = new Date();
    threshold.setDate(threshold.getDate() - 120);

    return jurnalList.filter((j) => {
      if (filterLahanId !== 'all' && j.idLahan !== filterLahanId) return false;
      if (onlyExpenseFilter && j.biaya <= 0) return false;

      if (dateFilter === 'BULAN_INI') {
        if (!j.tanggal.startsWith(currentYearMonth)) return false;
      } else if (dateFilter === 'MUSIM_INI') {
        const itemDate = new Date(j.tanggal);
        if (isNaN(itemDate.getTime()) || itemDate < threshold) return false;
      }

      return true;
    });
  }, [jurnalList, filterLahanId, onlyExpenseFilter, dateFilter]);

  const { totalBiayaBulanIni, saprotanTotal, tenagaKerjaTotal } = useMemo(() => {
    let total = 0;
    let pupukPestisida = 0;
    let tenagaBenih = 0;

    for (const curr of filteredJurnal) {
      const amount = Number(curr.biaya) || 0;
      total += amount;
      if (amount <= 0) continue;

      const text = curr.catatan.toLowerCase();
      const isPupukPestisida =
        text.includes('pupuk') ||
        text.includes('obat') ||
        text.includes('pestisida') ||
        text.includes('herbisida') ||
        text.includes('fungisida') ||
        text.includes('insektisida') ||
        text.includes('urea') ||
        text.includes('npk') ||
        text.includes('saprotan');

      if (isPupukPestisida) {
        pupukPestisida += amount;
      } else {
        tenagaBenih += amount;
      }
    }

    return {
      totalBiayaBulanIni: total,
      saprotanTotal: pupukPestisida,
      tenagaKerjaTotal: tenagaBenih,
    };
  }, [filteredJurnal]);

  const handleExportBook = useCallback(async () => {
    setIsExporting(true);
    const filterLabel =
      dateFilter === 'BULAN_INI'
        ? 'Bulan Ini'
        : dateFilter === 'MUSIM_INI'
          ? 'Musim Tanam Ini (120 Hari Terakhir)'
          : 'Semua Periode';

    try {
      await exportJurnalToPdf({
        jurnalList: filteredJurnal,
        lahanList,
        totalBiaya: totalBiayaBulanIni,
        userName: user?.name,
        filterLabel,
      });
    } finally {
      setIsExporting(false);
    }
  }, [dateFilter, filteredJurnal, lahanList, totalBiayaBulanIni, user?.name]);

  const authorDisplayName = user?.name || 'Petani';
  const keyExtractor = useCallback((item: Jurnal) => item.id, []);

  const renderJurnalItem = useCallback(
    ({ item }: { item: Jurnal }) => {
      const lahan = lahanMap.get(item.idLahan);
      return (
        <JurnalEntryCard
          jurnal={item}
          lahanName={lahan?.nama || 'Petak Lahan'}
          lahanTanaman={lahan?.tanaman}
          authorName={authorDisplayName}
        />
      );
    },
    [lahanMap, authorDisplayName]
  );

  const listHeader = useMemo(
    () => (
      <>
        {error && jurnalList.length > 0 && (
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

        {/* 1. V2.0 Expense Summary Card (borderRadius: 20) */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTopRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.summaryLabelRow}>
                <Text style={styles.summaryLabel}>Total Biaya Musim Ini</Text>
                <View style={styles.txCountPill}>
                  <Text style={styles.txCountPillText}>
                    {filteredJurnal.length} transaksi
                  </Text>
                </View>
              </View>
              <Text
                style={styles.summaryAmountValue}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatRupiah(totalBiayaBulanIni)}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.exportInlineBtn}
              onPress={handleExportBook}
              disabled={isExporting}
              activeOpacity={0.75}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color={ThemeColors.primary} />
              ) : (
                <>
                  <MaterialCommunityIcons
                    name="file-pdf-box"
                    size={16}
                    color={ThemeColors.primary}
                  />
                  <Text style={styles.exportInlineText}>PDF</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.breakdownRow}>
            <View style={styles.breakdownCol}>
              <Text style={styles.breakdownLabel}>Pupuk & Pestisida</Text>
              <Text style={styles.breakdownValue} numberOfLines={1}>
                {formatRupiah(saprotanTotal)}
              </Text>
            </View>

            <View style={styles.breakdownVerticalDivider} />

            <View style={styles.breakdownCol}>
              <Text style={styles.breakdownLabel}>Tenaga & Benih</Text>
              <Text style={styles.breakdownValue} numberOfLines={1}>
                {formatRupiah(tenagaKerjaTotal)}
              </Text>
            </View>
          </View>
        </View>

        {/* Smart Check-in Notice */}
        {geofenceNotice && (
          <View style={styles.geofenceNoticeBanner}>
            <MaterialCommunityIcons
              name="map-marker-check-outline"
              size={16}
              color={ThemeColors.primary}
            />
            <Text style={styles.geofenceBannerText}>{geofenceNotice}</Text>
          </View>
        )}

        {/* 2. Period Segmented Control */}
        <View style={styles.periodTrack}>
          {(
            [
              { id: 'SEMUA', label: 'Semua' },
              { id: 'BULAN_INI', label: 'Bulan Ini' },
              { id: 'MUSIM_INI', label: 'Musim Ini' },
            ] as const
          ).map((item) => {
            const active = dateFilter === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.periodBtn, active && styles.periodBtnActive]}
                onPress={() => setDateFilter(item.id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.periodBtnText,
                    active && styles.periodBtnTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 3. Lahan & Expense Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScrollRow}
        >
          <TouchableOpacity
            style={[
              styles.filterPill,
              filterLahanId === 'all' &&
                !onlyExpenseFilter &&
                styles.filterPillActive,
            ]}
            onPress={() => {
              setFilterLahanId('all');
              setOnlyExpenseFilter(false);
            }}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.filterPillText,
                filterLahanId === 'all' &&
                  !onlyExpenseFilter &&
                  styles.filterPillTextActive,
              ]}
            >
              Semua Lahan
            </Text>
          </TouchableOpacity>

          {lahanList.map((lahan) => {
            const active = filterLahanId === lahan.id;
            return (
              <TouchableOpacity
                key={lahan.id}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilterLahanId(lahan.id)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    active && styles.filterPillTextActive,
                  ]}
                >
                  {lahan.nama}
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            style={[
              styles.filterPill,
              onlyExpenseFilter && styles.filterPillActive,
            ]}
            onPress={() => setOnlyExpenseFilter((prev) => !prev)}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.filterPillText,
                onlyExpenseFilter && styles.filterPillTextActive,
              ]}
            >
              Ada Pengeluaran
            </Text>
          </TouchableOpacity>
        </ScrollView>

        <View style={styles.historyHeaderRow}>
          <Text style={styles.historyTitle}>Riwayat Catatan</Text>
          <Text style={styles.historyCountText}>
            {filteredJurnal.length} catatan
          </Text>
        </View>
      </>
    ),
    [
      error,
      jurnalList.length,
      apiStatus,
      statusCode,
      onRefresh,
      refreshing,
      totalBiayaBulanIni,
      handleExportBook,
      isExporting,
      saprotanTotal,
      tenagaKerjaTotal,
      geofenceNotice,
      dateFilter,
      filterLahanId,
      onlyExpenseFilter,
      lahanList,
      filteredJurnal.length,
    ]
  );

  const listFooter = useMemo(
    () => (
      <View style={styles.footerWrap}>
        {hasMoreJurnal && filteredJurnal.length > 0 && (
          <TouchableOpacity
            style={styles.loadMoreBtn}
            onPress={loadMoreJurnal}
            disabled={isLoadingMoreJurnal}
            activeOpacity={0.8}
          >
            {isLoadingMoreJurnal ? (
              <ActivityIndicator size="small" color={ThemeColors.primary} />
            ) : (
              <Text style={styles.loadMoreText}>Muat lebih banyak</Text>
            )}
          </TouchableOpacity>
        )}
        <View style={{ height: 48 }} />
      </View>
    ),
    [hasMoreJurnal, filteredJurnal.length, loadMoreJurnal, isLoadingMoreJurnal]
  );

  if (isLoading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ThemeColors.primary} />
        <Text style={styles.loadingText}>Memuat catatan jurnal...</Text>
      </View>
    );
  }

  if (error && (isSimulationActive || jurnalList.length === 0)) {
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
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <FlatList
        data={filteredJurnal}
        keyExtractor={keyExtractor}
        renderItem={renderJurnalItem}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        ListEmptyComponent={
          <AppCard style={styles.emptyCard}>
            <EmptyState
              iconName="notebook-outline"
              title="Belum ada catatan jurnal"
              description="Catat observasi tanaman atau pengeluaran harian Anda."
              action={
                <PrimaryButton
                  title="Tulis Jurnal"
                  onPress={() => setIsAdding(true)}
                />
              }
            />
          </AppCard>
        }
        onEndReached={loadMoreJurnal}
        onEndReachedThreshold={0.4}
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
        onPress={() => {
          setIsAdding(true);
          setFormError(null);
        }}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Tulis jurnal dan pengeluaran baru"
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
        title="Catat Aktivitas & Biaya"
        subtitle="Tambahkan catatan lapangan atau pengeluaran"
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

        {geofenceNotice && (
          <View style={styles.geofenceNoticeBox}>
            <MaterialCommunityIcons
              name="map-marker-check-outline"
              size={16}
              color={ThemeColors.primary}
            />
            <Text style={styles.geofenceNoticeText}>{geofenceNotice}</Text>
          </View>
        )}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Pilih lahan</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.lahanChipsRow}
          >
            {lahanList.map((lahan) => {
              const isSelected = selectedLahanId === lahan.id;
              return (
                <TouchableOpacity
                  key={lahan.id}
                  style={[
                    styles.lahanChip,
                    isSelected && styles.lahanChipSelected,
                  ]}
                  onPress={() => setSelectedLahanId(lahan.id)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.lahanChipText,
                      isSelected && styles.lahanChipTextSelected,
                    ]}
                  >
                    {lahan.nama}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Kategori</Text>
          <View style={styles.kategoriGrid}>
            {KATEGORI_OPTIONS.map((kat) => {
              const isSelected = selectedKategori === kat.name;
              return (
                <TouchableOpacity
                  key={kat.name}
                  style={[
                    styles.kategoriChip,
                    isSelected && styles.kategoriChipSelected,
                  ]}
                  onPress={() => setSelectedKategori(kat.name)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.kategoriChipText,
                      isSelected && styles.kategoriChipTextSelected,
                    ]}
                  >
                    {kat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <FormInput
          label="Catatan kegiatan"
          placeholder="Contoh: Pembelian pupuk & penyiangan gulma..."
          value={catatan}
          onChangeText={setCatatan}
          multiline
        />

        <FormInput
          label="Biaya pengeluaran (isi 0 jika hanya observasi)"
          placeholder="Contoh: 350000"
          value={biaya}
          onChangeText={setBiaya}
          keyboardType="numeric"
          leftIcon={<Text style={styles.currencyPrefix}>Rp</Text>}
        />

        <PrimaryButton
          title="Simpan Catatan"
          onPress={handleAdd}
          loading={isSubmitting}
          disabled={isSubmitting}
        />
      </FormModal>
    </KeyboardAvoidingView>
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
    color: ThemeColors.textSecondary,
    fontWeight: '500',
  },
  keyboardContainer: {
    flex: 1,
    backgroundColor: ThemeColors.background,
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
  summaryCard: {
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.card,
    padding: 18,
    marginBottom: 14,
    ...Shadows.card,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryLabel: {
    fontSize: 13,
    color: ThemeColors.textSecondary,
    fontWeight: '500',
  },
  txCountPill: {
    backgroundColor: ThemeColors.surfaceSage,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  txCountPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  summaryAmountValue: {
    fontSize: 26,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.5,
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  exportInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ThemeColors.surfaceSageLight,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.full,
  },
  exportInlineText: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: ThemeColors.border,
    marginVertical: 14,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breakdownCol: {
    flex: 1,
  },
  breakdownVerticalDivider: {
    width: 1,
    height: 28,
    backgroundColor: ThemeColors.border,
    marginHorizontal: 14,
  },
  breakdownLabel: {
    fontSize: 12,
    color: ThemeColors.textSecondary,
    fontWeight: '500',
  },
  breakdownValue: {
    fontSize: 14.5,
    fontWeight: '700',
    color: ThemeColors.text,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  geofenceNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ThemeColors.surfaceSageLight,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 14,
  },
  geofenceBannerText: {
    flex: 1,
    fontSize: 12.5,
    color: ThemeColors.primaryDark,
    fontWeight: '500',
  },
  periodTrack: {
    flexDirection: 'row',
    backgroundColor: ThemeColors.surfaceLow,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
    marginBottom: 12,
  },
  periodBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  periodBtnText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: ThemeColors.textSecondary,
  },
  periodBtnTextActive: {
    color: ThemeColors.text,
    fontWeight: '600',
  },
  filterScrollRow: {
    gap: 8,
    paddingBottom: 16,
  },
  filterPill: {
    height: 34,
    paddingHorizontal: 13,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: ThemeColors.textSecondary,
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  historyCountText: {
    fontSize: 12.5,
    color: ThemeColors.textSecondary,
    fontWeight: '500',
  },
  emptyCard: {
    marginTop: 4,
  },
  footerWrap: {
    paddingTop: 6,
  },
  loadMoreBtn: {
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: {
    fontSize: 13,
    fontWeight: '600',
    color: ThemeColors.primary,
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
  geofenceNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ThemeColors.surfaceSageLight,
    borderRadius: Radius.md,
    padding: 10,
    gap: 8,
    marginBottom: 14,
  },
  geofenceNoticeText: {
    flex: 1,
    fontSize: 12.5,
    color: ThemeColors.primaryDark,
    fontWeight: '500',
  },
  fieldGroup: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  lahanChipsRow: {
    gap: 8,
  },
  lahanChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surfaceLow,
    borderWidth: 1,
    borderColor: ThemeColors.border,
  },
  lahanChipSelected: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  lahanChipText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: ThemeColors.text,
  },
  lahanChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  kategoriGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kategoriChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surfaceLow,
    borderWidth: 1,
    borderColor: ThemeColors.border,
  },
  kategoriChipSelected: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  kategoriChipText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: ThemeColors.text,
  },
  kategoriChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  currencyPrefix: {
    fontSize: 14,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
  },
});

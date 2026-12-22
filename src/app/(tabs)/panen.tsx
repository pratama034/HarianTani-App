import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { DarkSummaryCard } from '../../components/DarkSummaryCard';
import { EmptyState } from '../../components/EmptyState';
import { FormInput } from '../../components/FormInput';
import { FormModal } from '../../components/FormModal';
import { HarvestCard } from '../../components/HarvestCard';
import { PrimaryButton } from '../../components/PrimaryButton';
import { Radius, Spacing, ThemeColors } from '../../constants/theme';
import { Lahan, Panen, useAppContext } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { usePreferences } from '../../context/PreferencesContext';
import {
  HarvestItem,
  useAddHarvest,
  useFetchHarvests,
  useUpdateHarvest,
} from '../../hooks/useHarvests';
import { exportPanenToPdf } from '../../services/reportExport';
import { formatRupiah } from '../../utils/formatters';
import { recordRender } from '../../utils/perfRegistry';

type DateFilterType = 'SEMUA' | 'BULAN_INI' | 'MUSIM_INI';

const UNIT_OPTIONS = ['Kg', 'Ton', 'Kuintal', 'Ikat'];

export default function PanenScreen() {
  recordRender('PanenScreen');

  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { defaultUnit } = usePreferences();
  const {
    jurnalList,
    lahanList,
    setPanenList,
  } = useAppContext();

  const handleSyncLoadedHarvests = useCallback(
    (loadedList: Panen[]) => {
      setPanenList(loadedList);
    },
    [setPanenList]
  );

  const {
    harvests,
    setHarvests,
    loading,
    refreshing,
    error,
    handleRefresh,
    loadMore,
    loadingMore,
  } = useFetchHarvests([], {
    lahanList,
    onDataLoaded: handleSyncLoadedHarvests,
  });

  const handleSyncCreatedHarvest = useCallback(
    (item: HarvestItem) => {
      setPanenList((prev) => {
        if (prev.some((p) => p.id === item.id)) return prev;
        return [
          {
            id: item.id,
            idLahan: item.idLahan || '',
            tanggal: item.date,
            jumlah: item.weightKg,
            satuan: item.satuan || 'Kg',
            hargaJual: item.hargaJual || 12000,
            isCompleted: item.isCompleted,
            commodity: item.commodity,
          },
          ...prev,
        ];
      });
    },
    [setPanenList]
  );

  const { addHarvestRecord, isSubmitting } = useAddHarvest(setHarvests, {
    onSuccessSync: handleSyncCreatedHarvest,
  });

  const handleSyncStatusUpdated = useCallback(
    (id: string, nextStatus: boolean) => {
      setPanenList((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, isCompleted: nextStatus } : item
        )
      );
    },
    [setPanenList]
  );

  const { toggleHarvestStatus } = useUpdateHarvest(harvests, setHarvests, {
    onStatusUpdated: handleSyncStatusUpdated,
  });

  const [isAdding, setIsAdding] = useState(false);
  const [dateFilter, setDateFilter] = useState<DateFilterType>('SEMUA');
  const [isExporting, setIsExporting] = useState(false);
  const [jumlah, setJumlah] = useState('500');
  const [satuanOverride, setSatuanOverride] = useState<string | null>(null);
  const [hargaJual, setHargaJual] = useState('12000');
  const [selectedLahanId, setSelectedLahanId] = useState('');
  const [commodityName, setCommodityName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const satuan = satuanOverride ?? defaultUnit;
  const setSatuan = (unit: string) => setSatuanOverride(unit);

  const lahanMap = useMemo(() => {
    const map = new Map<string, Lahan>();
    for (const l of lahanList) {
      map.set(l.id, l);
    }
    return map;
  }, [lahanList]);

  const handleSelectLahan = (lahanId: string) => {
    setSelectedLahanId(lahanId);
    const matched = lahanList.find((l) => l.id === lahanId);
    if (matched) {
      setCommodityName(matched.tanaman);
    }
  };

  const openAddModal = useCallback(() => {
    setFormError(null);
    if (!selectedLahanId && lahanList.length > 0) {
      setSelectedLahanId(lahanList[0].id);
      if (!commodityName.trim()) {
        setCommodityName(lahanList[0].tanaman);
      }
    }
    setIsAdding(true);
  }, [selectedLahanId, lahanList, commodityName]);

  const handleAdd = async () => {
    setFormError(null);
    const parsedJumlah = parseFloat(jumlah.replace(/[^0-9.]/g, ''));
    const parsedHarga = parseFloat(hargaJual.replace(/[^0-9.]/g, ''));
    const effectiveLahanId = selectedLahanId || lahanList[0]?.id || '';

    if (!effectiveLahanId) {
      setFormError(
        'Belum ada data lahan. Tambahkan minimal 1 petak lahan terlebih dahulu di tab Lahan.'
      );
      return;
    }

    const effectiveCommodity =
      commodityName.trim() ||
      lahanList.find((l) => l.id === effectiveLahanId)?.tanaman ||
      'Komoditas Pangan';

    if (isNaN(parsedJumlah) || parsedJumlah <= 0) {
      setFormError('Jumlah panen harus lebih dari 0.');
      return;
    }

    if (isNaN(parsedHarga) || parsedHarga <= 0) {
      setFormError('Harga jual satuan harus lebih dari 0.');
      return;
    }

    const success = await addHarvestRecord(effectiveCommodity, parsedJumlah, {
      idLahan: effectiveLahanId,
      satuan: satuan.trim() || 'Kg',
      hargaJual: parsedHarga,
    });

    if (success) {
      setJumlah('');
      setHargaJual('');
      setSelectedLahanId('');
      setCommodityName('');
      setIsAdding(false);
    }
  };

  const {
    filteredHarvests,
    totalPendapatan,
    totalBiaya,
    estimasiKeuntungan,
    isProfit,
    marginPercent,
  } = useMemo(() => {
    const currentYearMonth = new Date().toISOString().slice(0, 7);
    const threshold = new Date();
    threshold.setDate(threshold.getDate() - 120);

    const filtered = harvests.filter((item) => {
      if (dateFilter === 'BULAN_INI') {
        if (!item.date.startsWith(currentYearMonth)) return false;
      } else if (dateFilter === 'MUSIM_INI') {
        const itemDate = new Date(item.date);
        if (isNaN(itemDate.getTime()) || itemDate < threshold) return false;
      }
      return true;
    });

    const pendapatan = filtered.reduce(
      (acc, curr) => acc + curr.weightKg * (curr.hargaJual || 12000),
      0
    );

    const biaya = jurnalList
      .filter((j) => {
        if (dateFilter === 'BULAN_INI') {
          if (!j.tanggal.startsWith(currentYearMonth)) return false;
        } else if (dateFilter === 'MUSIM_INI') {
          const itemDate = new Date(j.tanggal);
          if (isNaN(itemDate.getTime()) || itemDate < threshold) return false;
        }
        return true;
      })
      .reduce((acc, curr) => acc + curr.biaya, 0);

    const profit = pendapatan - biaya;
    const margin =
      pendapatan > 0
        ? Math.max(
            0,
            Math.min(100, Math.round((profit / pendapatan) * 100 * 10) / 10)
          )
        : 0;

    return {
      filteredHarvests: filtered,
      totalPendapatan: pendapatan,
      totalBiaya: biaya,
      estimasiKeuntungan: profit,
      isProfit: profit >= 0,
      marginPercent: margin,
    };
  }, [harvests, jurnalList, dateFilter]);

  const liveQty = parseFloat(jumlah.replace(/[^0-9.]/g, '')) || 0;
  const livePrice = parseFloat(hargaJual.replace(/[^0-9.]/g, '')) || 0;
  const liveTotal = liveQty * livePrice;

  const handleExportPdf = useCallback(async () => {
    setIsExporting(true);
    const filterLabel =
      dateFilter === 'BULAN_INI'
        ? 'Bulan Ini'
        : dateFilter === 'MUSIM_INI'
          ? 'Musim Tanam Ini (120 Hari Terakhir)'
          : 'Semua Periode';

    try {
      await exportPanenToPdf({
        harvests: filteredHarvests,
        lahanList,
        totalPendapatan,
        totalBiaya,
        estimasiKeuntungan,
        marginPercent,
        userName: user?.name,
        filterLabel,
      });
    } finally {
      setIsExporting(false);
    }
  }, [
    dateFilter,
    filteredHarvests,
    lahanList,
    totalPendapatan,
    totalBiaya,
    estimasiKeuntungan,
    marginPercent,
    user?.name,
  ]);

  const keyExtractor = useCallback((item: HarvestItem) => item.id, []);

  const renderHarvestItem = useCallback(
    ({ item }: { item: HarvestItem }) => {
      const matchedLahan = item.idLahan ? lahanMap.get(item.idLahan) : undefined;
      return (
        <HarvestCard
          item={item}
          lahanName={matchedLahan?.nama || 'Petak Lahan'}
          lahanLuas={matchedLahan?.luas || '-'}
          onToggleStatus={toggleHarvestStatus}
        />
      );
    },
    [lahanMap, toggleHarvestStatus]
  );

  if (loading && !refreshing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={ThemeColors.primary} />
        <Text style={styles.loadingText}>Memuat catatan panen...</Text>
      </View>
    );
  }

  const renderListHeader = () => (
    <View>
      {error && (
        <View style={styles.errorBox}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={16}
            color={ThemeColors.loss}
          />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* 1. Period Segmented Control */}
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

      {/* 2. Profit Summary Card */}
      <DarkSummaryCard style={styles.executiveCard}>
        <View style={styles.execTopRow}>
          <Text style={styles.execProfitLabel}>Estimasi Laba Bersih</Text>
          <View style={styles.marginPill}>
            <Text style={styles.marginPillText}>
              {isProfit ? `Margin ${marginPercent}%` : 'Defisit'}
            </Text>
          </View>
        </View>

        <Text
          style={styles.execProfitValue}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {isProfit ? '+ ' : ''}
          {formatRupiah(estimasiKeuntungan)}
        </Text>

        <View style={styles.execDivider} />

        <View style={styles.execSplitRow}>
          <View style={styles.execSplitCol}>
            <Text style={styles.execSplitLabel}>Pendapatan</Text>
            <Text style={styles.execSplitValue} numberOfLines={1}>
              {formatRupiah(totalPendapatan)}
            </Text>
          </View>

          <View style={styles.execSplitDivider} />

          <View style={styles.execSplitCol}>
            <Text style={styles.execSplitLabel}>Biaya Jurnal</Text>
            <Text style={styles.execSplitValue} numberOfLines={1}>
              {formatRupiah(totalBiaya)}
            </Text>
          </View>
        </View>
      </DarkSummaryCard>

      {/* 3. Grid 2 Kolom Tombol Aksi */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.addHarvestBtn}
          onPress={openAddModal}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="plus" size={18} color="#FFFFFF" />
          <Text style={styles.addHarvestBtnText}>Catat Hasil Panen</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.exportPdfBtn}
          onPress={handleExportPdf}
          disabled={isExporting}
          activeOpacity={0.8}
          accessibilityLabel="Unduh laporan PDF"
        >
          {isExporting ? (
            <ActivityIndicator size="small" color={ThemeColors.primary} />
          ) : (
            <>
              <MaterialCommunityIcons
                name="file-pdf-box"
                size={18}
                color={ThemeColors.primary}
              />
              <Text style={styles.exportPdfBtnText}>Unduh PDF</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* 4. Section Header */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Riwayat Panen</Text>
        <Text style={styles.sectionCountText}>
          {filteredHarvests.length} catatan
        </Text>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <FlatList
        data={filteredHarvests}
        keyExtractor={keyExtractor}
        renderItem={renderHarvestItem}
        ListHeaderComponent={renderListHeader()}
        ListFooterComponent={
          loadingMore ? (
            <View style={{ paddingVertical: 14, alignItems: 'center' }}>
              <ActivityIndicator size="small" color={ThemeColors.primary} />
            </View>
          ) : (
            <View style={{ height: 32 }} />
          )
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={5}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={Platform.OS === 'android'}
        ListEmptyComponent={
          <AppCard style={styles.emptyCard}>
            <EmptyState
              iconName="basket-outline"
              title="Belum ada catatan panen"
              description="Catat hasil panen pertama Anda untuk melihat estimasi laba bersih."
              action={
                <PrimaryButton
                  title="Catat Panen"
                  onPress={openAddModal}
                />
              }
            />
          </AppCard>
        }
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: Math.max(insets.bottom, 16) + 112,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[ThemeColors.primary]}
            tintColor={ThemeColors.primary}
          />
        }
      />

      {/* Clean Modal for Adding Harvest */}
      <FormModal
        visible={isAdding}
        onClose={() => {
          setIsAdding(false);
          setFormError(null);
        }}
        title="Catat Hasil Panen"
        subtitle="Isi jumlah panen dan harga jual per satuan"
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

        {lahanList.length > 0 && (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Pilih lahan</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.lahanChipsRow}
            >
              {lahanList.map((lahan) => {
                const isSelected = (selectedLahanId || lahanList[0]?.id) === lahan.id;
                return (
                  <TouchableOpacity
                    key={lahan.id}
                    style={[
                      styles.lahanChip,
                      isSelected && styles.lahanChipSelected,
                    ]}
                    onPress={() => handleSelectLahan(lahan.id)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.lahanChipText,
                        isSelected && styles.lahanChipTextSelected,
                      ]}
                    >
                      {lahan.nama} • {lahan.tanaman}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        <FormInput
          label="Nama komoditas"
          placeholder="Contoh: Padi Ciherang, Jagung Pipil"
          value={commodityName}
          onChangeText={setCommodityName}
        />

        <FormInput
          label="Jumlah panen"
          placeholder="500"
          value={jumlah}
          onChangeText={setJumlah}
          keyboardType="numeric"
        />

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Satuan</Text>
          <View style={styles.satuanChipsRow}>
            {UNIT_OPTIONS.map((unit) => {
              const isSelected = satuan === unit;
              return (
                <TouchableOpacity
                  key={unit}
                  style={[
                    styles.satuanChip,
                    isSelected && styles.satuanChipSelected,
                  ]}
                  onPress={() => setSatuan(unit)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.satuanChipText,
                      isSelected && styles.satuanChipTextSelected,
                    ]}
                  >
                    {unit}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <FormInput
          label={`Harga jual per ${satuan || 'Satuan'}`}
          placeholder="12000"
          value={hargaJual}
          onChangeText={setHargaJual}
          keyboardType="numeric"
          leftIcon={<Text style={styles.currencyPrefix}>Rp</Text>}
        />

        <View style={styles.liveCalcCard}>
          <Text style={styles.liveCalcFormula}>
            {liveQty} {satuan} × {formatRupiah(livePrice)}
          </Text>
          <Text style={styles.liveCalcTotal}>{formatRupiah(liveTotal)}</Text>
        </View>

        <PrimaryButton
          title="Simpan Catatan Panen"
          onPress={handleAdd}
          loading={isSubmitting}
          disabled={isSubmitting}
        />
      </FormModal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  centerContainer: {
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
  scrollContent: {
    paddingHorizontal: Spacing.margin,
    paddingTop: 18,
    paddingBottom: 28,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: Radius.md,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    color: ThemeColors.loss,
    fontWeight: '500',
  },
  errorBoxText: {
    flex: 1,
    fontSize: 12.5,
    color: ThemeColors.loss,
    fontWeight: '500',
  },
  periodTrack: {
    flexDirection: 'row',
    backgroundColor: ThemeColors.surfaceLow,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
    marginBottom: 14,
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
  executiveCard: {
    marginBottom: 14,
  },
  execTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  execProfitLabel: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.78)',
    fontWeight: '500',
  },
  marginPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  marginPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#D8EFE2',
  },
  execProfitValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 38,
    letterSpacing: -0.5,
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  execDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    marginVertical: 14,
  },
  execSplitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  execSplitCol: {
    flex: 1,
  },
  execSplitDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    marginHorizontal: 14,
  },
  execSplitLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.72)',
    fontWeight: '500',
  },
  execSplitValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  addHarvestBtn: {
    flex: 1,
    height: 46,
    backgroundColor: ThemeColors.primary,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addHarvestBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  exportPdfBtn: {
    flex: 1,
    height: 46,
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  exportPdfBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  sectionCountText: {
    fontSize: 12.5,
    color: ThemeColors.textSecondary,
    fontWeight: '500',
  },
  emptyCard: {
    marginTop: 4,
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
  satuanChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  satuanChip: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: ThemeColors.surfaceLow,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  satuanChipSelected: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  satuanChipText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: ThemeColors.text,
  },
  satuanChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  currencyPrefix: {
    fontSize: 14,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
  },
  liveCalcCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ThemeColors.surfaceSageLight,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  liveCalcFormula: {
    fontSize: 12.5,
    color: ThemeColors.primaryDark,
    fontWeight: '500',
  },
  liveCalcTotal: {
    fontSize: 16,
    fontWeight: '700',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
});

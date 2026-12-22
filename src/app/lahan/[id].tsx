import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LahanMapView } from '../../components/LahanMapView';
import { EmptyState } from '../../components/EmptyState';
import { PrimaryButton } from '../../components/PrimaryButton';
import {
  FontFamilies,
  Radius,
  Shadows,
  ThemeColors,
} from '../../constants/theme';
import { useAppContext } from '../../context/AppContext';
import {
  calculateHstDays,
  formatRupiah,
  formatTanggalIndo,
} from '../../utils/formatters';

type DetailTab = 'jadwal' | 'jurnal';

export default function DetailLahanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lahanList, jadwalList, jurnalList, toggleJadwalSelesai } =
    useAppContext();

  const [activeTab, setActiveTab] = useState<DetailTab>('jadwal');

  const lahan = useMemo(
    () => lahanList.find((item) => item.id === id),
    [lahanList, id]
  );

  const lahanJadwal = useMemo(
    () => jadwalList.filter((j) => j.idLahan === id),
    [jadwalList, id]
  );

  const lahanJurnal = useMemo(
    () => jurnalList.filter((j) => j.idLahan === id),
    [jurnalList, id]
  );

  const totalBiayaLahan = useMemo(
    () => lahanJurnal.reduce((acc, item) => acc + item.biaya, 0),
    [lahanJurnal]
  );

  if (!lahan) {
    return (
      <View
        style={[
          styles.notFoundContainer,
          { paddingTop: Math.max(insets.top, 20) + 20 },
        ]}
      >
        <StatusBar style="dark" />
        <EmptyState
          iconName="map-marker-off-outline"
          title="Data lahan tidak ditemukan"
          description="Petak lahan mungkin belum dimuat atau telah dihapus."
          action={
            <PrimaryButton
              title="Kembali ke Daftar Lahan"
              onPress={() => router.back()}
            />
          }
        />
      </View>
    );
  }

  const hst = calculateHstDays(lahan.tanggalTanam, 0);
  const totalCycle = lahan.tanaman.toLowerCase().includes('jagung') ? 95 : 115;
  const pct = Math.min(100, Math.max(0, Math.round((hst / totalCycle) * 100)));
  const sisaHari = Math.max(0, totalCycle - hst);
  const hasCoords =
    typeof lahan.latitude === 'number' && typeof lahan.longitude === 'number';

  const handleEditLocationInfo = () => {
    Alert.alert(
      'Koordinat Lokasi Lahan',
      hasCoords
        ? `Lokasi tersimpan:\n${lahan.address || 'Alamat belum tersedia'}\n\nKoordinat: ${lahan.latitude?.toFixed(5)}, ${lahan.longitude?.toFixed(5)}\nRadius Geofence: 200 meter`
        : 'Koordinat GPS belum direkam untuk petak ini. Tambahkan koordinat saat membuat petak lahan baru.',
      [{ text: 'Mengerti' }]
    );
  };

  return (
    <View style={styles.screenRoot}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 24) + 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Top Map Header (290px) dengan tombol mengambang */}
        <View style={styles.mapHeaderWrapper}>
          <LahanMapView
            latitude={lahan.latitude}
            longitude={lahan.longitude}
            namaLahan={lahan.nama}
            address={lahan.address}
            height={290}
            style={styles.mapFlatStyle}
          />

          <View
            style={[
              styles.floatingHeaderActions,
              { top: Math.max(insets.top, 16) + 8 },
            ]}
          >
            <TouchableOpacity
              style={styles.floatingCircleBtn}
              onPress={() => router.back()}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={21}
                color={ThemeColors.text}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.floatingCircleBtn}
              onPress={handleEditLocationInfo}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Informasi dan edit lokasi lahan"
            >
              <MaterialCommunityIcons
                name="map-marker-radius-outline"
                size={21}
                color={ThemeColors.primary}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. Overlapping Detail Sheet (-28px, rounded-t-[28px]) */}
        <View style={styles.detailSheet}>
          <View style={styles.sheetHandle} />

          {/* Judul Lahan & Badge HST */}
          <View style={styles.titleRow}>
            <View style={styles.titleCol}>
              <Text style={styles.lahanTitle}>{lahan.nama}</Text>
              <Text style={styles.lahanSubtitle}>
                {lahan.tanaman} • {lahan.luas}
              </Text>
            </View>

            <View style={styles.hstPill}>
              <Text style={styles.hstPillText}>Hari ke-{hst}</Text>
            </View>
          </View>

          {/* Kartu Status Geofence (#F7F8F6, border 1px #ECEEEB) */}
          <View style={styles.geofenceCard}>
            <View style={styles.geofenceIconBox}>
              <MaterialCommunityIcons
                name={hasCoords ? 'radar' : 'map-marker-alert-outline'}
                size={20}
                color={hasCoords ? ThemeColors.primary : ThemeColors.warning}
              />
            </View>
            <View style={styles.geofenceTextCol}>
              <View style={styles.geofenceTitleRow}>
                <Text style={styles.geofenceTitle}>
                  {hasCoords
                    ? 'Geofence Smart Check-in Aktif'
                    : 'Koordinat GPS Belum Diatur'}
                </Text>
                {hasCoords && (
                  <View style={styles.radiusBadge}>
                    <Text style={styles.radiusBadgeText}>200m</Text>
                  </View>
                )}
              </View>
              <Text style={styles.geofenceAddress} numberOfLines={2}>
                {lahan.address ||
                  (hasCoords
                    ? `${lahan.latitude?.toFixed(5)}, ${lahan.longitude?.toFixed(5)}`
                    : 'Belum ada alamat hasil reverse geocoding.')}
              </Text>
            </View>
          </View>

          {/* Progress Bar Siklus Tanam */}
          <View style={styles.cycleCard}>
            <View style={styles.cycleHeaderRow}>
              <Text style={styles.cycleTitle}>Siklus Tanam</Text>
              <Text style={styles.cyclePercent}>{pct}%</Text>
            </View>

            <View style={styles.cycleTrack}>
              <View style={[styles.cycleFill, { width: `${pct}%` }]} />
            </View>

            <View style={styles.cycleMetaRow}>
              <Text style={styles.cycleMetaText}>
                Tanam {formatTanggalIndo(lahan.tanggalTanam)}
              </Text>
              <Text style={styles.cycleMetaText}>
                {hst}/{totalCycle} HST • Sisa {sisaHari} hari
              </Text>
            </View>
          </View>

          {/* 2 Internal Segmented Tabs: Jadwal Perawatan & Jurnal Biaya */}
          <View style={styles.segmentedControl}>
            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeTab === 'jadwal' && styles.segmentBtnActive,
              ]}
              onPress={() => setActiveTab('jadwal')}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'jadwal' }}
            >
              <Text
                style={[
                  styles.segmentText,
                  activeTab === 'jadwal' && styles.segmentTextActive,
                ]}
              >
                Jadwal Perawatan ({lahanJadwal.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.segmentBtn,
                activeTab === 'jurnal' && styles.segmentBtnActive,
              ]}
              onPress={() => setActiveTab('jurnal')}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === 'jurnal' }}
            >
              <Text
                style={[
                  styles.segmentText,
                  activeTab === 'jurnal' && styles.segmentTextActive,
                ]}
              >
                Jurnal Biaya ({lahanJurnal.length})
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tab Content */}
          {activeTab === 'jadwal' ? (
            lahanJadwal.length === 0 ? (
              <View style={styles.emptyBox}>
                <EmptyState
                  iconName="calendar-blank-outline"
                  title="Belum ada jadwal perawatan"
                  description="Tambahkan jadwal perawatan untuk petak ini melalui tab Jadwal."
                />
              </View>
            ) : (
              <View style={styles.listContainer}>
                {lahanJadwal.map((jadwal, idx) => {
                  const isLast = idx === lahanJadwal.length - 1;
                  return (
                    <TouchableOpacity
                      key={jadwal.id}
                      style={[styles.listRow, !isLast && styles.listRowBorder]}
                      onPress={() => toggleJadwalSelesai(jadwal.id)}
                      activeOpacity={0.75}
                    >
                      <View
                        style={[
                          styles.checkCircle,
                          jadwal.selesai && styles.checkCircleDone,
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

                      <View style={styles.listTextCol}>
                        <Text
                          style={[
                            styles.listItemTitle,
                            jadwal.selesai && styles.listItemTitleDone,
                          ]}
                        >
                          {jadwal.kegiatan}
                        </Text>
                        <Text style={styles.listItemSub}>
                          {formatTanggalIndo(jadwal.tanggal)}
                        </Text>
                      </View>

                      <Text style={styles.timeBadgeText}>
                        {jadwal.waktu} WIB
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )
          ) : (
            <View style={styles.jurnalTabWrapper}>
              <View style={styles.jurnalSummaryStrip}>
                <Text style={styles.jurnalSummaryLabel}>
                  Total Biaya Lahan Ini
                </Text>
                <Text style={styles.jurnalSummaryValue}>
                  {formatRupiah(totalBiayaLahan)}
                </Text>
              </View>

              {lahanJurnal.length === 0 ? (
                <View style={styles.emptyBox}>
                  <EmptyState
                    iconName="receipt-text-outline"
                    title="Belum ada catatan biaya"
                    description="Catat biaya pupuk, bibit, atau upah pada tab Jurnal."
                  />
                </View>
              ) : (
                <View style={styles.listContainer}>
                  {lahanJurnal.map((entry, idx) => {
                    const isLast = idx === lahanJurnal.length - 1;
                    return (
                      <View
                        key={entry.id}
                        style={[
                          styles.listRow,
                          !isLast && styles.listRowBorder,
                        ]}
                      >
                        <View style={styles.jurnalIconBox}>
                          <MaterialCommunityIcons
                            name="receipt-text-outline"
                            size={16}
                            color={ThemeColors.primary}
                          />
                        </View>
                        <View style={styles.listTextCol}>
                          <Text style={styles.listItemTitle}>
                            {entry.catatan}
                          </Text>
                          <Text style={styles.listItemSub}>
                            {formatTanggalIndo(entry.tanggal)}
                          </Text>
                        </View>
                        <Text style={styles.costValueText}>
                          -{formatRupiah(entry.biaya)}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: ThemeColors.surface,
  },
  scrollView: {
    flex: 1,
    backgroundColor: ThemeColors.surface,
  },
  notFoundContainer: {
    flex: 1,
    backgroundColor: ThemeColors.background,
    justifyContent: 'center',
    padding: 24,
  },
  mapHeaderWrapper: {
    position: 'relative',
    width: '100%',
    height: 290,
  },
  mapFlatStyle: {
    borderRadius: 0,
    borderWidth: 0,
  },
  floatingHeaderActions: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  floatingCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  // Overlapping Detail Sheet
  detailSheet: {
    marginTop: -28,
    borderTopLeftRadius: Radius.sheetTop,
    borderTopRightRadius: Radius.sheetTop,
    backgroundColor: ThemeColors.surface,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 16,
    ...Shadows.sheetTop,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.outlineStrong,
    alignSelf: 'center',
    marginBottom: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleCol: {
    flex: 1,
    gap: 3,
  },
  lahanTitle: {
    fontSize: 22,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.3,
  },
  lahanSubtitle: {
    fontSize: 13.5,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  hstPill: {
    backgroundColor: ThemeColors.surfaceSage,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  hstPillText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  // Geofence Card
  geofenceCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: ThemeColors.surfaceVariant,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    borderRadius: Radius.lg,
    padding: 14,
  },
  geofenceIconBox: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: ThemeColors.surfaceSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  geofenceTextCol: {
    flex: 1,
    gap: 3,
  },
  geofenceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  geofenceTitle: {
    fontSize: 13.5,
    fontFamily: FontFamilies.displaySemiBold,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  radiusBadge: {
    backgroundColor: ThemeColors.surfaceSage,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  radiusBadgeText: {
    fontSize: 10.5,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  geofenceAddress: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    lineHeight: 17,
  },
  // Cycle Progress
  cycleCard: {
    backgroundColor: ThemeColors.surface,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    borderRadius: Radius.lg,
    padding: 14,
    gap: 8,
  },
  cycleHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cycleTitle: {
    fontSize: 14,
    fontFamily: FontFamilies.displaySemiBold,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  cyclePercent: {
    fontSize: 13,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  cycleTrack: {
    height: 7,
    backgroundColor: ThemeColors.surfaceSage,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  cycleFill: {
    height: '100%',
    backgroundColor: ThemeColors.primary,
    borderRadius: Radius.full,
  },
  cycleMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cycleMetaText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  // Segmented Tabs
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: ThemeColors.surfaceVariant,
    borderRadius: Radius.full,
    padding: 4,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: ThemeColors.primary,
  },
  segmentText: {
    fontSize: 12.5,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
  },
  segmentTextActive: {
    color: ThemeColors.onPrimary,
  },
  // Tab List
  emptyBox: {
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    borderRadius: Radius.lg,
    padding: 16,
    backgroundColor: ThemeColors.surfaceVariant,
  },
  listContainer: {
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    borderRadius: Radius.lg,
    backgroundColor: ThemeColors.surface,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  listRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: ThemeColors.outline,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: ThemeColors.outlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkCircleDone: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  listTextCol: {
    flex: 1,
    gap: 2,
  },
  listItemTitle: {
    fontSize: 14,
    fontFamily: FontFamilies.displaySemiBold,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  listItemTitleDone: {
    textDecorationLine: 'line-through',
    color: ThemeColors.textMuted,
  },
  listItemSub: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
  },
  timeBadgeText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  jurnalTabWrapper: {
    gap: 12,
  },
  jurnalSummaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ThemeColors.surfaceSage,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  jurnalSummaryLabel: {
    fontSize: 12.5,
    fontFamily: FontFamilies.bodyMedium,
    color: ThemeColors.primary,
  },
  jurnalSummaryValue: {
    fontSize: 15,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  jurnalIconBox: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    backgroundColor: ThemeColors.surfaceSage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  costValueText: {
    fontSize: 13.5,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.error,
    fontVariant: ['tabular-nums'],
  },
});

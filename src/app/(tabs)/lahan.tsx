import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import {
  FontFamilies,
  Radius,
  Shadows,
  Spacing,
  ThemeColors,
} from '../../constants/theme';
import { Lahan, useAppContext } from '../../context/AppContext';
import { useLocationPermission } from '../../hooks/useLocationPermission';
import {
  fetchAddressFromCoords,
  fetchCoordsFromAddress,
} from '../../utils/location';
import { getTodayLocalIso } from '../../utils/formatters';
import { recordRender } from '../../utils/perfRegistry';
import { LahanPlotCard } from '../../components/LahanPlotCard';
import { LahanMapView } from '../../components/LahanMapView';
import { LocationPickerModal } from '../../components/LocationPickerModal';
import { AppCard } from '../../components/AppCard';
import { FormModal } from '../../components/FormModal';
import { FormInput } from '../../components/FormInput';
import { PrimaryButton } from '../../components/PrimaryButton';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';

type CropFilter = 'Semua' | 'Padi' | 'Jagung' | 'Palawija';

const PREDEFINED_CROPS = ['Padi Ciherang', 'Jagung Manis', 'Cabai Rawit Merah'];

function computeTotalAreaSummary(lahanList: Lahan[]): string {
  let totalHa = 0;
  let parsedAny = false;
  for (const item of lahanList) {
    const raw = (item.luas || '').toLowerCase().replace(',', '.');
    const match = raw.match(/[\d.]+/);
    if (!match) continue;
    const val = parseFloat(match[0]);
    if (isNaN(val)) continue;
    parsedAny = true;
    if (raw.includes('m')) {
      totalHa += val / 10000;
    } else {
      totalHa += val;
    }
  }
  if (!parsedAny || totalHa <= 0) {
    return `${lahanList.length} petak terdaftar`;
  }
  return `${lahanList.length} petak • ${totalHa.toFixed(2)} Ha`;
}

export default function LahanScreen() {
  recordRender('LahanScreen');

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    lahanList,
    addLahan,
    isLoading,
    error,
    apiStatus,
    statusCode,
    isSimulationActive,
    refetchAll,
  } = useAppContext();

  const { requestPermission } = useLocationPermission();

  const [isAdding, setIsAdding] = useState(false);
  const [cropFilter, setCropFilter] = useState<CropFilter>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [nama, setNama] = useState('');
  const [luas, setLuas] = useState('');
  const [tanaman, setTanaman] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [address, setAddress] = useState<string>('');
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isGeocodingAddress, setIsGeocodingAddress] = useState<boolean>(false);
  const [geocodeStatusText, setGeocodeStatusText] = useState<string | null>(
    null
  );
  const [isMapPickerOpen, setIsMapPickerOpen] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Cegah auto-geocode berjalan ulang saat alamat diisi otomatis oleh GPS atau Peta
  const skipNextAutoGeocodeRef = useRef<boolean>(false);

  // Auto-geocode saat pengguna mengetik alamat lahan secara manual (debounced 900ms)
  useEffect(() => {
    if (!isAdding) return;

    if (skipNextAutoGeocodeRef.current) {
      skipNextAutoGeocodeRef.current = false;
      return;
    }

    const trimmed = address.trim();
    if (trimmed.length < 5) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setIsGeocodingAddress(true);
      setGeocodeStatusText('Mencari koordinat dari alamat...');
      void fetchCoordsFromAddress(trimmed, controller.signal)
        .then((result) => {
          if (controller.signal.aborted) return;
          if (result) {
            setLatitude(result.latitude);
            setLongitude(result.longitude);
            setGeocodeStatusText(
              `Koordinat ditemukan otomatis (${result.latitude.toFixed(4)}, ${result.longitude.toFixed(4)})`
            );
          } else {
            setGeocodeStatusText(
              'Koordinat belum ditemukan. Tambahkan kecamatan/kota atau pilih di peta.'
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsGeocodingAddress(false);
          }
        });
    }, 900);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [address, isAdding]);

  const handleManualGeocodeSearch = useCallback(async () => {
    const trimmed = address.trim();
    if (trimmed.length < 4) {
      setGeocodeStatusText('Ketik minimal 4 karakter alamat untuk mencari koordinat.');
      return;
    }
    setIsGeocodingAddress(true);
    setGeocodeStatusText('Mencari koordinat dari alamat...');
    try {
      const result = await fetchCoordsFromAddress(trimmed);
      if (result) {
        setLatitude(result.latitude);
        setLongitude(result.longitude);
        setGeocodeStatusText(
          `Koordinat ditemukan (${result.latitude.toFixed(4)}, ${result.longitude.toFixed(4)})`
        );
      } else {
        setGeocodeStatusText(
          'Alamat belum ditemukan. Coba tambahkan kecamatan/kota atau pilih langsung di peta.'
        );
      }
    } finally {
      setIsGeocodingAddress(false);
    }
  }, [address]);

  const handleConfirmMapPoint = useCallback(
    (result: { latitude: number; longitude: number; address: string }) => {
      skipNextAutoGeocodeRef.current = true;
      setLatitude(result.latitude);
      setLongitude(result.longitude);
      setAddress(result.address);
      setGeocodeStatusText(
        `Titik dipilih di peta (${result.latitude.toFixed(4)}, ${result.longitude.toFixed(4)})`
      );
      setIsMapPickerOpen(false);
    },
    []
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchAll();
    setRefreshing(false);
  }, [refetchAll]);

  const handleOpenDetail = useCallback(
    (id: string) => {
      router.push(`/lahan/${id}` as Href);
    },
    [router]
  );

  const handleGetCurrentLocation = async () => {
    setIsLocating(true);
    setFormError(null);
    try {
      const hasPermission = await requestPermission();
      if (!hasPermission) {
        setFormError(
          'Izin akses lokasi ditolak. Silakan aktifkan melalui pengaturan perangkat.'
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude: lat, longitude: lon } = location.coords;
      setLatitude(lat);
      setLongitude(lon);

      const fetchedAddress = await fetchAddressFromCoords(lat, lon);
      skipNextAutoGeocodeRef.current = true;
      setAddress(fetchedAddress);
      setGeocodeStatusText(
        `Lokasi GPS terdeteksi (${lat.toFixed(4)}, ${lon.toFixed(4)})`
      );
    } catch (err: any) {
      setFormError(err.message || 'Gagal mengambil koordinat lokasi.');
    } finally {
      setIsLocating(false);
    }
  };

  const handleAdd = async () => {
    setFormError(null);
    if (!nama.trim() || !luas.trim() || !tanaman.trim()) {
      setFormError('Harap lengkapi nama lahan, luas area, dan jenis tanaman.');
      return;
    }

    setIsSubmitting(true);
    try {
      await addLahan({
        nama: nama.trim(),
        luas: luas.trim(),
        tanaman: tanaman.trim(),
        tanggalTanam: getTodayLocalIso(),
        latitude,
        longitude,
        address: address.trim() || null,
      });

      setNama('');
      setLuas('');
      setTanaman('');
      setLatitude(null);
      setLongitude(null);
      setAddress('');
      setGeocodeStatusText(null);
      setIsAdding(false);
    } catch (err: any) {
      setFormError(err.message || 'Gagal menyimpan data lahan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalAreaSummary = useMemo(
    () => computeTotalAreaSummary(lahanList),
    [lahanList]
  );

  const filteredLahan = useMemo(() => {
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

  const keyExtractor = useCallback((item: Lahan) => item.id, []);

  const renderPlotItem = useCallback(
    ({ item, index }: { item: Lahan; index: number }) => (
      <LahanPlotCard
        lahan={item}
        index={index}
        onPressDetail={handleOpenDetail}
      />
    ),
    [handleOpenDetail]
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.headerStack}>
        {/* 1. Header Daftar Lahan + GPS Aktif Pill */}
        <View style={styles.screenHeaderRow}>
          <View style={styles.screenTitleCol}>
            <Text style={styles.screenTitle}>Daftar Lahan</Text>
            <Text style={styles.screenSubtitle}>{totalAreaSummary}</Text>
          </View>

          <View style={styles.gpsStatusPill}>
            <MaterialCommunityIcons
              name="crosshairs-gps"
              size={14}
              color={ThemeColors.primary}
            />
            <Text style={styles.gpsStatusText}>GPS Aktif</Text>
          </View>
        </View>

        {error && lahanList.length > 0 && (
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

        {/* 2. Pill Search Bar */}
        <View style={styles.searchPill}>
          <MaterialCommunityIcons
            name="magnify"
            size={20}
            color={ThemeColors.textSecondary}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nama lahan, komoditas, atau alamat..."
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

        {/* 3. Horizontal Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChipsRow}
        >
          {(
            [
              { key: 'Semua', label: `Semua (${lahanList.length})` },
              { key: 'Padi', label: 'Padi' },
              { key: 'Jagung', label: 'Jagung' },
              { key: 'Palawija', label: 'Palawija' },
            ] as { key: CropFilter; label: string }[]
          ).map((chip) => {
            const active = cropFilter === chip.key;
            return (
              <TouchableOpacity
                key={chip.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setCropFilter(chip.key)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {chip.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    ),
    [
      totalAreaSummary,
      error,
      lahanList.length,
      apiStatus,
      statusCode,
      onRefresh,
      refreshing,
      searchQuery,
      cropFilter,
    ]
  );

  if (isLoading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ThemeColors.primary} />
        <Text style={styles.loadingText}>Memuat data lahan...</Text>
      </View>
    );
  }

  if (error && (isSimulationActive || lahanList.length === 0)) {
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
    <View style={styles.keyboardContainer}>
      <FlatList
        data={filteredLahan}
        keyExtractor={keyExtractor}
        renderItem={renderPlotItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          !isAdding ? (
            <AppCard style={styles.emptyCard}>
              <EmptyState
                iconName="sprout-outline"
                title={
                  searchQuery.trim()
                    ? 'Lahan tidak ditemukan'
                    : 'Belum ada lahan terdaftar'
                }
                description={
                  searchQuery.trim()
                    ? 'Coba ubah kata kunci pencarian atau pilih filter komoditas lain.'
                    : 'Tambahkan petak sawah atau kebun pertama Anda untuk mulai mencatat.'
                }
                action={
                  !searchQuery.trim() ? (
                    <PrimaryButton
                      title="Tambah Lahan"
                      onPress={() => setIsAdding(true)}
                    />
                  ) : undefined
                }
              />
            </AppCard>
          ) : undefined
        }
        style={styles.container}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, 16) + 10,
            paddingBottom: Math.max(insets.bottom, 16) + 112,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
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
        accessibilityLabel="Tambah petak lahan baru"
      >
        <MaterialCommunityIcons name="plus" size={26} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Form Modal Tambah Lahan */}
      <FormModal
        visible={isAdding && !isMapPickerOpen}
        onClose={() => {
          setIsAdding(false);
          setFormError(null);
        }}
        title="Tambah Lahan Baru"
        subtitle="Isi informasi petak dan komoditas yang ditanam"
      >
        {formError && (
          <View style={styles.errorBox}>
            <MaterialCommunityIcons
              name="alert-circle-outline"
              size={16}
              color={ThemeColors.error}
            />
            <Text style={styles.errorBoxText}>{formError}</Text>
          </View>
        )}

        <FormInput
          label="Nama lahan"
          placeholder="Contoh: Blok Sawah Barat"
          value={nama}
          onChangeText={setNama}
        />

        <FormInput
          label="Luas area"
          placeholder="Contoh: 1.2 Ha atau 800 m²"
          value={luas}
          onChangeText={setLuas}
        />

        <View style={styles.cropSelectorSection}>
          <Text style={styles.cropSectionLabel}>Pilih cepat komoditas</Text>
          <View style={styles.cropChipsRow}>
            {PREDEFINED_CROPS.map((crop) => {
              const isSelected = tanaman === crop;
              return (
                <TouchableOpacity
                  key={crop}
                  style={[
                    styles.cropChip,
                    isSelected && styles.cropChipSelected,
                  ]}
                  onPress={() => setTanaman(crop)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.cropChipText,
                      isSelected && styles.cropChipTextSelected,
                    ]}
                  >
                    {crop}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <FormInput
          label="Atau tulis komoditas lain"
          placeholder="Contoh: Kedelai, Bawang Merah"
          value={tanaman}
          onChangeText={setTanaman}
        />

        <View style={styles.locationSection}>
          <View style={styles.locationHeaderRow}>
            <Text style={styles.locationSectionLabel}>Lokasi lahan (GPS)</Text>
            {latitude !== null && longitude !== null && (
              <Text style={styles.coordsBadgeText}>
                {latitude.toFixed(4)}, {longitude.toFixed(4)}
              </Text>
            )}
          </View>

          <View style={styles.locationButtonsRow}>
            <TouchableOpacity
              style={[
                styles.locationBtn,
                styles.locationBtnHalf,
                isLocating && styles.locationBtnDisabled,
              ]}
              onPress={handleGetCurrentLocation}
              disabled={isLocating}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Ambil koordinat lokasi saat ini"
            >
              {isLocating ? (
                <>
                  <ActivityIndicator
                    size="small"
                    color={ThemeColors.primary}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.locationBtnText}>Mendeteksi...</Text>
                </>
              ) : (
                <>
                  <MaterialCommunityIcons
                    name="crosshairs-gps"
                    size={16}
                    color={ThemeColors.primary}
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.locationBtnText}>GPS Saat Ini</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.locationBtn, styles.locationBtnHalf, styles.mapPickerBtn]}
              onPress={() => setIsMapPickerOpen(true)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Pilih titik koordinat di peta"
            >
              <MaterialCommunityIcons
                name="map-marker-plus-outline"
                size={16}
                color={ThemeColors.primary}
                style={{ marginRight: 6 }}
              />
              <Text style={styles.locationBtnText}>Pilih di Peta</Text>
            </TouchableOpacity>
          </View>

          {latitude !== null && longitude !== null ? (
            <View style={styles.mapPreviewWrapper}>
              <LahanMapView
                latitude={latitude}
                longitude={longitude}
                namaLahan={nama.trim() || 'Titik Lahan Baru'}
                address={address.trim() || null}
                height={118}
              />
            </View>
          ) : null}
        </View>

        <FormInput
          label="Alamat lahan (otomatis cari koordinat)"
          placeholder="Contoh: Cisaat, Sukabumi, Jawa Barat"
          value={address}
          onChangeText={(text) => {
            setAddress(text);
            if (!text.trim()) {
              setGeocodeStatusText(null);
            }
          }}
          hint={
            geocodeStatusText ||
            'Ketik alamat lengkap untuk mencari koordinat GPS otomatis.'
          }
          rightElement={
            isGeocodingAddress ? (
              <ActivityIndicator size="small" color={ThemeColors.primary} />
            ) : (
              <TouchableOpacity
                onPress={() => void handleManualGeocodeSearch()}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Cari koordinat dari alamat"
              >
                <MaterialCommunityIcons
                  name="map-search-outline"
                  size={20}
                  color={ThemeColors.primary}
                />
              </TouchableOpacity>
            )
          }
        />

        <PrimaryButton
          title="Simpan Lahan"
          onPress={handleAdd}
          loading={isSubmitting}
          disabled={isSubmitting}
        />
      </FormModal>

      {isMapPickerOpen ? (
        <LocationPickerModal
          visible={isMapPickerOpen}
          initialLatitude={latitude}
          initialLongitude={longitude}
          onClose={() => setIsMapPickerOpen(false)}
          onConfirm={handleConfirmMapPoint}
        />
      ) : null}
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
    fontFamily: FontFamilies.bodyMedium,
    color: ThemeColors.textSecondary,
  },
  container: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.margin,
  },
  headerStack: {
    gap: 14,
    marginBottom: 14,
  },
  screenHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  screenTitleCol: {
    flex: 1,
    gap: 2,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.3,
  },
  screenSubtitle: {
    fontSize: 13,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  gpsStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ThemeColors.surfaceSage,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  gpsStatusText: {
    fontSize: 11,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
  searchPill: {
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
  filterChipsRow: {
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
  emptyCard: {
    padding: 20,
    borderRadius: Radius.card,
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
  // Modal Form Styles
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ThemeColors.errorContainer,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 14,
  },
  errorBoxText: {
    flex: 1,
    fontSize: 13,
    color: ThemeColors.onErrorContainer,
    fontWeight: '500',
  },
  cropSelectorSection: {
    marginBottom: 14,
  },
  cropSectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.text,
    marginBottom: 8,
  },
  cropChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cropChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surface,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
  },
  cropChipSelected: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  cropChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
  },
  cropChipTextSelected: {
    color: ThemeColors.onPrimary,
  },
  locationSection: {
    marginBottom: 14,
  },
  locationHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationSectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  coordsBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  locationButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  locationBtnHalf: {
    flex: 1,
    paddingHorizontal: 10,
  },
  mapPickerBtn: {
    backgroundColor: ThemeColors.surface,
  },
  mapPreviewWrapper: {
    marginTop: 10,
  },
  locationBtn: {
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: ThemeColors.surfaceSage,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  locationBtnDisabled: {
    opacity: 0.6,
  },
  locationBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
});

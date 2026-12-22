import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, {
  MapPressEvent,
  Marker,
  PROVIDER_DEFAULT,
  Region,
} from 'react-native-maps';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Radius, Shadows, Spacing, ThemeColors } from '../constants/theme';
import { fetchAddressFromCoords } from '../utils/location';

const DEFAULT_LATITUDE = -6.9277;
const DEFAULT_LONGITUDE = 106.9299;

export interface LocationPickerModalProps {
  visible: boolean;
  initialLatitude?: number | null;
  initialLongitude?: number | null;
  onClose: () => void;
  onConfirm: (result: {
    latitude: number;
    longitude: number;
    address: string;
  }) => void;
}

/**
 * Modal Peta Interaktif untuk memilih titik koordinat lahan secara presisi:
 * - Pengguna dapat mengetuk lokasi mana saja di peta atau menggeser pin (Marker).
 * - Tersedia tombol pusatkan ke posisi GPS perangkat saat ini.
 * - Secara otomatis melakukan reverse geocoding untuk pratinjau alamat.
 */
export function LocationPickerModal({
  visible,
  initialLatitude,
  initialLongitude,
  onClose,
  onConfirm,
}: LocationPickerModalProps) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView | null>(null);

  const startLat =
    typeof initialLatitude === 'number' && !isNaN(initialLatitude)
      ? initialLatitude
      : DEFAULT_LATITUDE;
  const startLon =
    typeof initialLongitude === 'number' && !isNaN(initialLongitude)
      ? initialLongitude
      : DEFAULT_LONGITUDE;

  const [selectedCoords, setSelectedCoords] = useState<{
    latitude: number;
    longitude: number;
  }>({
    latitude: startLat,
    longitude: startLon,
  });
  const [previewAddress, setPreviewAddress] = useState<string>(
    'Ketuk peta atau geser pin untuk menentukan lokasi lahan'
  );
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [isLocatingMe, setIsLocatingMe] = useState(false);

  const resolveAddress = useCallback(async (lat: number, lon: number) => {
    setIsResolvingAddress(true);
    try {
      const addr = await fetchAddressFromCoords(lat, lon);
      setPreviewAddress(addr);
    } finally {
      setIsResolvingAddress(false);
    }
  }, []);

  // Muat pratinjau alamat untuk titik awal saat modal tampil
  useEffect(() => {
    if (!visible) return;
    let isMounted = true;

    void fetchAddressFromCoords(startLat, startLon).then((addr) => {
      if (isMounted) {
        setPreviewAddress(addr);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [visible, startLat, startLon]);

  const moveSelection = useCallback(
    (lat: number, lon: number, animate = false) => {
      setSelectedCoords({ latitude: lat, longitude: lon });
      if (animate && mapRef.current) {
        const nextRegion: Region = {
          latitude: lat,
          longitude: lon,
          latitudeDelta: 0.008,
          longitudeDelta: 0.008,
        };
        mapRef.current.animateToRegion(nextRegion, 350);
      }
      void resolveAddress(lat, lon);
    },
    [resolveAddress]
  );

  const handleMapPress = useCallback(
    (event: MapPressEvent) => {
      const { latitude, longitude } = event.nativeEvent.coordinate;
      moveSelection(latitude, longitude, false);
    },
    [moveSelection]
  );

  const handleRecenterGps = useCallback(async () => {
    setIsLocatingMe(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== Location.PermissionStatus.GRANTED) {
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      moveSelection(pos.coords.latitude, pos.coords.longitude, true);
    } catch {
      // Abaikan jika GPS sementara tidak tersedia
    } finally {
      setIsLocatingMe(false);
    }
  }, [moveSelection]);

  const handleConfirm = useCallback(() => {
    onConfirm({
      latitude: selectedCoords.latitude,
      longitude: selectedCoords.longitude,
      address: previewAddress,
    });
  }, [onConfirm, selectedCoords, previewAddress]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header Bar */}
        <View
          style={[
            styles.headerBar,
            { paddingTop: Math.max(insets.top, 16) + 8 },
          ]}
        >
          <TouchableOpacity
            style={styles.headerBackBtn}
            onPress={onClose}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Tutup pemilih lokasi peta"
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={22}
              color={ThemeColors.text}
            />
          </TouchableOpacity>
          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle}>Pilih Titik Koordinat</Text>
            <Text style={styles.headerSubtitle}>
              Ketuk peta atau geser pin hijau ke lokasi lahan
            </Text>
          </View>
        </View>

        {/* Interactive Map */}
        <View style={styles.mapWrapper}>
          {Platform.OS === 'web' ? (
            <View style={styles.webFallback}>
              <MaterialCommunityIcons
                name="map-marker-radius-outline"
                size={40}
                color={ThemeColors.primary}
              />
              <Text style={styles.webFallbackText}>
                Peta interaktif tersedia di perangkat Android/iOS.
              </Text>
            </View>
          ) : (
            <MapView
              ref={mapRef}
              provider={PROVIDER_DEFAULT}
              style={styles.map}
              initialRegion={{
                latitude: startLat,
                longitude: startLon,
                latitudeDelta: 0.01,
                longitudeDelta: 0.01,
              }}
              onPress={handleMapPress}
              showsUserLocation
              showsMyLocationButton={false}
            >
              <Marker
                coordinate={selectedCoords}
                draggable
                pinColor={ThemeColors.primary}
                onDragEnd={(e) => {
                  const { latitude, longitude } = e.nativeEvent.coordinate;
                  moveSelection(latitude, longitude, false);
                }}
              />
            </MapView>
          )}

          {/* Recenter GPS Floating Button */}
          <TouchableOpacity
            style={styles.recenterBtn}
            onPress={() => void handleRecenterGps()}
            disabled={isLocatingMe}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Pusatkan ke lokasi GPS saat ini"
          >
            {isLocatingMe ? (
              <ActivityIndicator size="small" color={ThemeColors.primary} />
            ) : (
              <MaterialCommunityIcons
                name="crosshairs-gps"
                size={22}
                color={ThemeColors.primary}
              />
            )}
          </TouchableOpacity>
        </View>

        {/* Bottom Confirmation Sheet */}
        <View
          style={[
            styles.bottomCard,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
          ]}
        >
          <View style={styles.coordsRow}>
            <View style={styles.coordsPill}>
              <MaterialCommunityIcons
                name="map-marker"
                size={14}
                color={ThemeColors.primary}
              />
              <Text style={styles.coordsText}>
                {selectedCoords.latitude.toFixed(5)},{' '}
                {selectedCoords.longitude.toFixed(5)}
              </Text>
            </View>
            {isResolvingAddress ? (
              <ActivityIndicator size="small" color={ThemeColors.primary} />
            ) : null}
          </View>

          <Text style={styles.addressPreview} numberOfLines={2}>
            {previewAddress}
          </Text>

          <TouchableOpacity
            style={styles.confirmBtn}
            onPress={handleConfirm}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Gunakan titik koordinat ini"
          >
            <MaterialCommunityIcons name="check" size={18} color="#FFFFFF" />
            <Text style={styles.confirmBtnText}>Gunakan Titik Ini</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ThemeColors.background,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.margin,
    paddingBottom: 12,
    backgroundColor: ThemeColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ThemeColors.outline,
  },
  headerBackBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  headerSubtitle: {
    fontSize: 12,
    color: ThemeColors.textSecondary,
    marginTop: 1,
  },
  mapWrapper: {
    flex: 1,
    position: 'relative',
  },
  map: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  webFallbackText: {
    fontSize: 13.5,
    color: ThemeColors.textSecondary,
    textAlign: 'center',
  },
  recenterBtn: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    width: 46,
    height: 46,
    borderRadius: Radius.full,
    backgroundColor: ThemeColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    ...Shadows.card,
  },
  bottomCard: {
    backgroundColor: ThemeColors.surface,
    borderTopLeftRadius: Radius.sheetTop,
    borderTopRightRadius: Radius.sheetTop,
    paddingHorizontal: Spacing.margin,
    paddingTop: 16,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: ThemeColors.outline,
    ...Shadows.sheetTop,
  },
  coordsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  coordsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ThemeColors.surfaceSage,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
  },
  coordsText: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  addressPreview: {
    fontSize: 13.5,
    color: ThemeColors.text,
    lineHeight: 19,
  },
  confirmBtn: {
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: ThemeColors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  confirmBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

import React, { useMemo } from 'react';
import { View, StyleSheet, Text, ViewStyle, Platform } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Radius } from '../constants/theme';

export interface LahanMapViewProps {
  latitude?: number | null;
  longitude?: number | null;
  namaLahan?: string;
  address?: string | null;
  style?: ViewStyle;
  height?: number;
}

// Koordinat default persawahan Sukabumi Jawa Barat jika koordinat belum terekam
const DEFAULT_LATITUDE = -6.9277;
const DEFAULT_LONGITUDE = 106.9299;

/**
 * Komponen statis visualisasi peta lahan berbasis react-native-maps (Week 13 Optimized):
 * - Dibungkus React.memo & useMemo region agar native MapView tidak re-render sia-sia.
 * - Mengaktifkan liteMode di Android (bitmap statis hemat RAM & GPU dibanding OpenGL penuh).
 * - Mematikan seluruh interaksi sentuh agar UI bersih & scroll FlatList mulus.
 */
function LahanMapViewInner({
  latitude,
  longitude,
  namaLahan = 'Petak Lahan',
  address,
  style,
  height = 140,
}: LahanMapViewProps) {
  const effectiveLat =
    typeof latitude === 'number' && !isNaN(latitude)
      ? latitude
      : DEFAULT_LATITUDE;
  const effectiveLon =
    typeof longitude === 'number' && !isNaN(longitude)
      ? longitude
      : DEFAULT_LONGITUDE;

  const initialRegion = useMemo(
    () => ({
      latitude: effectiveLat,
      longitude: effectiveLon,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    }),
    [effectiveLat, effectiveLon]
  );

  const markerCoordinate = useMemo(
    () => ({
      latitude: effectiveLat,
      longitude: effectiveLon,
    }),
    [effectiveLat, effectiveLon]
  );

  return (
    <View style={[styles.container, { height }, style]}>
      <MapView
        key={`${effectiveLat.toFixed(4)}_${effectiveLon.toFixed(4)}`}
        provider={PROVIDER_DEFAULT}
        style={styles.map}
        initialRegion={initialRegion}
        liteMode={Platform.OS === 'android'}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        showsUserLocation={false}
        showsCompass={false}
        showsScale={false}
        toolbarEnabled={false}
      >
        <Marker
          coordinate={markerCoordinate}
          title={namaLahan}
          description={address || 'Titik Koordinat Lahan Pertanian'}
          pinColor="#1B6B43"
        />
      </MapView>

      {/* Label Badge Koordinat Overlay */}
      <View style={styles.badgeOverlay}>
        <MaterialCommunityIcons name="map-marker" size={12} color="#1B6B43" />
        <Text style={styles.badgeText} numberOfLines={1}>
          {effectiveLat.toFixed(4)}, {effectiveLon.toFixed(4)}
        </Text>
      </View>
    </View>
  );
}

export const LahanMapView = React.memo(LahanMapViewInner);

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: Radius.md,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#ECEEEB',
    backgroundColor: '#F2F4F1',
  },
  map: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  badgeOverlay: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
    gap: 4,
    borderWidth: 1,
    borderColor: '#ECEEEB',
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#111827',
  },
});

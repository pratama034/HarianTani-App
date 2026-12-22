import * as Location from 'expo-location';
import { Platform } from 'react-native';

export interface GeocodedPoint {
  latitude: number;
  longitude: number;
  resolvedAddress?: string;
}

/**
 * Mengubah koordinat geografis (latitude, longitude) menjadi format alamat tekstual
 * menggunakan Location.reverseGeocodeAsync() (Reverse Geocoding).
 *
 * @param latitude Garis lintang (numeric)
 * @param longitude Garis bujur (numeric)
 * @returns String alamat yang mudah dibaca atau fallback koordinat jika reverse geocoding kosong
 */
export async function fetchAddressFromCoords(
  latitude: number,
  longitude: number
): Promise<string> {
  try {
    const results = await Location.reverseGeocodeAsync({ latitude, longitude });

    if (!results || results.length === 0) {
      return `Lat: ${latitude.toFixed(5)}, Lon: ${longitude.toFixed(5)}`;
    }

    const place = results[0];
    const street = place.street || place.name || '';
    const district = place.district || place.subregion || '';
    const city = place.city || '';
    const region = place.region || '';

    const addressParts = [street, district, city, region]
      .map((part) => part.trim())
      .filter((part) => part.length > 0);

    if (addressParts.length > 0) {
      return addressParts.join(', ');
    }

    return `Lat: ${latitude.toFixed(5)}, Lon: ${longitude.toFixed(5)}`;
  } catch (err) {
    console.warn('[fetchAddressFromCoords] Gagal melakukan reverse geocode:', err);
    return `Lat: ${latitude.toFixed(5)}, Lon: ${longitude.toFixed(5)}`;
  }
}

/**
 * Mengubah teks alamat lahan menjadi titik koordinat geografis (Forward Geocoding).
 * Menggunakan Location.geocodeAsync() sebagai jalur utama pada perangkat native,
 * dengan fallback OpenStreetMap Nominatim jika geocoder native tidak mengembalikan hasil.
 *
 * @param rawAddress Alamat lahan yang diketik pengguna (mis. "Cisaat, Sukabumi")
 * @param signal AbortSignal opsional untuk membatalkan request saat pengguna masih mengetik
 */
export async function fetchCoordsFromAddress(
  rawAddress: string,
  signal?: AbortSignal
): Promise<GeocodedPoint | null> {
  const query = rawAddress.trim();
  if (query.length < 4) {
    return null;
  }

  // 1. Jalur Utama: Native Geocoder (Android/iOS)
  if (Platform.OS !== 'web') {
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status === Location.PermissionStatus.GRANTED) {
        const results = await Location.geocodeAsync(query);
        if (signal?.aborted) return null;

        if (results && results.length > 0) {
          const first = results[0];
          if (
            typeof first.latitude === 'number' &&
            typeof first.longitude === 'number' &&
            !isNaN(first.latitude) &&
            !isNaN(first.longitude)
          ) {
            return {
              latitude: first.latitude,
              longitude: first.longitude,
            };
          }
        }
      }
    } catch {
      // Lanjut ke fallback Nominatim di bawah
    }
  }

  if (signal?.aborted) return null;

  // 2. Fallback: OpenStreetMap Nominatim API (gratis, tanpa API key, fokus wilayah Indonesia)
  try {
    const encoded = encodeURIComponent(query);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=id&q=${encoded}`;
    const response = await fetch(url, {
      signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'HarianTani-App/1.0 (Mobile Agritech)',
      },
    });

    if (!response.ok || signal?.aborted) {
      return null;
    }

    const data = (await response.json()) as {
      lat?: string;
      lon?: string;
      display_name?: string;
    }[];

    if (Array.isArray(data) && data.length > 0) {
      const lat = parseFloat(data[0].lat ?? '');
      const lon = parseFloat(data[0].lon ?? '');
      if (!isNaN(lat) && !isNaN(lon)) {
        return {
          latitude: lat,
          longitude: lon,
          resolvedAddress: data[0].display_name,
        };
      }
    }
  } catch {
    // Abaikan AbortError / offline
  }

  return null;
}

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FontFamilies, Radius, Shadows, ThemeColors } from '../constants/theme';
import { Lahan } from '../types/api';
import { calculateHstDays, formatTanggalIndo } from '../utils/formatters';

export interface LahanPlotCardProps {
  lahan: Lahan;
  index: number;
  onPressDetail: (id: string) => void;
}

function LahanPlotCardInner({ lahan, onPressDetail }: LahanPlotCardProps) {
  const hst = calculateHstDays(lahan.tanggalTanam, 0);
  const isCorn = lahan.tanaman.toLowerCase().includes('jagung');
  const totalCycle = isCorn ? 95 : 115;
  const pct = Math.min(100, Math.max(0, Math.round((hst / totalCycle) * 100)));
  const hasCoords =
    typeof lahan.latitude === 'number' && typeof lahan.longitude === 'number';

  return (
    <TouchableOpacity
      style={styles.plotCard}
      onPress={() => onPressDetail(lahan.id)}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`Buka detail lahan ${lahan.nama}`}
    >
      {/* Top Badge & Chevron */}
      <View style={styles.topMetaRow}>
        <View style={styles.hstPill}>
          <Text style={styles.hstPillText}>
            Hari ke-{hst} / {totalCycle} HST
          </Text>
        </View>

        <View style={styles.topRightRow}>
          {hasCoords && (
            <View style={styles.gpsMiniBadge}>
              <MaterialCommunityIcons
                name="map-marker-check-outline"
                size={12}
                color={ThemeColors.primary}
              />
              <Text style={styles.gpsMiniText}>GPS</Text>
            </View>
          )}
          <MaterialCommunityIcons
            name="chevron-right"
            size={20}
            color={ThemeColors.textSecondary}
          />
        </View>
      </View>

      {/* Title & Crop Metadata */}
      <View style={styles.titleBlock}>
        <Text style={styles.plotNameText} numberOfLines={1}>
          {lahan.nama}
        </Text>
        <Text style={styles.plotCropText} numberOfLines={1}>
          {lahan.tanaman} • {lahan.luas}
        </Text>
      </View>

      {/* Reverse Geocoded Address */}
      {(lahan.address || hasCoords) && (
        <View style={styles.plotLocationRow}>
          <MaterialCommunityIcons
            name="map-marker-outline"
            size={14}
            color={ThemeColors.textSecondary}
          />
          <Text style={styles.plotLocationText} numberOfLines={1}>
            {lahan.address ||
              `${lahan.latitude?.toFixed(4)}, ${lahan.longitude?.toFixed(4)}`}
          </Text>
        </View>
      )}

      {/* HST Progress Bar */}
      <View style={styles.lifecycleBox}>
        <View style={styles.lifecycleTopRow}>
          <Text style={styles.lifecycleDateText}>
            Tanam {formatTanggalIndo(lahan.tanggalTanam)}
          </Text>
          <Text style={styles.lifecycleHstText}>{pct}%</Text>
        </View>
        <View style={styles.lifecycleTrack}>
          <View style={[styles.lifecycleFill, { width: `${pct}%` }]} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

export const LahanPlotCard = React.memo(LahanPlotCardInner);

const styles = StyleSheet.create({
  plotCard: {
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.card,
    padding: 16,
    gap: 10,
    marginBottom: 12,
    ...Shadows.card,
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hstPill: {
    backgroundColor: ThemeColors.surfaceSage,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  hstPillText: {
    fontSize: 11,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  gpsMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: ThemeColors.surfaceVariant,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  gpsMiniText: {
    fontSize: 10,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
  },
  titleBlock: {
    gap: 2,
  },
  plotNameText: {
    fontSize: 16,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.1,
  },
  plotCropText: {
    fontSize: 13,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  plotLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  plotLocationText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    flex: 1,
  },
  lifecycleBox: {
    gap: 6,
    marginTop: 2,
  },
  lifecycleTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lifecycleDateText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
  },
  lifecycleHstText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  lifecycleTrack: {
    height: 6,
    backgroundColor: ThemeColors.surfaceSage,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  lifecycleFill: {
    height: '100%',
    backgroundColor: ThemeColors.primary,
    borderRadius: Radius.full,
  },
});

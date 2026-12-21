import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FontFamilies, Radius, Shadows, ThemeColors } from '../constants/theme';
import { HarvestItem } from '../types/api';
import { formatRupiah } from '../utils/formatters';

export interface HarvestCardProps {
  item: HarvestItem;
  lahanName: string;
  lahanLuas: string;
  onToggleStatus: (id: string, currentStatus: boolean) => void;
}

function HarvestCardInner({
  item,
  lahanName,
  onToggleStatus,
}: HarvestCardProps) {
  const unitPrice = item.hargaJual || 12000;
  const totalTransaksi = item.weightKg * unitPrice;
  const unitLabel = item.satuan || 'Kg';

  return (
    <View style={styles.harvestCard}>
      <View style={styles.topRow}>
        <View style={styles.titleCol}>
          <Text style={styles.commodityTitle} numberOfLines={1}>
            {item.commodity}
          </Text>
          <Text style={styles.plotSub} numberOfLines={1}>
            {lahanName} • {item.date}
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.statusPill,
            item.isCompleted ? styles.statusDone : styles.statusDraft,
          ]}
          onPress={() => onToggleStatus(item.id, item.isCompleted)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={`Ubah status panen ${item.commodity}. Status saat ini: ${
            item.isCompleted ? 'Selesai' : 'Draft'
          }`}
        >
          <Text
            style={[
              styles.statusPillText,
              item.isCompleted ? styles.statusTextDone : styles.statusTextDraft,
            ]}
          >
            {item.isCompleted ? 'Selesai' : 'Draft'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.divider} />

      <View style={styles.bottomRow}>
        <Text style={styles.qtyFormulaText}>
          {item.weightKg} {unitLabel} × {formatRupiah(unitPrice)}
        </Text>
        <Text style={styles.totalAmountText}>
          {formatRupiah(totalTransaksi)}
        </Text>
      </View>
    </View>
  );
}

export const HarvestCard = React.memo(HarvestCardInner);

const styles = StyleSheet.create({
  harvestCard: {
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.card,
    padding: 16,
    marginBottom: 10,
    gap: 12,
    ...Shadows.card,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  commodityTitle: {
    fontSize: 16,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  plotSub: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  statusDone: {
    backgroundColor: ThemeColors.surfaceSage,
  },
  statusDraft: {
    backgroundColor: ThemeColors.warningContainer,
  },
  statusPillText: {
    fontSize: 11,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
  },
  statusTextDone: {
    color: ThemeColors.primary,
  },
  statusTextDraft: {
    color: ThemeColors.onWarningContainer,
  },
  divider: {
    height: 1,
    backgroundColor: ThemeColors.outline,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  qtyFormulaText: {
    fontSize: 12.5,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  totalAmountText: {
    fontSize: 16,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
});

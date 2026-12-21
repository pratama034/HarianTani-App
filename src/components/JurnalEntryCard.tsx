import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FontFamilies, Radius, Shadows, ThemeColors } from '../constants/theme';
import { Jurnal } from '../types/api';
import { formatRupiah } from '../utils/formatters';

export interface JurnalEntryCardProps {
  jurnal: Jurnal;
  lahanName: string;
  lahanTanaman?: string;
  authorName: string;
}

function JurnalEntryCardInner({
  jurnal,
  lahanName,
  lahanTanaman,
}: JurnalEntryCardProps) {
  const hasExpense = jurnal.biaya > 0;

  return (
    <View style={styles.entryCard}>
      <View style={styles.entryTopRow}>
        <Text style={styles.entryPlotName} numberOfLines={1}>
          {lahanName}
          {lahanTanaman ? ` • ${lahanTanaman}` : ''}
        </Text>
        <Text style={styles.entryDateText}>{jurnal.tanggal}</Text>
      </View>

      <Text style={styles.entryNoteText}>{jurnal.catatan}</Text>

      <View style={styles.entryFooterRow}>
        <View
          style={[
            styles.categoryTag,
            hasExpense ? styles.categoryTagExpense : styles.categoryTagObs,
          ]}
        >
          <Text
            style={[
              styles.categoryTagText,
              hasExpense
                ? styles.categoryTagTextExpense
                : styles.categoryTagTextObs,
            ]}
          >
            {hasExpense ? 'Pengeluaran' : 'Observasi'}
          </Text>
        </View>

        <Text
          style={[
            styles.costText,
            hasExpense ? styles.costTextExpense : styles.costTextZero,
          ]}
        >
          {hasExpense ? `-${formatRupiah(jurnal.biaya)}` : 'Tanpa biaya'}
        </Text>
      </View>
    </View>
  );
}

export const JurnalEntryCard = React.memo(JurnalEntryCardInner);

const styles = StyleSheet.create({
  entryCard: {
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.lg,
    padding: 16,
    marginBottom: 10,
    gap: 10,
    ...Shadows.card,
  },
  entryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  entryPlotName: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: FontFamilies.displaySemiBold,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  entryDateText: {
    fontSize: 12,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  entryNoteText: {
    fontSize: 14,
    fontFamily: FontFamilies.bodyRegular,
    color: ThemeColors.text,
    lineHeight: 20,
  },
  entryFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: ThemeColors.outline,
  },
  categoryTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  categoryTagExpense: {
    backgroundColor: ThemeColors.errorContainer,
  },
  categoryTagObs: {
    backgroundColor: ThemeColors.surfaceSage,
  },
  categoryTagText: {
    fontSize: 11,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
  },
  categoryTagTextExpense: {
    color: ThemeColors.onErrorContainer,
  },
  categoryTagTextObs: {
    color: ThemeColors.primary,
  },
  costText: {
    fontSize: 14.5,
    fontFamily: FontFamilies.displayBold,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  costTextExpense: {
    color: ThemeColors.error,
  },
  costTextZero: {
    color: ThemeColors.textSecondary,
    fontFamily: FontFamilies.bodyMedium,
    fontWeight: '500',
    fontSize: 12.5,
  },
});

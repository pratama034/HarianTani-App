import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FontFamilies, Radius, Shadows, ThemeColors } from '../constants/theme';
import { Jadwal } from '../types/api';

export interface JadwalTaskCardProps {
  jadwal: Jadwal;
  lahanName: string;
  isToday?: boolean;
  onToggle: (id: string) => void;
}

function JadwalTaskCardInner({
  jadwal,
  lahanName,
  isToday = false,
  onToggle,
}: JadwalTaskCardProps) {
  const statusKind: 'done' | 'today' | 'pending' = jadwal.selesai
    ? 'done'
    : isToday
      ? 'today'
      : 'pending';

  const statusLabel =
    statusKind === 'done'
      ? 'Selesai'
      : statusKind === 'today'
        ? 'Hari Ini'
        : 'Tertunda';

  return (
    <TouchableOpacity
      style={styles.taskCard}
      onPress={() => onToggle(jadwal.id)}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`Centang tugas ${jadwal.kegiatan}, status ${statusLabel}`}
    >
      <View
        style={[
          styles.checkboxCircle,
          jadwal.selesai && styles.checkboxCircleChecked,
        ]}
      >
        {jadwal.selesai && (
          <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" />
        )}
      </View>

      <View style={styles.taskBodyTextCol}>
        <Text
          style={[
            styles.taskCardTitle,
            jadwal.selesai && styles.taskCardTitleDone,
          ]}
          numberOfLines={2}
        >
          {jadwal.kegiatan}
        </Text>
        <Text style={styles.taskCardMeta} numberOfLines={1}>
          {jadwal.waktu} WIB • {lahanName}
        </Text>
      </View>

      <View
        style={[
          styles.statusPill,
          statusKind === 'done'
            ? styles.statusPillDone
            : statusKind === 'today'
              ? styles.statusPillToday
              : styles.statusPillPending,
        ]}
      >
        <Text
          style={[
            styles.statusPillText,
            statusKind === 'done'
              ? styles.statusPillTextDone
              : statusKind === 'today'
                ? styles.statusPillTextToday
                : styles.statusPillTextPending,
          ]}
        >
          {statusLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export const JadwalTaskCard = React.memo(JadwalTaskCardInner);

const styles = StyleSheet.create({
  taskCard: {
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.lg,
    padding: 15,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...Shadows.card,
  },
  checkboxCircle: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    borderWidth: 1.75,
    borderColor: ThemeColors.outlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ThemeColors.surface,
  },
  checkboxCircleChecked: {
    backgroundColor: ThemeColors.primary,
    borderColor: ThemeColors.primary,
  },
  taskBodyTextCol: {
    flex: 1,
    gap: 2,
  },
  taskCardTitle: {
    fontSize: 14.5,
    fontFamily: FontFamilies.displaySemiBold,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  taskCardTitleDone: {
    textDecorationLine: 'line-through',
    color: ThemeColors.textMuted,
  },
  taskCardMeta: {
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
  statusPillDone: {
    backgroundColor: ThemeColors.surfaceSage,
  },
  statusPillToday: {
    backgroundColor: ThemeColors.surfaceSage,
  },
  statusPillPending: {
    backgroundColor: ThemeColors.warningContainer,
  },
  statusPillText: {
    fontSize: 11,
    fontFamily: FontFamilies.bodySemiBold,
    fontWeight: '600',
  },
  statusPillTextDone: {
    color: ThemeColors.primary,
  },
  statusPillTextToday: {
    color: ThemeColors.primary,
  },
  statusPillTextPending: {
    color: ThemeColors.onWarningContainer,
  },
});

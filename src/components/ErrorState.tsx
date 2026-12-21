import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ViewStyle,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ThemeColors, Radius, Spacing } from '../constants/theme';

export type ErrorStateType =
  | 'offline'
  | 'timeout'
  | 'client_error'
  | 'server_error'
  | 'error'
  | 'generic';

export interface ErrorStateProps {
  type?: ErrorStateType;
  statusCode?: number | null;
  title?: string;
  message?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  compact?: boolean;
  style?: ViewStyle;
}

/**
 * Komponen ErrorState: Visual feedback untuk kegagalan API (4xx/5xx), Timeout, dan Kondisi Offline.
 * Sesuai Slide 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, & 14 (Pekan 6 / Sprint 05: Error Handling & Offline).
 */
export function ErrorState({
  type = 'error',
  statusCode,
  title,
  message,
  onRetry,
  isRetrying = false,
  compact = false,
  style,
}: ErrorStateProps) {
  // Tentukan kategori error secara otomatis berdasarkan statusCode jika tersedia
  const resolvedType: ErrorStateType = (() => {
    if (type !== 'error') return type;
    if (statusCode === 408) return 'timeout';
    if (statusCode && statusCode >= 400 && statusCode < 500) return 'client_error';
    if (statusCode && statusCode >= 500) return 'server_error';
    return type;
  })();

  let defaultIcon: keyof typeof MaterialCommunityIcons.glyphMap = 'alert-circle-outline';
  let defaultTitle = 'Gagal mengambil data';
  let defaultMessage = 'Terjadi kendala pada server. Silakan coba lagi.';
  let iconBgColor = ThemeColors.errorContainer;
  let iconColor = ThemeColors.error;

  if (resolvedType === 'offline') {
    defaultIcon = 'wifi-off';
    defaultTitle = 'Tidak dapat terhubung ke server';
    defaultMessage = 'Periksa koneksi Anda atau pastikan server aktif lalu coba muat ulang.';
    iconBgColor = ThemeColors.errorContainer;
    iconColor = ThemeColors.error;
  } else if (resolvedType === 'timeout') {
    defaultIcon = 'clock-alert-outline';
    defaultTitle = 'Waktu permintaan habis';
    defaultMessage = 'Server tidak merespons tepat waktu (408). Silakan coba lagi.';
    iconBgColor = ThemeColors.warningContainer;
    iconColor = ThemeColors.warning;
  } else if (resolvedType === 'client_error') {
    defaultIcon = 'alert-circle-outline';
    defaultTitle = statusCode === 404 ? 'Data tidak ditemukan' : 'Permintaan tidak valid';
    defaultMessage =
      statusCode === 404
        ? 'Data yang dicari tidak tersedia di server (404).'
        : `Terjadi kendala permintaan dari aplikasi (${statusCode || '4xx'}).`;
    iconBgColor = ThemeColors.warningContainer;
    iconColor = ThemeColors.warning;
  } else if (resolvedType === 'server_error') {
    defaultIcon = 'server-network-off';
    defaultTitle = 'Server sedang bermasalah';
    defaultMessage = `Server belum dapat memproses permintaan (${statusCode || 500}). Coba lagi nanti.`;
    iconBgColor = ThemeColors.errorContainer;
    iconColor = ThemeColors.error;
  }

  const finalTitle = title || defaultTitle;
  const finalMessage = message || defaultMessage;

  if (compact) {
    return (
      <View
        style={[styles.compactContainer, style]}
        accessible={true}
        accessibilityRole="alert"
        accessibilityLabel={`${finalTitle}. ${finalMessage}`}
      >
        <View style={[styles.compactIconCircle, { backgroundColor: iconBgColor }]}>
          <MaterialCommunityIcons name={defaultIcon} size={18} color={iconColor} />
        </View>
        <View style={styles.compactContent}>
          <Text style={styles.compactTitle}>{finalTitle}</Text>
          <Text style={styles.compactMessage} numberOfLines={2}>
            {finalMessage}
          </Text>
        </View>
        {onRetry && (
          <TouchableOpacity
            style={[styles.compactRetryButton, isRetrying && styles.buttonDisabled]}
            onPress={onRetry}
            disabled={isRetrying}
            activeOpacity={0.8}
            accessible={true}
            accessibilityRole="button"
            accessibilityLabel="Coba Lagi"
          >
            {isRetrying ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <View style={styles.retryInnerRow}>
                <MaterialCommunityIcons name="refresh" size={14} color="#FFFFFF" />
                <Text style={styles.compactRetryText}>Ulangi</Text>
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View
      style={[styles.container, style]}
      accessible={true}
      accessibilityRole="alert"
      accessibilityLabel={`${finalTitle}. ${finalMessage}`}
    >
      <View style={[styles.iconCircle, { backgroundColor: iconBgColor }]}>
        <MaterialCommunityIcons name={defaultIcon} size={32} color={iconColor} />
      </View>

      <Text style={styles.title}>{isRetrying ? 'Menghubungkan ulang...' : finalTitle}</Text>
      <Text style={styles.message}>
        {isRetrying
          ? 'Sedang mengambil data terbaru dari server.'
          : finalMessage}
      </Text>

      {onRetry && (
        <TouchableOpacity
          style={[styles.retryButton, isRetrying && styles.buttonDisabled]}
          onPress={onRetry}
          disabled={isRetrying}
          activeOpacity={0.85}
          accessible={true}
          accessibilityRole="button"
          accessibilityLabel="Tombol Coba Lagi"
        >
          {isRetrying ? (
            <View style={styles.buttonInner}>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.retryButtonText}>Mencoba lagi...</Text>
            </View>
          ) : (
            <View style={styles.buttonInner}>
              <MaterialCommunityIcons name="refresh" size={18} color="#FFFFFF" />
              <Text style={styles.retryButtonText}>Coba Lagi</Text>
            </View>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    marginVertical: Spacing.md,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: ThemeColors.text,
    textAlign: 'center',
    marginBottom: 6,
  },
  message: {
    fontSize: 13.5,
    color: ThemeColors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing.lg,
    maxWidth: 300,
  },
  retryButton: {
    backgroundColor: ThemeColors.primary,
    paddingVertical: 11,
    paddingHorizontal: 24,
    borderRadius: Radius.full,
    minWidth: 150,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },

  // Compact Banner Styles
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginVertical: Spacing.xs,
  },
  compactIconCircle: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
  },
  compactContent: {
    flex: 1,
    marginRight: Spacing.xs,
  },
  compactTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#991B1B',
  },
  compactMessage: {
    fontSize: 12,
    color: '#B91C1C',
    marginTop: 1,
  },
  compactRetryButton: {
    backgroundColor: ThemeColors.error,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
  },
  compactRetryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  retryInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});

import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors, Spacing } from '../constants/theme';

export interface SplashScreenViewProps {
  statusText?: string;
}

export function SplashScreenView({
  statusText = 'Memuat data...',
}: SplashScreenViewProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: Math.max(insets.top, 24) + 16,
          paddingBottom: Math.max(insets.bottom, 24) + 16,
        },
      ]}
    >
      <View />

      {/* Center Brand Mark */}
      <View style={styles.centerPod}>
        <View style={styles.logoBox}>
          <MaterialCommunityIcons
            name="sprout"
            size={30}
            color={ThemeColors.onPrimary}
          />
        </View>

        <Text style={styles.brandTitle}>HarianTani</Text>
        <Text style={styles.brandSubtitle}>
          Catatan lahan & hasil panen harian
        </Text>
      </View>

      {/* Bottom Loading Indicator */}
      <View style={styles.bottomPod}>
        <ActivityIndicator size="small" color={ThemeColors.primary} />
        <Text style={styles.bootStatusText}>{statusText}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.margin,
  },
  centerPod: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBox: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: ThemeColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: ThemeColors.text,
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: 14,
    color: ThemeColors.textSecondary,
    marginTop: 6,
    textAlign: 'center',
  },
  bottomPod: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 12,
  },
  bootStatusText: {
    fontSize: 12.5,
    color: ThemeColors.textMuted,
    fontWeight: '500',
    marginTop: 10,
  },
});

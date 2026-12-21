import React from 'react';
import { StyleSheet, ViewProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Radius, Shadows, ThemeColors } from '../constants/theme';

export type DarkSummaryCardProps = ViewProps;

/**
 * Executive Profit Hero Card V2.0 (DESIGN_V2.md):
 * Gradasi hijau hutan (#143324 -> #1B6B43 -> #238253), radius 24px, padding 20px.
 */
export function DarkSummaryCard({ style, children, ...props }: DarkSummaryCardProps) {
  return (
    <LinearGradient
      colors={[
        ThemeColors.primaryDark,
        ThemeColors.primary,
        ThemeColors.primaryLight,
      ]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.card, style]}
      {...props}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.hero,
    padding: 20,
    overflow: 'hidden',
    ...Shadows.hero,
  },
});

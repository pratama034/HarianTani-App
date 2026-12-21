import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Radius, Spacing, ThemeColors } from '../constants/theme';
import { usePerformanceMonitor } from '../hooks/usePerformanceMonitor';
import { AppCard } from './AppCard';

export interface PerformanceMonitorCardProps {
  cachedItemCount: number;
}

/**
 * Panel Monitoring Performa & Manajemen Memori (Week 13 - Sprint 11 Demo):
 * - Task 01: Menampilkan live FPS, estimasi JS CPU/frame time, dan RAM / JS Heap.
 * - Task 02: Menampilkan Render Counter komponen untuk memverifikasi pengurangan re-render.
 * - Task 03: Menampilkan Active Resources Registry (Listener, Sensor, Timer, In-Flight Request).
 * - Before vs After Comparison: Menyimpan & membandingkan snapshot Baseline dan Sesudah Optimasi.
 */
function PerformanceMonitorCardInner({
  cachedItemCount,
}: PerformanceMonitorCardProps) {
  const {
    fps,
    avgFrameMs,
    estimatedCpuPercent,
    memoryMb,
    memorySource,
    activeResources,
    renderCounts,
    totalRenders,
    baseline,
    after,
    captureBaseline,
    captureAfter,
    resetSnapshots,
    resetCounters,
  } = usePerformanceMonitor({ cachedItemCount, enabled: true });

  const fpsColor =
    fps >= 55
      ? ThemeColors.primary
      : fps >= 40
        ? ThemeColors.warning
        : ThemeColors.error;
  const cpuColor =
    estimatedCpuPercent <= 35
      ? ThemeColors.primary
      : estimatedCpuPercent <= 65
        ? ThemeColors.warning
        : ThemeColors.error;

  return (
    <AppCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons
              name="speedometer"
              size={18}
              color={ThemeColors.primary}
            />
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.cardTitle}>
              Performance & Memory Monitor
            </Text>
            <Text style={styles.cardSubtitle}>
              Live telemetry Sprint 11 (FPS, CPU, RAM & Resource Cleanup)
            </Text>
          </View>
        </View>
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveBadgeText}>LIVE</Text>
        </View>
      </View>

      {/* 1. Metrik Utama: FPS, CPU, RAM */}
      <View style={styles.metricsGrid}>
        <View style={styles.metricBox}>
          <Text style={styles.metricLabel}>FRAME RATE</Text>
          <Text style={[styles.metricValue, { color: fpsColor }]}>
            {fps} FPS
          </Text>
          <Text style={styles.metricSub}>{avgFrameMs} ms/frame</Text>
        </View>

        <View style={styles.metricBox}>
          <Text style={styles.metricLabel}>JS CPU LOAD</Text>
          <Text style={[styles.metricValue, { color: cpuColor }]}>
            {estimatedCpuPercent}%
          </Text>
          <Text style={styles.metricSub}>JS Thread</Text>
        </View>

        <View style={styles.metricBox}>
          <Text style={styles.metricLabel}>MEMORY</Text>
          <Text style={[styles.metricValue, styles.memoryColor]}>
            {memoryMb} MB
          </Text>
          <Text style={styles.metricSub}>
            {memorySource === 'hermes'
              ? 'Hermes Heap'
              : memorySource === 'browser'
                ? 'JS Heap'
                : 'Est. Footprint'}
          </Text>
        </View>
      </View>

      {/* 2. Active Resources Registry (Bukti Cleanup Task 03) */}
      <View style={styles.sectionBox}>
        <View style={styles.sectionTopRow}>
          <Text style={styles.sectionHeading}>
            Active Resources Registry (Cleanup Audit)
          </Text>
          <Text style={styles.sectionPillText}>
            {activeResources.total} aktif
          </Text>
        </View>

        <View style={styles.resourceGrid}>
          <View style={styles.resourceChip}>
            <Text style={styles.resourceChipVal}>
              {activeResources.listener}
            </Text>
            <Text style={styles.resourceChipLabel}>Listener</Text>
          </View>
          <View style={styles.resourceChip}>
            <Text style={styles.resourceChipVal}>{activeResources.sensor}</Text>
            <Text style={styles.resourceChipLabel}>Sensor</Text>
          </View>
          <View style={styles.resourceChip}>
            <Text style={styles.resourceChipVal}>{activeResources.timer}</Text>
            <Text style={styles.resourceChipLabel}>Timer/RAF</Text>
          </View>
          <View style={styles.resourceChip}>
            <Text style={styles.resourceChipVal}>
              {activeResources.request}
            </Text>
            <Text style={styles.resourceChipLabel}>Request</Text>
          </View>
        </View>
      </View>

      {/* 3. Render Counter (Bukti Optimasi Task 02) */}
      <View style={styles.sectionBox}>
        <View style={styles.sectionTopRow}>
          <Text style={styles.sectionHeading}>
            Render Counter Layar ({totalRenders} total)
          </Text>
          <TouchableOpacity onPress={resetCounters} activeOpacity={0.75}>
            <Text style={styles.resetInlineText}>Reset Counter</Text>
          </TouchableOpacity>
        </View>

        {renderCounts.length === 0 ? (
          <Text style={styles.emptyHint}>
            Navigasikan antar tab untuk mencatat hitungan render layar.
          </Text>
        ) : (
          <View style={styles.renderList}>
            {renderCounts.slice(0, 6).map((entry) => (
              <View key={entry.name} style={styles.renderRow}>
                <Text style={styles.renderName}>{entry.name}</Text>
                <View style={styles.renderCountBadge}>
                  <Text style={styles.renderCountText}>{entry.count}x</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 4. Snapshot Perbandingan Sebelum vs Sesudah (Slide 10 Demo) */}
      <View style={styles.sectionBox}>
        <View style={styles.sectionTopRow}>
          <Text style={styles.sectionHeading}>
            Perbandingan Baseline vs Sesudah
          </Text>
          {(baseline || after) && (
            <TouchableOpacity
              onPress={() => void resetSnapshots()}
              activeOpacity={0.75}
            >
              <Text style={styles.resetInlineText}>Hapus Snapshot</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.compareRow}>
          <View style={styles.compareCard}>
            <Text style={styles.compareLabel}>SEBELUM (BASELINE)</Text>
            {baseline ? (
              <>
                <Text style={styles.compareBigVal}>{baseline.fps} FPS</Text>
                <Text style={styles.compareMeta}>
                  CPU {baseline.estimatedCpuPercent}% • {baseline.memoryMb} MB
                </Text>
                <Text style={styles.compareSubMeta}>
                  {baseline.totalRenders} render • {baseline.capturedAt}
                </Text>
              </>
            ) : (
              <Text style={styles.compareEmpty}>Belum dicatat</Text>
            )}
          </View>

          <MaterialCommunityIcons
            name="arrow-right"
            size={18}
            color={ThemeColors.primary}
          />

          <View style={[styles.compareCard, styles.compareCardAfter]}>
            <Text style={[styles.compareLabel, styles.compareLabelAfter]}>
              SESUDAH OPTIMASI
            </Text>
            {after ? (
              <>
                <Text style={[styles.compareBigVal, styles.compareBigValAfter]}>
                  {after.fps} FPS
                </Text>
                <Text style={styles.compareMeta}>
                  CPU {after.estimatedCpuPercent}% • {after.memoryMb} MB
                </Text>
                <Text style={styles.compareSubMeta}>
                  {after.totalRenders} render • {after.capturedAt}
                </Text>
              </>
            ) : (
              <Text style={styles.compareEmpty}>Belum dicatat</Text>
            )}
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.actionBtnOutline}
            onPress={() => void captureBaseline()}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="flag-outline"
              size={15}
              color={ThemeColors.primary}
            />
            <Text style={styles.actionBtnOutlineText}>Catat Baseline</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtnSolid}
            onPress={() => void captureAfter()}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons
              name="check-decagram-outline"
              size={15}
              color="#FFFFFF"
            />
            <Text style={styles.actionBtnSolidText}>Simpan Sesudah</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.demoHint}>
        Tip demo Week 13: aktifkan juga Expo Performance Monitor (ketuk menu dev
        → Toggle Performance Monitor) untuk melihat UI FPS, JS FPS, dan native
        RAM berdampingan dengan panel ini.
      </Text>
    </AppCard>
  );
}

export const PerformanceMonitorCard = React.memo(PerformanceMonitorCardInner);

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  card: {
    marginVertical: 0,
    padding: Spacing.md,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: ThemeColors.surfaceSageLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  cardSubtitle: {
    fontSize: 11.5,
    color: ThemeColors.textSecondary,
    marginTop: 1,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ThemeColors.surfaceSageLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ThemeColors.primary,
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: ThemeColors.primary,
    letterSpacing: 0.4,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    backgroundColor: ThemeColors.surfaceVariant,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    padding: 10,
  },
  metricLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: ThemeColors.textSecondary,
    letterSpacing: 0.4,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  memoryColor: {
    color: ThemeColors.primary,
  },
  metricSub: {
    fontSize: 10,
    color: ThemeColors.textMuted,
    marginTop: 2,
  },
  sectionBox: {
    backgroundColor: ThemeColors.surfaceLow,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: ThemeColors.border,
    padding: 11,
    gap: 8,
  },
  sectionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeColors.text,
  },
  sectionPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: ThemeColors.primary,
  },
  resetInlineText: {
    fontSize: 11,
    fontWeight: '700',
    color: ThemeColors.primary,
  },
  resourceGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  resourceChip: {
    flex: 1,
    backgroundColor: ThemeColors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    paddingVertical: 7,
    alignItems: 'center',
  },
  resourceChipVal: {
    fontSize: 14,
    fontWeight: '800',
    color: ThemeColors.text,
    fontVariant: ['tabular-nums'],
  },
  resourceChipLabel: {
    fontSize: 10,
    color: ThemeColors.textSecondary,
    marginTop: 1,
  },
  emptyHint: {
    fontSize: 11.5,
    color: ThemeColors.textSecondary,
  },
  renderList: {
    gap: 5,
  },
  renderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ThemeColors.surface,
    borderRadius: Radius.sm,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
  },
  renderName: {
    fontSize: 12,
    fontWeight: '600',
    color: ThemeColors.text,
  },
  renderCountBadge: {
    backgroundColor: ThemeColors.surfaceSage,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  renderCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: ThemeColors.primary,
    fontVariant: ['tabular-nums'],
  },
  compareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compareCard: {
    flex: 1,
    backgroundColor: ThemeColors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: ThemeColors.outline,
    padding: 9,
    minHeight: 74,
    justifyContent: 'center',
  },
  compareCardAfter: {
    backgroundColor: ThemeColors.surfaceSage,
    borderColor: ThemeColors.primaryFixedDim,
  },
  compareLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: ThemeColors.textSecondary,
    letterSpacing: 0.4,
  },
  compareLabelAfter: {
    color: ThemeColors.primaryDark,
  },
  compareBigVal: {
    fontSize: 17,
    fontWeight: '800',
    color: ThemeColors.text,
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  compareBigValAfter: {
    color: ThemeColors.primary,
  },
  compareMeta: {
    fontSize: 10.5,
    fontWeight: '600',
    color: ThemeColors.textSecondary,
    marginTop: 2,
  },
  compareSubMeta: {
    fontSize: 9.5,
    color: ThemeColors.textMuted,
    marginTop: 1,
  },
  compareEmpty: {
    fontSize: 11,
    color: ThemeColors.textMuted,
    marginTop: 6,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  actionBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: ThemeColors.primaryFixedDim,
    backgroundColor: ThemeColors.surface,
  },
  actionBtnOutlineText: {
    fontSize: 12,
    fontWeight: '700',
    color: ThemeColors.primary,
  },
  actionBtnSolid: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 36,
    borderRadius: 9,
    backgroundColor: ThemeColors.primary,
  },
  actionBtnSolidText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  demoHint: {
    fontSize: 11.5,
    color: ThemeColors.textSecondary,
    lineHeight: 16.5,
  },
});
